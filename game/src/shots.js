// Deterministic screenshot scenes behind ?shot=cover|title|deep|finish.
// Each scene plays the real rules forward: the bee walks the shortest
// route cell by cell through tryMove, with thinking time between steps,
// so the frame is exactly what a real run looks like at that moment.
import { directionBetween } from './hex.js';
import { shortestPath } from './maze.js';
import { SCREEN_TITLE, startLevel, tryMove, updateGame } from './game.js';

const STEP_DT = 1 / 30;

function walkRoute(game, fraction) {
  const route = shortestPath(game.comb, game.comb.start, game.comb.exit);
  const targetSteps = Math.max(1, Math.floor((route.length - 1) * fraction));
  game.invulnerable = 9999; // staging walk: wasps patrol, nobody gets stung
  for (let step = 0; step < targetSteps; step++) {
    const dir = directionBetween(game.bee, route[step + 1]);
    tryMove(game, dir);
    let guard = 0;
    while (game.anim && guard++ < 120) updateGame(game, STEP_DT);
    // A beat of thinking time between steps, so the clock reads honestly.
    for (let idle = 0; idle < 14; idle++) updateGame(game, STEP_DT);
  }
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
    game.message = 'The home comb: two wasps, sticky honey, one melt left.';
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
  // Cover: mid-route on Amber Rows, wasp on patrol, map half filled.
  startLevel(game, 2);
  walkRoute(game, 0.58);
  game.message = 'Follow the gold trail. The hive gate glows ahead.';
  game.messageT = 99;
}
