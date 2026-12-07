// Tidebreak Cup — input.js
// One clear job: keyboard and mouse state, nothing else. The game reads this
// object each frame; menus and the shot-charge read the same keys.

export const keys = new Set();
export const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

let canvas = null;

export function bindInput(cv) {
  canvas = cv;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(e.key)) e.preventDefault();
    keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  cv.addEventListener('mousemove', (e) => {
    const r = cv.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * cv.width;
    mouse.y = ((e.clientY - r.top) / r.height) * cv.height;
  });
  cv.addEventListener('mousedown', (e) => {
    const r = cv.getBoundingClientRect();
    mouse.clickX = ((e.clientX - r.left) / r.width) * cv.width;
    mouse.clickY = ((e.clientY - r.top) / r.height) * cv.height;
    mouse.clicked = true;
  });
  window.addEventListener('blur', () => keys.clear());
}

export function axis() {
  let x = 0;
  let y = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y -= 1;
  if (keys.has('s') || keys.has('arrowdown')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

export function pressed(key) {
  return keys.has(key);
}

export function consumeClick() {
  const c = mouse.clicked;
  mouse.clicked = false;
  return c ? { x: mouse.clickX, y: mouse.clickY } : null;
}
