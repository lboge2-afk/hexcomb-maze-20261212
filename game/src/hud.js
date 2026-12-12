// Heads-up display: the top stat bar and the right sidebar with the
// filling comb map, the hive compass and the legend. Everything the
// player needs to read at a glance lives here, in honey colours.
import { cellId, cellToPixel, hexCorners, hexDistance } from './hex.js';
import { currentScore, formatTime } from './game.js';

export const VIEW = { width: 1280, height: 800 };
export const BOARD_AREA = { x: 18, y: 88, width: 864, height: 694 };
export const SIDEBAR = { x: 898, y: 88, width: 364, height: 694 };

export const PALETTE = {
  cream: '#fff6dd',
  paper: '#fffdf4',
  ink: '#4a2c0a',
  softInk: '#8a5a1d',
  honey: '#f59e0b',
  gold: '#fbbf24',
  amber: '#d97706',
  wax: '#fde9b8',
  wall: '#7c4a12',
  sticky: '#ea7c28',
  pollen: '#ec4899',
  nectar: '#f97316',
  wasp: '#dc2626',
  leaf: '#65a30d',
};

export function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function statPill(ctx, x, label, value, accent) {
  const width = 106;
  roundRect(ctx, x, 14, width, 52, 14);
  ctx.fillStyle = PALETTE.paper;
  ctx.fill();
  ctx.strokeStyle = 'rgba(146, 90, 16, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(x + 18, 40, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.softInk;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(label, x + 32, 33);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(value, x + 32, 58);
  return x + width + 8;
}

export function drawTopBar(ctx, game) {
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('HEXCOMB', 22, 42);
  ctx.fillStyle = PALETTE.softInk;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('The Honey Route Home', 24, 64);
  let x = 252;
  x = statPill(ctx, x, 'LEVEL', `${game.levelIndex + 1} / 6`, PALETTE.honey);
  x = statPill(ctx, x, 'TIME', formatTime(game.timeMs), PALETTE.amber);
  x = statPill(ctx, x, 'STEPS', String(game.steps), PALETTE.leaf);
  x = statPill(ctx, x, 'PAR', String(game.comb.par), PALETTE.softInk);
  x = statPill(ctx, x, 'MELT', '●'.repeat(game.meltCharges) + '○'.repeat(Math.max(0, game.level.meltCharges - game.meltCharges)), PALETTE.gold);
  x = statPill(ctx, x, 'POLLEN', `${game.pollenCollected} / ${game.level.pollen}`, PALETTE.pollen);
  const combo = game.comboCount > 1 && game.comboTimer > 0 ? ` x${game.comboCount}` : '';
  x = statPill(ctx, x, 'NECTAR', `${game.nectarCollected} / ${game.level.nectar}${combo}`, PALETTE.nectar);
  statPill(ctx, x, 'SCORE', currentScore(game).toLocaleString('en-US'), PALETTE.honey);
}

function panel(ctx, x, y, width, height, title) {
  roundRect(ctx, x, y, width, height, 18);
  ctx.fillStyle = 'rgba(255, 253, 244, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(146, 90, 16, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(title, x + 18, y + 30);
}

/** The inset map: explored cells fill with gold as the bee walks. */
function drawCombMap(ctx, game, x, y, width, height, now) {
  panel(ctx, x, y, width, height, 'COMB MAP — fills gold');
  const radius = game.level.radius;
  const size = Math.min((width - 36) / (Math.sqrt(3) * (2 * radius + 1)), (height - 64) / (1.5 * (2 * radius) + 2));
  const centreX = x + width / 2;
  const centreY = y + 44 + (height - 54) / 2;
  for (const cell of game.comb.cells) {
    const point = cellToPixel(cell, size);
    const corners = hexCorners(centreX + point.x, centreY + point.y, size * 0.92);
    ctx.beginPath();
    corners.forEach((corner, index) => {
      if (index === 0) ctx.moveTo(corner.x, corner.y);
      else ctx.lineTo(corner.x, corner.y);
    });
    ctx.closePath();
    const id = cellId(cell);
    if (id === cellId(game.comb.exit)) ctx.fillStyle = PALETTE.honey;
    else if (game.collapsed.has(id)) ctx.fillStyle = '#5b3a0e';
    else if (game.explored.has(id)) ctx.fillStyle = PALETTE.gold;
    else ctx.fillStyle = '#f3e2b3';
    ctx.fill();
    ctx.strokeStyle = 'rgba(124, 74, 18, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // The exit on the map is a proper hive marker, not one orange cell:
  // a white halo, a pulsing amber ring, stacked hive arcs, a doorway
  // and a HIVE tag, so home reads at a glance however small the map is.
  const exitPoint = cellToPixel(game.comb.exit, size);
  const exitX = centreX + exitPoint.x;
  const exitY = centreY + exitPoint.y;
  const markerR = Math.max(11, size * 0.95);
  const ringPulse = 1 + Math.sin(now / 240) * 0.12;
  ctx.beginPath();
  ctx.arc(exitX, exitY, markerR * 1.28 * ringPulse, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(exitX, exitY, markerR, 0, Math.PI * 2);
  ctx.fillStyle = '#fff6dd';
  ctx.fill();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#b45309';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(exitX, exitY + markerR * 0.42 - i * markerR * 0.34,
      markerR * (0.66 - i * 0.15), markerR * 0.27, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.ellipse(exitX, exitY + markerR * 0.44, markerR * 0.22, markerR * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '900 11px system-ui, sans-serif';
  const tagWidth = ctx.measureText('HIVE').width + 14;
  const tagX = Math.min(Math.max(exitX - tagWidth / 2, x + 8), x + width - tagWidth - 8);
  const tagY = Math.max(exitY - markerR - 24, y + 38);
  roundRect(ctx, tagX, tagY, tagWidth, 18, 8);
  ctx.fillStyle = PALETTE.honey;
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fff6dd';
  ctx.textAlign = 'center';
  ctx.fillText('HIVE', tagX + tagWidth / 2, tagY + 13);
  ctx.textAlign = 'left';
  const beePoint = cellToPixel(game.bee, size);
  ctx.beginPath();
  ctx.arc(centreX + beePoint.x, centreY + beePoint.y, Math.max(4, size * 0.42), 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.ink;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(centreX + beePoint.x, centreY + beePoint.y, Math.max(2, size * 0.2), 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  const exploredShare = Math.round((game.explored.size / game.comb.cells.length) * 100);
  ctx.fillStyle = PALETTE.softInk;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${exploredShare}% explored`, x + width - 16, y + 30);
  ctx.textAlign = 'left';
}

/** Compass arrow pointing at the hive gate, with the straight-line gap. */
function drawCompass(ctx, game, x, y, width, height, now) {
  panel(ctx, x, y, width, height, 'HIVE GATE');
  const dq = game.comb.exit.q - game.bee.q;
  const dr = game.comb.exit.r - game.bee.r;
  const angle = Math.atan2(1.5 * dr, Math.sqrt(3) * (dq + dr / 2));
  const centreX = x + 62;
  const centreY = y + height / 2 + 18;
  ctx.beginPath();
  ctx.arc(centreX, centreY, 29, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.wax;
  ctx.fill();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 3;
  ctx.stroke();
  const pulse = 1 + Math.sin(now / 280) * 0.08;
  ctx.save();
  ctx.translate(centreX, centreY);
  ctx.rotate(angle);
  ctx.scale(pulse, pulse);
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fillStyle = PALETTE.amber;
  ctx.fill();
  ctx.restore();
  const away = hexDistance(game.bee, game.comb.exit);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(away === 0 ? 'You are home!' : `${away} cell${away === 1 ? '' : 's'} away`, x + 116, centreY - 2);
  ctx.fillStyle = PALETTE.softInk;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('follow the glowing gate', x + 116, centreY + 22);
}

function legendRow(ctx, x, y, drawIcon, label) {
  drawIcon(x + 14, y);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 40, y + 5);
}

function drawLegend(ctx, game, x, y, width, height) {
  panel(ctx, x, y, width, height, 'ON THE COMB');
  const rows = [
    [(cx, cy) => {
      ctx.strokeStyle = '#e8b64c';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy);
      ctx.lineTo(cx + 12, cy);
      ctx.stroke();
      ctx.fillStyle = '#e8b64c';
      ctx.beginPath();
      ctx.arc(cx + 4, cy + 8, 4, 0, Math.PI * 2);
      ctx.fill();
    }, 'wax wall — melt it with Space'],
    [(cx, cy) => {
      ctx.fillStyle = PALETTE.sticky;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 14, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(cx - 4, cy - 3, 5, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }, 'sticky honey — costs an extra step'],
    [(cx, cy) => {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.fillStyle = PALETTE.pollen;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    }, 'pollen — reveals the map around you'],
    [(cx, cy) => {
      ctx.fillStyle = PALETTE.nectar;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 11);
      ctx.bezierCurveTo(cx + 8, cy - 2, cx + 9, cy + 3, cx + 6, cy + 7);
      ctx.bezierCurveTo(cx + 3, cy + 11, cx - 3, cy + 11, cx - 6, cy + 7);
      ctx.bezierCurveTo(cx - 9, cy + 3, cx - 8, cy - 2, cx, cy - 11);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(cx - 3, cy + 3, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }, 'nectar — chain drops for combo points'],
    [(cx, cy) => {
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 11, cy - 8);
      ctx.lineTo(cx - 3, cy - 1);
      ctx.lineTo(cx - 8, cy + 6);
      ctx.moveTo(cx - 3, cy - 1);
      ctx.lineTo(cx + 5, cy - 4);
      ctx.lineTo(cx + 11, cy + 3);
      ctx.moveTo(cx - 3, cy - 1);
      ctx.lineTo(cx + 2, cy + 9);
      ctx.stroke();
    }, 'cracked comb — crumbles behind you'],
    [(cx, cy) => {
      ctx.strokeStyle = PALETTE.amber;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy);
      ctx.lineTo(cx + 8, cy);
      ctx.stroke();
      ctx.fillStyle = PALETTE.amber;
      ctx.beginPath();
      ctx.moveTo(cx + 14, cy);
      ctx.lineTo(cx + 4, cy - 6);
      ctx.lineTo(cx + 4, cy + 6);
      ctx.closePath();
      ctx.fill();
    }, 'honey current — carries you one cell'],
    [(cx, cy) => {
      ctx.fillStyle = PALETTE.wasp;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 13, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.fillRect(cx - 3, cy - 9, 5, 18);
    }, 'wasp — a sting adds 5 seconds'],
  ];
  rows.forEach(([icon, label], index) => legendRow(ctx, x + 14, y + 52 + index * 27, icon, label));
}

function drawControls(ctx, x, y, width, height) {
  panel(ctx, x, y, width, height, 'CONTROLS');
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 14px system-ui, sans-serif';
  const lines = [
    'Q E A D Z C  walk the six ways',
    'Arrows walk too · click a neighbour',
    'Space  melt the wax wall you face',
    'R restart · P pause · M mute',
  ];
  lines.forEach((line, index) => ctx.fillText(line, x + 18, y + 48 + index * 21));
}

export function drawSidebar(ctx, game, now) {
  const { x, width } = SIDEBAR;
  drawCombMap(ctx, game, x, 88, width, 232, now);
  drawCompass(ctx, game, x, 328, width, 92, now);
  drawLegend(ctx, game, x, 428, width, 232);
  drawControls(ctx, x, 668, width, 114);
}

export function drawMessage(ctx, game) {
  if (!game.message || game.messageT <= 0) return;
  ctx.font = '700 17px system-ui, sans-serif';
  const width = ctx.measureText(game.message).width + 36;
  const x = BOARD_AREA.x + (BOARD_AREA.width - width) / 2;
  const y = BOARD_AREA.y + BOARD_AREA.height - 52;
  roundRect(ctx, x, y, width, 40, 20);
  ctx.fillStyle = 'rgba(74, 44, 10, 0.88)';
  ctx.fill();
  ctx.fillStyle = '#fff6dd';
  ctx.textAlign = 'center';
  ctx.fillText(game.message, x + width / 2, y + 26);
  ctx.textAlign = 'left';
}
