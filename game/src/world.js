// LANTERN CUP — the simulation: ball physics, player movement, the AI for
// both teams, tackles, passes, shots, goals, throw-ins and kick-offs.
// Pure simulation: no DOM, no canvas, no clock reads. Every random choice
// comes from the seeded stream, and the step is a fixed 1/60 s, so the same
// inputs always give the same match.

import {
  FIELD, STEP, BALL, PLAYER, PASS, SHOT, AI, FORMATION, TEAMS, MATCH_SECONDS,
} from './config.js';
import { createRandom, range } from './random.js';
import {
  PHASES, setPhase, recordGoal, logEvent, spawnConfetti, stepAmbience, isOver,
} from './state.js';

const PITCH = FIELD.pitch;
const GOAL_TOP = 360 - FIELD.goalMouth / 2;
const GOAL_BOTTOM = 360 + FIELD.goalMouth / 2;

const NAMES = [
  ['A. Farrow', 'B. Okafor', 'C. Lindqvist', 'D. Marin', 'E. Solano'],
  ['F. Boateng', 'G. Novak', 'H. Reyes', 'I. Kowalski', 'J. Adeyemi'],
];
const NUMBERS = [1, 2, 3, 8, 9];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Formation spot for a player, in pitch coordinates. */
export function homePosition(team, idx) {
  const spot = FORMATION[idx];
  const dir = TEAMS[team].attackDir;
  const fx = dir === 1 ? spot.x : 1 - spot.x;
  return {
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + spot.y * PITCH.height,
  };
}

/** The goal a team attacks: {x} is the line, the mouth spans GOAL_TOP..GOAL_BOTTOM. */
export function attackGoalX(team) {
  return TEAMS[team].attackDir === 1 ? PITCH.x + PITCH.width : PITCH.x;
}

/** The goal a team defends. */
export function defendGoalX(team) {
  return TEAMS[team].attackDir === 1 ? PITCH.x : PITCH.x + PITCH.width;
}

function makePlayer(team, idx, rng) {
  const home = homePosition(team, idx);
  return {
    team,
    idx,
    role: FORMATION[idx].role,
    name: NAMES[team][idx],
    number: NUMBERS[idx],
    x: home.x,
    y: home.y,
    hx: home.x,
    hy: home.y,
    vx: 0,
    vy: 0,
    faceX: TEAMS[team].attackDir,
    faceY: 0,
    stamina: 100,
    sprinting: false,
    tackleTimer: 0,
    tackleCooldown: 0,
    holdTimer: 0, // a keeper holding the ball waits this long, then distributes
    aiTimer: range(rng, 0, AI.thinkEvery),
    aiTarget: { x: home.x, y: home.y },
    aiMode: 'shape',
    runPhase: rng() * Math.PI * 2,
  };
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const players = [0, 1].map((team) => {
    const list = [];
    for (let i = 0; i < 5; i++) list.push(makePlayer(team, i, rng));
    return list;
  });
  return {
    seed,
    rng,
    players,
    ball: {
      x: 640, y: 360, z: 0,
      vx: 0, vy: 0, vz: 0,
      trail: [],
      lastTouchTeam: 0,
      lastTouchPlayer: null,
    },
    carrier: null, // the player currently dribbling, or null for a loose ball
    controlled: players[0][4], // the player the human drives
    autoControl: false, // when true, the AI drives the controlled player too (tests, attract mode)
    shotCooldown: [0, 0], // seconds until each team may shoot again
    shotCharge: 0,
    prevShootHeld: false,
    freezeTimer: 0, // short pause after restarts, during which nobody moves
    goalFlash: 0,
  };
}

export function allPlayers(world) {
  return [...world.players[0], ...world.players[1]];
}

export function teamWithBall(world) {
  if (world.carrier) return world.carrier.team;
  return world.ball.lastTouchTeam;
}

export function nearestPlayerToBall(world, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players[team]) {
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** Pick the controlled player: the carrier when we attack, else nearest to the ball. */
export function pickControlled(world) {
  if (world.carrier && world.carrier.team === 0) {
    world.controlled = world.carrier;
    return;
  }
  world.controlled = nearestPlayerToBall(world, 0);
}

/** Put everyone on their formation spots and the ball on the centre spot. */
export function resetKickoff(world, state) {
  for (const team of [0, 1]) {
    for (const p of world.players[team]) {
      const home = homePosition(team, p.idx);
      p.x = home.x;
      p.y = home.y;
      p.hx = home.x;
      p.hy = home.y;
      p.vx = 0;
      p.vy = 0;
      p.faceX = TEAMS[team].attackDir;
      p.faceY = 0;
      p.tackleTimer = 0;
      p.tackleCooldown = 0;
    }
  }
  world.ball.x = 640;
  world.ball.y = 360;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.trail = [];
  world.ball.lastTouchTeam = state.kickoffTeam;
  world.carrier = world.players[state.kickoffTeam][4]; // the forward takes it
  world.shotCharge = 0;
  world.prevShootHeld = false;
  world.freezeTimer = 1.0;
  pickControlled(world);
}

/** Score a pass target: alignment with the wanted direction, distance, openness. */
export function bestPassTarget(world, passer, dirX, dirY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players[passer.team]) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const align = (dx * dirX + dy * dirY) / d; // 1 = straight along the direction
    let openness = 1;
    for (const opp of world.players[1 - passer.team]) {
      const od = dist(opp.x, opp.y, mate.x, mate.y);
      if (od < 70) openness *= 0.55;
    }
    const forward = (mate.x - passer.x) * TEAMS[passer.team].attackDir;
    const score = align * 2 + openness + Math.min(forward, 200) / 400 - d / 900;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

export function passBall(world, state, passer, dirX, dirY, sounds) {
  const target = bestPassTarget(world, passer, dirX, dirY);
  if (!target) return false;
  const leadX = target.x + target.vx * PASS.leadSeconds;
  const leadY = target.y + target.vy * PASS.leadSeconds;
  const dx = leadX - world.ball.x;
  const dy = leadY - world.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = clamp(d * 1.9, PASS.minSpeed, PASS.maxSpeed);
  world.ball.vx = (dx / d) * speed;
  world.ball.vy = (dy / d) * speed;
  world.ball.vz = 0;
  world.ball.lastTouchTeam = passer.team;
  world.ball.lastTouchPlayer = passer;
  world.carrier = null;
  state.passes[passer.team] += 1;
  if (sounds) sounds.pass();
  return true;
}

export function shootBall(world, state, shooter, charge, sounds, wild = false) {
  const goalX = attackGoalX(shooter.team);
  // Aim at the far post, with a little seeded wobble so shots vary. A wild
  // shot (one AI shot in four) misses the frame entirely.
  const wide = wild ? FIELD.goalMouth / 2 + 12 + world.rng() * 18
    : (FIELD.goalMouth / 2 - 26) * (0.55 + world.rng() * 0.45);
  const aimY = 360 + (shooter.y < 360 ? 1 : -1) * wide;
  const dx = goalX - world.ball.x;
  const dy = aimY - world.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const tired = shooter.stamina < PLAYER.staminaTiredBelow ? PLAYER.tiredShotFactor : 1;
  const speed = (SHOT.baseSpeed + SHOT.chargeSpeed * charge) * tired;
  world.ball.vx = (dx / d) * speed;
  world.ball.vy = (dy / d) * speed;
  // Rise just enough to arrive under the bar: the ball arcs and lands near
  // the goal line instead of sailing over it.
  const flightTime = Math.max(d / speed, 0.25);
  const arriveHeight = 14 + charge * 10;
  world.ball.vz = clamp(
    (arriveHeight + 0.5 * BALL.gravity * flightTime * flightTime) / flightTime,
    60,
    300,
  );
  world.ball.lastTouchTeam = shooter.team;
  world.ball.lastTouchPlayer = shooter;
  world.carrier = null;
  world.shotCooldown[shooter.team] = AI.shootCooldown;
  state.shots[shooter.team] += 1;
  if (sounds) sounds.kick(0.4 + charge * 0.6);
  return true;
}

/** AI: decide what one player wants to do, stored as a movement target + mode. */
function thinkAI(world, state, p, dt, sounds) {
  p.aiTimer -= dt;
  if (p.aiTimer > 0) return;
  p.aiTimer = AI.thinkEvery + world.rng() * 0.05;
  const ball = world.ball;
  const myGoalX = defendGoalX(p.team);
  const oppGoalX = attackGoalX(p.team);
  const carrier = world.carrier;
  const weHaveIt = carrier && carrier.team === p.team;
  const iHaveIt = carrier === p;

  if (p.role === 'GK') {
    // A keeper with the ball distributes it: hold briefly, then pass out.
    if (carrier === p) {
      if (p.holdTimer > 0) {
        p.holdTimer -= dt;
        p.aiTarget.x = p.x;
        p.aiTarget.y = p.y;
        p.aiMode = 'distribute';
        return;
      }
      passBall(world, state, p, TEAMS[p.team].attackDir, (world.rng() - 0.5) * 0.6, sounds);
      p.aiMode = 'distribute';
      return;
    }
    // A shot flying at the goal: dive for where it will cross the line.
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const towardGoal = (TEAMS[p.team].attackDir === 1 && ball.vx < -50) ||
      (TEAMS[p.team].attackDir === -1 && ball.vx > 50);
    if (ballSpeed > 300 && towardGoal) {
      const tHit = (myGoalX - ball.x) / ball.vx;
      if (tHit > 0 && tHit < 1.2) {
        const crossY = clamp(ball.y + ball.vy * tHit, GOAL_TOP + 8, GOAL_BOTTOM - 8);
        p.aiTarget.x = myGoalX + TEAMS[p.team].attackDir * 20;
        p.aiTarget.y = crossY;
        p.aiMode = 'dive';
        return;
      }
    }
    // Otherwise hold the line between the ball and the goal, coming out
    // when the ball is close. The keeper shades toward the centre, not the
    // ball, so the far post stays covered.
    const ballDist = dist(ball.x, ball.y, myGoalX, 360);
    const t = clamp(1 - ballDist / AI.keeperRange, 0, 1);
    const guardY = clamp(360 + (ball.y - 360) * 0.35, GOAL_TOP + 10, GOAL_BOTTOM - 10);
    p.aiTarget.x = myGoalX + TEAMS[p.team].attackDir * (26 + AI.keeperRush * t * 0.35);
    p.aiTarget.y = guardY;
    p.aiMode = 'keeper';
    return;
  }

  if (iHaveIt) {
    const goalDist = dist(ball.x, ball.y, oppGoalX, 360);
    // How far off the straight-on line the ball sits (0 = dead centre).
    const angle = Math.atan2(Math.abs(ball.y - 360), Math.abs(oppGoalX - ball.x));
    const nearestOpp = nearestOpponent(world, p);
    const oppDist = nearestOpp ? dist(p.x, p.y, nearestOpp.x, nearestOpp.y) : 999;
    if (goalDist < SHOT.minRange && world.shotCooldown[p.team] <= 0 &&
      (angle < AI.shootAngle || goalDist < 130)) {
      // Shoot, with a charge that grows the closer and clearer the look is.
      shootBall(world, state, p, clamp(1 - goalDist / SHOT.minRange, 0.25, 0.85), sounds, world.rng() < 0.18);
      p.aiMode = 'shoot';
      return;
    }
    if (oppDist < AI.pressDistance) {
      // Pressured: pass forward, or sideways if nothing is on.
      const dirX = TEAMS[p.team].attackDir;
      if (passBall(world, state, p, dirX, (world.rng() - 0.5) * 0.8, sounds)) {
        p.aiMode = 'pass';
        return;
      }
    }
    // Dribble at the goal, steering around the nearest defender.
    let tx = oppGoalX;
    let ty = 360 + (p.y - 360) * 0.4;
    if (nearestOpp && dist(p.x, p.y, nearestOpp.x, nearestOpp.y) < 120) {
      const away = p.y < nearestOpp.y ? -1 : 1;
      ty = p.y + away * 90;
    }
    p.aiTarget.x = tx;
    p.aiTarget.y = clamp(ty, PITCH.y + 30, PITCH.y + PITCH.height - 30);
    p.aiMode = 'dribble';
    return;
  }

  if (weHaveIt) {
    // Support: hold a shape ahead of the ball, the forward pushing on.
    const shift = (ball.x - 640) * 0.3;
    const home = homePosition(p.team, p.idx);
    const forwardPush = p.role === 'FW' ? 130 : p.role === 'MF' ? 60 : 0;
    p.aiTarget.x = clamp(home.x + shift + forwardPush * TEAMS[p.team].attackDir, PITCH.x + 20, PITCH.x + PITCH.width - 20);
    p.aiTarget.y = clamp(home.y + (ball.y - 360) * 0.25, PITCH.y + 20, PITCH.y + PITCH.height - 20);
    p.aiMode = 'support';
    return;
  }

  // Defending: the two nearest outfielders press, the rest hold goal-side shape.
  const outfield = world.players[p.team].filter((q) => q.role !== 'GK');
  const sorted = outfield.slice().sort((a, b) =>
    dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  const rank = sorted.indexOf(p);
  if (rank === 0 || rank === 1) {
    p.aiTarget.x = ball.x;
    p.aiTarget.y = ball.y;
    p.aiMode = 'press';
  } else {
    const home = homePosition(p.team, p.idx);
    const gx = myGoalX;
    p.aiTarget.x = clamp(home.x * 0.6 + gx * 0.4 + (ball.x - 640) * 0.2, PITCH.x + 20, PITCH.x + PITCH.width - 20);
    p.aiTarget.y = clamp(home.y * 0.7 + ball.y * 0.3, PITCH.y + 20, PITCH.y + PITCH.height - 20);
    p.aiMode = 'shape';
  }
}

function nearestOpponent(world, p) {
  let best = null;
  let bestD = Infinity;
  for (const opp of world.players[1 - p.team]) {
    const d = dist(p.x, p.y, opp.x, opp.y);
    if (d < bestD) { bestD = d; best = opp; }
  }
  return best;
}

/** Move one player toward a target point at a capped speed. */
function movePlayer(p, tx, ty, dt, maxSpeed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= Math.max(0, 1 - 8 * dt);
    p.vy *= Math.max(0, 1 - 8 * dt);
  } else {
    const wantX = (dx / d) * maxSpeed;
    const wantY = (dy / d) * maxSpeed;
    p.vx += clamp(wantX - p.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
    p.vy += clamp(wantY - p.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
    p.faceX = dx / d;
    p.faceY = dy / d;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.x - 8, PITCH.x + PITCH.width + 8);
  p.y = clamp(p.y, PITCH.y - 8, PITCH.y + PITCH.height + 8);
  p.runPhase += Math.hypot(p.vx, p.vy) * dt * 0.06;
}

function stepBall(world, state, dt, sounds) {
  const b = world.ball;
  if (world.carrier) {
    const c = world.carrier;
    b.x = c.x + c.faceX * 17;
    b.y = c.y + c.faceY * 17;
    b.z = 0;
    b.vx = c.vx;
    b.vy = c.vy;
    b.vz = 0;
    b.trail = [];
    return;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  b.vz -= BALL.gravity * dt;
  const drag = Math.max(0, 1 - (b.z > 0.5 ? BALL.airDrag : BALL.friction) * dt);
  b.vx *= drag;
  b.vy *= drag;
  if (b.z < 0) {
    b.z = 0;
    if (Math.abs(b.vz) > 60) {
      b.vz = -b.vz * BALL.bounce;
      if (sounds) sounds.bounce();
    } else {
      b.vz = 0;
    }
  }
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 200) {
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 9) b.trail.shift();
  } else if (b.trail.length > 0) {
    b.trail.shift();
  }
  // The net catches a ball that crossed the line near the mouth: it slows
  // hard and never passes the back of the net. While the goal is being
  // celebrated the net also holds the ball inside the mouth, so it cannot
  // slide out sideways past a post. (The y-clamp runs only once the goal
  // is scored, so it can never turn a wide ball into a goal.)
  if (b.z < FIELD.crossbar && b.y > GOAL_TOP - 40 && b.y < GOAL_BOTTOM + 40) {
    if (b.x < PITCH.x) {
      b.vx *= Math.max(0, 1 - 6 * dt);
      b.vy *= Math.max(0, 1 - 6 * dt);
      b.x = Math.max(b.x, PITCH.x - FIELD.goalDepth + 4);
      if (state.phase === PHASES.GOAL) b.y = clamp(b.y, GOAL_TOP + 2, GOAL_BOTTOM - 2);
    } else if (b.x > PITCH.x + PITCH.width) {
      b.vx *= Math.max(0, 1 - 6 * dt);
      b.vy *= Math.max(0, 1 - 6 * dt);
      b.x = Math.min(b.x, PITCH.x + PITCH.width + FIELD.goalDepth - 4);
      if (state.phase === PHASES.GOAL) b.y = clamp(b.y, GOAL_TOP + 2, GOAL_BOTTOM - 2);
    }
  }
  if (speed > BALL.maxSpeed) {
    b.vx = (b.vx / speed) * BALL.maxSpeed;
    b.vy = (b.vy / speed) * BALL.maxSpeed;
  }
}

/** A loose, slow ball is trapped by the nearest player in reach. */
function tryTrap(world, state, sounds) {
  const b = world.ball;
  if (world.carrier) return;
  if (b.z > BALL.controlHeight) return;
  const speed = Math.hypot(b.vx, b.vy);
  let best = null;
  let bestD = Infinity;
  for (const p of allPlayers(world)) {
    const d = dist(p.x, p.y, b.x, b.y);
    // A keeper smothers a fast shot only when it is right on him; an
    // outfielder can only trap a ball that has slowed down.
    const reach = p.role === 'GK' ? (speed < 320 ? 28 : 32) : BALL.controlRadius;
    const canCatch = speed < 320 || p.role === 'GK';
    if (d < reach && canCatch && d < bestD) { bestD = d; best = p; }
  }
  if (best) {
    world.carrier = best;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    b.lastTouchTeam = best.team;
    b.lastTouchPlayer = best;
    if (best.role === 'GK') best.holdTimer = 0.7; // a keeper holds, then distributes
    if (best.team === 0) pickControlled(world);
  }
}

/** Pressing defenders steal the ball after holding close to the carrier. */
function stepTackles(world, state, dt) {
  const carrier = world.carrier;
  if (!carrier) return;
  for (const opp of world.players[1 - carrier.team]) {
    if (opp.tackleCooldown > 0) {
      opp.tackleCooldown -= dt;
      continue;
    }
    const d = dist(opp.x, opp.y, world.ball.x, world.ball.y);
    if (d < PLAYER.tackleRange) {
      opp.tackleTimer += dt;
      if (opp.tackleTimer >= PLAYER.tackleHold) {
        // The ball pops loose in a seeded direction; the tackler gets a step on it.
        const ang = world.rng() * Math.PI * 2;
        world.ball.vx = Math.cos(ang) * PLAYER.stealPop;
        world.ball.vy = Math.sin(ang) * PLAYER.stealPop;
        world.ball.vz = 0;
        world.ball.lastTouchTeam = opp.team;
        world.ball.lastTouchPlayer = opp;
        world.carrier = null;
        opp.tackleTimer = 0;
        opp.tackleCooldown = PLAYER.tackleCooldown;
        state.tackles[opp.team] += 1;
        return;
      }
    } else {
      opp.tackleTimer = Math.max(0, opp.tackleTimer - dt * 2);
    }
  }
}

/** Goal posts: two small circles the ball can bounce off. */
function stepPosts(world, sounds) {
  const b = world.ball;
  if (b.z > FIELD.crossbar) return;
  for (const gx of [PITCH.x, PITCH.x + PITCH.width]) {
    for (const gy of [GOAL_TOP, GOAL_BOTTOM]) {
      const dx = b.x - gx;
      const dy = b.y - gy;
      const d = Math.hypot(dx, dy);
      const min = BALL.radius + 6;
      if (d > 0 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx -= 2 * dot * nx;
          b.vy -= 2 * dot * ny;
          b.vx *= 0.6;
          b.vy *= 0.6;
          b.x = gx + nx * min;
          b.y = gy + ny * min;
          if (sounds) sounds.post();
        }
      }
    }
  }
}

/** Goals, throw-ins, corners and goal kicks. Returns 'goal' when one is scored. */
function stepOutOfBounds(world, state, sounds) {
  const b = world.ball;
  const inMouth = b.y > GOAL_TOP && b.y < GOAL_BOTTOM;
  const underBar = b.z < FIELD.crossbar;

  // A goal: the ball crosses a goal line inside the mouth, under the bar.
  if (b.x < PITCH.x && inMouth && underBar) return scoreGoal(world, state, 1, sounds);
  if (b.x > PITCH.x + PITCH.width && inMouth && underBar) return scoreGoal(world, state, 0, sounds);

  // Sidelines: a throw-in for the team that did not touch it last.
  if (b.y < PITCH.y || b.y > PITCH.y + PITCH.height) {
    const team = 1 - b.lastTouchTeam;
    const spotX = clamp(b.x, PITCH.x + 40, PITCH.x + PITCH.width - 40);
    const spotY = b.y < PITCH.y ? PITCH.y + 6 : PITCH.y + PITCH.height - 6;
    placeDeadBall(world, state, team, spotX, spotY, 'Throw-in');
    return null;
  }

  // Goal lines outside the mouth: corner if the defence touched it last, else a goal kick.
  if (b.x < PITCH.x || b.x > PITCH.x + PITCH.width) {
    const defendingLeft = b.x < PITCH.x; // the goal on this side belongs to team 0 if left
    const defendingTeam = defendingLeft ? 0 : 1;
    if (b.lastTouchTeam === defendingTeam) {
      // Corner: the attackers take it from the nearest corner.
      const team = 1 - defendingTeam;
      const cx = b.x < PITCH.x ? PITCH.x + 14 : PITCH.x + PITCH.width - 14;
      const cy = b.y < 360 ? PITCH.y + 14 : PITCH.y + PITCH.height - 14;
      placeDeadBall(world, state, team, cx, cy, 'Corner');
    } else {
      const gx = defendingLeft ? PITCH.x + 70 : PITCH.x + PITCH.width - 70;
      placeDeadBall(world, state, defendingTeam, gx, 360, 'Goal kick');
    }
    return null;
  }
  return null;
}

function scoreGoal(world, state, team, sounds) {
  const scorer = world.ball.lastTouchPlayer;
  const name = scorer ? scorer.name : TEAMS[team].fullName;
  recordGoal(state, team, name);
  spawnConfetti(state, world.rng);
  state.kickoffTeam = 1 - team;
  if (sounds) {
    sounds.cheer();
    setTimeout(() => sounds.whistle(1), 700);
  }
  setPhase(state, PHASES.GOAL);
  return 'goal';
}

function placeDeadBall(world, state, team, x, y, label) {
  const b = world.ball;
  b.x = clamp(x, PITCH.x + 10, PITCH.x + PITCH.width - 10);
  b.y = clamp(y, PITCH.y + 10, PITCH.y + PITCH.height - 10);
  b.z = 0;
  b.vx = 0;
  b.vy = 0;
  b.vz = 0;
  b.trail = [];
  b.lastTouchTeam = team;
  // The nearest outfielder of that team collects it; the keeper never takes a throw-in.
  let best = null;
  let bestD = Infinity;
  for (const p of world.players[team]) {
    if (p.role === 'GK' && label !== 'Goal kick') continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) {
    best.x = clamp(b.x + (team === 0 ? -34 : 34), PITCH.x + 10, PITCH.x + PITCH.width - 10);
    best.y = clamp(b.y, PITCH.y + 10, PITCH.y + PITCH.height - 10);
    world.carrier = best;
    if (best.role === 'GK') best.holdTimer = 0.7; // a keeper holds, then distributes
  }
  logEvent(state, `${label} — ${TEAMS[team].fullName}`, 'info');
}

/** Drive the controlled player from the input, including pass and shoot. */
function stepHuman(world, state, input, sounds, dt) {
  const p = world.controlled;
  if (!p) return;
  const mv = input.moveVector();
  let tx = p.x;
  let ty = p.y;
  if (mv.touch) {
    // Touch drag: steer toward the dragged point.
    tx = mv.touch.x;
    ty = mv.touch.y;
  } else if (mv.x !== 0 || mv.y !== 0) {
    tx = p.x + mv.x * 120;
    ty = p.y + mv.y * 120;
  }
  const wantSprint = input.sprintHeld() && (mv.x !== 0 || mv.y !== 0 || mv.touch);
  const tired = p.stamina < PLAYER.staminaTiredBelow;
  let maxSpeed = PLAYER.runSpeed;
  if (wantSprint && p.stamina > 0) {
    maxSpeed = PLAYER.sprintSpeed;
    p.sprinting = true;
    p.stamina = Math.max(0, p.stamina - PLAYER.staminaSprintDrain * dt);
  } else {
    p.sprinting = false;
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  }
  if (tired) maxSpeed *= PLAYER.tiredSpeedFactor;
  if (world.carrier === p) maxSpeed = Math.min(maxSpeed, p.sprinting ? 190 : BALL.dribbleSpeed);
  movePlayer(p, tx, ty, dt, maxSpeed);

  // Charging a shot while X/K is held; releasing lets it fly.
  const shootHeld = input.shootHeld();
  if (shootHeld && world.carrier === p) {
    world.shotCharge = Math.min(1, world.shotCharge + dt / SHOT.chargeTime);
  }
  if (!shootHeld && world.prevShootHeld && world.carrier === p && world.shotCharge > 0.02) {
    shootBall(world, state, p, world.shotCharge, sounds);
    world.shotCharge = 0;
  }
  if (!shootHeld) world.shotCharge = 0;
  world.prevShootHeld = shootHeld;

  if (input.passPressed() && world.carrier === p) {
    const dirX = mv.x !== 0 || mv.y !== 0 ? mv.x : p.faceX;
    const dirY = mv.x !== 0 || mv.y !== 0 ? mv.y : p.faceY;
    passBall(world, state, p, dirX, dirY, sounds);
  }

  if (input.pointerClicked()) {
    const click = input.pointerClick();
    if (world.carrier === p) {
      const goalX = attackGoalX(0);
      const nearGoal = dist(click.x, click.y, goalX, 360) < 260;
      const inRange = dist(p.x, p.y, goalX, 360) < 340;
      if (nearGoal && inRange) {
        shootBall(world, state, p, 0.7, sounds);
      } else {
        // Pass toward the clicked point: aim at the teammate nearest that way.
        const dx = click.x - p.x;
        const dy = click.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        passBall(world, state, p, dx / d, dy / d, sounds);
      }
    }
  }
}

/** One fixed step of the match. Input is only read while the match plays. */
export function stepWorld(world, state, input, sounds, dt = STEP) {
  stepAmbience(state, dt);
  if (state.phase === PHASES.TITLE) {
    // Idle scene: everyone holds formation, the ball rests on the spot.
    return;
  }
  if (state.phase === PHASES.FULLTIME || state.phase === PHASES.PAUSED) {
    return;
  }
  state.phaseTime += dt;

  if (state.phase === PHASES.KICKOFF) {
    if (world.freezeTimer > 0) world.freezeTimer -= dt;
    if (state.phaseTime >= 1.1) {
      setPhase(state, PHASES.PLAYING);
      if (sounds) sounds.whistle(1);
    }
    return;
  }

  if (state.phase === PHASES.GOAL) {
    // The ball keeps falling into the net while the crowd celebrates.
    stepBall(world, state, dt, null);
    if (state.phaseTime >= 2.6) {
      if (isOver(state)) {
        endMatch(world, state, sounds);
      } else {
        resetKickoff(world, state);
        setPhase(state, PHASES.KICKOFF);
      }
    }
    return;
  }

  // PLAYING
  state.timePlayed += dt;
  world.shotCooldown[0] = Math.max(0, world.shotCooldown[0] - dt);
  world.shotCooldown[1] = Math.max(0, world.shotCooldown[1] - dt);
  if (world.freezeTimer > 0) {
    world.freezeTimer -= dt;
    stepBall(world, state, dt, sounds);
    return;
  }

  // Human + AI movement. In autoControl the AI drives the controlled
  // player too, so the match plays itself (tests and attract mode).
  if (!world.autoControl) stepHuman(world, state, input, sounds, dt);
  for (const team of [0, 1]) {
    for (const p of world.players[team]) {
      if (!world.autoControl && p === world.controlled) continue;
      thinkAI(world, state, p, dt, sounds);
      const tired = p.stamina < PLAYER.staminaTiredBelow;
      let maxSpeed = p.role === 'GK' ? PLAYER.walkSpeed : PLAYER.runSpeed;
      if (p.aiMode === 'dive') maxSpeed = AI.keeperDiveSpeed;
      if (world.carrier === p) maxSpeed = Math.min(maxSpeed, BALL.dribbleSpeed);
      if (tired) maxSpeed *= PLAYER.tiredSpeedFactor;
      const chasing = p.aiMode === 'press' || p.aiMode === 'dribble';
      if (chasing) {
        maxSpeed = Math.min(maxSpeed * 1.12, PLAYER.sprintSpeed);
        p.stamina = Math.max(0, p.stamina - PLAYER.staminaSprintDrain * 0.5 * dt);
      } else {
        p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
      }
      movePlayer(p, p.aiTarget.x, p.aiTarget.y, dt, maxSpeed);
    }
  }

  stepBall(world, state, dt, sounds);
  stepPosts(world, sounds);
  tryTrap(world, state, sounds);
  stepTackles(world, state, dt);
  const goal = stepOutOfBounds(world, state, sounds);
  if (goal) return;

  if (world.carrier) {
    state.possession[world.carrier.team] += dt;
    if (world.carrier.team === 0) pickControlled(world);
  }
  if (sounds) sounds.crowdBed(state.crowd);

  if (isOver(state)) {
    endMatch(world, state, sounds);
  }
}

export function endMatch(world, state, sounds) {
  const [a, b] = state.score;
  state.winner = a === b ? -1 : a > b ? 0 : 1;
  setPhase(state, PHASES.FULLTIME);
  if (sounds) sounds.whistle(2);
  const result = state.winner === -1
    ? 'Full time — honours even'
    : `Full time — ${TEAMS[state.winner].fullName} win`;
  logEvent(state, result, 'goal');
}

/** Start a fresh match from the title screen. */
export function startMatch(world, state, sounds) {
  state.score = [0, 0];
  state.goals = [];
  state.shots = [0, 0];
  state.passes = [0, 0];
  state.tackles = [0, 0];
  state.possession = [0, 0];
  state.timePlayed = 0;
  state.events = [];
  state.confetti = [];
  state.crowd = 0.4;
  state.goalScorer = null;
  state.winner = null;
  state.kickoffTeam = 0;
  for (const team of [0, 1]) {
    for (const p of world.players[team]) p.stamina = PLAYER.staminaMax;
  }
  resetKickoff(world, state);
  setPhase(state, PHASES.KICKOFF);
  logEvent(state, 'Kick-off — Meridian Strikers vs Harbour Rovers', 'info');
  if (sounds) sounds.whistle(1);
}
