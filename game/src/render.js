// Board rendering: the honeycomb itself, walls and wax, the bee and
// the wasps, plus the title, pause and level-complete screens. All art
// is drawn with canvas paths; there are no image files in the game.
import { DIRS, addCell, cellId, cellToPixel, hexCorners } from './hex.js';
import { LEVELS } from './levels.js';
import { edgeId, isOpenBetween } from './maze.js';
import { SCREEN_COMPLETE, SCREEN_PAUSED, SCREEN_TITLE, formatTime } from './game.js';
import { BOARD_AREA, PALETTE, VIEW, drawMessage, drawSidebar, drawTopBar, roundRect } from './hud.js';

// Corner pairs for each direction's wall segment on a pointy-top hex.
const EDGE_CORNERS = [[0, 1], [5, 0], [4, 5], [3, 4], [2, 3], [1, 2]];
const DIR_ANGLES = [0, -Math.PI / 3, (-2 * Math.PI) / 3, Math.PI, (2 * Math.PI) / 3, Math.PI / 3];

/** Fit the comb into the board area; returns size and centre. */
export function boardTransform(game) {
  const radius = game.level.radius;
  const size = Math.min(
    (BOARD_AREA.width - 30) / (Math.sqrt(3) * (2 * radius + 1)),
    (BOARD_AREA.height - 30) / (1.5 * (2 * radius) + 2),
    46,
  );
  return {
    size,
    centreX: BOARD_AREA.x + BOARD_AREA.width / 2,
    centreY: BOARD_AREA.y + BOARD_AREA.height / 2,
  };
}

export function cellScreenPoint(game, cell) {
  const { size, centreX, centreY } = boardTransform(game);
  const point = cellToPixel(cell, size);
  return { x: centreX + point.x, y: centreY + point.y, size };
}

function hexPath(ctx, cx, cy, size) {
  const corners = hexCorners(cx, cy, size);
  ctx.beginPath();
  corners.forEach((corner, index) => {
    if (index === 0) ctx.moveTo(corner.x, corner.y);
    else ctx.lineTo(corner.x, corner.y);
  });
  ctx.closePath();
  return corners;
}

function openDegree(game, cell) {
  return DIRS.filter((dir) => {
    const next = addCell(cell, dir);
    return game.comb.cellSet.has(cellId(next))
      && (isOpenBetween(game.comb, cell, next) || game.meltedEdges.has(edgeId(cell, next)));
  }).length;
}

function drawCells(ctx, game, transform, now) {
  const { size, centreX, centreY } = transform;
  for (const cell of game.comb.cells) {
    const point = cellToPixel(cell, size);
    const cx = centreX + point.x;
    const cy = centreY + point.y;
    const id = cellId(cell);
    const visited = (game.visitCounts.get(id) || 0) > 0;
    hexPath(ctx, cx, cy, size * 0.985);
    if (id === cellId(game.comb.exit)) {
      const pulse = 0.75 + Math.sin(now / 240) * 0.25;
      ctx.fillStyle = `rgba(245, 158, 11, ${0.55 + pulse * 0.4})`;
    } else if (visited && openDegree(game, cell) <= 1 && id !== cellId(game.comb.start)) {
      ctx.fillStyle = '#e7dcc0'; // a dead end the bee already knows: dimmed
    } else if (visited) {
      ctx.fillStyle = '#fbbf24';
    } else if (game.explored.has(id)) {
      ctx.fillStyle = '#fef3c7';
    } else {
      ctx.fillStyle = (cell.q - cell.r) % 3 === 0 ? '#fff3cf' : '#ffedb8';
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 120, 30, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (visited && id !== cellId(game.comb.exit)) {
      ctx.fillStyle = 'rgba(180, 83, 9, 0.75)';
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 246, 221, 0.85)';
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    if (id === cellId(game.comb.start)) {
      ctx.fillStyle = 'rgba(101, 163, 13, 0.5)';
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStickyAndPollen(ctx, game, transform, now) {
  const { size, centreX, centreY } = transform;
  for (const id of game.stickyLeft) {
    const [q, r] = id.split(',').map(Number);
    const point = cellToPixel({ q, r }, size);
    const cx = centreX + point.x;
    const cy = centreY + point.y;
    ctx.fillStyle = 'rgba(234, 124, 40, 0.85)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.08, size * 0.52, size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(cx - size * 0.18, cy - size * 0.05, size * 0.2, size * 0.1, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const id of game.pollenLeft) {
    const [q, r] = id.split(',').map(Number);
    const point = cellToPixel({ q, r }, size);
    const cx = centreX + point.x;
    const cy = centreY + point.y + Math.sin(now / 400 + q) * 2;
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.fillStyle = PALETTE.pollen;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(angle) * size * 0.3, cy + Math.sin(angle) * size * 0.3, size * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWalls(ctx, game, transform) {
  const { size, centreX, centreY } = transform;
  ctx.lineCap = 'round';
  const drawn = new Set();
  for (const cell of game.comb.cells) {
    const point = cellToPixel(cell, size);
    const corners = hexCorners(centreX + point.x, centreY + point.y, size);
    DIRS.forEach((dir, dirIndex) => {
      const next = addCell(cell, dir);
      const edge = edgeId(cell, next);
      if (drawn.has(edge)) return;
      drawn.add(edge);
      const inside = game.comb.cellSet.has(cellId(next));
      const open = inside && (isOpenBetween(game.comb, cell, next) || game.meltedEdges.has(edge));
      if (open) return;
      const wax = inside && game.comb.waxEdges.has(edge);
      const [a, b] = EDGE_CORNERS[dirIndex].map((index) => corners[index]);
      ctx.strokeStyle = wax ? '#e8b64c' : PALETTE.wall;
      ctx.lineWidth = wax ? size * 0.24 : size * 0.17;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      if (wax) {
        ctx.fillStyle = '#e8b64c';
        ctx.beginPath();
        ctx.arc((a.x + b.x) / 2, (a.y + b.y) / 2 + size * 0.16, size * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc((a.x + b.x) / 2 - size * 0.06, (a.y + b.y) / 2 - size * 0.04, size * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
}

/** The walked route as one thick gold ribbon, readable at a glance. */
function drawTrail(ctx, game, transform) {
  if (!game.trail || game.trail.length < 2) return;
  const { size, centreX, centreY } = transform;
  const points = game.trail.map((cell) => {
    const point = cellToPixel(cell, size);
    return { x: centreX + point.x, y: centreY + point.y };
  });
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, colour] of [
    [size * 0.4, 'rgba(180, 83, 9, 0.5)'],
    [size * 0.24, 'rgba(245, 158, 11, 0.9)'],
    [size * 0.1, 'rgba(255, 246, 221, 0.9)'],
  ]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();
  }
  ctx.restore();
}

function drawHiveGate(ctx, game, transform, now) {
  const { size, centreX, centreY } = transform;
  const point = cellToPixel(game.comb.exit, size);
  const cx = centreX + point.x;
  const cy = centreY + point.y;
  const pulse = 1 + Math.sin(now / 240) * 0.1;
  // Beacon: a soft radial glow plus a vertical beam of light rising
  // from the gate, so home is unmissable even in a still screenshot.
  const glow = ctx.createRadialGradient(cx, cy, size * 0.2, cx, cy, size * 2.3);
  glow.addColorStop(0, 'rgba(245, 158, 11, 0.55)');
  glow.addColorStop(0.55, 'rgba(251, 191, 36, 0.28)');
  glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 2.3, 0, Math.PI * 2);
  ctx.fill();
  const beamTop = Math.max(BOARD_AREA.y + 6, cy - size * 3.6);
  const beamBottom = Math.min(BOARD_AREA.y + BOARD_AREA.height - 6, cy + size * 2.6);
  const beam = ctx.createLinearGradient(0, beamTop, 0, beamBottom);
  beam.addColorStop(0, 'rgba(245, 158, 11, 0)');
  beam.addColorStop(0.45, 'rgba(245, 158, 11, 0.36)');
  beam.addColorStop(0.58, 'rgba(245, 158, 11, 0.62)');
  beam.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.3, beamTop);
  ctx.lineTo(cx + size * 0.3, beamTop);
  ctx.lineTo(cx + size * 0.72, cy + size * 0.7);
  ctx.lineTo(cx + size * 0.3, beamBottom);
  ctx.lineTo(cx - size * 0.3, beamBottom);
  ctx.lineTo(cx - size * 0.72, cy + size * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 246, 221, 0.85)';
  ctx.lineWidth = Math.max(4, size * 0.12);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, beamTop + size * 0.5);
  ctx.lineTo(cx, Math.min(beamBottom - size * 0.4, cy + size * 1.7));
  ctx.stroke();
  for (let ring = 3; ring >= 1; ring--) {
    hexPath(ctx, cx, cy, size * 0.38 * ring * pulse);
    ctx.strokeStyle = `rgba(217, 119, 6, ${0.4 + (3 - ring) * 0.3})`;
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  // Little stacked hive: three amber arcs with a dark doorway.
  ctx.fillStyle = '#b45309';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.28 - i * size * 0.24, size * (0.42 - i * 0.09), size * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.3, size * 0.15, size * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `900 ${Math.max(16, size * 0.52)}px system-ui, sans-serif`;
  const labelWidth = ctx.measureText('HIVE').width + 24;
  roundRect(ctx, cx - labelWidth / 2, cy - size * 1.5, labelWidth, size * 0.72, 10);
  ctx.fillStyle = PALETTE.honey;
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#fff6dd';
  ctx.textAlign = 'center';
  ctx.fillText('HIVE', cx, cy - size * 0.98);
  ctx.textAlign = 'left';
}

function drawBee(ctx, cx, cy, size, angle, now, ghost = false) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalAlpha = ghost ? 0.45 : 1;
  ctx.fillStyle = 'rgba(74, 44, 10, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.42, size * 0.52, size * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  const flutter = Math.sin(now / 45) * 0.35;
  ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.7 + flutter * side));
    ctx.beginPath();
    ctx.ellipse(-size * 0.08, side * size * 0.42, size * 0.42, size * 0.2, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.58, size * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(146, 90, 16, 0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#292524';
  for (const offset of [-0.28, 0.02]) {
    ctx.beginPath();
    ctx.ellipse(size * offset, 0, size * 0.13, size * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.moveTo(-size * 0.56, 0);
  ctx.lineTo(-size * 0.82, size * 0.12);
  ctx.lineTo(-size * 0.82, -size * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(size * 0.34, -size * 0.16, size * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.arc(size * 0.4, -size * 0.16, size * 0.085, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWasp(ctx, cx, cy, size, angle, now) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = `rgba(220, 38, 38, ${0.45 + Math.sin(now / 200) * 0.25})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(254, 226, 226, 0.9)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(-size * 0.05, side * size * 0.4, size * 0.4, size * 0.17, side * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.56, size * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1917';
  for (const offset of [-0.3, -0.02, 0.26]) {
    ctx.beginPath();
    ctx.ellipse(size * offset, 0, size * 0.11, size * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(size * 0.3, -size * 0.3);
  ctx.lineTo(size * 0.52, -size * 0.12);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(size * 0.38, -size * 0.1, size * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(size * 0.43, -size * 0.1, size * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function eased(t) {
  return t * t * (3 - 2 * t);
}

function actorPoint(transform, from, to, t) {
  const a = cellToPixel(from, transform.size);
  const b = cellToPixel(to, transform.size);
  const k = eased(Math.min(1, t));
  return {
    x: transform.centreX + a.x + (b.x - a.x) * k,
    y: transform.centreY + a.y + (b.y - a.y) * k,
  };
}

function drawActors(ctx, game, transform, now) {
  const { size } = transform;
  for (const wasp of game.wasps) {
    const point = actorPoint(transform, wasp.from, wasp.cell, wasp.animT);
    const angle = Math.atan2(wasp.cell.r - wasp.from.r, wasp.cell.q - wasp.from.q) || 0;
    drawWasp(ctx, point.x, point.y, size * 0.92, angle, now);
  }
  let point;
  if (game.anim) point = actorPoint(transform, game.anim.from, game.anim.to, game.anim.t);
  else {
    const pixel = cellToPixel(game.bee, size);
    point = { x: transform.centreX + pixel.x, y: transform.centreY + pixel.y };
  }
  if (game.bump) {
    const angle = DIR_ANGLES[game.bump.dirIndex];
    const shove = Math.sin(Math.min(1, game.bump.t) * Math.PI) * size * 0.22;
    point.x += Math.cos(angle) * shove;
    point.y += Math.sin(angle) * shove;
  }
  const bob = game.anim ? 0 : Math.sin(now / 300) * 2;
  const ghost = game.invulnerable > 0 && Math.floor(now / 120) % 2 === 0;
  drawBee(ctx, point.x, point.y + bob, size * 0.98, DIR_ANGLES[game.facing], now, ghost);
}

function drawParticlesAndFloaters(ctx, game, transform) {
  const { size, centreX, centreY } = transform;
  for (const particle of game.particles) {
    const base = cellToPixel(particle.cell, size);
    const distance = particle.speed * particle.t * size * 1.6;
    const x = centreX + base.x + Math.cos(particle.angle) * distance;
    const y = centreY + base.y + Math.sin(particle.angle) * distance - particle.t * 26;
    ctx.globalAlpha = Math.max(0, 1 - particle.t / particle.life);
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(x, y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = '800 17px system-ui, sans-serif';
  for (const floater of game.floaters) {
    const base = cellToPixel(floater.cell, size);
    const x = centreX + base.x;
    const y = centreY + base.y - size * 0.7 - floater.t * 34;
    ctx.globalAlpha = Math.max(0, 1 - floater.t / 1.5);
    ctx.strokeStyle = 'rgba(255,246,221,0.9)';
    ctx.lineWidth = 4;
    ctx.strokeText(floater.text, x, y);
    ctx.fillStyle = floater.colour;
    ctx.fillText(floater.text, x, y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawBackground(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#fff8e1');
  gradient.addColorStop(1, '#ffe9b8');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(217, 119, 6, 0.07)';
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 14; col++) {
      const cx = col * 98 + (row % 2) * 49;
      const cy = row * 96 + 20;
      hexPath(ctx, cx, cy, 44);
      ctx.fill();
    }
  }
}

export function levelCardRects() {
  return LEVELS.map((_, index) => ({
    x: 92 + (index % 3) * 372,
    y: 356 + Math.floor(index / 3) * 168,
    width: 340,
    height: 148,
  }));
}

function drawStars(ctx, cx, cy, earned, scale = 1) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * 34 * scale;
    ctx.beginPath();
    for (let point = 0; point < 10; point++) {
      const radius = (point % 2 === 0 ? 15 : 6.5) * scale;
      const angle = (point / 10) * Math.PI * 2 - Math.PI / 2;
      const px = x + Math.cos(angle) * radius;
      const py = cy + Math.sin(angle) * radius;
      if (point === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = i < earned ? PALETTE.honey : '#e7dcc0';
    ctx.fill();
    ctx.strokeStyle = 'rgba(146, 90, 16, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawTitle(ctx, game, now) {
  drawBackground(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillText('HEXCOMB', VIEW.width / 2, 128);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('The Honey Route Home', VIEW.width / 2, 172);
  ctx.fillStyle = PALETTE.softInk;
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('You are the bee. Cross six honeycomb mazes, melt wax shortcuts,', VIEW.width / 2, 212);
  ctx.fillText('dodge sticky pools and wasps, and reach the glowing hive gate.', VIEW.width / 2, 240);
  drawBee(ctx, 238, 150, 54, Math.sin(now / 600) * 0.25, now);
  drawBee(ctx, 1046, 150, 44, Math.PI + Math.sin(now / 700) * 0.25, now);
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('Choose a comb — Q E A D Z C walk the six ways, Space melts wax', VIEW.width / 2, 292);
  ctx.fillText('Every run is timed and counted. Beat par for three stars.', VIEW.width / 2, 322);
  levelCardRects().forEach((rect, index) => {
    const level = LEVELS[index];
    roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 20);
    ctx.fillStyle = index === game.levelIndex ? '#fff3cf' : PALETTE.paper;
    ctx.fill();
    ctx.strokeStyle = index === game.levelIndex ? PALETTE.amber : 'rgba(146, 90, 16, 0.4)';
    ctx.lineWidth = index === game.levelIndex ? 4 : 2;
    ctx.stroke();
    hexPath(ctx, rect.x + 52, rect.y + 56, 34);
    ctx.fillStyle = PALETTE.gold;
    ctx.fill();
    ctx.strokeStyle = PALETTE.wall;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText(String(index + 1), rect.x + 52, rect.y + 67);
    ctx.textAlign = 'left';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(level.name, rect.x + 102, rect.y + 48);
    ctx.fillStyle = PALETTE.softInk;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(`${level.radius * 2 + 1} cells wide · ${level.meltCharges} melt · ${level.wasps} wasp${level.wasps === 1 ? '' : 's'}`, rect.x + 102, rect.y + 74);
    drawStars(ctx, rect.x + 150, rect.y + 112, game.stars[index], 0.9);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = PALETTE.softInk;
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('Click a comb, or press Enter to start comb 1', VIEW.width / 2, 748);
  ctx.textAlign = 'left';
}

export function completeButtonRects() {
  return [
    { id: 'next', x: 470, y: 596, width: 150, height: 52, label: 'Next comb' },
    { id: 'replay', x: 640, y: 596, width: 130, height: 52, label: 'Replay' },
    { id: 'menu', x: 790, y: 596, width: 130, height: 52, label: 'Combs' },
  ];
}

function drawComplete(ctx, game) {
  const info = game.completeInfo;
  if (!info) return;
  ctx.fillStyle = 'rgba(74, 44, 10, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  roundRect(ctx, 390, 150, 500, 520, 28);
  ctx.fillStyle = PALETTE.paper;
  ctx.fill();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(info.final ? 'HOME AT LAST!' : 'COMB COMPLETE!', VIEW.width / 2, 228);
  ctx.fillStyle = PALETTE.softInk;
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(info.final ? 'The whole route home, flown.' : game.level.name, VIEW.width / 2, 262);
  drawStars(ctx, VIEW.width / 2, 326, info.stars, 2.1);
  const rows = [
    ['Time', formatTime(info.timeMs)],
    ['Steps', `${info.steps}  (par ${info.par})`],
    ['Pollen', `${info.pollen} / ${game.level.pollen}`],
    ['Melt left', String(game.meltCharges)],
    ['Score', `${info.score.toLocaleString('en-US')}  (pace +${info.paceBonus})`],
  ];
  rows.forEach(([label, value], index) => {
    const y = 392 + index * 40;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.softInk;
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(label, 500, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(value, 780, y);
  });
  completeButtonRects().forEach((rect) => {
    roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 16);
    ctx.fillStyle = rect.id === 'next' && !info.final ? PALETTE.honey : PALETTE.wax;
    ctx.fill();
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(rect.id === 'next' && info.final ? 'Play again' : rect.label, rect.x + rect.width / 2, rect.y + 34);
  });
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(74, 44, 10, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  roundRect(ctx, 470, 290, 340, 220, 24);
  ctx.fillStyle = PALETTE.paper;
  ctx.fill();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, 372);
  ctx.fillStyle = PALETTE.softInk;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('P resume · R restart · Esc combs', VIEW.width / 2, 424);
  ctx.textAlign = 'left';
}

export function drawGame(ctx, game, now) {
  if (game.screen === SCREEN_TITLE) {
    drawTitle(ctx, game, now);
    return;
  }
  drawBackground(ctx);
  drawTopBar(ctx, game);
  const transform = boardTransform(game);
  roundRect(ctx, BOARD_AREA.x, BOARD_AREA.y, BOARD_AREA.width, BOARD_AREA.height, 22);
  ctx.fillStyle = 'rgba(255, 253, 244, 0.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(146, 90, 16, 0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawCells(ctx, game, transform, now);
  drawStickyAndPollen(ctx, game, transform, now);
  drawWalls(ctx, game, transform);
  drawTrail(ctx, game, transform);
  drawHiveGate(ctx, game, transform, now);
  drawActors(ctx, game, transform, now);
  drawParticlesAndFloaters(ctx, game, transform);
  drawSidebar(ctx, game, now);
  drawMessage(ctx, game);
  if (game.stingFlash > 0) {
    ctx.fillStyle = `rgba(220, 38, 38, ${game.stingFlash * 0.35})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (game.screen === SCREEN_PAUSED) drawPaused(ctx);
  if (game.screen === SCREEN_COMPLETE) drawComplete(ctx, game);
}
