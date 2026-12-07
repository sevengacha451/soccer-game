# DOSSIER — LANTERN CUP (best-soccer-game-20261207-1600)

**What it is:** LANTERN CUP — a five-a-side soccer game under the lights:
Meridian Strikers (teal) vs Harbour Rovers (coral). One full match: kick-off,
90 match-minutes on the clock (3 real minutes), full-time whistle, scorers and
match stats. Original names, art, and sounds throughout — no commercial game
is copied.

## Controls

- **WASD / Arrow keys** — move (the ringed player is yours; control
  auto-switches to the team-mate nearest the ball)
- **SPACE** — pass to the best team-mate in the direction you are moving
- **X (hold)** — shoot; hold longer to charge power, release to strike
  (a charged shot rises and lands under the bar)
- **SHIFT** — sprint (drains stamina; tired players run slower and shoot weaker)
- **Click** — pass toward the pointer, or shoot when close to goal
- **P** pause · **M** mute · **R** play again after full time

## Features

- Passing, pressing, shooting and stamina that reward shaping a move:
  team-mates make supporting runs, two opponents press the carrier and tackle,
  the keeper holds his line and dives for shots, and a charged shot rises.
- Match rules: goals, throw-ins, corners, goal kicks, kick-offs after goals,
  a 90-minute clock, full time with scorers and stats (shots, passes, tackles,
  possession).
- Feel: a pass that travels (with a motion trail), a shot that rises (height +
  shrinking shadow), a crowd that jumps and confetti when the ball crosses the
  line, goal posts that deflect the ball, a net that catches it.
- Look: striped mown pitch with marked areas (boxes, spots, D-arcs, corner
  arcs, centre circle), readable kits with numbers, a ball that reads at speed,
  a live scoreboard (teams, score, clock, possession).
- Sound: all WebAudio synth (kicks, pass tick, post ping, whistle, crowd cheer
  and bed, goal horn) — no audio files, no network.
- Deterministic: seeded RNG (mulberry32), fixed 60 Hz step, no `Date.now()` /
  `Math.random()` in the simulation. `?seed=N` picks the seed.

## Files

| File | Job |
| --- | --- |
| `main.ts` | Hand-in program: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` with the vendored library |
| `serve.ts` | Tiny static server for local play (`node serve.ts` → http://localhost:8080) |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged |
| `game/index.html` | The page: full-window canvas, module script, screen-reader status line |
| `game/src/config.js` | Every tuning number, colour, team and formation in one place |
| `game/src/random.js` | Seeded RNG (mulberry32) + helpers |
| `game/src/audio.js` | Synthesized WebAudio sounds, no files |
| `game/src/input.js` | Keyboard, mouse and touch input, edge-triggered per step |
| `game/src/state.js` | Match state: phase, score, clock, events, crowd, confetti |
| `game/src/world.js` | Simulation: ball physics, player movement, AI, tackles, passes, shots, goals, restarts |
| `game/src/render.js` | Everything drawn: stands, crowd, pitch, goals, players, ball, HUD, banners, menus |
| `game/src/shots.js` | Staged screenshot scenes (`?shot=start\|play\|goal\|end&seed=1`) |
| `game/src/main.js` | Boot + fixed-step loop + shot mode |
| `tests/logic-tests.mjs` | Node logic tests (no browser needed) |

## Test results

- **Logic tests: 60 passed, 0 failed** (`node tests/logic-tests.mjs`).
  Covers: seeded RNG determinism, kick-off, passing, shooting, ball physics
  (rise and landing), goal detection, post deflection, throw-ins, goal kicks,
  tackles, stamina, clock (00:00 → 45:00 → 90:00), full time, possession,
  and full-match determinism (same seed → byte-identical match state).
- **AI-vs-AI balance (6 full matches, seeds 11–16):** 30 goals in 5 measured
  matches (~6 per match, ~14% shot conversion), 10–38 shots per team per
  match, 19–69 passes per team, tackles roughly even (e.g. seed 11: 3–3,
  shots 13–12, passes 56–43, tackles 23–23). Both teams score across seeds.
- **Determinism of the hand-in:** `main.ts` run twice into separate dirs —
  outputs byte-identical (`diff -r` clean). Dossier 744,321 bytes (< 1.5 MiB).
- **Live browser play-test** (real keyboard via CDP, seed 5): Enter starts the
  match, WASD dribbles, SPACE passes (control auto-switches to the receiver),
  a charged X shot **scored** (1–0, phase `goal`, ball settled in the net),
  SHIFT sprint drains stamina 100 → 67 in 1.5 s, P pauses/resumes, the clock
  advances. **0 console errors, 0 failed requests.**
- **Screenshots:** 4 JPEGs, 1280×800, 104–150 KiB each (cap 256 KiB),
  taken in the local Chromium from the game's own code (`?shot=…&seed=1`):
  `1-goal.jpg` (cover — GOAL! banner, confetti, ball in the net, 2–1 at 70:36),
  `2-play.jpg` (mid-match pass, 1–0 at 34:12), `3-start.jpg` (title screen),
  `4-end.jpg` (full time, 2–1, scorers and stats).
- **Gate caps checked:** `game/` 10 files / 74,971 bytes (caps 993 / 48 MiB);
  `index.html` 895 bytes; no network references anywhere in `game/`;
  all sources parse as ES modules.

## QC notes

- Bugs found by the tests and fixed in-session: AI shooting-angle formula was
  asymmetric (team 0 never shot); charged shots sailed over the bar (rise is
  now computed from the flight time so the ball lands under it); the keeper
  caught every fast shot (catch radius narrowed, positioning shades to the
  centre, dive added); a keeper who won the ball never distributed it (now
  holds 0.7 s, then passes out); the ball slid out of the net sideways during
  celebrations (the net now holds it inside the mouth); tackling was too fast
  to dribble against (hold 0.45 s → 0.65 s, dribble 158 → 172 u/s).
- Simplification, stated plainly: a ball over the goal line last touched by the
  defence is a corner, otherwise a goal kick; there are no halves, offside, or
  fouls — the match is one 90-minute period.
- No bundle, repo, push, or submit was done in this build session. Those steps
  await the user's approval in live chat.
