// Game state and rules for Hexcomb: the bee, the clock, the step count,
// wax-melting, pollen, nectar combos, sticky honey, cracked cells that
// crumble behind the bee, honey currents that carry her one cell on,
// wasp stings and level completion. Rendering reads this state; input
// and the screenshot staging drive it through tryMove / tryMelt /
// updateGame only.
import { DIRS, addCell, cellId, directionBetween, hexDistance } from './hex.js';
import { LEVELS, starsForRun } from './levels.js';
import { edgeId, generateComb, isOpenBetween, isWaxBetween } from './maze.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAYING = 'playing';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_COMPLETE = 'complete';

const MOVE_SECONDS = 0.16;
const STICKY_MOVE_SECONDS = 0.34;
const CURRENT_MOVE_SECONDS = 0.18;
const WASP_STEP_SECONDS = 0.62;
const NECTAR_POINTS = 200;
const COMBO_WINDOW_SECONDS = 6;
const MAX_COMBO = 5;
const MAX_CURRENT_CHAIN = 4;

function loadStars() {
  try {
    const raw = globalThis.localStorage?.getItem('hexcomb-stars');
    const parsed = raw ? JSON.parse(raw) : [];
    return LEVELS.map((_, index) => Number(parsed[index]) || 0);
  } catch {
    return LEVELS.map(() => 0);
  }
}

function saveStars(stars) {
  try {
    globalThis.localStorage?.setItem('hexcomb-stars', JSON.stringify(stars));
  } catch {
    // Storage is a nicety; the run itself never depends on it.
  }
}

export function createGame() {
  const game = {
    screen: SCREEN_TITLE,
    levelIndex: 0,
    stars: loadStars(),
    events: [],
    muted: false,
    shotMode: false,
  };
  startLevel(game, 0);
  game.screen = SCREEN_TITLE;
  return game;
}

export function startLevel(game, levelIndex) {
  const level = LEVELS[levelIndex];
  const comb = generateComb(level);
  game.levelIndex = levelIndex;
  game.level = level;
  game.comb = comb;
  game.bee = { ...comb.start };
  game.previousCell = { ...comb.start };
  game.facing = 0;
  game.anim = null;
  game.queuedDir = -1;
  game.bump = null;
  game.steps = 0;
  game.timeMs = 0;
  game.score = 0;
  game.trail = [{ ...comb.start }];
  game.started = false;
  game.meltCharges = level.meltCharges;
  game.pollenCollected = 0;
  game.nectarCollected = 0;
  game.comboCount = 0;
  game.comboTimer = 0;
  game.bestCombo = 0;
  game.lastLeftCell = null;
  game.currentChain = 0;
  game.explored = new Set([cellId(comb.start)]);
  game.visitCounts = new Map([[cellId(comb.start), 1]]);
  game.stickyLeft = new Set(comb.sticky.map(cellId));
  game.pollenLeft = new Set(comb.pollen.map(cellId));
  game.nectarLeft = new Set(comb.nectar.map(cellId));
  game.crackedLeft = new Set(comb.cracked.map(cellId));
  game.collapsed = new Set();
  game.currentByCell = new Map(comb.currents.map(({ cell, dirIndex }) => [cellId(cell), dirIndex]));
  game.meltedEdges = new Set();
  game.wasps = [comb.waspPath, comb.secondWaspPath]
    .filter((path) => path && path.length > 1)
    .map((path, index) => ({
      path,
      index: Math.floor(path.length / 2),
      direction: index === 0 ? 1 : -1,
      cell: path[Math.floor(path.length / 2)],
      from: path[Math.floor(path.length / 2)],
      animT: 1,
      timer: WASP_STEP_SECONDS * (0.5 + index * 0.4),
    }));
  game.particles = [];
  game.floaters = [];
  game.message = level.blurb;
  game.messageT = 4;
  game.stingFlash = 0;
  game.invulnerable = 0;
  game.completeInfo = null;
  game.screen = SCREEN_PLAYING;
  revealAround(game, comb.start, 1);
  game.score = 0; // the opening glimpse is free; points start with the walk
  return game;
}

function revealAround(game, centre, radius) {
  for (const cell of game.comb.cells) {
    if (hexDistance(cell, centre) > radius) continue;
    const id = cellId(cell);
    if (!game.explored.has(id)) {
      game.explored.add(id);
      game.score += 10; // every newly explored cell pays ten points
    }
  }
}

/**
 * Pace bonus earned so far: up to eight points per par step, scaled by
 * how much of the par route is done and whether the clock is beating a
 * brisk 650 ms per step. It grows as a fast run progresses and fades
 * when the bee dawdles, so the HUD score stays alive mid-route.
 */
export function paceBonus(game) {
  if (!game.started || game.steps === 0 || game.timeMs <= 0) return 0;
  const progress = Math.min(1, game.steps / game.comb.par);
  const pace = Math.min(1, (650 * game.steps) / game.timeMs);
  return Math.round(game.comb.par * 8 * progress * pace);
}

/** Explored-cell and pollen points plus the live pace bonus. */
export function currentScore(game) {
  const bonus = game.completeInfo ? game.completeInfo.paceBonus : paceBonus(game);
  return game.score + bonus;
}

function addFloater(game, cell, text, colour) {
  game.floaters.push({ cell: { ...cell }, text, colour, t: 0 });
}

export function burstParticles(game, cell, count, colour) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 5) * 0.37;
    game.particles.push({
      cell: { ...cell },
      angle,
      speed: 0.7 + (i % 7) * 0.22,
      t: 0,
      life: 0.9 + (i % 4) * 0.18,
      colour,
      size: 2.5 + (i % 4),
    });
  }
}

/** Try to walk one cell. Returns 'moved', 'bump', 'wax' or 'busy'. */
export function tryMove(game, dirIndex) {
  if (game.screen !== SCREEN_PLAYING) return 'busy';
  game.facing = dirIndex;
  if (game.anim) {
    game.queuedDir = dirIndex;
    return 'busy';
  }
  const target = addCell(game.bee, DIRS[dirIndex]);
  if (!game.comb.cellSet.has(cellId(target))) return bump(game, dirIndex, 'The comb ends here.');
  if (game.collapsed.has(cellId(target))) {
    return bump(game, dirIndex, 'Crumbled away. No way back through there.');
  }
  if (isWaxBetween(game.comb, game.bee, target) && !game.meltedEdges.has(edgeId(game.bee, target))) {
    bump(game, dirIndex, game.meltCharges > 0 ? 'A wax wall. Press Space to melt it.' : 'A wax wall, and no melt charges left.');
    return 'wax';
  }
  if (!isOpenBetween(game.comb, game.bee, target) && !game.meltedEdges.has(edgeId(game.bee, target))) {
    return bump(game, dirIndex, 'Solid comb wall.');
  }
  game.started = true;
  game.previousCell = { ...game.bee };
  game.lastLeftCell = { ...game.bee };
  game.currentChain = 0;
  const sticky = game.stickyLeft.has(cellId(target));
  game.anim = {
    from: { ...game.bee },
    to: { ...target },
    t: 0,
    duration: sticky ? STICKY_MOVE_SECONDS : MOVE_SECONDS,
  };
  game.bee = { ...target };
  game.steps += 1;
  game.events.push('step');
  return 'moved';
}

function bump(game, dirIndex, message) {
  game.bump = { dirIndex, t: 0 };
  game.message = message;
  game.messageT = 2.2;
  game.events.push('bump');
  return 'bump';
}

/** Melt the wax wall the bee faces, spending one charge. */
export function tryMelt(game, dirIndex = game.facing) {
  if (game.screen !== SCREEN_PLAYING || game.anim) return false;
  game.facing = dirIndex;
  const target = addCell(game.bee, DIRS[dirIndex]);
  const edge = edgeId(game.bee, target);
  if (!game.comb.waxEdges.has(edge) || game.meltedEdges.has(edge)) {
    game.message = 'No wax wall that way. Face one, then melt.';
    game.messageT = 2.2;
    game.events.push('bump');
    return false;
  }
  if (game.meltCharges <= 0) {
    game.message = 'Out of melt charges on this comb.';
    game.messageT = 2.2;
    game.events.push('bump');
    return false;
  }
  game.meltCharges -= 1;
  game.meltedEdges.add(edge);
  game.started = true;
  burstParticles(game, target, 16, '#f7c948');
  addFloater(game, target, 'melted!', '#b7791f');
  game.message = 'The wax slumps open. A shortcut!';
  game.messageT = 2.4;
  game.events.push('melt');
  return true;
}

function arriveAtCell(game) {
  const id = cellId(game.bee);
  game.trail.push({ ...game.bee });
  revealAround(game, game.bee, 1);
  game.visitCounts.set(id, (game.visitCounts.get(id) || 0) + 1);
  if (game.stickyLeft.has(id)) {
    game.stickyLeft.delete(id);
    game.steps += 1;
    addFloater(game, game.bee, 'sticky +1 step', '#9a3412');
    game.message = 'Sticky honey! That step counted double.';
    game.messageT = 2.4;
    game.events.push('sticky');
  }
  if (game.pollenLeft.has(id)) {
    game.pollenLeft.delete(id);
    game.pollenCollected += 1;
    game.score += 150;
    revealAround(game, game.bee, 2);
    burstParticles(game, game.bee, 14, '#fde68a');
    addFloater(game, game.bee, 'pollen +150 · map revealed', '#b7791f');
    game.events.push('pollen');
  }
  if (game.nectarLeft.has(id)) collectNectar(game);
  if (id === cellId(game.comb.exit)) {
    finishLevel(game);
    return;
  }
  if (checkSting(game)) {
    // Knocked back onto the cell she just left: it holds, this time.
    game.lastLeftCell = null;
    return;
  }
  crumbleBehind(game);
  rideCurrent(game);
}

/**
 * A nectar drop: big points, and chaining drops inside the combo
 * window multiplies them — x2, x3, up to x5 — so a detour that
 * strings drops together pays far more than picking them off slowly.
 */
function collectNectar(game) {
  game.nectarLeft.delete(cellId(game.bee));
  game.nectarCollected += 1;
  game.comboCount = game.comboTimer > 0 ? Math.min(game.comboCount + 1, MAX_COMBO) : 1;
  game.comboTimer = COMBO_WINDOW_SECONDS;
  game.bestCombo = Math.max(game.bestCombo, game.comboCount);
  const points = NECTAR_POINTS * game.comboCount;
  game.score += points;
  burstParticles(game, game.bee, 14, '#f59e0b');
  addFloater(
    game,
    game.bee,
    game.comboCount > 1 ? `nectar +${points} · combo x${game.comboCount}` : `nectar +${points}`,
    '#b45309',
  );
  game.events.push('nectar');
}

/** The cracked cell the bee just left gives way: no way back. */
function crumbleBehind(game) {
  if (!game.lastLeftCell) return;
  const left = game.lastLeftCell;
  game.lastLeftCell = null;
  if (!game.crackedLeft.has(cellId(left))) return;
  game.crackedLeft.delete(cellId(left));
  game.collapsed.add(cellId(left));
  burstParticles(game, left, 12, '#a16207');
  addFloater(game, left, 'crumbled!', '#92400e');
  game.events.push('crumble');
}

/**
 * A honey current carries the bee one cell along its arrow, free of
 * step cost. Currents can chain, but the chain is capped so two
 * arrows pointing at each other cannot trap her forever; a wall or
 * a crumbled landing cell stops the flow where she stands.
 */
function rideCurrent(game) {
  const dirIndex = game.currentByCell.get(cellId(game.bee));
  if (dirIndex === undefined || game.currentChain >= MAX_CURRENT_CHAIN) return;
  const target = addCell(game.bee, DIRS[dirIndex]);
  const targetId = cellId(target);
  if (!game.comb.cellSet.has(targetId) || game.collapsed.has(targetId)) return;
  if (!isOpenBetween(game.comb, game.bee, target) && !game.meltedEdges.has(edgeId(game.bee, target))) return;
  game.currentChain += 1;
  game.previousCell = { ...game.bee };
  game.lastLeftCell = { ...game.bee };
  game.facing = dirIndex;
  game.anim = { from: { ...game.bee }, to: { ...target }, t: 0, duration: CURRENT_MOVE_SECONDS };
  game.bee = { ...target };
  addFloater(game, game.bee, 'the current carries you', '#b45309');
  game.events.push('current');
}

function checkSting(game) {
  if (game.invulnerable > 0 || game.screen !== SCREEN_PLAYING) return false;
  const stung = game.wasps.some((wasp) => cellId(wasp.cell) === cellId(game.bee));
  if (!stung) return false;
  game.timeMs += 5000;
  game.stingFlash = 0.55;
  game.invulnerable = 1.6;
  addFloater(game, game.bee, 'stung! +5s', '#b91c1c');
  game.message = 'A wasp sting! Five seconds lost, back you go.';
  game.messageT = 2.6;
  game.events.push('sting');
  game.anim = { from: { ...game.bee }, to: { ...game.previousCell }, t: 0, duration: 0.28 };
  game.bee = { ...game.previousCell };
  game.trail.push({ ...game.bee });
  game.explored.add(cellId(game.bee));
  return true;
}

function finishLevel(game) {
  const stars = starsForRun(game.steps, game.comb.par);
  game.stars[game.levelIndex] = Math.max(game.stars[game.levelIndex], stars);
  saveStars(game.stars);
  const bonus = paceBonus(game);
  game.completeInfo = {
    stars,
    steps: game.steps,
    par: game.comb.par,
    timeMs: game.timeMs,
    pollen: game.pollenCollected,
    nectar: game.nectarCollected,
    bestCombo: game.bestCombo,
    paceBonus: bonus,
    score: game.score + bonus,
    final: game.levelIndex === LEVELS.length - 1,
  };
  game.screen = SCREEN_COMPLETE;
  burstParticles(game, game.comb.exit, 46, '#f59e0b');
  burstParticles(game, game.comb.exit, 26, '#fde68a');
  game.events.push('finish');
}

function updateWasps(game, dt) {
  for (const wasp of game.wasps) {
    if (wasp.animT < 1) wasp.animT = Math.min(1, wasp.animT + dt / 0.3);
    wasp.timer -= dt;
    if (wasp.timer > 0) continue;
    wasp.timer = WASP_STEP_SECONDS;
    let next = wasp.index + wasp.direction;
    if (next < 0 || next >= wasp.path.length) {
      wasp.direction *= -1;
      next = wasp.index + wasp.direction;
    }
    wasp.from = wasp.cell;
    wasp.index = next;
    wasp.cell = wasp.path[next];
    wasp.animT = 0;
    if (!game.anim) checkSting(game);
  }
}

export function updateGame(game, dt) {
  if (game.messageT > 0) game.messageT -= dt;
  if (game.stingFlash > 0) game.stingFlash -= dt;
  if (game.invulnerable > 0) game.invulnerable -= dt;
  if (game.bump) {
    game.bump.t += dt / 0.22;
    if (game.bump.t >= 1) game.bump = null;
  }
  for (const particle of game.particles) particle.t += dt;
  game.particles = game.particles.filter((particle) => particle.t < particle.life);
  for (const floater of game.floaters) floater.t += dt;
  game.floaters = game.floaters.filter((floater) => floater.t < 1.5);
  if (game.screen !== SCREEN_PLAYING) return;
  if (game.started) game.timeMs += dt * 1000;
  if (game.comboTimer > 0) {
    game.comboTimer -= dt;
    if (game.comboTimer <= 0) game.comboCount = 0;
  }
  if (game.anim) {
    game.anim.t += dt / game.anim.duration;
    if (game.anim.t >= 1) {
      game.anim = null;
      arriveAtCell(game);
      // A queued step survives a current ride: it fires once she lands.
      if (game.screen === SCREEN_PLAYING && game.queuedDir >= 0 && !game.anim) {
        const queued = game.queuedDir;
        game.queuedDir = -1;
        tryMove(game, queued);
      }
    }
  }
  if (game.screen === SCREEN_PLAYING) updateWasps(game, dt);
}

export function directionToCell(game, cell) {
  return directionBetween(game.bee, cell);
}

export function formatTime(timeMs) {
  const totalSeconds = Math.floor(timeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
