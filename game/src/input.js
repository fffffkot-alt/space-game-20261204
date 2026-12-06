// Keyboard and pointer input. Held keys steer; one-shot presses (start, pause, mute) are
// queued as bit flags and taken once by the loop, so a press between frames is never lost.
// A mouse click on the chart sets a course target the ship flies to on its own; a click on a
// world selects it and shows its story in the side panel.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas, toLogical) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let course = null; // {x, y} in logical chart coordinates, or null
  let click = null; // {x, y} logical, consumed once by the loop

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  window.addEventListener('blur', () => {
    left = right = up = down = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    click = point;
    course = point;
    actions |= ACTION_CONFIRM; // a click also starts the game from a title/end screen
  });

  return {
    /** -1 left, 1 right, 0 neither or both; thrust true while Up/W is held. */
    keys() {
      return {
        turn: (right ? 1 : 0) - (left ? 1 : 0),
        thrust: up,
        brake: down,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The course target the player clicked, or null; cleared when the ship arrives. */
    course() {
      return course;
    },
    clearCourse() {
      course = null;
    },
    /** The last click in logical coordinates, once, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** Logical field size, for the click-to-world hit test in main.js. */
    field() {
      return FIELD;
    },
  };
}
