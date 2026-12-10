# When the Mountain Calls — ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/artop77/when-the-mountain-calls-ascii/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/artop77/when-the-mountain-calls-ascii/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original browser ASCII roguelike, built for [When the Mountain Calls: The ASCII Roguelike](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) on make.fun.

One adventurer, `@`, crosses a seeded mountain pass of **nine connected regions**, one keyboard turn at a time. Each seed sets exactly **one quest** — recover the Sun Relic, break the mountain curse, or drive out the Grey Beast — and a **true clue** names the region where the objective really waits. Gear found in the pass gates danger: a Rope crosses the chasm, a Lantern enters the dark, Crampons climb the ice, a Warm Cloak crosses the blizzard. Finish the quest and the pass **shifts behind you** — rockfall seals the gates you used, new foes move in, loose rocks litter the trail, a new gap opens in a wall. Death ends the run, and the run reports its outcome.

## The fight that decides it

Every ordinary encounter pauses the game and offers a real tactical choice, and the choice changes how it ends:

- **STRIKE** — hit now. Stronger on a choke point, where the foe's bites are halved.
- **FALL BACK** — give ground one step; the foe follows. Fall onto a narrow `+` pass and you are braced.
- **TORCH** — flame drives a wolf off with no fight; other foes flinch and give ground.
- **LURE** — shout and pull the foe toward you. Cross loose rock `o` and it hurts itself and staggers.

## Play

```sh
node serve.ts        # game/ on http://localhost:8080
```

Arrows/WASD move · in a fight: `1` strike, `2` fall back, `3` torch, `4` lure (or `A`/`F`/`T`/`L`) · `H` herb · `R` retry the seed · `N` new seed. `?seed=20261210` replays a seed; `?shot=cover|encounter|return|end` stages a screenshot scene; `?autotest=1` runs the end-to-end drive-test in the page.

## Files

- `game/rng.js` — seeded random numbers (mulberry32); every random choice comes from the seed.
- `game/map.js` — the nine-region pass: terrain, hazards, caches, signs, foes.
- `game/quest.js` — one quest per seed, with its true clue.
- `game/encounter.js` — the tactical choice in an ordinary encounter.
- `game/game.js` — the run: turns, movement, gear gates, the shifting pass, death and outcome.
- `game/render.js` — the ASCII map and the panels (seed, region, quest, clue, gear).
- `game/input.js` — keyboard turns.
- `game/shots.js` — staged screenshots, played by the real rules with an autopilot.
- `game/autotest.js` — the drive-test: nine regions, gear gating, pass shift, win, death.
- `game/main.js` — boot: play, stage a shot, or run the drive-test.
- `main.ts` — hand-in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's game library.

## Verified locally (10 Dec 2026, headless Chrome)

- **Drive-test in the browser (`?autotest=1`): PASS 37/37** — nine regions reachable on 5 seeds, one quest per seed with a true clue, every hazard blocks without its gear and opens with it, the objective completes by playing, the pass shifts (7 changes listed), the way back stays open, the run can be won (turn 176), death ends the run with an outcome (turn 118), zero console errors.
- **Scripted keyboard input:** 5 real key presses moved `@` from (15,5) to (18,7), turn 0→5.
- **No network:** 0 external requests, 0 failed requests while playing and screenshotting.
- **Screenshots (1280×800 JPEG):** `1-cover.jpg` 207,477 bytes, `2-encounter.jpg` 220,143 bytes, `3-return.jpg` 221,345 bytes, `4-end.jpg` 54,639 bytes — each under the 256 KiB cap.
- **Sizes:** `game/` 68,472 bytes in 11 files, `game/index.html` 4,393 bytes — well under the caps.

## Credits

All ASCII art is original, drawn for this game. No third-party assets are used.
