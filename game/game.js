// game.js — the run: keyboard turns, movement, gear gates, the shifting
// pass, death and the run's outcome. Pure logic: no DOM here, so the same
// code drives a human player, the staged screenshots and the drive-test.
import { makeRng } from './rng.js';
import { makeQuest } from './quest.js';
import {
  GEAR_BIT,
  GEAR_INFO,
  HAZARD_GEAR,
  MAP_H,
  MAP_W,
  REGION_NAMES,
  buildMap,
  makeEnemy,
  regionOf,
} from './map.js';
import { describeOptions, resolveChoice } from './encounter.js';

const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class Game {
  constructor(seed) {
    this.init(seed);
  }

  init(seed) {
    this.seed = seed >>> 0;
    this.rng = makeRng(this.seed);
    this.quest = makeQuest(this.rng);
    this.map = buildMap(this.rng, this.quest);
    this.enemies = this.map.enemies;
    this.player = { x: this.map.start.x, y: this.map.start.y, hp: 20, maxHp: 20, herbs: 2 };
    this.gear = new Set();
    this.turn = 0;
    this.phase = 'play';
    this.encounter = null;
    this.braced = false;
    this.encounterStaggered = false;
    this.logLines = [];
    this.visited = new Set([0]);
    this.foesBeaten = 0;
    this.objectiveDone = false;
    this.passShifted = false;
    this.shiftChanges = [];
    this.usedGates = new Set();
    this.deathCause = null;
    this.log(`Seed ${this.seed} — ${this.quest.title}.`);
    this.log(this.quest.intro);
    this.log(this.quest.clue);
  }

  // ---- map helpers ----
  tileAt(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '#';
    return this.map.grid[y][x];
  }

  setTile(x, y, ch) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    this.map.grid[y][x] = ch;
  }

  gearMask() {
    let m = 0;
    for (const g of this.gear) m |= GEAR_BIT[g] || 0;
    return m;
  }

  gearHas(name) {
    return this.gear.has(name);
  }

  // Can the adventurer step on (x, y) with this gear? Hazards need their gear.
  passable(x, y, mask = this.gearMask()) {
    const ch = this.tileAt(x, y);
    if (ch === '#') return false;
    const need = HAZARD_GEAR[ch];
    if (need && !(mask & GEAR_BIT[need])) return false;
    return true;
  }

  enemyAt(x, y) {
    for (const e of this.enemies) {
      if (e.x === x && e.y === y) return e;
    }
    return null;
  }

  isAdjacent(a, b) {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
  }

  adjacentEnemyAt(x, y) {
    for (const e of this.enemies) {
      if (Math.abs(e.x - x) + Math.abs(e.y - y) === 1) return e;
    }
    return null;
  }

  adjacentEnemy() {
    return this.adjacentEnemyAt(this.player.x, this.player.y);
  }

  nearestEnemy() {
    let best = null;
    let bestD = Infinity;
    for (const e of this.enemies) {
      const d = Math.abs(e.x - this.player.x) + Math.abs(e.y - this.player.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  beastEnemy() {
    return this.enemies.find((e) => e.isBeast) || null;
  }

  log(text) {
    this.logLines.push(text);
    if (this.logLines.length > 40) this.logLines.shift();
  }

  // ---- movement: one keyboard turn ----
  move(dx, dy) {
    if (this.phase !== 'play') return false;
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    const foe = this.enemyAt(nx, ny);
    if (foe) {
      this.turn += 1;
      this.startEncounter(foe);
      return true;
    }
    if (!this.passable(nx, ny)) {
      const ch = this.tileAt(nx, ny);
      const need = HAZARD_GEAR[ch];
      if (need) {
        this.log(`Blocked: ${ch === '=' ? 'the chasm yawns' : ch === '*' ? 'the ice wall stands' : ch === '%' ? 'the blizzard howls' : 'the dark swallows the way'} — you need a ${GEAR_INFO[need].name}.`);
      }
      return false;
    }
    this.player.x = nx;
    this.player.y = ny;
    this.turn += 1;
    this.afterPlayerStep();
    return true;
  }

  afterPlayerStep() {
    const { x, y } = this.player;
    const ch = this.tileAt(x, y);
    const key = `${x},${y}`;
    const gate = this.map.gates.find((g) => g.x === x && g.y === y);
    if (gate) this.usedGates.add(key);
    if (ch === '!') {
      const cache = this.map.caches.get(key);
      if (cache && !cache.taken) {
        cache.taken = true;
        this.setTile(x, y, '.');
        if (cache.gear === 'herb') {
          this.player.herbs += 1;
          this.log('You find a bitter herb. (+1 herb, H to use)');
        } else {
          this.gear.add(cache.gear);
          this.log(`You find a ${GEAR_INFO[cache.gear].name} — it opens: ${GEAR_INFO[cache.gear].opens}.`);
        }
      }
    }
    if (ch === '?') {
      const text = this.map.signs.get(key);
      if (text) this.log(`Sign: ${text}`);
    }
    if (this.quest.objectiveGlyph && ch === this.quest.objectiveGlyph) {
      this.completeObjective();
    }
    const r = regionOf(x, y);
    if (!this.visited.has(r)) {
      this.visited.add(r);
      this.log(`You enter Region ${r + 1} — ${REGION_NAMES[r]}.`);
    }
    if (this.objectiveDone && r === 0) {
      this.winRun();
      return;
    }
    const foe = this.adjacentEnemy();
    if (foe) {
      this.startEncounter(foe);
      return;
    }
    this.enemiesAct();
  }

  useHerb() {
    if (this.phase !== 'play') return false;
    if (this.player.herbs <= 0) {
      this.log('No herbs left.');
      return false;
    }
    if (this.player.hp >= this.player.maxHp) {
      this.log('You are already hale.');
      return false;
    }
    this.player.herbs -= 1;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 6);
    this.log(`You chew a bitter herb. HP ${this.player.hp}/${this.player.maxHp}.`);
    this.turn += 1;
    this.enemiesAct();
    return true;
  }

  // ---- foes ----
  // Can a foe step on (x, y)? Foes never cross hazards, caches, signs, the
  // objective or the trailhead, and never share a tile.
  enemyCanEnter(x, y, self) {
    const ch = this.tileAt(x, y);
    if (ch === '#' || HAZARD_GEAR[ch]) return false;
    if (ch === '!' || ch === '?' || ch === '&' || ch === 'X' || ch === 'S') return false;
    if (x === this.player.x && y === this.player.y) return false;
    for (const e of this.enemies) {
      if (e !== self && e.x === x && e.y === y) return false;
    }
    return true;
  }

  // One step toward (tx, ty) from `from`, minimising the distance; null if stuck.
  enemyStepToward(from, tx, ty, self) {
    let best = null;
    let bestD = Math.abs(from.x - tx) + Math.abs(from.y - ty);
    for (const [dx, dy] of DIRS4) {
      const nx = from.x + dx;
      const ny = from.y + dy;
      if (!this.enemyCanEnter(nx, ny, self)) continue;
      const d = Math.abs(nx - tx) + Math.abs(ny - ty);
      if (d < bestD) {
        bestD = d;
        best = { x: nx, y: ny };
      }
    }
    return best;
  }

  // One step away from (tx, ty); null if cornered.
  enemyStepAway(from, tx, ty, self) {
    let best = null;
    let bestD = Math.abs(from.x - tx) + Math.abs(from.y - ty);
    for (const [dx, dy] of DIRS4) {
      const nx = from.x + dx;
      const ny = from.y + dy;
      if (!this.enemyCanEnter(nx, ny, self)) continue;
      const d = Math.abs(nx - tx) + Math.abs(ny - ty);
      if (d > bestD) {
        bestD = d;
        best = { x: nx, y: ny };
      }
    }
    return best;
  }

  enemiesAct() {
    for (const e of [...this.enemies]) {
      if (this.phase !== 'play') return;
      if (this.isAdjacent(e, this.player)) {
        this.startEncounter(e);
        return;
      }
      const d = Math.abs(e.x - this.player.x) + Math.abs(e.y - this.player.y);
      if (d <= 7) {
        const step = this.enemyStepToward(e, this.player.x, this.player.y, e);
        if (step) {
          e.x = step.x;
          e.y = step.y;
        }
        if (this.isAdjacent(e, this.player)) {
          this.startEncounter(e);
          return;
        }
      } else if (this.rng.chance(0.3)) {
        const [dx, dy] = DIRS4[this.rng.int(4)];
        const nx = e.x + dx;
        const ny = e.y + dy;
        if (this.enemyCanEnter(nx, ny, e)) {
          e.x = nx;
          e.y = ny;
        }
      }
    }
  }

  // ---- encounters ----
  startEncounter(enemy) {
    if (this.phase !== 'play') return;
    this.phase = 'encounter';
    this.encounter = { enemy };
    this.braced = false;
    this.encounterStaggered = false;
    this.log(`A ${enemy.name} bars the trail!`);
  }

  endEncounter() {
    this.encounter = null;
    this.braced = false;
    this.encounterStaggered = false;
    if (this.phase === 'encounter') this.phase = 'play';
  }

  // After a choice: the fight goes on while the foe lives and stands next to you.
  afterChoice() {
    if (this.phase !== 'encounter' || !this.encounter) return;
    const e = this.encounter.enemy;
    if (!this.enemies.includes(e)) {
      this.endEncounter();
      return;
    }
    if (!this.isAdjacent(e, this.player)) {
      this.log(`You break away from the ${e.name}.`);
      this.endEncounter();
    }
  }

  encounterChoice(key) {
    if (this.phase !== 'encounter') return false;
    const map = { 1: '1', a: '1', 2: '2', f: '2', 3: '3', t: '3', 4: '4', l: '4' };
    const choice = map[key];
    if (!choice) return false;
    return resolveChoice(this, choice);
  }

  encounterOptions() {
    return this.phase === 'encounter' ? describeOptions(this) : [];
  }

  // Returns true when the foe died.
  damageEnemy(enemy, dmg) {
    enemy.hp -= dmg;
    if (enemy.hp > 0) return false;
    this.enemies.splice(this.enemies.indexOf(enemy), 1);
    this.foesBeaten += 1;
    this.log(`The ${enemy.name} falls.`);
    if (this.rng.chance(0.3)) {
      this.player.herbs += 1;
      this.log('It drops a bitter herb. (+1 herb)');
    }
    if (enemy.isBeast) this.completeObjective();
    if (this.phase === 'encounter') this.endEncounter();
    return true;
  }

  damagePlayer(dmg, cause) {
    this.player.hp -= dmg;
    this.log(`It hits you for ${dmg}. HP ${Math.max(0, this.player.hp)}/${this.player.maxHp}.`);
    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.phase = 'over';
      this.deathCause = cause;
      this.encounter = null;
      this.log(`You fall — ${cause}.`);
    }
  }

  // ---- quest, the shifting pass, and the end ----
  completeObjective() {
    if (this.objectiveDone) return;
    this.objectiveDone = true;
    if (this.quest.objectiveGlyph && this.map.objective) {
      this.setTile(this.map.objective.x, this.map.objective.y, '.');
    }
    this.log(this.quest.doneText);
    this.triggerPassShift();
  }

  triggerPassShift() {
    this.passShifted = true;
    const changes = [];
    const rng = this.rng;
    // Rockfall seals gates you already used — one at a time, and only while
    // the way back stays open (checked with a real path search).
    const gateKeys = rng.shuffle([...this.usedGates]);
    let sealed = 0;
    for (const k of gateKeys) {
      if (sealed >= 2) break;
      const [x, y] = k.split(',').map(Number);
      const gate = this.map.gates.find((g) => g.x === x && g.y === y);
      if (!gate) continue;
      const before = this.tileAt(x, y);
      this.setTile(x, y, '#');
      const wayBack = this.bfsPath(
        this.player.x,
        this.player.y,
        (px, py) => regionOf(px, py) === 0,
        this.gearMask(),
      );
      if (wayBack) {
        sealed += 1;
        changes.push(`Rockfall sealed the gate between Region ${gate.a + 1} and Region ${gate.b + 1}.`);
      } else {
        this.setTile(x, y, before);
      }
    }
    // New foes move into regions you have crossed.
    const visitedArr = [...this.visited];
    for (let i = 0; i < 3; i += 1) {
      const region = rng.pick(visitedArr);
      const pos = this.randomFloorInRegion(region, 30);
      if (!pos) continue;
      const type = rng.chance(0.6) ? 'wolf' : 'sprite';
      this.enemies.push(makeEnemy(type, pos.x, pos.y));
      changes.push(`A ${type === 'wolf' ? 'cave wolf' : 'stone sprite'} moved into Region ${region + 1}.`);
    }
    // Loose rocks litter the trail home.
    let rocks = 0;
    for (let i = 0; i < 8; i += 1) {
      const region = rng.pick(visitedArr);
      const pos = this.randomFloorInRegion(region, 30);
      if (pos && this.tileAt(pos.x, pos.y) === '.') {
        this.setTile(pos.x, pos.y, 'o');
        rocks += 1;
      }
    }
    if (rocks > 0) {
      changes.push(`Loose rocks now litter the trail in ${rocks} ${rocks === 1 ? 'place' : 'places'}.`);
    }
    // A new gap opens in a wall — the mountain gives as well as takes.
    const cut = this.randomWallCell();
    if (cut) {
      this.setTile(cut.x, cut.y, '+');
      changes.push(`A new gap opened in the wall near Region ${cut.region + 1}.`);
    }
    this.shiftChanges = changes;
    this.log('!!! THE PASS HAS CHANGED — the mountain shifts behind you !!!');
    for (const c of changes) this.log(c);
  }

  randomFloorInRegion(region, tries) {
    const rx = region % 3;
    const ry = Math.floor(region / 3);
    const x0 = rx * 30;
    const y0 = ry * 12;
    for (let i = 0; i < tries; i += 1) {
      const x = x0 + 1 + this.rng.int(28);
      const y = y0 + 1 + this.rng.int(10);
      const ch = this.tileAt(x, y);
      if ((ch === '.' || ch === ',') && !this.enemyAt(x, y) && !(x === this.player.x && y === this.player.y)) {
        return { x, y };
      }
    }
    return null;
  }

  randomWallCell() {
    for (let i = 0; i < 40; i += 1) {
      let x;
      let y;
      if (this.rng.chance(0.5)) {
        x = this.rng.pick([29, 59]);
        y = 1 + this.rng.int(34);
      } else {
        y = this.rng.pick([11, 23]);
        x = 1 + this.rng.int(88);
      }
      if (this.tileAt(x, y) === '#') return { x, y, region: regionOf(x, y) };
    }
    return null;
  }

  winRun() {
    this.phase = 'won';
    this.log('You reach the trailhead stone. The run is over.');
  }

  outcome() {
    if (this.phase === 'won') {
      return {
        kind: 'win',
        title: 'THE RUN ENDS — TRIUMPH',
        text: this.quest.winText,
        cause: null,
      };
    }
    if (this.phase === 'over') {
      return {
        kind: 'death',
        title: 'THE RUN ENDS — DEATH',
        text: `Cut down by ${this.deathCause || 'the mountain'} in Region ${regionOf(this.player.x, this.player.y) + 1}. ${this.quest.failText}`,
        cause: this.deathCause,
      };
    }
    return null;
  }

  stats() {
    return {
      turns: this.turn,
      regions: this.visited.size,
      foes: this.foesBeaten,
      gear: this.gear.size,
    };
  }

  // Dijkstra over (x, y, gear) states: stepping on a cache grows the gear
  // set, so the search itself finds the route through the gear gates. A step
  // onto a tile next to a foe costs extra, so routes go around fights when
  // they can and through them only when they must. Returns the list of
  // [dx, dy] steps, or null when no route exists.
  bfsPath(sx, sy, goalFn, mask) {
    const keyOf = (x, y, m) => `${x},${y},${m}`;
    const dist = new Map([[keyOf(sx, sy, mask), 0]]);
    const prev = new Map([[keyOf(sx, sy, mask), null]]);
    // A small binary heap of [cost, x, y, mask]: the open set.
    const heap = [[0, sx, sy, mask]];
    const heapPush = (item) => {
      heap.push(item);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        const tmp = heap[p];
        heap[p] = heap[i];
        heap[i] = tmp;
        i = p;
      }
    };
    const heapPop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length > 0) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1;
          const r = l + 1;
          let s = i;
          if (l < heap.length && heap[l][0] < heap[s][0]) s = l;
          if (r < heap.length && heap[r][0] < heap[s][0]) s = r;
          if (s === i) break;
          const tmp = heap[s];
          heap[s] = heap[i];
          heap[i] = tmp;
          i = s;
        }
      }
      return top;
    };
    while (heap.length > 0) {
      const [cost, x, y, m] = heapPop();
      if (cost > (dist.get(keyOf(x, y, m)) ?? Infinity)) continue;
      if (goalFn(x, y, m)) {
        const path = [];
        let k = keyOf(x, y, m);
        let cx = x;
        let cy = y;
        while (prev.get(k)) {
          const p = prev.get(k);
          path.unshift([cx - p.x, cy - p.y]);
          cx = p.x;
          cy = p.y;
          k = keyOf(cx, cy, p.m);
        }
        return path;
      }
      for (const [dx, dy] of DIRS4) {
        const nx = x + dx;
        const ny = y + dy;
        let nm = m;
        const ch = this.tileAt(nx, ny);
        if (ch === '!') {
          const c = this.map.caches.get(`${nx},${ny}`);
          if (c && !c.taken && GEAR_BIT[c.gear]) nm = m | GEAR_BIT[c.gear];
        }
        if (!this.passable(nx, ny, nm)) continue;
        // A step that ends next to a foe is a fight waiting to happen.
        const nearFoe = this.adjacentEnemyAt(nx, ny) !== null;
        const stepCost = 1 + (nearFoe && !goalFn(nx, ny, nm) ? 8 : 0);
        const nk = keyOf(nx, ny, nm);
        const nd = cost + stepCost;
        if (nd >= (dist.get(nk) ?? Infinity)) continue;
        dist.set(nk, nd);
        prev.set(nk, { x, y, m });
        heapPush([nd, nx, ny, nm]);
      }
    }
    return null;
  }
}
