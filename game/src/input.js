// Keyboard and mouse input. The six hex directions sit on the Q E A D
// Z C cluster (each letter where that direction points), with W/S and
// the arrows as aliases for the diagonals players reach for first.
import { VIEW } from './hud.js';

const DIRECTION_BUTTONS = {
  KeyD: 0, ArrowRight: 0, // east
  KeyE: 1, KeyW: 1, ArrowUp: 1, // north-east
  KeyQ: 2, // north-west
  KeyA: 3, ArrowLeft: 3, // west
  KeyZ: 4, KeyS: 4, ArrowDown: 4, // south-west
  KeyC: 5, // south-east
};

export function attachInput(canvas, handlers) {
  globalThis.addEventListener('keydown', (event) => {
    const dir = DIRECTION_BUTTONS[event.code];
    if (dir !== undefined) {
      event.preventDefault();
      handlers.onDirection(dir);
      return;
    }
    switch (event.code) {
      case 'Space':
        event.preventDefault();
        handlers.onMelt();
        break;
      case 'KeyR':
        handlers.onRestart();
        break;
      case 'KeyP':
        handlers.onPause();
        break;
      case 'KeyM':
        handlers.onMute();
        break;
      case 'Enter':
        handlers.onConfirm();
        break;
      case 'Escape':
        handlers.onMenu();
        break;
      default:
        break;
    }
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * VIEW.width;
    const y = ((event.clientY - rect.top) / rect.height) * VIEW.height;
    handlers.onClick(x, y);
  });
}
