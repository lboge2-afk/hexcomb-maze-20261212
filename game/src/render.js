// Board rendering: the honeycomb itself, walls and wax, cracked cells
// and the holes they leave, honey currents, nectar drops, the bee and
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

/** Deterministic 0..1 hash of a cell, for drips and decoration. */
function cellHash(cell, salt = 0) {
  let h = (cell.q * 374761393 + cell.r * 668265263 + salt * 974634211) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

/** Vertical wax gradient: lit crown, deep base — a cell with body. */
function waxGradient(ctx, cy, size, stops) {
  const gradient = ctx.createLinearGradient(0, cy - size, 0, cy + size);
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  return gradient;
}

const CELL_STOPS = {
  collapsed: [[0, '#a06a2c'], [0.55, '#8a5a24'], [1, '#6b4218']],
  deadEnd: [[0, '#f3ead2'], [0.6, '#e7dcc0'], [1, '#d8c9a4']],
  visited: [[0, '#fde68a'], [0.45, '#fbbf24'], [0.8, '#f59e0b'], [1, '#d97706']],
  explored: [[0, '#fffbeb'], [0.6, '#fef3c7'], [1, '#fde9b8']],
  freshA: [[0, '#fff8dc'], [0.6, '#fff3cf'], [1, '#ffe9b0']],
  freshB: [[0, '#fff3cf'], [0.6, '#ffedb8'], [1, '#ffe29a']],
};

/** Inner bevel: bright upper lip, shaded lower lip, inside the hex. */
function drawCellBevel(ctx, cx, cy, size) {
  const corners = hexCorners(cx, cy, size * 0.9);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = Math.max(1.6, size * 0.055);
  ctx.beginPath();
  ctx.moveTo(corners[3].x, corners[3].y);
  ctx.lineTo(corners[4].x, corners[4].y);
  ctx.lineTo(corners[5].x, corners[5].y);
  ctx.lineTo(corners[0].x, corners[0].y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(146, 90, 16, 0.28)';
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  ctx.lineTo(corners[1].x, corners[1].y);
  ctx.lineTo(corners[2].x, corners[2].y);
  ctx.lineTo(corners[3].x, corners[3].y);
  ctx.stroke();
}

/** Floor dressing: honey puddles, pollen dust, wax crumbs, tint wash. */
function drawFloorDetail(ctx, cell, cx, cy, size, visited) {
  const tint = cellHash(cell, 51);
  if (tint < 0.5) {
    hexPath(ctx, cx, cy, size * 0.82);
    ctx.fillStyle = tint < 0.25 ? 'rgba(217, 119, 6, 0.07)' : 'rgba(255, 255, 255, 0.14)';
    ctx.fill();
  }
  if (cellHash(cell, 52) < 0.3) {
    const px = cx + (cellHash(cell, 53) - 0.5) * size * 0.8;
    const py = cy + size * 0.3 + cellHash(cell, 54) * size * 0.3;
    const pool = ctx.createRadialGradient(px, py, 1, px, py, size * 0.34);
    pool.addColorStop(0, 'rgba(251, 191, 36, 0.65)');
    pool.addColorStop(0.7, 'rgba(245, 158, 11, 0.38)');
    pool.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(px, py, size * 0.36, size * 0.2, cellHash(cell, 55), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(px - size * 0.12, py - size * 0.05, size * 0.1, size * 0.045, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pollen dust: a scatter of tiny gold and pink grains.
  for (let i = 0; i < 5; i++) {
    if (cellHash(cell, 60 + i) > 0.55) continue;
    const gx = cx + (cellHash(cell, 70 + i) - 0.5) * size * 1.15;
    const gy = cy + (cellHash(cell, 80 + i) - 0.5) * size * 1.15;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(236, 72, 153, 0.4)' : 'rgba(217, 119, 6, 0.42)';
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(1.2, size * 0.032), 0, Math.PI * 2);
    ctx.fill();
  }
  // Wax crumbs near the walls, chunkier on walked cells.
  for (let i = 0; i < 3; i++) {
    if (cellHash(cell, 90 + i) > (visited ? 0.6 : 0.35)) continue;
    const angle = cellHash(cell, 95 + i) * Math.PI * 2;
    const kx = cx + Math.cos(angle) * size * 0.66;
    const ky = cy + Math.sin(angle) * size * 0.6;
    const kr = size * (0.05 + cellHash(cell, 98 + i) * 0.05);
    ctx.fillStyle = 'rgba(180, 120, 30, 0.55)';
    ctx.beginPath();
    ctx.moveTo(kx - kr, ky + kr * 0.6);
    ctx.lineTo(kx, ky - kr);
    ctx.lineTo(kx + kr, ky + kr * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 246, 221, 0.8)';
    ctx.beginPath();
    ctx.arc(kx - kr * 0.3, ky - kr * 0.3, kr * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  if (visited) {
    // A wet shine streak across walked gold, like fresh honey.
    ctx.save();
    hexPath(ctx, cx, cy, size * 0.94);
    ctx.clip();
    const shine = ctx.createLinearGradient(cx - size, cy - size, cx + size * 0.4, cy + size);
    shine.addColorStop(0, 'rgba(255,255,255,0)');
    shine.addColorStop(0.42, 'rgba(255,255,255,0.28)');
    shine.addColorStop(0.58, 'rgba(255,255,255,0)');
    ctx.fillStyle = shine;
    ctx.fillRect(cx - size, cy - size, size * 2, size * 2);
    ctx.restore();
  }
}

function drawCells(ctx, game, transform, now) {
  const { size, centreX, centreY } = transform;
  for (const cell of game.comb.cells) {
    const point = cellToPixel(cell, size);
    const cx = centreX + point.x;
    const cy = centreY + point.y;
    const id = cellId(cell);
    const visited = (game.visitCounts.get(id) || 0) > 0;
    const collapsed = game.collapsed.has(id);
    hexPath(ctx, cx, cy, size * 0.985);
    if (collapsed) {
      ctx.fillStyle = waxGradient(ctx, cy, size, CELL_STOPS.collapsed);
    } else if (id === cellId(game.comb.exit)) {
      const pulse = 0.75 + Math.sin(now / 240) * 0.25;
      ctx.fillStyle = waxGradient(ctx, cy, size, [
        [0, `rgba(253, 224, 71, ${0.75 + pulse * 0.25})`],
        [0.55, `rgba(245, 158, 11, ${0.7 + pulse * 0.3})`],
        [1, `rgba(217, 119, 6, ${0.8 + pulse * 0.2})`],
      ]);
    } else if (visited && openDegree(game, cell) <= 1 && id !== cellId(game.comb.start)) {
      ctx.fillStyle = waxGradient(ctx, cy, size, CELL_STOPS.deadEnd);
    } else if (visited) {
      ctx.fillStyle = waxGradient(ctx, cy, size, CELL_STOPS.visited);
    } else if (game.explored.has(id)) {
      ctx.fillStyle = waxGradient(ctx, cy, size, CELL_STOPS.explored);
    } else {
      ctx.fillStyle = waxGradient(ctx, cy, size, (cell.q - cell.r) % 3 === 0 ? CELL_STOPS.freshA : CELL_STOPS.freshB);
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 120, 30, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawCellBevel(ctx, cx, cy, size);
    if (!collapsed) drawFloorDetail(ctx, cell, cx, cy, size, visited);
    if (collapsed) {
      // A dark hole where the comb gave way, rimmed with broken wax.
      ctx.fillStyle = '#4a2c0a';
      ctx.beginPath();
      ctx.ellipse(cx, cy + size * 0.05, size * 0.62, size * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2e1a05';
      ctx.beginPath();
      ctx.ellipse(cx, cy + size * 0.1, size * 0.44, size * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(146, 64, 14, 0.8)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const angle = cellHash(cell, i + 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * size * 0.5, cy + Math.sin(angle) * size * 0.42);
        ctx.lineTo(cx + Math.cos(angle) * size * 0.85, cy + Math.sin(angle) * size * 0.72);
        ctx.stroke();
      }
      continue;
    }
    if (game.crackedLeft.has(id)) {
      // Hairline fractures spidering out from the middle over a dull
      // patch: this cell will not hold the bee twice.
      hexPath(ctx, cx, cy, size * 0.985);
      ctx.fillStyle = 'rgba(180, 120, 60, 0.28)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.95)';
      ctx.lineWidth = Math.max(2.2, size * 0.06);
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const angle = cellHash(cell, i + 3) * Math.PI * 2;
        const bend = angle + (cellHash(cell, i + 11) - 0.5) * 1.1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(angle) * size * 0.42, cy + Math.sin(angle) * size * 0.42);
        ctx.lineTo(
          cx + Math.cos(angle) * size * 0.42 + Math.cos(bend) * size * 0.4,
          cy + Math.sin(angle) * size * 0.42 + Math.sin(bend) * size * 0.4,
        );
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(146, 64, 14, 0.9)';
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.07, 0, Math.PI * 2);
      ctx.fill();
    } else if (cellHash(cell) < 0.16 && id !== cellId(game.comb.exit)) {
      // A stray drip of honey drying on the comb floor.
      const dx = (cellHash(cell, 21) - 0.5) * size * 0.7;
      const dy = size * 0.34 + cellHash(cell, 22) * size * 0.2;
      ctx.fillStyle = 'rgba(245, 158, 11, 0.5)';
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy + dy, size * 0.13, size * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(cx + dx - size * 0.04, cy + dy - size * 0.03, size * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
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

function drawPickupsAndCurrents(ctx, game, transform, now) {
  const { size, centreX, centreY } = transform;
  for (const id of game.stickyLeft) {
    const [q, r] = id.split(',').map(Number);
    const point = cellToPixel({ q, r }, size);
    const cx = centreX + point.x;
    const cy = centreY + point.y;
    const stickyGrad = ctx.createRadialGradient(cx - size * 0.15, cy - size * 0.08, 2, cx, cy + size * 0.08, size * 0.58);
    stickyGrad.addColorStop(0, 'rgba(253, 186, 116, 0.95)');
    stickyGrad.addColorStop(0.6, 'rgba(234, 124, 40, 0.9)');
    stickyGrad.addColorStop(1, 'rgba(194, 65, 12, 0.85)');
    ctx.fillStyle = stickyGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.08, size * 0.54, size * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(154, 52, 18, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Trapped bubbles and a glossy sweep: properly sticky.
    for (const [bx, by, br] of [[-0.28, 0.14, 0.06], [0.1, 0.2, 0.045], [0.3, 0.02, 0.055], [-0.05, -0.02, 0.04]]) {
      ctx.strokeStyle = 'rgba(255, 237, 213, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx + bx * size, cy + by * size, br * size, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(cx - size * 0.18, cy - size * 0.05, size * 0.2, size * 0.1, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const id of game.pollenLeft) {
    const [q, r] = id.split(',').map(Number);
    const point = cellToPixel({ q, r }, size);
    const cx = centreX + point.x;
    const cy = centreY + point.y + Math.sin(now / 400 + q) * 2;
    ctx.fillStyle = 'rgba(74, 44, 10, 0.18)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.42, size * 0.4, size * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = cx + Math.cos(angle) * size * 0.3;
      const py = cy + Math.sin(angle) * size * 0.3;
      const petalGrad = ctx.createRadialGradient(px, py, 1, px, py, size * 0.24);
      petalGrad.addColorStop(0, '#f9a8d4');
      petalGrad.addColorStop(0.65, PALETTE.pollen);
      petalGrad.addColorStop(1, '#be185d');
      ctx.fillStyle = petalGrad;
      ctx.beginPath();
      ctx.arc(px, py, size * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(157, 23, 77, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();
    }
    const heartGrad = ctx.createRadialGradient(cx - size * 0.06, cy - size * 0.06, 1, cx, cy, size * 0.22);
    heartGrad.addColorStop(0, '#fef9c3');
    heartGrad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = heartGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(146, 90, 16, 0.8)';
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(angle) * size * 0.11, cy + Math.sin(angle) * size * 0.11, size * 0.03, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Nectar drops: fat amber teardrops with a pulsing ring, worth
  // chaining before the combo window closes.
  for (const id of game.nectarLeft) {
    const [q, r] = id.split(',').map(Number);
    const point = cellToPixel({ q, r }, size);
    const cx = centreX + point.x;
    const cy = centreY + point.y + Math.sin(now / 360 + q * 1.7) * 2.5;
    const ringPulse = 1 + Math.sin(now / 300 + r) * 0.14;
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.34, size * 0.42 * ringPulse, size * 0.16 * ringPulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    const drop = ctx.createLinearGradient(0, cy - size * 0.52, 0, cy + size * 0.4);
    drop.addColorStop(0, '#fdba74');
    drop.addColorStop(0.55, PALETTE.nectar);
    drop.addColorStop(1, '#c2410c');
    ctx.fillStyle = drop;
    ctx.beginPath();
    ctx.moveTo(cx, cy - size * 0.54);
    ctx.bezierCurveTo(cx + size * 0.4, cy - size * 0.08, cx + size * 0.44, cy + size * 0.14, cx + size * 0.3, cy + size * 0.3);
    ctx.bezierCurveTo(cx + size * 0.16, cy + size * 0.46, cx - size * 0.16, cy + size * 0.46, cx - size * 0.3, cy + size * 0.3);
    ctx.bezierCurveTo(cx - size * 0.44, cy + size * 0.14, cx - size * 0.4, cy - size * 0.08, cx, cy - size * 0.54);
    ctx.fill();
    ctx.strokeStyle = 'rgba(154, 52, 18, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(cx - size * 0.14, cy + size * 0.08, size * 0.09, size * 0.16, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Honey currents: a bold flow arrow with two streaming side lines,
  // pointing the way the bee will be carried.
  for (const { cell, dirIndex } of game.comb.currents) {
    if (game.collapsed.has(cellId(cell))) continue;
    const point = cellToPixel(cell, size);
    const cx = centreX + point.x;
    const cy = centreY + point.y;
    const angle = DIR_ANGLES[dirIndex];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const drift = Math.sin(now / 260 + cell.q) * size * 0.05;
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.5)';
    ctx.lineWidth = Math.max(2, size * 0.07);
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-size * 0.52 + drift, side * size * 0.34);
      ctx.quadraticCurveTo(0, side * size * 0.44, size * 0.4 + drift, side * size * 0.3);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 246, 221, 0.9)';
    ctx.lineWidth = Math.max(5, size * 0.2);
    ctx.beginPath();
    ctx.moveTo(-size * 0.46, 0);
    ctx.lineTo(size * 0.3, 0);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = Math.max(3.5, size * 0.13);
    ctx.beginPath();
    ctx.moveTo(-size * 0.46, 0);
    ctx.lineTo(size * 0.3, 0);
    ctx.stroke();
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.moveTo(size * 0.62, 0);
    ctx.lineTo(size * 0.22, -size * 0.26);
    ctx.lineTo(size * 0.22, size * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawWalls(ctx, game, transform) {
  const { size, centreX, centreY } = transform;
  ctx.lineCap = 'round';
  const drawn = new Set();
  const segments = [];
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
      segments.push({ a, b, wax });
    });
  }
  // Soft drop shadow first, so the walls stand up off the comb floor.
  for (const { a, b, wax } of segments) {
    ctx.strokeStyle = 'rgba(124, 74, 18, 0.26)';
    ctx.lineWidth = (wax ? size * 0.24 : size * 0.17) + 2;
    ctx.beginPath();
    ctx.moveTo(a.x + 2.5, a.y + 3.5);
    ctx.lineTo(b.x + 2.5, b.y + 3.5);
    ctx.stroke();
  }
  for (const { a, b, wax } of segments) {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    // Body of the wall, then a lit top edge and a shaded foot so each
    // segment reads as raised wax, not a flat line.
    ctx.strokeStyle = wax ? '#d99a2b' : '#6b3f0e';
    ctx.lineWidth = wax ? size * 0.3 : size * 0.22;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y + 1.5);
    ctx.lineTo(b.x, b.y + 1.5);
    ctx.stroke();
    const wallGrad = ctx.createLinearGradient(0, Math.min(a.y, b.y) - size * 0.14, 0, Math.max(a.y, b.y) + size * 0.14);
    if (wax) {
      wallGrad.addColorStop(0, '#f6d47c');
      wallGrad.addColorStop(0.55, '#e8b64c');
      wallGrad.addColorStop(1, '#c98a1e');
    } else {
      wallGrad.addColorStop(0, '#9a621f');
      wallGrad.addColorStop(0.5, PALETTE.wall);
      wallGrad.addColorStop(1, '#5c360c');
    }
    ctx.strokeStyle = wallGrad;
    ctx.lineWidth = wax ? size * 0.26 : size * 0.19;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = wax ? 'rgba(255, 246, 221, 0.85)' : 'rgba(253, 224, 171, 0.55)';
    ctx.lineWidth = Math.max(1.6, size * 0.05);
    ctx.beginPath();
    ctx.moveTo(a.x + (b.x - a.x) * 0.12, a.y + (b.y - a.y) * 0.12 - size * 0.055);
    ctx.lineTo(a.x + (b.x - a.x) * 0.88, a.y + (b.y - a.y) * 0.88 - size * 0.055);
    ctx.stroke();
    // Fine score lines across the wax, like a builder bee's tool marks.
    ctx.strokeStyle = wax ? 'rgba(154, 90, 16, 0.4)' : 'rgba(46, 26, 5, 0.35)';
    ctx.lineWidth = 1.2;
    for (const t of [0.3, 0.5, 0.7]) {
      const sx = a.x + (b.x - a.x) * t;
      const sy = a.y + (b.y - a.y) * t;
      ctx.beginPath();
      ctx.moveTo(sx - size * 0.03, sy - size * 0.07);
      ctx.lineTo(sx + size * 0.03, sy + size * 0.07);
      ctx.stroke();
    }
    // Rounded wax knobs cap the joints where walls meet.
    for (const joint of [a, b]) {
      ctx.fillStyle = wax ? '#e8b64c' : PALETTE.wall;
      ctx.beginPath();
      ctx.arc(joint.x, joint.y, (wax ? size * 0.13 : size * 0.095), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 246, 221, 0.5)';
      ctx.beginPath();
      ctx.arc(joint.x - size * 0.03, joint.y - size * 0.035, size * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
    if (wax) {
      // Meltable wax weeps: a hanging drip with a bright bead.
      ctx.fillStyle = '#e8b64c';
      ctx.beginPath();
      ctx.moveTo(mx - size * 0.09, my + size * 0.05);
      ctx.quadraticCurveTo(mx, my + size * 0.42, mx + size * 0.09, my + size * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(mx, my + size * 0.3, size * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(mx - size * 0.035, my + size * 0.26, size * 0.035, 0, Math.PI * 2);
      ctx.fill();
    } else if ((Math.round(mx * 7 + my * 13) % 5) === 0) {
      // The odd honey drip drying on a plain wall.
      ctx.fillStyle = 'rgba(245, 158, 11, 0.75)';
      ctx.beginPath();
      ctx.ellipse(mx, my + size * 0.2, size * 0.055, size * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The walked route as one thick gold ribbon, readable at a glance. */
function drawTrail(ctx, game, transform, now = 0) {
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
  // A bright pulse of honey travelling the ribbon toward the bee.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = size * 0.07;
  ctx.setLineDash([size * 0.32, size * 0.85]);
  ctx.lineDashOffset = -(now / 28) % (size * 1.17);
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  // Glossy knots where the route turns.
  for (const point of points) {
    ctx.fillStyle = 'rgba(255, 246, 221, 0.9)';
    ctx.beginPath();
    ctx.arc(point.x - size * 0.04, point.y - size * 0.05, size * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Crumbled holes punch through the gold ribbon: the way back is gone. */
function drawCollapsedHoles(ctx, game, transform) {
  const { size, centreX, centreY } = transform;
  for (const id of game.collapsed) {
    const [q, r] = id.split(',').map(Number);
    const point = cellToPixel({ q, r }, size);
    const cx = centreX + point.x;
    const cy = centreY + point.y;
    ctx.fillStyle = '#4a2c0a';
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.05, size * 0.6, size * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e1a05';
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.1, size * 0.42, size * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Flowers and grass tufts fringing the outside rim of the comb. */
function drawRimDecoration(ctx, game, transform) {
  const { size, centreX, centreY } = transform;
  const radius = game.level.radius;
  ctx.save();
  roundRect(ctx, BOARD_AREA.x + 4, BOARD_AREA.y + 4, BOARD_AREA.width - 8, BOARD_AREA.height - 8, 20);
  ctx.clip();
  for (const cell of game.comb.cells) {
    const rimDistance = Math.max(Math.abs(cell.q), Math.abs(cell.r), Math.abs(cell.q + cell.r));
    if (rimDistance !== radius) continue;
    const roll = cellHash(cell, 31);
    if (roll > 0.42) continue;
    const point = cellToPixel(cell, size);
    const length = Math.hypot(point.x, point.y) || 1;
    const out = size * (1.12 + cellHash(cell, 32) * 0.22);
    const cx = centreX + point.x + (point.x / length) * out;
    const cy = centreY + point.y + (point.y / length) * out;
    if (roll < 0.2) {
      // A little five-petal flower, pink or gold, on a leafy stem.
      ctx.strokeStyle = 'rgba(101, 163, 13, 0.8)';
      ctx.lineWidth = Math.max(2, size * 0.05);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy + size * 0.42);
      ctx.quadraticCurveTo(cx + size * 0.08, cy + size * 0.2, cx, cy + size * 0.05);
      ctx.stroke();
      ctx.fillStyle = 'rgba(132, 204, 22, 0.85)';
      ctx.beginPath();
      ctx.ellipse(cx + size * 0.16, cy + size * 0.3, size * 0.16, size * 0.07, -0.6, 0, Math.PI * 2);
      ctx.fill();
      const pink = cellHash(cell, 33) < 0.5;
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2 + cellHash(cell, 34);
        const px = cx + Math.cos(angle) * size * 0.17;
        const py = cy + Math.sin(angle) * size * 0.17;
        const petalGrad = ctx.createRadialGradient(px, py, 1, px, py, size * 0.15);
        petalGrad.addColorStop(0, pink ? '#fbcfe8' : '#fde68a');
        petalGrad.addColorStop(1, pink ? PALETTE.pollen : PALETTE.honey);
        ctx.fillStyle = petalGrad;
        ctx.beginPath();
        ctx.arc(px, py, size * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      const heartGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, size * 0.11);
      heartGrad.addColorStop(0, '#fef9c3');
      heartGrad.addColorStop(1, '#f59e0b');
      ctx.fillStyle = heartGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (roll < 0.3) {
      // A clover sprig: three round leaves on one stem.
      ctx.strokeStyle = 'rgba(101, 163, 13, 0.8)';
      ctx.lineWidth = Math.max(2, size * 0.05);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy + size * 0.4);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2 - Math.PI / 2;
        ctx.fillStyle = i === 0 ? 'rgba(163, 230, 53, 0.9)' : 'rgba(132, 204, 22, 0.9)';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(angle) * size * 0.15, cy + Math.sin(angle) * size * 0.15, size * 0.13, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // A tuft of grass: three blades leaning with the breeze.
      ctx.strokeStyle = 'rgba(101, 163, 13, 0.75)';
      ctx.lineWidth = Math.max(2, size * 0.06);
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * size * 0.12, cy + size * 0.2);
        ctx.quadraticCurveTo(
          cx + i * size * 0.2,
          cy - size * 0.1,
          cx + i * size * 0.3 + size * 0.08,
          cy - size * 0.34,
        );
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/** Four-point sparkles drifting around the gate, pollen and nectar. */
function drawSparkles(ctx, game, transform, now) {
  const { size, centreX, centreY } = transform;
  const anchors = [
    { cell: game.comb.exit, count: 6, spread: 1.5 },
    ...[...game.pollenLeft].map((id) => {
      const [q, r] = id.split(',').map(Number);
      return { cell: { q, r }, count: 2, spread: 0.8 };
    }),
    ...[...game.nectarLeft].map((id) => {
      const [q, r] = id.split(',').map(Number);
      return { cell: { q, r }, count: 2, spread: 0.8 };
    }),
  ];
  for (const { cell, count, spread } of anchors) {
    const point = cellToPixel(cell, size);
    for (let i = 0; i < count; i++) {
      const seed = cellHash(cell, 40 + i);
      const angle = seed * Math.PI * 2 + now / 1400;
      const distance = size * spread * (0.45 + seed * 0.55);
      const x = centreX + point.x + Math.cos(angle) * distance;
      const y = centreY + point.y + Math.sin(angle) * distance * 0.8 - size * 0.2;
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(now / 320 + seed * 9));
      const arm = size * 0.16 * twinkle + 2;
      ctx.strokeStyle = `rgba(217, 119, 6, ${0.75 * twinkle})`;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - arm, y);
      ctx.lineTo(x + arm, y);
      ctx.moveTo(x, y - arm);
      ctx.lineTo(x, y + arm);
      ctx.stroke();
      const halo = ctx.createRadialGradient(x, y, 0, x, y, arm * 1.7);
      halo.addColorStop(0, `rgba(253, 224, 71, ${0.5 * twinkle})`);
      halo.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, arm * 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${0.95 * twinkle})`;
      ctx.beginPath();
      ctx.moveTo(x, y - arm * 0.55);
      ctx.lineTo(x + arm * 0.3, y);
      ctx.lineTo(x, y + arm * 0.55);
      ctx.lineTo(x - arm * 0.3, y);
      ctx.closePath();
      ctx.fill();
    }
  }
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
  // The home hive: five wax tiers with lit rims, an arched doorway
  // glowing from inside, honey weeping down the front, and a tiny
  // guard bee hovering at the threshold.
  ctx.fillStyle = 'rgba(74, 44, 10, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.52, size * 0.52, size * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const tierY = cy + size * 0.4 - i * size * 0.19;
    const tierW = size * (0.5 - Math.abs(i - 1.4) * 0.085);
    const tierGrad = ctx.createLinearGradient(0, tierY - size * 0.14, 0, tierY + size * 0.14);
    tierGrad.addColorStop(0, i % 2 ? '#f59e0b' : '#fbbf24');
    tierGrad.addColorStop(0.6, '#d97706');
    tierGrad.addColorStop(1, '#92400e');
    ctx.fillStyle = tierGrad;
    ctx.beginPath();
    ctx.ellipse(cx, tierY, tierW, size * 0.155, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 246, 221, 0.7)';
    ctx.lineWidth = Math.max(1.4, size * 0.035);
    ctx.beginPath();
    ctx.ellipse(cx, tierY - size * 0.045, tierW * 0.92, size * 0.11, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }
  // Honey drips sliding down the tiers.
  ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
  for (const [dx, len] of [[-0.3, 0.34], [0.34, 0.26], [0.16, 0.44]]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx * size, cy + size * (0.08 + len / 2), size * 0.045, size * len * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + dx * size, cy + size * (0.1 + len), size * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }
  // Arched doorway with warm light spilling out.
  const doorGlow = ctx.createRadialGradient(cx, cy + size * 0.3, 1, cx, cy + size * 0.3, size * 0.34);
  doorGlow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
  doorGlow.addColorStop(0.55, 'rgba(245, 158, 11, 0.85)');
  doorGlow.addColorStop(1, 'rgba(146, 64, 14, 0.9)');
  ctx.fillStyle = doorGlow;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.16, cy + size * 0.5);
  ctx.lineTo(cx - size * 0.16, cy + size * 0.24);
  ctx.quadraticCurveTo(cx, cy + size * 0.02, cx + size * 0.16, cy + size * 0.24);
  ctx.lineTo(cx + size * 0.16, cy + size * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = Math.max(2, size * 0.05);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(cx - size * 0.06, cy + size * 0.24, size * 0.04, size * 0.09, 0.3, 0, Math.PI * 2);
  ctx.fill();
  drawBee(ctx, cx + size * 0.62, cy - size * 0.28 + Math.sin(now / 300) * 2, size * 0.34, -0.5, now);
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
  for (const side of [-1, 1]) {
    // Two layered translucent wings per side, veined like real ones.
    for (const [scale, alpha] of [[1, 0.82], [0.68, 0.6]]) {
      ctx.save();
      ctx.rotate(side * (0.7 + flutter * side) + (scale < 1 ? side * 0.38 : 0));
      const wingGrad = ctx.createRadialGradient(-size * 0.08, side * size * 0.42, 1, -size * 0.08, side * size * 0.42, size * 0.5);
      wingGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      wingGrad.addColorStop(0.7, `rgba(224, 242, 254, ${alpha})`);
      wingGrad.addColorStop(1, `rgba(186, 230, 253, ${alpha * 0.55})`);
      ctx.fillStyle = wingGrad;
      ctx.beginPath();
      ctx.ellipse(-size * 0.08, side * size * 0.42 * scale, size * 0.44 * scale, size * 0.2 * scale, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-size * 0.34 * scale, side * size * 0.3 * scale);
      ctx.quadraticCurveTo(0, side * size * 0.46 * scale, size * 0.24 * scale, side * size * 0.54 * scale);
      ctx.moveTo(-size * 0.2 * scale, side * size * 0.34 * scale);
      ctx.lineTo(size * 0.05 * scale, side * size * 0.58 * scale);
      ctx.stroke();
      ctx.restore();
    }
  }
  // Little legs tucked under the body.
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = Math.max(2, size * 0.06);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (const offset of [-0.18, 0.08, 0.3]) {
      ctx.beginPath();
      ctx.moveTo(size * offset, side * size * 0.34);
      ctx.lineTo(size * (offset - 0.1), side * size * 0.56);
      ctx.stroke();
    }
  }
  const bodyGrad = ctx.createLinearGradient(0, -size * 0.44, 0, size * 0.44);
  bodyGrad.addColorStop(0, '#fef08a');
  bodyGrad.addColorStop(0.45, '#facc15');
  bodyGrad.addColorStop(1, '#eab308');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.58, size * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.58, size * 0.44, 0, 0, Math.PI * 2);
  ctx.clip();
  for (const offset of [-0.3, 0, 0.28]) {
    const stripeGrad = ctx.createLinearGradient(0, -size * 0.44, 0, size * 0.44);
    stripeGrad.addColorStop(0, '#44403c');
    stripeGrad.addColorStop(0.5, '#292524');
    stripeGrad.addColorStop(1, '#1c1917');
    ctx.fillStyle = stripeGrad;
    ctx.beginPath();
    ctx.ellipse(size * offset, 0, size * (offset === 0.28 ? 0.1 : 0.13), size * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Soft fuzz: short strokes along the back rim.
  ctx.strokeStyle = 'rgba(202, 138, 4, 0.65)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 9; i++) {
    const fx = -size * 0.42 + i * size * 0.1;
    ctx.beginPath();
    ctx.moveTo(fx, -size * 0.4);
    ctx.lineTo(fx - size * 0.03, -size * 0.5);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(146, 90, 16, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.58, size * 0.44, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(size * 0.14, -size * 0.2, size * 0.3, size * 0.13, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Antennae with round tips, feeling the way home.
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = Math.max(2, size * 0.055);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(size * 0.42, side * size * 0.14);
    ctx.quadraticCurveTo(size * 0.66, side * size * 0.3, size * 0.78, side * size * 0.22);
    ctx.stroke();
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.arc(size * 0.78, side * size * 0.22, size * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.moveTo(-size * 0.56, 0);
  ctx.lineTo(-size * 0.82, size * 0.12);
  ctx.lineTo(-size * 0.82, -size * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(249, 168, 212, 0.65)';
  ctx.beginPath();
  ctx.ellipse(size * 0.3, size * 0.14, size * 0.13, size * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(size * 0.34, -size * 0.16, size * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.arc(size * 0.4, -size * 0.16, size * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(size * 0.43, -size * 0.2, size * 0.035, 0, Math.PI * 2);
  ctx.arc(size * 0.37, -size * 0.12, size * 0.02, 0, Math.PI * 2);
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
  ctx.fillStyle = 'rgba(74, 44, 10, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.44, size * 0.5, size * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(angle);
  for (const side of [-1, 1]) {
    for (const [scale, alpha] of [[1, 0.88], [0.66, 0.62]]) {
      const wingGrad = ctx.createRadialGradient(-size * 0.05, side * size * 0.4, 1, -size * 0.05, side * size * 0.4, size * 0.46);
      wingGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      wingGrad.addColorStop(1, `rgba(254, 202, 202, ${alpha * 0.6})`);
      ctx.fillStyle = wingGrad;
      ctx.beginPath();
      ctx.ellipse(-size * 0.05, side * size * 0.4 * scale, size * 0.42 * scale, size * 0.17 * scale, side * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.7)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-size * 0.32 * scale, side * size * 0.3 * scale);
      ctx.lineTo(size * 0.2 * scale, side * size * 0.5 * scale);
      ctx.stroke();
    }
  }
  // Dangling legs and a proper stinger at the back.
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = Math.max(2, size * 0.055);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (const offset of [-0.16, 0.1, 0.3]) {
      ctx.beginPath();
      ctx.moveTo(size * offset, side * size * 0.3);
      ctx.lineTo(size * (offset - 0.16), side * size * 0.54);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.moveTo(-size * 0.52, 0);
  ctx.lineTo(-size * 0.86, size * 0.1);
  ctx.lineTo(-size * 0.86, -size * 0.1);
  ctx.closePath();
  ctx.fill();
  const waspGrad = ctx.createLinearGradient(0, -size * 0.38, 0, size * 0.38);
  waspGrad.addColorStop(0, '#fdba74');
  waspGrad.addColorStop(0.45, '#ea580c');
  waspGrad.addColorStop(1, '#9a3412');
  ctx.fillStyle = waspGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.56, size * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.56, size * 0.38, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#1c1917';
  for (const offset of [-0.32, -0.04, 0.24]) {
    ctx.beginPath();
    ctx.ellipse(size * offset, 0, size * 0.11, size * 0.4, 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(124, 45, 18, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.56, size * 0.38, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(size * 0.12, -size * 0.16, size * 0.26, size * 0.1, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Swept-back antennae, always hunting.
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = Math.max(2, size * 0.05);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(size * 0.4, side * size * 0.12);
    ctx.quadraticCurveTo(size * 0.62, side * size * 0.34, size * 0.44, side * size * 0.46);
    ctx.stroke();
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
  ctx.arc(size * 0.43, -size * 0.1, size * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(size * 0.46, -size * 0.13, size * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // Bared little fangs under the scowl.
  ctx.fillStyle = '#fff7ed';
  for (const fx of [0.44, 0.54]) {
    ctx.beginPath();
    ctx.moveTo(size * fx, size * 0.16);
    ctx.lineTo(size * (fx + 0.05), size * 0.16);
    ctx.lineTo(size * (fx + 0.025), size * 0.26);
    ctx.closePath();
    ctx.fill();
  }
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
    const glow = ctx.createRadialGradient(x, y, 0, x, y, particle.size * 3);
    glow.addColorStop(0, particle.colour);
    glow.addColorStop(1, 'rgba(255,246,221,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, particle.size * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(x, y, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(x - particle.size * 0.3, y - particle.size * 0.3, particle.size * 0.35, 0, Math.PI * 2);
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
    ctx.strokeStyle = 'rgba(74,44,10,0.28)';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeText(floater.text, x, y + 2);
    ctx.strokeStyle = 'rgba(255,246,221,0.95)';
    ctx.lineWidth = 4;
    ctx.strokeText(floater.text, x, y);
    ctx.fillStyle = floater.colour;
    ctx.fillText(floater.text, x, y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawBackground(ctx, now = 0) {
  const gradient = ctx.createLinearGradient(0, 0, VIEW.width * 0.4, VIEW.height);
  gradient.addColorStop(0, '#fffbe8');
  gradient.addColorStop(0.55, '#fff3cf');
  gradient.addColorStop(1, '#ffe4a8');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Far honeycomb, two soft layers at different scales for depth.
  for (const [step, hexSize, alpha, drift] of [[150, 68, 0.05, 0], [98, 44, 0.08, 30]]) {
    ctx.fillStyle = `rgba(217, 119, 6, ${alpha})`;
    ctx.strokeStyle = `rgba(217, 119, 6, ${alpha + 0.03})`;
    ctx.lineWidth = 2;
    for (let row = 0; row < Math.ceil(VIEW.height / (step * 0.98)) + 1; row++) {
      for (let col = 0; col < Math.ceil(VIEW.width / step) + 1; col++) {
        const cx = col * step + (row % 2) * step * 0.5 + drift;
        const cy = row * step * 0.98 + 16;
        hexPath(ctx, cx, cy, hexSize);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
  // Distant flower hills along the bottom edge, pale silhouettes.
  ctx.fillStyle = 'rgba(190, 220, 130, 0.4)';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  ctx.quadraticCurveTo(240, VIEW.height - 92, 520, VIEW.height - 44);
  ctx.quadraticCurveTo(820, VIEW.height - 110, 1080, VIEW.height - 52);
  ctx.quadraticCurveTo(1200, VIEW.height - 80, VIEW.width, VIEW.height - 40);
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(163, 205, 105, 0.45)';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  ctx.quadraticCurveTo(360, VIEW.height - 58, 720, VIEW.height - 26);
  ctx.quadraticCurveTo(1020, VIEW.height - 66, VIEW.width, VIEW.height - 24);
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 26; i++) {
    const fx = (i * 173) % VIEW.width;
    const fy = VIEW.height - 18 - ((i * 67) % 52);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(236, 72, 153, 0.4)' : 'rgba(251, 191, 36, 0.5)';
    ctx.beginPath();
    ctx.arc(fx, fy, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(fx, fy, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Morning sun warming the top-left corner.
  const sun = ctx.createRadialGradient(90, 40, 10, 90, 40, 560);
  sun.addColorStop(0, 'rgba(255, 214, 120, 0.45)');
  sun.addColorStop(1, 'rgba(255, 214, 120, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Soft diagonal sun rays slanting across the meadow light.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const rayX = 120 + i * 300;
    const rayGrad = ctx.createLinearGradient(rayX, 0, rayX + 420, VIEW.height);
    rayGrad.addColorStop(0, 'rgba(255, 236, 170, 0.2)');
    rayGrad.addColorStop(1, 'rgba(255, 236, 170, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(rayX, 0);
    ctx.lineTo(rayX + 130, 0);
    ctx.lineTo(rayX + 560, VIEW.height);
    ctx.lineTo(rayX + 380, VIEW.height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Pollen motes drifting on the warm air.
  for (let i = 0; i < 42; i++) {
    const seedX = (i * 271) % VIEW.width;
    const seedY = (i * 389) % VIEW.height;
    const x = (seedX + now / 90 * (0.4 + (i % 5) * 0.16)) % VIEW.width;
    const y = seedY + Math.sin(now / 900 + i * 1.7) * 14;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(now / 700 + i * 2.3));
    ctx.fillStyle = i % 4 === 0
      ? `rgba(236, 72, 153, ${0.32 * twinkle})`
      : `rgba(217, 119, 6, ${0.4 * twinkle})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  // A whisper of vignette so the comb sits in warm light, not glare.
  const vignette = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
    VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.72,
  );
  vignette.addColorStop(0, 'rgba(180, 120, 30, 0)');
  vignette.addColorStop(1, 'rgba(180, 120, 30, 0.16)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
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
    if (i < earned) {
      const starGlow = ctx.createRadialGradient(x, cy, 1, x, cy, 23 * scale);
      starGlow.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
      starGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = starGlow;
      ctx.beginPath();
      ctx.arc(x, cy, 23 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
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
    const starGrad = ctx.createLinearGradient(0, cy - 15 * scale, 0, cy + 15 * scale);
    if (i < earned) {
      starGrad.addColorStop(0, '#fde68a');
      starGrad.addColorStop(0.55, PALETTE.honey);
      starGrad.addColorStop(1, '#d97706');
    } else {
      starGrad.addColorStop(0, '#f3ead2');
      starGrad.addColorStop(1, '#d8c9a4');
    }
    ctx.fillStyle = starGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(146, 90, 16, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawTitle(ctx, game, now) {
  drawBackground(ctx, now);
  ctx.textAlign = 'center';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(217, 119, 6, 0.35)';
  ctx.fillText('HEXCOMB', VIEW.width / 2 + 4, 134);
  const titleGrad = ctx.createLinearGradient(0, 44, 0, 132);
  titleGrad.addColorStop(0, '#7c4a12');
  titleGrad.addColorStop(0.55, PALETTE.ink);
  titleGrad.addColorStop(1, '#2e1a05');
  ctx.fillStyle = titleGrad;
  ctx.fillText('HEXCOMB', VIEW.width / 2, 128);
  // A honey drip hanging off the title's underline flourish.
  ctx.strokeStyle = PALETTE.honey;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(VIEW.width / 2 - 230, 140);
  ctx.quadraticCurveTo(VIEW.width / 2, 150, VIEW.width / 2 + 230, 140);
  ctx.stroke();
  ctx.fillStyle = PALETTE.honey;
  ctx.beginPath();
  ctx.ellipse(VIEW.width / 2 + 218, 148, 4, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('The Honey Route Home', VIEW.width / 2, 182);
  ctx.fillStyle = PALETTE.softInk;
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('You are the bee. Cross six honeycomb mazes, melt wax shortcuts,', VIEW.width / 2, 212);
  ctx.fillText('mind crumbling cells and honey currents, and reach the hive gate.', VIEW.width / 2, 240);
  drawBee(ctx, 238, 150, 54, Math.sin(now / 600) * 0.25, now);
  drawBee(ctx, 1046, 150, 44, Math.PI + Math.sin(now / 700) * 0.25, now);
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('Choose a comb — Q E A D Z C walk the six ways, Space melts wax', VIEW.width / 2, 292);
  ctx.fillText('Every run is timed and counted. Beat par for three stars.', VIEW.width / 2, 322);
  levelCardRects().forEach((rect, index) => {
    const level = LEVELS[index];
    ctx.save();
    ctx.shadowColor = 'rgba(146, 90, 16, 0.3)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 20);
    const cardGrad = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.height);
    if (index === game.levelIndex) {
      cardGrad.addColorStop(0, '#fff8dc');
      cardGrad.addColorStop(1, '#ffe9b0');
    } else {
      cardGrad.addColorStop(0, '#fffef8');
      cardGrad.addColorStop(1, '#fdf0cd');
    }
    ctx.fillStyle = cardGrad;
    ctx.fill();
    ctx.restore();
    roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 20);
    ctx.strokeStyle = index === game.levelIndex ? PALETTE.amber : 'rgba(146, 90, 16, 0.4)';
    ctx.lineWidth = index === game.levelIndex ? 4 : 2;
    ctx.stroke();
    roundRect(ctx, rect.x + 6, rect.y + 6, rect.width - 12, rect.height - 12, 15);
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    hexPath(ctx, rect.x + 52, rect.y + 56, 34);
    const badgeGrad = ctx.createLinearGradient(0, rect.y + 22, 0, rect.y + 90);
    badgeGrad.addColorStop(0, '#fde68a');
    badgeGrad.addColorStop(0.55, PALETTE.gold);
    badgeGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = badgeGrad;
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
    ctx.fillText(`${level.radius * 2 + 1} cells wide · ${level.meltCharges} melt`, rect.x + 102, rect.y + 70);
    const hazards = [
      level.wasps > 0 ? `${level.wasps} wasp${level.wasps === 1 ? '' : 's'}` : null,
      level.cracked > 0 ? `${level.cracked} cracked` : null,
      level.currents > 0 ? `${level.currents} currents` : null,
    ].filter(Boolean);
    ctx.fillText(hazards.length > 0 ? hazards.join(' · ') : 'a gentle start', rect.x + 102, rect.y + 90);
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
  // Honey confetti drifting behind the panel.
  for (let i = 0; i < 46; i++) {
    const cx = (i * 293) % VIEW.width;
    const cy = (i * 167) % VIEW.height;
    ctx.fillStyle = ['rgba(251,191,36,0.75)', 'rgba(236,72,153,0.6)', 'rgba(163,230,53,0.6)', 'rgba(255,246,221,0.8)'][i % 4];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(i * 1.3);
    ctx.fillRect(-5, -2, 10, 4);
    ctx.restore();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(46, 26, 5, 0.45)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, 390, 150, 500, 520, 28);
  const panelGrad = ctx.createLinearGradient(0, 150, 0, 670);
  panelGrad.addColorStop(0, '#fffef8');
  panelGrad.addColorStop(1, '#fdf0cd');
  ctx.fillStyle = panelGrad;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, 390, 150, 500, 520, 28);
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 4;
  ctx.stroke();
  roundRect(ctx, 400, 160, 480, 500, 22);
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.25)';
  ctx.lineWidth = 1.8;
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
    ['Nectar', `${info.nectar} / ${game.level.nectar}${info.bestCombo > 1 ? ` · best x${info.bestCombo}` : ''}`],
    ['Melt left', String(game.meltCharges)],
    ['Score', `${info.score.toLocaleString('en-US')}  (pace +${info.paceBonus})`],
  ];
  rows.forEach(([label, value], index) => {
    const y = 384 + index * 36;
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
    ctx.save();
    ctx.shadowColor = 'rgba(146, 90, 16, 0.35)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 16);
    const buttonGrad = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.height);
    if (rect.id === 'next' && !info.final) {
      buttonGrad.addColorStop(0, '#fbbf24');
      buttonGrad.addColorStop(1, '#d97706');
    } else {
      buttonGrad.addColorStop(0, '#fff8dc');
      buttonGrad.addColorStop(1, PALETTE.wax);
    }
    ctx.fillStyle = buttonGrad;
    ctx.fill();
    ctx.restore();
    roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 16);
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rect.x + 16, rect.y + 7);
    ctx.lineTo(rect.x + rect.width - 16, rect.y + 7);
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
  drawBackground(ctx, now);
  drawTopBar(ctx, game);
  const transform = boardTransform(game);
  ctx.save();
  ctx.shadowColor = 'rgba(146, 90, 16, 0.28)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  roundRect(ctx, BOARD_AREA.x, BOARD_AREA.y, BOARD_AREA.width, BOARD_AREA.height, 22);
  const boardGrad = ctx.createLinearGradient(0, BOARD_AREA.y, 0, BOARD_AREA.y + BOARD_AREA.height);
  boardGrad.addColorStop(0, 'rgba(255, 253, 244, 0.78)');
  boardGrad.addColorStop(1, 'rgba(255, 240, 200, 0.62)');
  ctx.fillStyle = boardGrad;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, BOARD_AREA.x, BOARD_AREA.y, BOARD_AREA.width, BOARD_AREA.height, 22);
  ctx.strokeStyle = 'rgba(146, 90, 16, 0.38)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  roundRect(ctx, BOARD_AREA.x + 7, BOARD_AREA.y + 7, BOARD_AREA.width - 14, BOARD_AREA.height - 14, 17);
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  drawRimDecoration(ctx, game, transform);
  drawCells(ctx, game, transform, now);
  drawPickupsAndCurrents(ctx, game, transform, now);
  drawWalls(ctx, game, transform);
  drawTrail(ctx, game, transform, now);
  drawCollapsedHoles(ctx, game, transform);
  drawSparkles(ctx, game, transform, now);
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
