// Keyboard and mouse, folded into three flight intents plus UI events.
// The mouse steers by offset from screen centre, the way a yoke would:
// push right to bank right, pull down to climb. Keys always win ties.

import { clamp } from './config.js';

export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0.5,       // normalised 0..1 across the canvas
    mouseY: 0.5,
    mouseSteer: false, // true only after the mouse moves while flying
    flying: false,     // main.js mirrors the mode here each frame
    queued: [],        // one-shot actions: 'drop', 'pause', 'confirm', ...
    bank: 0,
    pitch: 0,
    throttle: 0,
  };

  const KEY_ACTIONS = {
    Space: 'drop',
    KeyP: 'pause',
    Escape: 'pause',
    KeyH: 'help',
    KeyM: 'mute',
    KeyC: 'camera',
    KeyR: 'restart',
    Enter: 'confirm',
    NumpadEnter: 'confirm',
  };

  const STEER_KEYS = ['KeyA', 'KeyD', 'KeyW', 'KeyS',
    'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    // A steering key hands control to the keyboard until the mouse
    // deliberately moves again, so a parked cursor cannot grab the yoke.
    if (STEER_KEYS.includes(event.code)) input.mouseSteer = false;
    const action = KEY_ACTIONS[event.code];
    if (action) input.queued.push(action);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  let lastMouseClientX = null;
  let lastMouseClientY = null;
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    input.mouseY = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    // Only a real move during flight engages mouse steering; moving or
    // clicking on menus (e.g. FLY at lower left) must not lock it on.
    if (input.flying && lastMouseClientX !== null &&
        Math.hypot(event.clientX - lastMouseClientX,
                   event.clientY - lastMouseClientY) > 3) {
      input.mouseSteer = true;
    }
    lastMouseClientX = event.clientX;
    lastMouseClientY = event.clientY;
    input.mouseClientX = event.clientX - rect.left;
    input.mouseClientY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    input.queued.push('click');
    input.clickX = event.offsetX;
    input.clickY = event.offsetY;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    input.queued.push(event.deltaY < 0 ? 'throttle-up' : 'throttle-down');
  }, { passive: false });

  // Fold the current devices into flight intents for this frame.
  input.poll = function poll() {
    let bank = 0;
    let pitch = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) bank -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) bank += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) pitch += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) pitch -= 1;
    if (bank === 0 && pitch === 0 && input.mouseSteer) {
      const dx = (input.mouseX - 0.5) * 2;
      const dy = (input.mouseY - 0.5) * 2;
      bank = clamp(dx * 1.5, -1, 1);
      pitch = clamp(dy * 1.35, -1, 1); // pull down to climb
      if (Math.abs(bank) < 0.06) bank = 0;
      if (Math.abs(pitch) < 0.06) pitch = 0;
    }
    let throttle = 0;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal')) throttle += 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus')) throttle -= 1;
    input.bank = bank;
    input.pitch = pitch;
    input.throttle = throttle;
    return input;
  };

  input.resetMouseSteer = function resetMouseSteer() {
    input.mouseSteer = false;
  };

  input.takeQueued = function takeQueued() {
    const out = input.queued;
    input.queued = [];
    return out;
  };

  return input;
}
