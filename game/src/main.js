// Entry point: wires the canvas, the game state, input and sound
// together, and runs the frame loop. Screenshot scenes (?shot=...)
// stage a deterministic frame and hold it still for the camera.
import { pixelToCell } from './hex.js';
import { LEVELS } from './levels.js';
import {
  SCREEN_COMPLETE,
  SCREEN_PAUSED,
  SCREEN_PLAYING,
  SCREEN_TITLE,
  createGame,
  directionToCell,
  formatTime,
  startLevel,
  tryMelt,
  tryMove,
  updateGame,
} from './game.js';
import { boardTransform, completeButtonRects, drawGame, levelCardRects } from './render.js';
import { VIEW } from './hud.js';
import { attachInput } from './input.js';
import { isMuted, playSound, setMuted, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const game = createGame();
const shotName = new URLSearchParams(globalThis.location.search).get('shot');
if (shotName) stageShot(game, shotName);

function announce() {
  if (game.screen === SCREEN_TITLE) {
    status.textContent = 'Hexcomb title screen. Choose one of six honeycomb mazes.';
  } else if (game.screen === SCREEN_COMPLETE && game.completeInfo) {
    status.textContent = `Comb complete in ${formatTime(game.completeInfo.timeMs)} with ${game.completeInfo.steps} steps.`;
  } else {
    status.textContent = `${game.level.name}. ${game.steps} steps, time ${formatTime(game.timeMs)}, ${game.meltCharges} melt charges.`;
  }
}

function nextLevel() {
  const next = game.levelIndex + 1;
  startLevel(game, next < LEVELS.length ? next : 0);
}

const handlers = {
  onDirection(dir) {
    unlockAudio();
    if (game.screen === SCREEN_TITLE) {
      if (dir === 0) game.levelIndex = Math.min(LEVELS.length - 1, game.levelIndex + 1);
      if (dir === 3) game.levelIndex = Math.max(0, game.levelIndex - 1);
      return;
    }
    if (game.screen === SCREEN_PLAYING) tryMove(game, dir);
  },
  onMelt() {
    unlockAudio();
    if (game.screen === SCREEN_PLAYING) tryMelt(game);
  },
  onRestart() {
    unlockAudio();
    if (game.screen !== SCREEN_TITLE) startLevel(game, game.levelIndex);
  },
  onPause() {
    if (game.screen === SCREEN_PLAYING) game.screen = SCREEN_PAUSED;
    else if (game.screen === SCREEN_PAUSED) game.screen = SCREEN_PLAYING;
  },
  onMute() {
    setMuted(!isMuted());
    game.muted = isMuted();
    game.message = game.muted ? 'Sound off.' : 'Sound on.';
    game.messageT = 1.6;
  },
  onConfirm() {
    unlockAudio();
    if (game.screen === SCREEN_TITLE) startLevel(game, game.levelIndex);
    else if (game.screen === SCREEN_COMPLETE) nextLevel();
    else if (game.screen === SCREEN_PAUSED) game.screen = SCREEN_PLAYING;
  },
  onMenu() {
    game.screen = SCREEN_TITLE;
  },
  onClick(x, y) {
    unlockAudio();
    if (game.screen === SCREEN_TITLE) {
      const index = levelCardRects().findIndex(
        (rect) => x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height,
      );
      if (index >= 0) {
        playSound('select');
        startLevel(game, index);
      }
      return;
    }
    if (game.screen === SCREEN_COMPLETE) {
      const button = completeButtonRects().find(
        (rect) => x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height,
      );
      if (!button) return;
      playSound('select');
      if (button.id === 'next') nextLevel();
      else if (button.id === 'replay') startLevel(game, game.levelIndex);
      else game.screen = SCREEN_TITLE;
      return;
    }
    if (game.screen === SCREEN_PAUSED) {
      game.screen = SCREEN_PLAYING;
      return;
    }
    if (game.screen !== SCREEN_PLAYING) return;
    const transform = boardTransform(game);
    const cell = pixelToCell(x - transform.centreX, y - transform.centreY, transform.size);
    const dir = directionToCell(game, cell);
    if (dir < 0) return;
    // Clicking through a wax wall melts it; clicking an open neighbour walks.
    if (tryMove(game, dir) === 'wax') tryMelt(game, dir);
  },
};

attachInput(canvas, handlers);
announce();

let lastTime = performance.now();
let announceTimer = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!game.shotMode) {
    updateGame(game, dt);
    for (const event of game.events.splice(0)) playSound(event);
    announceTimer += dt;
    if (announceTimer > 1) {
      announceTimer = 0;
      announce();
    }
  }
  drawGame(ctx, game, game.shotMode ? 1200 : now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
