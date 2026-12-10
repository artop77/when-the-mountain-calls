# When the Mountain Calls

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/artop77/when-the-mountain-calls/rank.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/artop77/when-the-mountain-calls/reward.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike for the make.fun bounty **When the Mountain Calls**.
One seed builds one mountain pass of nine connected regions, one adventurer
(`@`), and exactly one quest: recover a relic, break a curse, or drive out a
beast. A true clue names the goal; gear found in the pass gates the danger;
the way back is never the way in — the pass changes behind you. Death ends
the run, and the run reports its outcome.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Move with arrows or WASD. Answer encounters with `1` / `2` / `3`. Restart
with `R`. No network, no build step — plain static files under `game/`.

## Shots

`shots.json` lists the four screenshots in `screenshots/`, each a real render
of the game's own code at `?shot=start|play|return|end&seed=1`:
start, an ordinary encounter with a real choice, the changed pass on the
return journey, and the run's end with its outcome.

Art: original ASCII — no external assets.
