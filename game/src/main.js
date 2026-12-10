// main.js — the game itself: state, turns, and the rules that bind them.
//
// A turn is one keypress: move with arrows or WASD, answer an encounter
// with 1/2/3, restart with R. The mountain is seeded, the quest is one
// of three, gear gates the danger, and the way back is never the way in.

import { Rng } from './rng.js';
import {
  MAP_W,
  MAP_H,
  REGIONS,
  buildMountain,
  regionAt,
  regionName,
  isWalkable,
  applyReturnChange,
} from './map.js';
import { questForSeed, GEAR } from './quest.js';
import {
  BEAST_ENCOUNTER,
  encounterFor,
  resolveEncounter,
} from './encounter.js';
import { render } from './render.js';
import { buildShot } from './shots.js';

export class Game {
  constructor(seed) {
    this.seed = Number(seed) || 1;
    this.rng = new Rng(this.seed);
    this.quest = questForSeed(this.seed);
    this.mountain = buildMountain(this.rng, this.quest);
    this.grid = this.mountain.grid;
    this.player = { x: this.mountain.spawn.x, y: this.mountain.spawn.y };
    this.maxHp = 20;
    this.hp = 20;
    this.gear = [];
    this.turns = 0;
    this.log = [];
    this.encounter = null;
    this.encounterTile = null;
    this.region = 1;
    this.regionName = regionName(1);
    this.visited = new Set([1]);
    this.objectiveDone = false;
    this.returning = false;
    this.over = false;
    this.outcome = null;
    this.outcomeText = '';
    this.log.push(`Seed ${this.seed} — ${this.quest.title}.`);
    this.log.push(this.quest.clue);
    this.log.push('Search the pass for gear. The right gear opens the way.');
  }

  hasGear(id) {
    return this.gear.includes(id);
  }

  // One turn: step to a neighbouring cell, if the mountain allows it.
  move(dx, dy) {
    if (this.over || this.encounter) return false;
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) return false;
    const tile = this.grid[ny][nx];
    if (!isWalkable(tile)) return false;
    const destRegion = regionAt(nx, ny);
    // Gear gates the goal region: no rope, no summit; no lantern, no
    // shrine; no charm, no den.
    if (
      destRegion === this.quest.goalRegion &&
      !this.objectiveDone &&
      !this.hasGear(this.quest.gearNeeded)
    ) {
      this.log.push(
        `The way into ${regionName(destRegion)} is closed — you need the ${GEAR[this.quest.gearNeeded].name}.`,
      );
      return false;
    }
    this.player.x = nx;
    this.player.y = ny;
    this.turns++;

    if (destRegion !== 0 && destRegion !== this.region) {
      this.region = destRegion;
      this.regionName = regionName(destRegion);
      if (!this.visited.has(destRegion)) {
        this.visited.add(destRegion);
        const found = REGIONS.find((r) => r.id === destRegion);
        if (found) this.log.push(`${found.name} — ${found.blurb}`);
      }
    }

    if (tile === 'g') this.pickUpGear(nx, ny);
    else if (tile === '!') this.openEncounter(nx, ny);
    else if (nx === this.mountain.goal.x && ny === this.mountain.goal.y) this.reachGoal();

    if (this.returning && !this.over) this.checkHomecoming();
    if (this.hp <= 0 && !this.over) this.die();
    return true;
  }

  pickUpGear(x, y) {
    const spot = this.mountain.gearSpots.find((s) => s.x === x && s.y === y);
    if (!spot) return;
    this.grid[y][x] = '.';
    if (!this.hasGear(spot.gearId)) this.gear.push(spot.gearId);
    this.log.push(`Found: ${GEAR[spot.gearId].name}. ${GEAR[spot.gearId].blurb}`);
    if (spot.gearId === 'herbs') {
      this.hp = Math.min(this.maxHp, this.hp + 4);
      this.log.push('You chew a few leaves. +4 HP.');
    }
  }

  openEncounter(x, y) {
    this.encounter = encounterFor(this.rng, regionAt(x, y) || this.region);
    this.encounterTile = { x, y };
  }

  // Used by the screenshot shots to open an encounter on demand.
  triggerEncounterAt(x, y) {
    this.openEncounter(x, y);
  }

  // Stepping onto the goal tile.
  reachGoal() {
    if (this.objectiveDone) return;
    if (this.quest.type === 'beast') {
      this.encounter = BEAST_ENCOUNTER;
      this.encounterTile = { x: this.mountain.goal.x, y: this.mountain.goal.y };
      return;
    }
    this.completeObjective();
  }

  // The objective is done: the pass changes, and the way home is new.
  completeObjective() {
    if (this.objectiveDone) return;
    this.objectiveDone = true;
    this.returning = true;
    this.grid[this.mountain.goal.y][this.mountain.goal.x] = '.';
    this.log.push(this.quest.doneText);
    for (const line of applyReturnChange(this.grid, this.rng)) this.log.push(line);
    this.log.push('Now carry it home — back to the Trailhead, Region 1.');
  }

  // Answer the open encounter with option n (0-based).
  choose(n) {
    if (!this.encounter) return false;
    const enc = this.encounter;
    const fx = resolveEncounter(this, enc, n);
    if (!fx) {
      this.log.push('You cannot do that — you lack what it needs.');
      return false;
    }
    const tile = this.encounterTile;
    this.encounter = null;
    this.encounterTile = null;
    if (fx.flee) {
      // The beast stays: its den tile stays put.
      this.log.push('The den waits. You will have to come back ready.');
    } else if (tile) {
      this.grid[tile.y][tile.x] = '.';
    }
    if (enc.id === 'beast' && !fx.flee) this.completeObjective();
    if (this.hp <= 0 && !this.over) this.die();
    return true;
  }

  checkHomecoming() {
    if (!this.returning || this.over) return;
    if (regionAt(this.player.x, this.player.y) === 1) {
      this.over = true;
      this.outcome = 'win';
      this.outcomeText = this.quest.winText;
      this.log.push('You made it home. The run is over — and it is yours.');
    }
  }

  die() {
    this.over = true;
    this.outcome = 'dead';
    this.outcomeText =
      'Your strength gives out on the cold stone. The wind takes your name, and the mountain keeps another climber. The run is over.';
    this.log.push('You fall. The mountain keeps you.');
  }
}

// Boot: a ?shot= URL renders one scripted moment for the screenshots;
// otherwise the game waits for the keyboard.
function boot() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed')) || 1;
  let game;
  if (shot) {
    game = buildShot(shot, seed);
    window.__game = game;
    render(game);
    return;
  }
  game = new Game(seed);
  window.__game = game;
  render(game);
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'r') {
      window.location.reload();
      return;
    }
    if (game.over) return;
    const moves = {
      arrowup: [0, -1],
      w: [0, -1],
      arrowdown: [0, 1],
      s: [0, 1],
      arrowleft: [-1, 0],
      a: [-1, 0],
      arrowright: [1, 0],
      d: [1, 0],
    };
    if (game.encounter && ['1', '2', '3'].includes(key)) {
      game.choose(Number(key) - 1);
      render(game);
      return;
    }
    if (moves[key]) {
      event.preventDefault();
      game.move(moves[key][0], moves[key][1]);
      render(game);
    }
  });
}

boot();
