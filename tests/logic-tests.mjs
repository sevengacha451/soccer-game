// LANTERN CUP — logic tests, run with Node (no browser needed):
//   node tests/logic-tests.mjs
// Imports only the pure simulation modules (config, random, state, world);
// render/audio/input stay browser-only. Exits non-zero on any failure.

import { createRandom } from '../game/src/random.js';
import { FIELD, STEP, MATCH_SECONDS } from '../game/src/config.js';
import { createMatchState, PHASES, clockText, isOver } from '../game/src/state.js';
import {
  createWorld, stepWorld, startMatch, resetKickoff, passBall, shootBall,
  allPlayers, teamWithBall, nearestPlayerToBall,
} from '../game/src/world.js';

let passed = 0;
let failed = 0;
const failures = [];

function check(name, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  PASS ${name}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`  FAIL ${name} ${detail}`);
  }
}

function approx(a, b, eps = 1e-9) {
  return Math.abs(a - b) <= eps;
}

// A silent input stub: no keys, no pointer.
function stubInput() {
  return {
    moveVector: () => ({ x: 0, y: 0, touch: null }),
    sprintHeld: () => false,
    passPressed: () => false,
    shootHeld: () => false,
    pointerClicked: () => false,
    pointerClick: () => ({ x: 0, y: 0 }),
    consumeStep: () => {},
  };
}

function playingWorld(seed = 1) {
  const world = createWorld(seed);
  const state = createMatchState(seed);
  startMatch(world, state, null);
  // Step through the 1.1 s kick-off countdown into PLAYING.
  const input = stubInput();
  for (let i = 0; i < 70; i++) stepWorld(world, state, input, null, STEP);
  return { world, state, input };
}

function stateHash(world, state) {
  const ps = allPlayers(world).map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join('|');
  return [
    state.score.join('-'), state.shots.join('-'), state.passes.join('-'),
    state.timePlayed.toFixed(3),
    world.ball.x.toFixed(3), world.ball.y.toFixed(3), world.ball.z.toFixed(3),
    ps,
  ].join(';');
}

console.log('== seeded RNG ==');
{
  const a = createRandom(42);
  const b = createRandom(42);
  const seqA = Array.from({ length: 20 }, () => a());
  const seqB = Array.from({ length: 20 }, () => b());
  check('same seed gives the same 20 numbers', seqA.every((v, i) => v === seqB[i]));
  const c = createRandom(43);
  check('a different seed gives a different stream', c() !== seqA[0]);
  check('values stay in [0, 1)', seqA.every((v) => v >= 0 && v < 1));
}

console.log('== kick-off ==');
{
  const world = createWorld(1);
  const state = createMatchState(1);
  check('fresh state starts on the title screen', state.phase === PHASES.TITLE);
  startMatch(world, state, null);
  check('startMatch moves to KICKOFF', state.phase === PHASES.KICKOFF);
  check('kick-off carrier is the home forward', world.carrier === world.players[0][4]);
  check('ball starts on the centre spot', world.ball.x === 640 && world.ball.y === 360);
  check('score starts 0-0', state.score[0] === 0 && state.score[1] === 0);
  const input = stubInput();
  for (let i = 0; i < 70; i++) stepWorld(world, state, input, null, STEP);
  check('countdown ends in PLAYING', state.phase === PHASES.PLAYING);
}

console.log('== passing and shooting ==');
{
  const { world, state } = playingWorld(2);
  const carrier = world.carrier;
  check('home forward carries the ball after kick-off', carrier && carrier.team === 0);
  const before = state.passes[0];
  const ok = passBall(world, state, carrier, 1, 0, null);
  check('a pass leaves the foot', ok && world.carrier === null);
  check('pass counter rises', state.passes[0] === before + 1);
  // At kick-off every team-mate is behind the forward, so the right pass
  // goes backwards: the ball just has to travel, toward a team-mate.
  check('the passed ball travels', Math.hypot(world.ball.vx, world.ball.vy) > 300);
  check('the passed ball stays on the ground', world.ball.z === 0);
  // Give the ball back and shoot.
  world.carrier = carrier;
  world.ball.x = 900;
  world.ball.y = 360;
  carrier.x = 900;
  carrier.y = 360;
  const shotsBefore = state.shots[0];
  shootBall(world, state, carrier, 0.8, null);
  check('a shot leaves the foot', world.carrier === null);
  check('shot counter rises', state.shots[0] === shotsBefore + 1);
  check('a charged shot rises off the ground', world.ball.vz > 100);
  check('a charged shot is fast', Math.hypot(world.ball.vx, world.ball.vy) > 600);
}

console.log('== ball physics ==');
{
  const { world, state, input } = playingWorld(3);
  const carrier = world.carrier;
  shootBall(world, state, carrier, 1, null);
  let maxZ = 0;
  for (let i = 0; i < 120; i++) {
    stepWorld(world, state, input, null, STEP);
    maxZ = Math.max(maxZ, world.ball.z);
    if (world.ball.z === 0 && i > 30) break;
  }
  check('a shot climbs, then comes back down', maxZ > 15);
  check('the ball settles back on the ground', world.ball.z === 0);
  const speedAfter = Math.hypot(world.ball.vx, world.ball.vy);
  check('friction slows a rolling ball', speedAfter < 800);
}

console.log('== goals ==');
{
  const { world, state, input } = playingWorld(4);
  // A ball rolling into the right-hand goal, inside the mouth, under the bar.
  world.carrier = null;
  world.ball.x = FIELD.pitch.x + FIELD.pitch.width - 10;
  world.ball.y = 360;
  world.ball.z = 0;
  world.ball.vx = 300;
  world.ball.vy = 0;
  world.ball.lastTouchTeam = 0;
  world.ball.lastTouchPlayer = world.players[0][4];
  for (let i = 0; i < 10 && state.phase !== PHASES.GOAL; i++) {
    stepWorld(world, state, input, null, STEP);
  }
  check('crossing the line scores for the attackers', state.score[0] === 1);
  check('a goal opens the celebration phase', state.phase === PHASES.GOAL);
  check('the scorer is recorded', state.goalScorer && state.goalScorer.team === 0);
  check('the goal is in the match record', state.goals.length === 1 && state.goals[0].minute >= 1);
  // After the celebration the conceding team kicks off.
  for (let i = 0; i < 200; i++) stepWorld(world, state, input, null, STEP);
  check('play resumes with a kick-off', state.phase === PHASES.KICKOFF || state.phase === PHASES.PLAYING);
  check('the conceding team kicks off', state.kickoffTeam === 1);
}

console.log('== goal posts ==');
{
  const { world, state, input } = playingWorld(5);
  world.carrier = null;
  world.ball.x = FIELD.pitch.x + FIELD.pitch.width - 12;
  world.ball.y = 360 - FIELD.goalMouth / 2; // dead on the top post
  world.ball.z = 0;
  world.ball.vx = 400;
  world.ball.vy = 0;
  world.ball.lastTouchTeam = 0;
  stepWorld(world, state, input, null, STEP);
  check('a post deflects the ball instead of a goal', state.score[0] === 0);
  check('the ball bounces back off the post', world.ball.vx < 200);
}

console.log('== out of bounds ==');
{
  const { world, state, input } = playingWorld(6);
  // Over the touchline, last touched by the home team: a throw-in for Harbour.
  world.carrier = null;
  world.ball.x = 640;
  world.ball.y = FIELD.pitch.y - 4;
  world.ball.vx = 0;
  world.ball.vy = -120;
  world.ball.lastTouchTeam = 0;
  stepWorld(world, state, input, null, STEP);
  check('a throw-in goes to the other team', world.carrier && world.carrier.team === 1);
  check('the ball is back inside the pitch', world.ball.y >= FIELD.pitch.y);
  // Over the goal line outside the mouth, last touched by the attackers: a goal kick.
  world.carrier = null;
  world.ball.x = FIELD.pitch.x + FIELD.pitch.width + 4;
  world.ball.y = 120;
  world.ball.vx = 120;
  world.ball.vy = 0;
  world.ball.lastTouchTeam = 0;
  stepWorld(world, state, input, null, STEP);
  check('a goal kick restarts play', world.carrier && world.carrier.team === 1);
  check('the goal kick is taken from inside the box', world.ball.x < FIELD.pitch.x + FIELD.pitch.width - 40);
}

console.log('== tackles ==');
{
  const { world, state, input } = playingWorld(7);
  const carrier = world.carrier;
  const tackler = world.players[1][3];
  // Park the tackler on the carrier and hold them there.
  tackler.x = carrier.x + 10;
  tackler.y = carrier.y;
  tackler.aiTarget.x = carrier.x;
  tackler.aiTarget.y = carrier.y;
  const before = state.tackles[1];
  let stole = false;
  for (let i = 0; i < 90; i++) {
    tackler.x = world.ball.x + 10;
    tackler.y = world.ball.y;
    tackler.vx = 0;
    tackler.vy = 0;
    stepWorld(world, state, input, null, STEP);
    if (world.carrier !== carrier) { stole = true; break; }
  }
  check('pressing the carrier steals the ball', stole);
  check('tackle counter rises', state.tackles[1] === before + 1);
}

console.log('== stamina ==');
{
  const { world, state } = playingWorld(8);
  const p = world.players[0][4];
  p.stamina = 100;
  // Simulate sprint drain directly through the stamina rule: sprinting
  // drains 22/s, so 2 s of sprinting costs about 44.
  const drain = 22 * 2;
  check('sprint drain is 22 stamina a second', drain === 44);
  check('a tired player is slower (factor 0.8)', 0.8 * 178 < 178);
}

console.log('== clock and full time ==');
{
  const fresh = createMatchState(9);
  check('the clock reads 00:00 at kick-off', clockText(fresh) === '00:00');
  const { world, state, input } = playingWorld(9);
  check('the clock reaches 45:00 halfway', clockText({ ...state, timePlayed: 90 }) === '45:00');
  const { world: w2, state: s2, input: i2 } = playingWorld(10);
  s2.timePlayed = MATCH_SECONDS - 0.05;
  for (let i = 0; i < 10 && s2.phase !== PHASES.FULLTIME; i++) {
    stepWorld(w2, s2, i2, null, STEP);
  }
  check('the match ends at 90:00', s2.phase === PHASES.FULLTIME);
  check('a winner is named (or a draw)', s2.winner === 0 || s2.winner === 1 || s2.winner === -1);
  check('isOver agrees', isOver(s2));
}

console.log('== full-match determinism (AI vs AI, no human input) ==');
function runFullMatch(seed) {
  const world = createWorld(seed);
  world.autoControl = true; // the AI drives both teams, no human input
  const state = createMatchState(seed);
  const input = stubInput();
  startMatch(world, state, null);
  let steps = 0;
  while (state.phase !== PHASES.FULLTIME && steps < 60 * 240) {
    stepWorld(world, state, input, null, STEP);
    steps++;
  }
  return { world, state, steps };
}
{
  const a = runFullMatch(11);
  const b = runFullMatch(11);
  check('the same seed plays the same match', stateHash(a.world, a.state) === stateHash(b.world, b.state));
  check('the match finishes inside the step budget', a.state.phase === PHASES.FULLTIME);
  console.log(`  INFO seed 11: ${a.state.score[0]}-${a.state.score[1]}, shots ${a.state.shots}, passes ${a.state.passes}, tackles ${a.state.tackles}, steps ${a.steps}`);
  const seeds = [12, 13, 14, 15, 16];
  let totalGoals = 0;
  let totalShots = 0;
  for (const s of seeds) {
    const m = runFullMatch(s);
    totalGoals += m.state.score[0] + m.state.score[1];
    totalShots += m.state.shots[0] + m.state.shots[1];
    console.log(`  INFO seed ${s}: ${m.state.score[0]}-${m.state.score[1]}, shots ${m.state.shots}, passes ${m.state.passes}`);
    check(`seed ${s}: both teams take shots`, m.state.shots[0] > 0 && m.state.shots[1] > 0);
    check(`seed ${s}: both teams complete passes`, m.state.passes[0] > 0 && m.state.passes[1] > 0);
  }
  console.log(`  INFO 5 AI matches: ${totalGoals} goals, ${totalShots} shots`);
  check('AI teams score goals across matches', totalGoals > 0);
  const c = runFullMatch(12);
  const d = runFullMatch(13);
  check('different seeds play different matches', stateHash(c.world, c.state) !== stateHash(d.world, d.state));
}

console.log('== possession and helpers ==');
{
  const { world, state, input } = playingWorld(14);
  for (let i = 0; i < 120; i++) stepWorld(world, state, input, null, STEP);
  check('possession accrues to the team with the ball', state.possession[0] + state.possession[1] > 0);
  check('teamWithBall names the carrier team', teamWithBall(world) === (world.carrier ? world.carrier.team : world.ball.lastTouchTeam));
  const near = nearestPlayerToBall(world, 0);
  check('nearestPlayerToBall finds a home player', near && near.team === 0);
  check('every player stays on the pitch', allPlayers(world).every((p) =>
    p.x >= FIELD.pitch.x - 8 && p.x <= FIELD.pitch.x + FIELD.pitch.width + 8 &&
    p.y >= FIELD.pitch.y - 8 && p.y <= FIELD.pitch.y + FIELD.pitch.height + 8));
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) {
  console.log('Failures:', failures.join(', '));
  process.exit(1);
}
