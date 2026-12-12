// Seeded honeycomb maze generation: a spanning tree carved through the
// hex cells, a few extra loops braided in so routes can differ, wax
// walls left standing as meltable shortcuts, then sticky pools, pollen
// and wasp patrols scattered away from the start and the hive gate.
import { DIRS, addCell, cellId, combCells, hexDistance, neighborsOf } from './hex.js';

/** Small deterministic PRNG so every level seed always builds the same comb. */
export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function edgeId(a, b) {
  const first = cellId(a);
  const second = cellId(b);
  return first < second ? `${first}|${second}` : `${second}|${first}`;
}

export function isOpenBetween(comb, a, b) {
  return comb.openEdges.has(edgeId(a, b));
}

export function isWaxBetween(comb, a, b) {
  return comb.waxEdges.has(edgeId(a, b));
}

/** Breadth-first shortest route through open edges, or null when sealed. */
export function shortestPath(comb, from, to) {
  const cameFrom = new Map([[cellId(from), null]]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift();
    if (cellId(current) === cellId(to)) break;
    for (const { cell } of neighborsOf(current)) {
      if (!comb.cellSet.has(cellId(cell))) continue;
      if (cameFrom.has(cellId(cell))) continue;
      if (!isOpenBetween(comb, current, cell)) continue;
      cameFrom.set(cellId(cell), current);
      queue.push(cell);
    }
  }
  if (!cameFrom.has(cellId(to))) return null;
  const path = [];
  let cursor = to;
  while (cursor) {
    path.unshift(cursor);
    cursor = cameFrom.get(cellId(cursor));
  }
  return path;
}

function shuffled(list, random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Carve the maze: recursive-backtracker spanning tree over the comb. */
function carvePassages(cells, cellSet, start, random) {
  const openEdges = new Set();
  const visited = new Set([cellId(start)]);
  const stack = [start];
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = neighborsOf(current)
      .map(({ cell }) => cell)
      .filter((cell) => cellSet.has(cellId(cell)) && !visited.has(cellId(cell)));
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = options[Math.floor(random() * options.length)];
    openEdges.add(edgeId(current, next));
    visited.add(cellId(next));
    stack.push(next);
  }
  return openEdges;
}

function allInternalEdges(cells, cellSet) {
  const edges = [];
  for (const cell of cells) {
    for (const dir of DIRS) {
      const next = addCell(cell, dir);
      if (cellSet.has(cellId(next))) edges.push([cell, next]);
    }
  }
  const seen = new Set();
  return edges.filter(([a, b]) => {
    const id = edgeId(a, b);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** A patrol route for a wasp: a there-and-back walk along open edges. */
function waspPatrol(comb, random, length) {
  if (length === 0) return [];
  const candidates = comb.cells.filter(
    (cell) => hexDistance(cell, comb.start) > 3 && hexDistance(cell, comb.exit) > 2,
  );
  let cursor = candidates[Math.floor(random() * candidates.length)] || comb.cells[0];
  const route = [cursor];
  let previous = null;
  for (let step = 0; step < length; step++) {
    const options = neighborsOf(cursor)
      .map(({ cell }) => cell)
      .filter((cell) => comb.cellSet.has(cellId(cell)) && isOpenBetween(comb, cursor, cell))
      .filter((cell) => !previous || cellId(cell) !== cellId(previous));
    if (options.length === 0) break;
    previous = cursor;
    cursor = options[Math.floor(random() * options.length)];
    route.push(cursor);
  }
  return route;
}

/**
 * Par in counted steps: the cheapest route home where stepping into
 * sticky honey costs its extra step, so three stars stay reachable.
 */
function weightedPar(comb) {
  const sticky = new Set(comb.sticky.map(cellId));
  const dist = new Map([[cellId(comb.start), 0]]);
  const queue = [[0, comb.start]];
  while (queue.length > 0) {
    queue.sort((a, b) => a[0] - b[0]);
    const [cost, current] = queue.shift();
    if (cost > dist.get(cellId(current))) continue;
    for (const { cell } of neighborsOf(current)) {
      if (!comb.cellSet.has(cellId(cell)) || !isOpenBetween(comb, current, cell)) continue;
      const nextCost = cost + 1 + (sticky.has(cellId(cell)) ? 1 : 0);
      if (nextCost < (dist.get(cellId(cell)) ?? Infinity)) {
        dist.set(cellId(cell), nextCost);
        queue.push([nextCost, cell]);
      }
    }
  }
  return dist.get(cellId(comb.exit)) ?? 0;
}

export function generateComb(level) {
  const random = seededRandom(level.seed);
  const cells = combCells(level.radius);
  const cellSet = new Set(cells.map(cellId));
  const start = { q: -level.radius, r: 0 };
  const openEdges = carvePassages(cells, cellSet, start, random);
  const internal = allInternalEdges(cells, cellSet);
  const closed = shuffled(
    internal.filter(([a, b]) => !openEdges.has(edgeId(a, b))),
    random,
  );
  // Braid in a few loops so a wrong turn is a detour, not a dead stop.
  const braidCount = Math.floor(closed.length * level.braid);
  for (let i = 0; i < braidCount; i++) openEdges.add(edgeId(closed[i][0], closed[i][1]));
  // Some remaining walls are pale wax: solid until melted, then a shortcut.
  const waxEdges = new Set();
  const waxTarget = Math.max(6, Math.floor(cells.length / 9));
  for (let i = braidCount; i < closed.length && waxEdges.size < waxTarget; i++) {
    waxEdges.add(edgeId(closed[i][0], closed[i][1]));
  }
  // The hive gate sits on the eastern rim, at whichever rim cell the
  // carved passages make hardest to reach, so the route home winds.
  const probe = { cells, cellSet, start, openEdges, waxEdges };
  let exit = { q: level.radius, r: 0 };
  let bestDistance = -1;
  for (const cell of cells) {
    if (cell.q < level.radius) continue;
    const route = shortestPath(probe, start, cell);
    if (route && route.length > bestDistance) {
      bestDistance = route.length;
      exit = cell;
    }
  }
  const comb = { level, cells, cellSet, start, exit, openEdges, waxEdges, sticky: [], pollen: [], waspPath: [] };
  const route = shortestPath(comb, start, exit);
  const onRoute = new Set((route || []).map(cellId));
  const scatterPool = shuffled(
    cells.filter((cell) => cellId(cell) !== cellId(start) && cellId(cell) !== cellId(exit)),
    random,
  );
  const taken = new Set();
  const scatter = (count, preferRoute) => {
    const picked = [];
    const ordered = preferRoute
      ? [...scatterPool.filter((c) => onRoute.has(cellId(c))), ...scatterPool]
      : scatterPool;
    for (const cell of ordered) {
      if (picked.length >= count) break;
      if (taken.has(cellId(cell))) continue;
      if (hexDistance(cell, start) < 2) continue;
      taken.add(cellId(cell));
      picked.push(cell);
    }
    return picked;
  };
  comb.sticky = scatter(level.sticky, true);
  comb.pollen = scatter(level.pollen, true);
  comb.par = weightedPar(comb);
  comb.waspPath = level.wasps > 0 ? waspPatrol(comb, random, 7 + level.radius) : [];
  comb.secondWaspPath = level.wasps > 1 ? waspPatrol(comb, random, 6 + level.radius) : [];
  return comb;
}
