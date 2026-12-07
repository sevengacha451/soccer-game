// LANTERN CUP — keyboard, mouse and touch input in one place.
// The game reads this, never the DOM events directly. Keys are tracked as
// held sets plus edge-triggered "just pressed" flags the game consumes once
// per fixed step, so a tap is never lost between frames.

const MOVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const pointer = { x: 0, y: 0, down: false, clicked: false, clickedX: 0, clickedY: 0 };
  let touchMove = null; // {x, y} virtual stick target while a touch drags

  function onKeyDown(e) {
    if (e.repeat) return;
    held.add(e.code);
    pressed.add(e.code);
    if (MOVE_KEYS[e.code] || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  }
  function onKeyUp(e) {
    held.delete(e.code);
  }
  function onBlur() {
    held.clear();
  }

  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function onPointerDown(e) {
    const p = canvasPoint(e);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.down = true;
    touchMove = p;
  }
  function onPointerMove(e) {
    const p = canvasPoint(e);
    pointer.x = p.x;
    pointer.y = p.y;
    if (pointer.down) touchMove = p;
  }
  function onPointerUp(e) {
    const p = canvasPoint(e);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.down = false;
    touchMove = null;
    pointer.clicked = true;
    pointer.clickedX = p.x;
    pointer.clickedY = p.y;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);

  return {
    /** Held movement as a normalized {x, y} vector (keyboard or touch drag). */
    moveVector() {
      let x = 0;
      let y = 0;
      if (held.has('ArrowLeft') || held.has('KeyA')) x -= 1;
      if (held.has('ArrowRight') || held.has('KeyD')) x += 1;
      if (held.has('ArrowUp') || held.has('KeyW')) y -= 1;
      if (held.has('ArrowDown') || held.has('KeyS')) y += 1;
      if (x === 0 && y === 0 && touchMove) {
        // Touch drag steers toward the dragged point, relative to the
        // controlled player, once the drag leaves a small dead zone.
        return { x: 0, y: 0, touch: touchMove };
      }
      const len = Math.hypot(x, y);
      if (len > 0) { x /= len; y /= len; }
      return { x, y, touch: null };
    },
    sprintHeld() { return held.has('ShiftLeft') || held.has('ShiftRight'); },
    passPressed() { return pressed.has('Space') || pressed.has('KeyJ'); },
    shootHeld() { return held.has('KeyX') || held.has('KeyK'); },
    shootPressed() { return pressed.has('KeyX') || pressed.has('KeyK'); },
    startPressed() { return pressed.has('Enter') || pressed.has('Space'); },
    pausePressed() { return pressed.has('KeyP') || pressed.has('Escape'); },
    mutePressed() { return pressed.has('KeyM'); },
    restartPressed() { return pressed.has('KeyR'); },
    pointerClicked() { return pointer.clicked; },
    pointerClick() { return { x: pointer.clickedX, y: pointer.clickedY }; },
    pointerDown() { return pointer.down; },
    pointerPos() { return { x: pointer.x, y: pointer.y }; },

    /** Call at the end of each fixed step: edges live for one step only. */
    consumeStep() {
      pressed.clear();
      pointer.clicked = false;
    },
  };
}
