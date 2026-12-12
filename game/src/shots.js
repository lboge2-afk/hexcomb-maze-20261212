// Deterministic screenshot scenes behind ?shot=cover|title|deep|finish.
// Each scene plays the real rules forward: the bee walks toward the
// hive cell by cell through tryMove, replanning around crumbled cells
// and honey currents as they happen, with thinking time between steps,
// so the frame is exactly what a real run looks like at that moment.
import { cellId, directionBetween } from './hex.js';
import { shortestPath } from './maze.js';
import { SCREEN_TITLE, startLevel, tryMove, updateGame } from './game.js';

const STEP_DT = 1 / 30;

function walkRoute(game, fraction) {
  const route = shortestPath(game.comb, game.comb.start, game.comb.exit);
  const targetSteps = Math.max(1, Math.floor((route.length - 1) * fraction));
  game.invulnerable = 9999; // staging walk: wasps patrol, nobody gets stung
  let walked = 0;
  let guard = 0;
  while (walked < targetSteps && guard++ < targetSteps * 4 + 60) {
    if (cellId(game.bee) === cellId(game.comb.exit)) break;
    const plan = shortestPath(game.comb, game.bee, game.comb.exit, game.collapsed);
    if (!plan || plan.length < 2) break;
    const dir = directionBetween(game.bee, plan[1]);
    if (dir < 0) break;
    if (tryMove(game, dir) !== 'moved') break;
    walked += 1;
    let animGuard = 0;
    while (game.anim && animGuard++ < 240) updateGame(game, STEP_DT);
    // A beat of thinking time between steps, so the clock reads honestly.
    for (let idle = 0; idle < 14; idle++) updateGame(game, STEP_DT);
  }
  game.invulnerable = 0;
  game.events.length = 0;
}

/**
 * Detour to the nearest nectar drop, then chain a second one while
 * the combo window is open — the cover frame shows the combo alive
 * in the HUD, earned by walking the real rules.
 */
function chaseNectar(game, maxDrops = 2) {
  game.invulnerable = 9999;
  // Plan around currents as well as holes: a detour that steps into
  // the flow gets carried in circles instead of reaching the drop.
  const blocked = new Set([...game.collapsed, ...game.currentByCell.keys()]);
  for (let drop = 0; drop < maxDrops; drop++) {
    let bestPlan = null;
    for (const id of game.nectarLeft) {
      const [q, r] = id.split(',').map(Number);
      const plan = shortestPath(game.comb, game.bee, { q, r }, blocked);
      if (plan && (!bestPlan || plan.length < bestPlan.length)) bestPlan = plan;
    }
    if (!bestPlan || bestPlan.length < 2 || bestPlan.length > 12) break;
    let guard = 0;
    while (guard++ < 16) {
      const target = bestPlan[bestPlan.length - 1];
      if (cellId(game.bee) === cellId(target)) break;
      const plan = shortestPath(game.comb, game.bee, target, blocked);
      if (!plan || plan.length < 2) break;
      const dir = directionBetween(game.bee, plan[1]);
      if (dir < 0 || tryMove(game, dir) !== 'moved') break;
      let animGuard = 0;
      while (game.anim && animGuard++ < 240) updateGame(game, STEP_DT);
      for (let idle = 0; idle < 5; idle++) updateGame(game, STEP_DT);
    }
  }
  // Let the older floaters fade so the combo line reads cleanly,
  // while the combo window itself stays open in the HUD.
  for (let idle = 0; idle < 24; idle++) updateGame(game, STEP_DT);
  game.invulnerable = 0;
  game.events.length = 0;
}

export function stageShot(game, name) {
  game.shotMode = true;
  if (name === 'title') {
    game.stars = [3, 3, 2, 1, 0, 0];
    startLevel(game, 0);
    game.screen = SCREEN_TITLE;
    return;
  }
  if (name === 'deep') {
    startLevel(game, 5);
    walkRoute(game, 0.36);
    game.message = 'The home comb: crumbling cells, currents, two wasps.';
    game.messageT = 99;
    return;
  }
  if (name === 'finish') {
    startLevel(game, 2);
    walkRoute(game, 1);
    for (let i = 0; i < 10; i++) updateGame(game, STEP_DT);
    game.events.length = 0;
    return;
  }
  // Cover: mid-route on Amber Rows, wasp on patrol, map half filled,
  // nectar combo alive in the HUD.
  startLevel(game, 2);
  walkRoute(game, 0.52);
  chaseNectar(game, 2);
  game.message = 'Follow the gold trail. The hive gate glows ahead.';
  game.messageT = 99;
}
