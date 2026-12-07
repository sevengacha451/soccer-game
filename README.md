# soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/sevengacha451/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/sevengacha451/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

LANTERN CUP — a five-a-side soccer game under the lights: Meridian Strikers vs Harbour Rovers, ninety minutes, one cup. Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network, the game is plain static files under `game/`.

## Play

- **WASD / Arrow keys** — move (the ringed player is yours; control switches to the team-mate nearest the ball)
- **SPACE** — pass to the best team-mate in the direction you are moving
- **X (hold)** — shoot; hold longer to charge power, release to strike (shots rise)
- **SHIFT** — sprint (drains stamina; tired players run slower and shoot weaker)
- **Click** — pass toward the pointer, or shoot when close to goal
- **P** — pause · **M** — mute · **R** — play again after full time

## The game

- Full match: kick-off, 90 match-minutes on the clock (3 real minutes), full-time whistle, scorers and match stats.
- Passing, pressing, shooting and stamina that reward shaping a move: team-mates make supporting runs, opponents press the carrier and tackle, the keeper holds his line and dives for shots, and a charged shot rises over the keeper.
- Goals, throw-ins, corners and goal kicks; a crowd that jumps when the ball crosses the line, confetti, and synthesized WebAudio sound (kicks, whistle, crowd, goal horn) — no audio files.
- Deterministic: a seeded simulation at a fixed 60 Hz step, so the same seed plays the same match. `?seed=N` picks the seed; `?shot=start|play|goal|end&seed=1` stages the screenshot scenes.
- Tests: `node tests/logic-tests.mjs` (60 checks: physics, goals, posts, restarts, tackles, clock, full-match determinism).

---

<sub>Entered on [make.fun](https://make.fun/?ref=6n1w52gy&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
