// The six combs of the route home. Each one is bigger, stickier and
// stingier with wax-melt charges than the one before, so the difficulty
// grows for a reason the player can feel: more comb, more hazards,
// fewer shortcuts to spend. Cracked cells that crumble behind the bee
// arrive on the second comb, honey currents that carry her one cell
// on the third, and nectar drops worth combo points sweeten them all.

export const LEVELS = [
  {
    name: 'First Comb',
    radius: 4,
    seed: 1159,
    meltCharges: 3,
    sticky: 3,
    pollen: 3,
    wasps: 0,
    cracked: 0,
    currents: 0,
    nectar: 3,
    braid: 0.07,
    blurb: 'A small warm comb. Learn the six ways a bee can walk.',
  },
  {
    name: 'Clover Bend',
    radius: 5,
    seed: 3286,
    meltCharges: 3,
    sticky: 6,
    pollen: 3,
    wasps: 0,
    cracked: 4,
    currents: 0,
    nectar: 4,
    braid: 0.06,
    blurb: 'Cracked comb crumbles behind you. No way back.',
  },
  {
    name: 'Amber Rows',
    radius: 5,
    seed: 1385,
    meltCharges: 2,
    sticky: 8,
    pollen: 4,
    wasps: 1,
    cracked: 6,
    currents: 3,
    nectar: 5,
    braid: 0.06,
    blurb: 'A wasp patrols these rows, and honey currents carry you.',
  },
  {
    name: 'The Long Comb',
    radius: 6,
    seed: 6321,
    meltCharges: 2,
    sticky: 11,
    pollen: 4,
    wasps: 1,
    cracked: 8,
    currents: 4,
    nectar: 6,
    braid: 0.05,
    blurb: 'Wax walls hide the short way home. Spend melts wisely.',
  },
  {
    name: 'Sourwood Deep',
    radius: 6,
    seed: 2724,
    meltCharges: 1,
    sticky: 14,
    pollen: 5,
    wasps: 2,
    cracked: 10,
    currents: 5,
    nectar: 7,
    braid: 0.05,
    blurb: 'Two wasps, one melt charge, and honey everywhere.',
  },
  {
    name: 'The Home Comb',
    radius: 7,
    seed: 2996,
    meltCharges: 1,
    sticky: 18,
    pollen: 5,
    wasps: 2,
    cracked: 12,
    currents: 6,
    nectar: 8,
    braid: 0.04,
    blurb: 'The great comb: crumbling cells, currents, two wasps.',
  },
];

/** Stars for a finished run: steps measured against the shortest route. */
export function starsForRun(steps, par) {
  if (steps <= Math.ceil(par * 1.2)) return 3;
  if (steps <= Math.ceil(par * 1.65)) return 2;
  return 1;
}
