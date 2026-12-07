// LANTERN CUP — boot and the fixed-step loop.
// The simulation steps at 60 Hz whatever the display's rate; rendering is
// decoupled and only reads state. `?shot=name&seed=N` stages a screenshot
// scene and freezes the simulation so the captured frame is the staged one.
// `?seed=N` alone starts a fresh match from that seed (default 1).

import { FIELD, STEP, BEST_KEY } from './config.js';
import { createSounds } from './audio.js';
import { createInput } from './input.js';
import { createMatchState, PHASES, pauseGame, resumeGame } from './state.js';
import { createWorld, stepWorld, startMatch } from './world.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');
const shotMode = shotName !== null && shotName !== '';

const sounds = createSounds();
const input = createInput(canvas);
const world = createWorld(seed);
const state = createMatchState(seed);

try {
  const best = window.localStorage.getItem(BEST_KEY);
  if (best) state.best = best;
} catch {
  // Private browsing or a blocked store: the game plays on without it.
}

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
}

window.addEventListener('resize', fitCanvas);
fitCanvas();

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

if (shotMode) {
  stageShot(shotName, world, state, sounds);
  announce(`Lantern Cup screenshot scene: ${shotName}`);
} else {
  announce('Lantern Cup. Press Enter to kick off.');
}

let last = performance.now();
let acc = 0;
let renderTime = 0;

function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  renderTime += dt;

  if (!shotMode) {
    // Capture menu edges before the step loop consumes them.
    const startPressed = input.startPressed();
    const restartPressed = input.restartPressed();
    const pausePressed = input.pausePressed();
    const mutePressed = input.mutePressed();

    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      stepWorld(world, state, input, sounds, STEP);
      input.consumeStep();
      acc -= STEP;
      steps++;
    }
    if (steps === 5) acc = 0;

    // Menu keys, acted on once per frame.
    if (state.phase === PHASES.TITLE && startPressed) {
      sounds.unlock();
      sounds.click();
      startMatch(world, state, sounds);
      announce('Kick-off! Meridian Strikers against Harbour Rovers.');
    } else if (state.phase === PHASES.FULLTIME && restartPressed) {
      sounds.click();
      startMatch(world, state, sounds);
      announce('Kick-off! A fresh match begins.');
    } else if (pausePressed) {
      if (state.phase === PHASES.PAUSED) {
        resumeGame(state);
        announce('Resumed.');
      } else {
        pauseGame(state);
        announce('Paused. Press P to resume.');
      }
    }
    if (mutePressed) {
      state.muted = !state.muted;
      sounds.setMuted(state.muted);
    }
    // Save the best result when a match ends.
    if (state.phase === PHASES.FULLTIME && state.winner === 0) {
      try {
        const label = `Best result: Meridian Strikers ${state.score[0]}–${state.score[1]} Harbour Rovers`;
        window.localStorage.setItem(BEST_KEY, label);
        state.best = label;
      } catch {
        // Storage unavailable: nothing to save.
      }
    }
  }

  drawGame(ctx, world, state, renderTime);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Keep the canvas focused so keyboard input works without a click.
canvas.setAttribute('tabindex', '0');
canvas.focus();

// A read-only handle for play-testing and debugging (the game itself
// never reads it back).
window.__lantern = { world, state, input, sounds };
