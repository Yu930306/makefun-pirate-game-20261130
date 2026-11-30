// Keyboard + mouse input. Each frame the game reads one snapshot:
// held steering (-1 left, 0, +1 right) plus edge-triggered actions
// (fire, raise/lower sail, crew orders, pause, confirm, restart, mute,
// dig/sell). The mouse steers the cannon aim; a click fires a broadside.

export const ACTION_CONFIRM = 1 << 0;
export const ACTION_PAUSE = 1 << 1;
export const ACTION_FIRE = 1 << 2;
export const ACTION_SAIL_UP = 1 << 3;
export const ACTION_SAIL_DOWN = 1 << 4;
export const ACTION_CREW_SAILS = 1 << 5;
export const ACTION_CREW_BALANCED = 1 << 6;
export const ACTION_CREW_GUNS = 1 << 7;
export const ACTION_RESTART = 1 << 8;
export const ACTION_MUTE = 1 << 9;
export const ACTION_DIG = 1 << 10;

const KEY_ACTIONS = {
  Space: ACTION_FIRE,
  ArrowUp: ACTION_SAIL_UP,
  KeyW: ACTION_SAIL_UP,
  ArrowDown: ACTION_SAIL_DOWN,
  KeyS: ACTION_SAIL_DOWN,
  Digit1: ACTION_CREW_SAILS,
  Digit2: ACTION_CREW_BALANCED,
  Digit3: ACTION_CREW_GUNS,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  Enter: ACTION_CONFIRM,
  KeyR: ACTION_RESTART,
  KeyM: ACTION_MUTE,
  KeyE: ACTION_DIG,
};

export function createInput(canvas) {
  const held = new Set();
  const mouse = { x: 0, y: 0, seen: false };
  let queued = 0;

  function onKeyDown(event) {
    if (event.repeat) {
      // Holding Space should not machine-gun broadsides; the reload gates it.
      if (event.code === 'Space') event.preventDefault();
      return;
    }
    held.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action !== undefined) {
      queued |= action;
      event.preventDefault();
    }
    // Space also confirms on the title / game-over screens.
    if (event.code === 'Space') queued |= ACTION_CONFIRM;
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    mouse.seen = true;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    queued |= ACTION_FIRE;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('blur', () => held.clear());

  return {
    mouse,
    /** -1 (port) / 0 / +1 (starboard) from held steering keys. */
    turn() {
      const left = held.has('ArrowLeft') || held.has('KeyA');
      const right = held.has('ArrowRight') || held.has('KeyD');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** Edge-triggered actions since the last call; clears the queue. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
  };
}

/** A fabricated input snapshot for scripted scenes (screenshots, tests). */
export function blankSnapshot() {
  return {
    turn: 0, fire: false, sailUp: false, sailDown: false,
    crew: null, dig: false, pause: false, confirm: false, restart: false, mute: false,
    mouse: { x: 0, y: 0, seen: false },
  };
}

/** Turn a live input object + its action bits into one snapshot. */
export function readSnapshot(input) {
  const actions = input.takeActions();
  return {
    turn: input.turn(),
    fire: Boolean(actions & ACTION_FIRE),
    sailUp: Boolean(actions & ACTION_SAIL_UP),
    sailDown: Boolean(actions & ACTION_SAIL_DOWN),
    crew: (actions & ACTION_CREW_SAILS) ? 'sails'
      : (actions & ACTION_CREW_GUNS) ? 'guns'
      : (actions & ACTION_CREW_BALANCED) ? 'balanced' : null,
    dig: Boolean(actions & ACTION_DIG),
    pause: Boolean(actions & ACTION_PAUSE),
    confirm: Boolean(actions & ACTION_CONFIRM),
    restart: Boolean(actions & ACTION_RESTART),
    mute: Boolean(actions & ACTION_MUTE),
    mouse: input.mouse,
  };
}
