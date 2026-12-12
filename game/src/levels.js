// The six combs of the route home. Each one is bigger, stickier and
// stingier with wax-melt charges than the one before, so the difficulty
// grows for a reason the player can feel: more comb, more hazards,
// fewer shortcuts to spend.

export const LEVELS = [
  {
    name: 'First Comb',
    radius: 4,
    seed: 1159,
    meltCharges: 3,
    sticky: 3,
    pollen: 3,
    wasps: 0,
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
    braid: 0.06,
    blurb: 'Sticky honey pools appear. Stepping in costs an extra step.',
  },
  {
    name: 'Amber Rows',
    radius: 5,
    seed: 1385,
    meltCharges: 2,
    sticky: 8,
    pollen: 4,
    wasps: 1,
    braid: 0.06,
    blurb: 'A wasp patrols these rows. A sting adds five seconds.',
  },
  {
    name: 'The Long Comb',
    radius: 6,
    seed: 6321,
    meltCharges: 2,
    sticky: 11,
    pollen: 4,
    wasps: 1,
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
    braid: 0.04,
    blurb: 'The great comb. The hive gate glows at the far rim.',
  },
];

/** Stars for a finished run: steps measured against the shortest route. */
export function starsForRun(steps, par) {
  if (steps <= Math.ceil(par * 1.2)) return 3;
  if (steps <= Math.ceil(par * 1.65)) return 2;
  return 1;
}
