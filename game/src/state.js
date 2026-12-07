// LANTERN CUP — the match state: phase, score, clock, stamina, the event
// feed and the crowd. Pure data and small helpers; the simulation in
// world.js moves it, the renderer reads it. Nothing here touches the DOM.

import { MATCH_SECONDS, CLOCK_SCALE, TEAMS } from './config.js';

/** Phases a match moves through, in order. */
export const PHASES = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAYING: 'playing',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
  PAUSED: 'paused',
};

export function createMatchState(seed) {
  return {
    seed,
    phase: PHASES.TITLE,
    phaseTime: 0, // seconds spent in the current phase
    timePlayed: 0, // real seconds of play (clock = timePlayed * CLOCK_SCALE)
    score: [0, 0],
    goals: [], // {team, minute, scorer} in order
    shots: [0, 0], // shots taken, per team
    passes: [0, 0],
    tackles: [0, 0],
    possession: [0, 0], // seconds each team held the ball
    lastTouchTeam: 0,
    kickoffTeam: 0, // who kicks off next
    goalScorer: null, // {team, name} during a GOAL phase
    crowd: 0.25, // excitement 0..1; the renderer and the sound bed read it
    confetti: [], // {x, y, vx, vy, color, size, spin}
    events: [], // feed lines: {text, kind, at}
    pausedFrom: null,
    winner: null, // team id, or -1 for a draw, once the match ends
    muted: false,
    best: null, // best result string loaded from storage, if any
  };
}

/** The clock as the scoreboard shows it: "34:12", or "90:00" at full time. */
export function clockText(state) {
  const total = Math.min(MATCH_SECONDS * CLOCK_SCALE, Math.floor(state.timePlayed * CLOCK_SCALE));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** The match minute the clock shows (1..90), for goal records. */
export function clockMinute(state) {
  return Math.min(90, Math.floor(state.timePlayed * CLOCK_SCALE / 60) + 1);
}

export function isOver(state) {
  return state.timePlayed >= MATCH_SECONDS;
}

export function scoreText(state) {
  return `${state.score[0]} — ${state.score[1]}`;
}

export function logEvent(state, text, kind = 'info') {
  state.events.push({ text, kind, at: clockText(state) });
  if (state.events.length > 6) state.events.shift();
}

export function recordGoal(state, team, scorerName) {
  state.score[team] += 1;
  state.goals.push({ team, minute: clockMinute(state), scorer: scorerName });
  state.goalScorer = { team, name: scorerName };
  state.crowd = 1;
  logEvent(state, `GOAL! ${TEAMS[team].fullName} — ${scorerName} (${clockMinute(state)}')`, 'goal');
}

export function setPhase(state, phase) {
  state.phase = phase;
  state.phaseTime = 0;
}

export function pauseGame(state) {
  if (state.phase === PHASES.PLAYING || state.phase === PHASES.KICKOFF || state.phase === PHASES.GOAL) {
    state.pausedFrom = state.phase;
    setPhase(state, PHASES.PAUSED);
  }
}

export function resumeGame(state) {
  if (state.phase === PHASES.PAUSED && state.pausedFrom) {
    setPhase(state, state.pausedFrom);
    state.pausedFrom = null;
  }
}

/** Spawn goal confetti over the pitch (visual only, driven by the renderer). */
export function spawnConfetti(state, rng) {
  const colors = ['#f2c94c', '#12b5a5', '#e4572e', '#f4f6f8', '#4fc3f7', '#9b7ede'];
  for (let i = 0; i < 160; i++) {
    state.confetti.push({
      x: 140 + rng() * 1000,
      y: 60 + rng() * 200,
      vx: (rng() - 0.5) * 120,
      vy: 40 + rng() * 120,
      color: colors[Math.floor(rng() * colors.length)],
      size: 3 + rng() * 5,
      spin: rng() * Math.PI * 2,
    });
  }
}

/** Step the confetti and let the crowd calm down. Called every fixed step. */
export function stepAmbience(state, dt) {
  state.crowd = Math.max(0.22, state.crowd - dt * 0.12);
  for (const c of state.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 60 * dt;
    c.spin += dt * 6;
  }
  state.confetti = state.confetti.filter((c) => c.y < 740);
}
