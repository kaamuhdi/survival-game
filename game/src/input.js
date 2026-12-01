// Keyboard, mouse and touch input, read once per frame.
//
// The game is played with WASD or arrows to move, Space to swing the axe,
// E (hold) to gather, 1 to eat, 2/3/4 to craft, P or Escape to pause, and
// Enter/Space/click to confirm on the title and game-over screens. On touch
// screens a d-pad appears at bottom-left and ATK / AMBIL / MAKAN buttons at
// bottom-right, and the three craft buttons in the HUD are tappable.
//
// `poll()` returns one snapshot per frame: held keys as a move vector, and
// edge-triggered actions (attack, eat, craft, confirm, pause) that fire once
// per press. Mouse clicks are reported as logical-field coordinates.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_ATTACK = 4;
export const ACTION_EAT = 8;
export const ACTION_CRAFT_TORCH = 16;
export const ACTION_CRAFT_FIRE = 32;
export const ACTION_CRAFT_TRAP = 64;

/** The on-screen touch buttons, in logical-field coordinates. */
export const TOUCH_BUTTONS = {
  up: { x: 118, y: 560, r: 34, label: '▲' },
  down: { x: 118, y: 668, r: 34, label: '▼' },
  left: { x: 44, y: 614, r: 34, label: '◀' },
  right: { x: 192, y: 614, r: 34, label: '▶' },
  attack: { x: 1180, y: 614, r: 40, label: 'ATK' },
  gather: { x: 1072, y: 614, r: 40, label: 'AMBIL' },
  eat: { x: 1126, y: 512, r: 32, label: 'MAKAN' },
};

const KEY_MOVE = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const touches = new Map();
  let mouse = { x: 0, y: 0, clicked: false };
  let touchSeen = false;

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const offsetX = (rect.width - 1280 * scale) / 2;
    const offsetY = (rect.height - 720 * scale) / 2;
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  function buttonAt(x, y) {
    for (const [name, b] of Object.entries(TOUCH_BUTTONS)) {
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy <= b.r * b.r) return name;
    }
    return null;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse = { x: p.x, y: p.y, clicked: true };
    if (event.pointerType === 'touch') {
      touchSeen = true;
      touches.set(event.pointerId, { x: p.x, y: p.y, button: buttonAt(p.x, p.y) });
    }
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!touches.has(event.pointerId)) return;
    const p = toLogical(event.clientX, event.clientY);
    touches.set(event.pointerId, { x: p.x, y: p.y, button: buttonAt(p.x, p.y) });
  });
  const endTouch = (event) => touches.delete(event.pointerId);
  canvas.addEventListener('pointerup', endTouch);
  canvas.addEventListener('pointercancel', endTouch);

  function touchButtonsHeld() {
    const held = new Set();
    for (const t of touches.values()) if (t.button) held.add(t.button);
    return held;
  }

  function poll() {
    let dx = 0;
    let dy = 0;
    for (const code of keys) {
      const move = KEY_MOVE[code];
      if (move) {
        dx += move[0];
        dy += move[1];
      }
    }
    const held = touchButtonsHeld();
    if (held.has('left')) dx -= 1;
    if (held.has('right')) dx += 1;
    if (held.has('up')) dy -= 1;
    if (held.has('down')) dy += 1;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }

    let actions = 0;
    if (pressed.has('Space') || pressed.has('Enter') || pressed.has('KeyR')) actions |= ACTION_CONFIRM;
    if (pressed.has('KeyP') || pressed.has('Escape')) actions |= ACTION_PAUSE;
    if (pressed.has('Space')) actions |= ACTION_ATTACK;
    if (pressed.has('Digit1') || held.has('eat')) actions |= ACTION_EAT;
    if (pressed.has('Digit2')) actions |= ACTION_CRAFT_TORCH;
    if (pressed.has('Digit3')) actions |= ACTION_CRAFT_FIRE;
    if (pressed.has('Digit4')) actions |= ACTION_CRAFT_TRAP;
    pressed.clear();

    const click = mouse.clicked ? { x: mouse.x, y: mouse.y } : null;
    mouse.clicked = false;
    return {
      dx, dy,
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      gather: keys.has('KeyE') || held.has('gather'),
      attack: Boolean(actions & ACTION_ATTACK),
      eat: Boolean(actions & ACTION_EAT),
      craftTorch: Boolean(actions & ACTION_CRAFT_TORCH),
      craftCampfire: Boolean(actions & ACTION_CRAFT_FIRE),
      craftTrap: Boolean(actions & ACTION_CRAFT_TRAP),
      actions,
      click,
      touch: touchSeen,
    };
  }

  return { poll };
}
