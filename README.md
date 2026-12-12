# THE BRASS HEDGEROW — a clockwork garden maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/HasanAsgap/the-brass-hedgerow/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/HasanAsgap/the-brass-hedgerow/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Built for make.fun's [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200) bounty.

Nine clockwork gardens, brass seed-keys, beetle wardens, one way out.
An original, fully offline browser maze game: no network, no CDNs, no build step.

## How to play

You are the gardener. In each of the nine gardens:

1. **Gather every brass seed-key** hidden in the far rows of the maze.
2. **Reach the brass gate** (bottom-right) once it opens — that wins the garden.
3. **Avoid the beetle wardens.** They patrol the rows and chase when you come
   close. A touch costs a heart and sends you back to the gatehouse.
   Lose all 3 hearts — or let the garden clock run out three times — and the
   garden claims you.
4. **Collect pollen blossoms** for score, finish fast for a time bonus,
   and clear all nine gardens to reach the Heart of the Hedgerow.

The maze matters: gardens are braided (loops and shortcuts, not one forced
corridor), keys sit in far dead-ends so routing is a real decision, sprint
stamina trades speed against warden escapes, and the lantern pulse reveals
key directions and fills your field map — on a 12-second cooldown, so when
you spend it matters.

## Controls (keyboard plays the whole game)

| Key | Action |
|---|---|
| ← ↑ ↓ → / WASD | walk the rows |
| Shift | sprint (stamina) |
| Space | lantern pulse — reveals seed-keys & map |
| M | drop / remove a chalk marker |
| P | pause |
| R | restart garden |
| Enter | next garden |
| Q | sound on/off (starts muted) |
| 1–9 | revisit an unlocked garden |

## How to run

Open `game/index.html` in a desktop browser (1280×800 or larger), or serve this
folder statically. Everything ships inside the entry: `game/index.html`, `game/style.css`, `game/maze.js` (deterministic
generation + solvability), `game/game.js` (play, rendering, wardens,
audio), and `main.ts` (the hand-in program that emits the dossier). Screenshots live in
`screenshots/`. `node gatekeeper.mjs` re-proves every garden solvable,
every key and warden reachable, offline purity, and size limits.

Every garden is generated from a fixed seed and verified solvable
(start → each seed-key → gate) by the gatekeeper before shipping.
