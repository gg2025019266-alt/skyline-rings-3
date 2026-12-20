# Skyline Rings — 12 Rings, Valley Course, Scored Landing

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/gg2025019266-alt/skyline-rings-3/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/gg2025019266-alt/skyline-rings-3/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original chase-view flight game in pure canvas — no assets, no network,
works offline from `game/index.html`.

## How to play

1. **Take off** from Skyline Field: hold **Shift** for throttle, pull **W**
   past 90 kt to rotate.
2. **Thread 12 rings** in order down the valley. The next ring glows gold
   with a dashed guide beam; centre hits earn a bullseye bonus, and the
   HUD tracks speed, altitude, vertical speed, heading, throttle, score,
   ring pips and distance to the next ring.
3. **Land** on the far strip: a soft, centred, slow touchdown earns up to
   2,100 points. Finish with an S–D grade and a saved best score.

Controls: **W/S** pitch · **A/D** bank · **Shift/Ctrl** throttle ·
**Space** boost · **P** pause · **R** restart · **Enter** start.

Stall too slow and you sink; touch the valley floor, run off the strip or
overshoot and the flight ends in a crash report.

## Package

- `game/` — the playable static game (`index.html`, `src/game.js`, `src/style.css`)
- `screenshots/` — 4 real renders: takeoff, ring run, final approach, results
- `main.ts` — validates the package and writes `dossier.json` via the
  vendored `vendor/makefun-game.ts` (`node main.ts`, Node 22)

MIT licensed. Built for the make.fun flight-game bounty.
