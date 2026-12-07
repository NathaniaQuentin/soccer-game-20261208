# Tidebreak Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/NathaniaQuentin/soccer-game-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/NathaniaQuentin/soccer-game-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Five-a-side soccer under the floodlights — an original HTML5 canvas game built
for the make.fun "Make the best soccer game" bounty.

**Cobalt Tide** (blue) vs **Crimson Kestrels** (red) on a striped, floodlit
pitch: two goals, two teams, a ball with real lift on charged shots, a
scoreboard and a clock, and a match that can end. Win the quarter-final, the
semi-final and the final to lift the Tidebreak Cup.

## How it plays

- **Passing, pressing, shooting and stamina** — shape a move instead of
  chasing the ball: pass to the best-placed teammate, sprint on a stamina
  budget, and charge a shot that rises over the keeper.
- **A crowd that reacts** — the stands jump and roar on every goal, the
  whistle blows at kickoff and full time, and every kick, pass and save has
  its own synthesized sound (WebAudio, no audio files).
- **Three difficulties** — Amateur, Pro and Legend: faster pressing, sharper
  shooting and a harder keeper as you climb.
- **Cup mode** — a three-round knockout bracket with golden-goal extra time
  and a shots-on-target tiebreak; quick matches are a straight 2-minute game.

## Controls

| Key | Action |
|---|---|
| WASD / arrows | Move |
| Space (hold, release) | Shoot — hold to charge, a full charge rises |
| X | Pass to the best-placed teammate |
| Shift | Sprint (drains stamina) |
| Click the pitch | Shoot at that spot |
| Tab | Switch controlled player |
| 1 / 2 / 3 | Quick match / Cup run / How to play |
| 4 / 5 / 6 | Difficulty: Amateur / Pro / Legend |
| P | Pause |
| M | Mute |

## Run it

Serve `game/` with any static server and open `index.html` in desktop Chrome:

```
node serve.ts   # serves game/ on http://localhost:8080
```

No build step, no network requests, no dependencies beyond the browser.

## Entry

`main.ts` (Node 22, standard library only) hands the game in: it copies
`game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library.
