// Keyboard and mouse, read as edges: held keys give a direction, presses give
// one-shot actions. The canvas owns the listeners so the game works with no DOM
// controls at all.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT = 8;
export const ACTION_MUTE = 16;
export const ACTION_SWITCH = 32;

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let mouse = { x: 0, y: 0, clicked: false, down: false };

  function isMove(code) {
    return Object.prototype.hasOwnProperty.call(MOVE_KEYS, code);
  }

  window.addEventListener('keydown', (event) => {
    if (isMove(event.code) || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') queued |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') queued |= ACTION_PAUSE;
    if (event.code === 'KeyX' || event.code === 'KeyJ') queued |= ACTION_PASS;
    if (event.code === 'KeyC' || event.code === 'KeyK') queued |= ACTION_SHOOT;
    if (event.code === 'KeyM') queued |= ACTION_MUTE;
    if (event.code === 'Tab') {
      event.preventDefault();
      queued |= ACTION_SWITCH;
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
  });

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousedown', (event) => {
    const point = canvasPoint(event);
    mouse = { x: point.x, y: point.y, clicked: true, down: true };
  });
  canvas.addEventListener('mousemove', (event) => {
    const point = canvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  return {
    /** Normalised move direction from the held keys, or {x:0,y:0}. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const move = MOVE_KEYS[code];
        if (move) {
          x += move[0];
          y += move[1];
        }
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    /** One-shot actions pressed since the last call. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    /** The latest click point, once, in canvas pixels. */
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.x, y: mouse.y };
    },
    mousePosition() {
      return { x: mouse.x, y: mouse.y };
    },
  };
}
