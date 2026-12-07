// LANTERN CUP — staged scenes for the entry screenshots.
// One job: given ?shot=name&seed=N, put the game in a deterministic,
// good-looking state (title, mid-match play, a goal, full time).
// Shot mode never changes how the game plays; it only pre-sets the scene,
// and the main loop freezes the simulation while a shot is staged so the
// frame the browser captures is exactly the staged one.

import { FIELD, TEAMS } from './config.js';
import { PHASES, setPhase, recordGoal, logEvent, spawnConfetti } from './state.js';
import { resetKickoff } from './world.js';

const PITCH = FIELD.pitch;

function placePlayers(world, spots) {
  // spots: {team, idx, x, y, faceX, faceY, stamina}
  for (const s of spots) {
    const p = world.players[s.team][s.idx];
    p.x = s.x;
    p.y = s.y;
    p.vx = s.vx || 0;
    p.vy = s.vy || 0;
    p.faceX = s.faceX ?? TEAMS[s.team].attackDir;
    p.faceY = s.faceY ?? 0;
    if (s.stamina !== undefined) p.stamina = s.stamina;
  }
}

function midfieldShape(world) {
  // A natural open-play shape: both teams spread across the middle third.
  placePlayers(world, [
    { team: 0, idx: 0, x: 150, y: 360 },
    { team: 0, idx: 1, x: 430, y: 210, vx: 40, vy: 12 },
    { team: 0, idx: 2, x: 420, y: 520, vx: 30, vy: -8 },
    { team: 0, idx: 3, x: 640, y: 300, vx: 90, vy: 20 },
    { team: 0, idx: 4, x: 830, y: 380, vx: 110, vy: -14 },
    { team: 1, idx: 0, x: 1130, y: 360 },
    { team: 1, idx: 1, x: 900, y: 240, vx: -70, vy: 10 },
    { team: 1, idx: 2, x: 880, y: 500, vx: -60, vy: -12 },
    { team: 1, idx: 3, x: 720, y: 430, vx: -95, vy: 6 },
    { team: 1, idx: 4, x: 560, y: 330, vx: -80, vy: 18 },
  ]);
}

export function stageShot(name, world, state, sounds) {
  if (name === 'start' || name === 'title') {
    setPhase(state, PHASES.TITLE);
    resetKickoff(world, state);
    state.score = [0, 0];
    state.timePlayed = 0;
    return;
  }

  if (name === 'play') {
    setPhase(state, PHASES.PLAYING);
    resetKickoff(world, state);
    state.score = [1, 0];
    state.timePlayed = 68.4; // reads 34:12 on the clock
    state.shots = [4, 2];
    state.passes = [18, 12];
    state.tackles = [3, 4];
    state.possession = [96, 74];
    state.goals = [{ team: 0, minute: 21, scorer: 'E. Solano' }];
    midfieldShape(world);
    // The ball travels between the midfielder and the forward: a pass in flight.
    const carrier = world.players[0][3];
    world.carrier = null;
    world.ball.x = 700;
    world.ball.y = 340;
    world.ball.z = 0;
    world.ball.vx = 480;
    world.ball.vy = 42;
    world.ball.vz = 0;
    world.ball.lastTouchTeam = 0;
    world.ball.lastTouchPlayer = carrier;
    world.ball.trail = [
      { x: 664, y: 333 }, { x: 672, y: 335 }, { x: 680, y: 336 },
      { x: 688, y: 338 }, { x: 694, y: 339 },
    ];
    world.controlled = world.players[0][4];
    logEvent(state, "GOAL! Meridian Strikers — E. Solano (21')", 'goal');
    logEvent(state, 'Harbour Rovers press high up the pitch', 'info');
    return;
  }

  if (name === 'goal') {
    setPhase(state, PHASES.GOAL);
    state.phaseTime = 1.1; // mid-celebration
    resetKickoff(world, state);
    state.score = [1, 1];
    state.timePlayed = 141.2; // reads 70:36
    state.shots = [7, 5];
    state.passes = [31, 27];
    state.tackles = [6, 8];
    state.possession = [188, 152];
    state.goals = [
      { team: 0, minute: 21, scorer: 'E. Solano' },
      { team: 1, minute: 48, scorer: 'J. Adeyemi' },
    ];
    // recordGoal adds the 70th-minute goal: score becomes 2–1, scorer set.
    recordGoal(state, 0, 'D. Marin');
    state.crowd = 1;
    spawnConfetti(state, world.rng);
    // The scorer wheels away in front of the goal; the ball sits in the net.
    placePlayers(world, [
      { team: 0, idx: 0, x: 150, y: 360 },
      { team: 0, idx: 1, x: 700, y: 220 },
      { team: 0, idx: 2, x: 690, y: 510 },
      { team: 0, idx: 3, x: 1010, y: 400, vx: 120, vy: -30, faceX: 1, faceY: -0.2 },
      { team: 0, idx: 4, x: 950, y: 300, vx: 90, vy: -20 },
      { team: 1, idx: 0, x: 1152, y: 330, vx: -40, vy: 10 },
      { team: 1, idx: 1, x: 1020, y: 250 },
      { team: 1, idx: 2, x: 1040, y: 480 },
      { team: 1, idx: 3, x: 900, y: 430 },
      { team: 1, idx: 4, x: 820, y: 340 },
    ]);
    world.carrier = null;
    world.ball.x = PITCH.x + PITCH.width + 12;
    world.ball.y = 352;
    world.ball.z = 0;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.vz = 0;
    world.ball.lastTouchTeam = 0;
    world.ball.lastTouchPlayer = world.players[0][3];
    world.controlled = world.players[0][3];
    return;
  }

  if (name === 'end' || name === 'fulltime') {
    setPhase(state, PHASES.FULLTIME);
    resetKickoff(world, state);
    state.score = [2, 1];
    state.timePlayed = 180;
    state.shots = [9, 6];
    state.passes = [44, 38];
    state.tackles = [9, 11];
    state.possession = [243, 197];
    state.winner = 0;
    state.goals = [
      { team: 0, minute: 21, scorer: 'E. Solano' },
      { team: 1, minute: 48, scorer: 'J. Adeyemi' },
      { team: 0, minute: 70, scorer: 'D. Marin' },
    ];
    state.events = [];
    logEvent(state, "GOAL! Meridian Strikers — D. Marin (70')", 'goal');
    logEvent(state, 'Full time — Meridian Strikers win', 'goal');
    return;
  }

  // Unknown shot name: plain gameplay.
  setPhase(state, PHASES.PLAYING);
  resetKickoff(world, state);
  state.score = [0, 0];
  state.timePlayed = 24;
}
