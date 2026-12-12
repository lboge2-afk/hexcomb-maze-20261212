// Axial hex geometry for a pointy-top honeycomb board.
// Cells are { q, r }; the third cube coordinate is s = -q - r.

export const DIRS = [
  { q: 1, r: 0, name: 'east' },
  { q: 1, r: -1, name: 'north-east' },
  { q: 0, r: -1, name: 'north-west' },
  { q: -1, r: 0, name: 'west' },
  { q: -1, r: 1, name: 'south-west' },
  { q: 0, r: 1, name: 'south-east' },
];

export function cellId(cell) {
  return `${cell.q},${cell.r}`;
}

export function parseCellId(id) {
  const [q, r] = id.split(',').map(Number);
  return { q, r };
}

export function addCell(cell, dir) {
  return { q: cell.q + dir.q, r: cell.r + dir.r };
}

export function hexDistance(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

export function neighborsOf(cell) {
  return DIRS.map((dir, index) => ({ cell: addCell(cell, dir), dirIndex: index }));
}

/** Every cell of a hexagon-shaped comb of the given radius, centre first. */
export function combCells(radius) {
  const cells = [];
  for (let q = -radius; q <= radius; q++) {
    const rMin = Math.max(-radius, -q - radius);
    const rMax = Math.min(radius, -q + radius);
    for (let r = rMin; r <= rMax; r++) cells.push({ q, r });
  }
  return cells;
}

/** Pixel centre of a cell for pointy-top hexes of the given size. */
export function cellToPixel(cell, size) {
  return {
    x: size * Math.sqrt(3) * (cell.q + cell.r / 2),
    y: size * 1.5 * cell.r,
  };
}

/** The six corner points of a pointy-top hex centred at (cx, cy). */
export function hexCorners(cx, cy, size) {
  const corners = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    corners.push({ x: cx + size * Math.cos(angle), y: cy + size * Math.sin(angle) });
  }
  return corners;
}

/** Nearest cell to a pixel point (inverse of cellToPixel, cube-rounded). */
export function pixelToCell(x, y, size) {
  const q = ((Math.sqrt(3) / 3) * x - y / 3) / size;
  const r = ((2 / 3) * y) / size;
  return cubeRound(q, r);
}

function cubeRound(q, r) {
  const s = -q - r;
  let rq = Math.round(q);
  let rr = Math.round(r);
  const rs = Math.round(s);
  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return { q: rq, r: rr };
}

/** Direction index from one cell to an adjacent cell, or -1 when not adjacent. */
export function directionBetween(from, to) {
  const dq = to.q - from.q;
  const dr = to.r - from.r;
  return DIRS.findIndex((dir) => dir.q === dq && dir.r === dr);
}
