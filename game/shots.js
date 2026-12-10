// shots.js — staged screenshots, played by the real rules.
// Each scene drives the actual game forward from a fresh run with a simple
// autopilot (breadth-first search over position and gear, re-planned every
// step), so the frame is what a short game really looks like and the same
// seed always gives the same frame. Nothing here is mocked.
import { regionOf } from './map.js';

// How the autopilot answers an encounter: strike, unless a torch can save a
// hurt adventurer from a wolf. Reckless runs always strike and never heal.
import { fallbackStep, isChokeTile, lurePreview } from './encounter.js';

export function autoEncounter(game, reckless) {
  let guard = 0;
  while (game.phase === 'encounter' && guard < 40) {
    guard += 1;
    const e = game.encounter.enemy;
    if (reckless) {
      game.encounterChoice('1');
      continue;
    }
    // A killing blow ends it now.
    const choke = isChokeTile(game, game.player.x, game.player.y) || game.braced;
    const strike = 4 + (choke ? 2 : 0);
    if (e.hp <= strike) {
      game.encounterChoice('1');
      continue;
    }
    // Flame drives a wolf off with no fight at all.
    if (e.type === 'wolf' && game.gearHas('torch') && game.player.hp <= 10) {
      game.encounterChoice('3');
      continue;
    }
    // Loose rock under a charge hurts it and leaves it staggered.
    const preview = lurePreview(game, e);
    if (preview.rocks > 0 && preview.back) {
      game.encounterChoice('4');
      continue;
    }
    // Fall back when the ground behind you is a choke point.
    const back = fallbackStep(game, e);
    if (back && isChokeTile(game, back.x, back.y) && !choke) {
      game.encounterChoice('2');
      continue;
    }
    game.encounterChoice('1');
    if (game.phase === 'over' || game.phase === 'won') return;
  }
}

// Greedy step toward a target when no searched route exists.
function greedyStepToward(game, tx, ty) {
  let best = null;
  let bestD = Math.abs(game.player.x - tx) + Math.abs(game.player.y - ty);
  for (const [dx, dy] of [[0, -1], [-1, 0], [0, 1], [1, 0]]) {
    const nx = game.player.x + dx;
    const ny = game.player.y + dy;
    if (!game.passable(nx, ny)) continue;
    const d = Math.abs(nx - tx) + Math.abs(ny - ty);
    if (d < bestD) {
      bestD = d;
      best = [dx, dy];
    }
  }
  return best;
}

// Play toward a goal. opts: goalAt(x, y, game) for the search, goalNow(game)
// for the live check, target(game) -> {x, y} for the greedy fallback,
// maxSteps, reckless. Returns 'goal', 'over', 'won', 'stuck' or 'timeout'.
// The searched path is cached and re-used step by step (re-planned only when
// a step stops being passable), so a long walk costs a few searches, not one
// per step. The goal is checked right after every move — before any
// encounter it opened is answered — so a shot can stop on the encounter menu.
export function autoPlayTo(game, opts) {
  const maxSteps = opts.maxSteps ?? 600;
  let steps = 0;
  let path = null;
  let pathFrom = null;
  while (steps < maxSteps) {
    if (game.phase === 'over') return 'over';
    if (game.phase === 'won') return 'won';
    if (opts.goalNow && opts.goalNow(game)) return 'goal';
    if (game.phase === 'encounter') {
      autoEncounter(game, !!opts.reckless);
      steps += 1;
      continue;
    }
    if (!opts.reckless && game.player.hp <= 8 && game.player.herbs > 0) {
      game.useHerb();
      steps += 1;
      continue;
    }
    // A fight can move you off the searched route (fall back, lure): the
    // cached path only holds while you still stand where it starts.
    if (!path || path.length === 0 || game.player.x !== pathFrom.x || game.player.y !== pathFrom.y) {
      path = game.bfsPath(game.player.x, game.player.y, (x, y) => opts.goalAt(x, y, game), game.gearMask());
      pathFrom = { x: game.player.x, y: game.player.y };
      if (!path || path.length === 0) {
        if (!opts.target) return 'stuck';
        const t = opts.target(game);
        if (!t) return 'stuck';
        const step = greedyStepToward(game, t.x, t.y);
        if (!step) return 'stuck';
        game.move(step[0], step[1]);
        steps += 1;
        if (opts.goalNow && opts.goalNow(game)) return 'goal';
        if (game.phase === 'encounter') autoEncounter(game, !!opts.reckless);
        continue;
      }
    }
    const [dx, dy] = path[0];
    const nx = game.player.x + dx;
    const ny = game.player.y + dy;
    if (!game.passable(nx, ny) && !game.enemyAt(nx, ny)) {
      path = null;
      continue;
    }
    const before = { x: game.player.x, y: game.player.y };
    path.shift();
    const moved = game.move(dx, dy);
    steps += 1;
    if (moved && (game.player.x !== before.x || game.player.y !== before.y)) {
      pathFrom = { x: game.player.x, y: game.player.y };
    } else {
      // Blocked, or bumping into a foe (which opens an encounter instead of
      // moving): the searched route no longer starts where you stand.
      path = null;
    }
    if (opts.goalNow && opts.goalNow(game)) return 'goal';
    if (game.phase === 'encounter') autoEncounter(game, !!opts.reckless);
  }
  return 'timeout';
}

// A reckless run: hunt the nearest foe, always strike, never heal — the
// mountain wins. Used for the death screenshot and the death drive-test.
// A foe that cannot be reached (behind a gear gate) is skipped, not chased
// forever; the run ends when no foe can be reached or the mountain wins.
export function recklessRun(game, maxTurns) {
  const skipped = new Set();
  let guard = 0;
  while (game.phase === 'play' && guard < (maxTurns ?? 900)) {
    guard += 1;
    const foes = game.enemies
      .filter((e) => !skipped.has(e))
      .sort((a, b) => Math.abs(a.x - game.player.x) + Math.abs(a.y - game.player.y) - (Math.abs(b.x - game.player.x) + Math.abs(b.y - game.player.y)));
    if (foes.length === 0) return game.phase;
    const foe = foes[0];
    const r = autoPlayTo(game, {
      goalAt: (x, y, g) => g.adjacentEnemyAt(x, y) !== null,
      goalNow: (g) => g.phase === 'encounter',
      target: () => ({ x: foe.x, y: foe.y }),
      maxSteps: 80,
      reckless: true,
    });
    if (game.phase === 'encounter') autoEncounter(game, true);
    if (r === 'stuck' || r === 'timeout') skipped.add(foe);
  }
  return game.phase;
}

// Set `game` to the named scene and return the screen to draw.
export function stageShot(name, game) {
  if (name === 'cover') {
    // Walk to the Rope cache, so the cover already shows a piece of gear
    // found (Rope ✓) beside the seed, region, quest, clue and map.
    let rope = null;
    for (const [key, cache] of game.map.caches) {
      if (cache.gear === 'rope') {
        const [x, y] = key.split(',').map(Number);
        rope = { x, y };
      }
    }
    autoPlayTo(game, {
      goalAt: (x, y) => rope !== null && x === rope.x && y === rope.y,
      goalNow: (g) => g.gearHas('rope'),
      target: () => rope,
      maxSteps: 80,
    });
    return { screen: 'play' };
  }
  if (name === 'encounter') {
    autoPlayTo(game, {
      goalAt: (x, y, g) => g.adjacentEnemyAt(x, y) !== null,
      goalNow: (g) => g.phase === 'encounter',
      target: (g) => {
        const foe = g.nearestEnemy();
        return foe ? { x: foe.x, y: foe.y } : null;
      },
      maxSteps: 300,
    });
    return { screen: game.phase };
  }
  if (name === 'return') {
    const obj = game.map.objective;
    if (game.quest.kind === 'beast') {
      autoPlayTo(game, {
        goalAt: (x, y, g) => {
          const b = g.beastEnemy();
          return b !== null && Math.abs(b.x - x) + Math.abs(b.y - y) === 1;
        },
        goalNow: (g) => g.objectiveDone,
        target: (g) => {
          const b = g.beastEnemy();
          return b ? { x: b.x, y: b.y } : null;
        },
        maxSteps: 600,
      });
    } else {
      autoPlayTo(game, {
        goalAt: (x, y) => obj !== null && x === obj.x && y === obj.y,
        goalNow: (g) => g.objectiveDone,
        target: () => (obj ? { x: obj.x, y: obj.y } : null),
        maxSteps: 600,
      });
    }
    if (!game.objectiveDone) return { screen: game.phase };
    // Walk home a few steps, so the frame shows the changed pass mid-return
    // instead of the trailhead.
    let back = 0;
    while (back < 10 && game.phase === 'play') {
      const r = autoPlayTo(game, {
        goalAt: (x, y) => regionOf(x, y) === 0,
        goalNow: (g) => g.phase === 'won',
        target: () => ({ x: 15, y: 5 }),
        maxSteps: 1,
      });
      if (r === 'won' || r === 'over') break;
      back += 1;
    }
    return { screen: 'play' };
  }
  if (name === 'end') {
    recklessRun(game, 900);
    return { screen: game.phase };
  }
  return { screen: 'play' };
}
