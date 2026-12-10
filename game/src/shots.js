// shots.js — the four screenshot states.
//
// The screenshots are real renders of the game's own code: each shot
// builds a Game and plays it through real turns (walked with the game's
// own pathfinder and move rules, encounters resolved through the game's
// own resolver). Nothing here draws pixels by hand; it only drives the
// game to the moment the screenshot must show.
//
//   start  — fresh run at the Trailhead, panel full, quest and clue shown
//   play   — an ordinary encounter open, with its three-way choice
//   return — the objective done, backtracking through the changed pass
//   end    — the run over, outcome and credits on screen

import { findPath } from './map.js';
import { Game } from './main.js';

// Resolve an encounter met on a scripted walk with the safest usable
// option (most HP kept), so a screenshot walk never dies on the trail.
function chooseSafely(game) {
  const enc = game.encounter;
  let best = 0;
  let bestHp = -Infinity;
  enc.options.forEach((opt, i) => {
    if (opt.needs && !game.hasGear(opt.needs)) return;
    const hp = opt.effect.hp || 0;
    if (hp > bestHp) {
      bestHp = hp;
      best = i;
    }
  });
  game.choose(best);
}

// One trace line per stage, for diagnosing a scripted walk: position,
// turns, region, HP, and any open encounter. Exposed via window.__game.
function mark(game, stage) {
  game.trace = game.trace || [];
  game.trace.push(
    `${stage} p=${game.player.x},${game.player.y} t=${game.turns} r=${game.region} hp=${game.hp} enc=${game.encounter ? game.encounter.id : '-'}`,
  );
}

// Walk the adventurer along a path, one real turn per step. Encounters
// met on the way are resolved with the safest usable option, so a scripted
// walk never stalls on a menu.
function walkTo(game, target) {
  const path = findPath(game.grid, game.player, target);
  mark(game, `walk->${target.x},${target.y} len=${path.length}`);
  for (const step of path) {
    if (game.over) break;
    game.move(step.x - game.player.x, step.y - game.player.y);
    if (game.encounter) chooseSafely(game);
  }
  mark(game, `arrived ${target.x},${target.y}`);
}

// Collect every gear cache in the pass, nearest first.
function collectGear(game) {
  const spots = game.mountain.gearSpots.slice();
  while (spots.length > 0 && !game.over) {
    let best = null;
    let bestLen = Infinity;
    for (const spot of spots) {
      const path = findPath(game.grid, game.player, spot);
      if (path.length > 0 && path.length < bestLen) {
        best = spot;
        bestLen = path.length;
      }
    }
    if (!best) break;
    walkTo(game, best);
    spots.splice(spots.indexOf(best), 1);
  }
}

function buildStart(seed) {
  return new Game(seed);
}

function buildPlay(seed) {
  const game = new Game(seed);
  // Walk to the nearest encounter marker and open it.
  let target = null;
  let bestLen = Infinity;
  for (const spot of game.mountain.encounterSpots) {
    const path = findPath(game.grid, game.player, spot);
    if (path.length > 0 && path.length < bestLen) {
      target = spot;
      bestLen = path.length;
    }
  }
  if (target) walkTo(game, target);
  // walkTo auto-resolves; reopen the encounter for the screenshot by
  // stepping off and back on through the game's own trigger.
  if (!game.encounter && target) {
    game.triggerEncounterAt(target.x, target.y);
  }
  return game;
}

function buildReturn(seed) {
  const game = new Game(seed);
  collectGear(game);
  mark(game, 'geared');
  // Reach the goal and complete the objective through the real rules.
  walkTo(game, game.mountain.goal);
  game.completeObjective();
  mark(game, 'objective');
  // Start back: walk toward the Trailhead until the changed pass shows
  // (well into the return, past the summit and the sealed trail).
  const home = game.mountain.spawn;
  const path = findPath(game.grid, game.player, home);
  mark(game, `return-path len=${path.length}`);
  for (const step of path.slice(0, 26)) {
    if (game.over) break;
    game.move(step.x - game.player.x, step.y - game.player.y);
    if (game.encounter) chooseSafely(game);
  }
  mark(game, 'returned');
  return game;
}

function buildEnd(seed) {
  const game = new Game(seed);
  collectGear(game);
  mark(game, 'geared');
  walkTo(game, game.mountain.goal);
  game.completeObjective();
  mark(game, 'objective');
  // All the way home: the run ends at the Trailhead with the outcome.
  walkTo(game, game.mountain.spawn);
  game.checkHomecoming();
  mark(game, 'home');
  return game;
}

export function buildShot(name, seed) {
  if (name === 'play') return buildPlay(seed);
  if (name === 'return') return buildReturn(seed);
  if (name === 'end') return buildEnd(seed);
  return buildStart(seed);
}
