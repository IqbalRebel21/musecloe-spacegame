// Input: keyboard + mouse mapped to actions. The game logic only knows actions.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';
export const ACTION_AUTO = 'auto';

export function createInput(canvas, hooks) {
  const keys = new Set();
  const state = {
    thrust: false, left: false, right: false, brake: false,
    click: null, // {x, y} in canvas css pixels, consumed by the game
  };
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    sync();
    if (e.key === 'Enter' || e.key === ' ') hooks.onAction(ACTION_CONFIRM);
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') hooks.onAction(ACTION_PAUSE);
    if (e.key === 'r' || e.key === 'R') hooks.onAction(ACTION_RESTART);
    if (e.key === 'm' || e.key === 'M') hooks.onAction(ACTION_MUTE);
    if (e.key === 'g' || e.key === 'G') hooks.onAction(ACTION_AUTO);
  };
  const up = (e) => { keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); sync(); };
  function sync() {
    state.thrust = keys.has('w') || keys.has('arrowup');
    state.left = keys.has('a') || keys.has('arrowleft');
    state.right = keys.has('d') || keys.has('arrowright');
    state.brake = keys.has(' ') || keys.has('s') || keys.has('arrowdown');
  }
  const pointer = (e) => {
    const rect = canvas.getBoundingClientRect();
    state.click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    hooks.onAction(ACTION_CONFIRM);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', pointer);
  return state;
}
