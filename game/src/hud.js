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
  ctx.save();
  ctx.shadowColor = 'rgba(146, 90, 16, 0.3)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 3;
  roundRect(ctx, x, 14, width, 52, 14);
  const pillGrad = ctx.createLinearGradient(0, 14, 0, 66);
  pillGrad.addColorStop(0, '#fffef8');
  pillGrad.addColorStop(1, '#fdf0cd');
  ctx.fillStyle = pillGrad;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, 14, width, 52, 14);
  ctx.strokeStyle = 'rgba(146, 90, 16, 0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 14, 20);
  ctx.lineTo(x + width - 14, 20);
  ctx.stroke();
  // Glossy accent bead in a wax ring.
  ctx.strokeStyle = 'rgba(146, 90, 16, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 18, 40, 9, 0, Math.PI * 2);
  ctx.stroke();
  const beadGrad = ctx.createRadialGradient(x + 15, 36, 1, x + 18, 40, 8);
  beadGrad.addColorStop(0, '#ffffff');
  beadGrad.addColorStop(0.35, accent);
  beadGrad.addColorStop(1, accent);
  ctx.fillStyle = beadGrad;
  ctx.beginPath();
  ctx.arc(x + 18, 40, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x + 15.5, 37, 2, 0, Math.PI * 2);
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
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(217, 119, 6, 0.35)';
  ctx.fillText('HEXCOMB', 24, 45);
  const titleGrad = ctx.createLinearGradient(0, 12, 0, 44);
  titleGrad.addColorStop(0, '#7c4a12');
  titleGrad.addColorStop(1, '#2e1a05');
  ctx.fillStyle = titleGrad;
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
  ctx.save();
  ctx.shadowColor = 'rgba(146, 90, 16, 0.26)';
  ctx.shadowBlur = 13;
  ctx.shadowOffsetY = 4;
  roundRect(ctx, x, y, width, height, 18);
  const panelGrad = ctx.createLinearGradient(0, y, 0, y + height);
  panelGrad.addColorStop(0, 'rgba(255, 254, 248, 0.96)');
  panelGrad.addColorStop(1, 'rgba(253, 240, 205, 0.94)');
  ctx.fillStyle = panelGrad;
  ctx.fill();
  ctx.restore();
  // Paper grain: faint fibres and specks clipped inside the panel.
  ctx.save();
  roundRect(ctx, x, y, width, height, 18);
  ctx.clip();
  for (let i = 0; i < 70; i++) {
    const gx = x + ((i * 137) % width);
    const gy = y + ((i * 89) % height);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(217,119,6,0.1)' : 'rgba(146,90,16,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 7 + (i % 4) * 3, gy + ((i % 5) - 2));
    ctx.stroke();
  }
  const sheen = ctx.createLinearGradient(x, y, x + width, y + height);
  sheen.addColorStop(0, 'rgba(255,255,255,0.35)');
  sheen.addColorStop(0.4, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, width, height);
  ctx.restore();
  roundRect(ctx, x, y, width, height, 18);
  ctx.strokeStyle = 'rgba(146, 90, 16, 0.42)';
  ctx.lineWidth = 2;
  ctx.stroke();
  roundRect(ctx, x + 5, y + 5, width - 10, height - 10, 14);
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.2)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Title with a honey underline tick.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(title, x + 18, y + 30);
  const titleWidth = ctx.measureText(title).width;
  ctx.strokeStyle = PALETTE.honey;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 37);
  ctx.lineTo(x + 18 + Math.min(titleWidth, 120), y + 37);
  ctx.stroke();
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
    const cellGrad = ctx.createLinearGradient(0, centreY + point.y - size, 0, centreY + point.y + size);
    if (id === cellId(game.comb.exit)) {
      cellGrad.addColorStop(0, '#fde68a');
      cellGrad.addColorStop(1, PALETTE.amber);
    } else if (game.collapsed.has(id)) {
      cellGrad.addColorStop(0, '#7c4a12');
      cellGrad.addColorStop(1, '#3f2708');
    } else if (game.explored.has(id)) {
      cellGrad.addColorStop(0, '#fde68a');
      cellGrad.addColorStop(0.6, PALETTE.gold);
      cellGrad.addColorStop(1, '#d97706');
    } else {
      cellGrad.addColorStop(0, '#fdf0cd');
      cellGrad.addColorStop(1, '#ecd9a8');
    }
    ctx.fillStyle = cellGrad;
    ctx.fill();
    if (game.explored.has(id) && id !== cellId(game.comb.exit)) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(centreX + point.x - size * 0.25, centreY + point.y - size * 0.3, Math.max(1, size * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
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
  const beeX = centreX + beePoint.x;
  const beeY = centreY + beePoint.y;
  const beeR = Math.max(6, size * 0.55);
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(beeX, beeY, beeR * 1.25 * ringPulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(beeX - beeR * 0.2, beeY + side * beeR * 0.55, beeR * 0.55, beeR * 0.28, side * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const beeGrad = ctx.createLinearGradient(0, beeY - beeR, 0, beeY + beeR);
  beeGrad.addColorStop(0, '#fef08a');
  beeGrad.addColorStop(1, '#eab308');
  ctx.fillStyle = beeGrad;
  ctx.beginPath();
  ctx.ellipse(beeX, beeY, beeR * 0.95, beeR * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  for (const offset of [-0.35, 0.05]) {
    ctx.beginPath();
    ctx.ellipse(beeX + offset * beeR, beeY, beeR * 0.18, beeR * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(beeX + beeR * 0.45, beeY - beeR * 0.2, beeR * 0.16, 0, Math.PI * 2);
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
  ctx.save();
  ctx.shadowColor = 'rgba(146, 90, 16, 0.35)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.arc(centreX, centreY, 29, 0, Math.PI * 2);
  const compassGrad = ctx.createRadialGradient(centreX - 10, centreY - 12, 2, centreX, centreY, 30);
  compassGrad.addColorStop(0, '#fffbeb');
  compassGrad.addColorStop(0.7, PALETTE.wax);
  compassGrad.addColorStop(1, '#f3d98b');
  ctx.fillStyle = compassGrad;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(centreX, centreY, 29, 0, Math.PI * 2);
  ctx.stroke();
  // Six tick marks for the six hex ways home.
  ctx.strokeStyle = 'rgba(146, 90, 16, 0.65)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const tickAngle = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(centreX + Math.cos(tickAngle) * 23, centreY + Math.sin(tickAngle) * 23);
    ctx.lineTo(centreX + Math.cos(tickAngle) * 27, centreY + Math.sin(tickAngle) * 27);
    ctx.stroke();
  }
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
  const arrowGrad = ctx.createLinearGradient(-8, 0, 26, 0);
  arrowGrad.addColorStop(0, '#b45309');
  arrowGrad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = arrowGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(centreX, centreY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(centreX - 1.2, centreY - 1.2, 1.4, 0, Math.PI * 2);
  ctx.fill();
  const away = hexDistance(game.bee, game.comb.exit);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(away === 0 ? 'You are home!' : `${away} cell${away === 1 ? '' : 's'} away`, x + 116, centreY - 2);
  ctx.fillStyle = PALETTE.softInk;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('follow the glowing gate', x + 116, centreY + 22);
}

function legendRow(ctx, x, y, drawIcon, label) {
  // Each icon sits in a little wax medallion so the legend scans fast.
  const medallion = ctx.createRadialGradient(x + 10, y - 5, 1, x + 14, y, 17);
  medallion.addColorStop(0, '#fffbeb');
  medallion.addColorStop(1, '#fde9b8');
  ctx.fillStyle = medallion;
  ctx.beginPath();
  ctx.arc(x + 14, y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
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
      ctx.fillStyle = 'rgba(254, 226, 226, 0.95)';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx - 2, cy + side * 8, 9, 4, side * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      const waspGrad = ctx.createLinearGradient(0, cy - 9, 0, cy + 9);
      waspGrad.addColorStop(0, '#fdba74');
      waspGrad.addColorStop(1, '#c2410c');
      ctx.fillStyle = waspGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 13, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      for (const offset of [-7, -1, 5]) ctx.fillRect(cx + offset, cy - 8, 3.4, 16);
      ctx.beginPath();
      ctx.moveTo(cx - 11, cy);
      ctx.lineTo(cx - 15, cy + 2.5);
      ctx.lineTo(cx - 15, cy - 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.arc(cx + 9, cy - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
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
  const width = ctx.measureText(game.message).width + 58;
  const x = BOARD_AREA.x + (BOARD_AREA.width - width) / 2;
  const y = BOARD_AREA.y + BOARD_AREA.height - 52;
  ctx.save();
  ctx.shadowColor = 'rgba(46, 26, 5, 0.4)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  roundRect(ctx, x, y, width, 40, 20);
  const messageGrad = ctx.createLinearGradient(0, y, 0, y + 40);
  messageGrad.addColorStop(0, 'rgba(124, 74, 18, 0.94)');
  messageGrad.addColorStop(1, 'rgba(58, 36, 8, 0.94)');
  ctx.fillStyle = messageGrad;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, width, 40, 20);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(x + 18, y + 20, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6dd';
  ctx.textAlign = 'center';
  ctx.fillText(game.message, x + width / 2 + 9, y + 26);
  ctx.textAlign = 'left';
}
