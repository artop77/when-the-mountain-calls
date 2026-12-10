// map.js — the seeded mountain pass: nine connected regions, terrain,
// hazards that gear must open, supply caches, signposts and foes.
// The pass is a 90x36 grid in a 3x3 grid of regions (30x12 each). Region
// borders are rock walls with a narrow pass (+) at each shared edge, so
// every region is reachable and every crossing is a choke point.
export const MAP_W = 90;
export const MAP_H = 36;
export const REGION_W = 30;
export const REGION_H = 12;

export const REGION_NAMES = [
  'Pinefoot Trailhead',
  'Whispering Pines',
  'Stone Steps',
  'Goat Hollow',
  'Frostbite Shelf',
  'The Chasm Cut',
  'Sunken Shrine',
  'Icewall Rise',
  'The Summit Call',
];

// Gear: what it is called and what danger it opens.
export const GEAR_INFO = {
  rope: { name: 'Rope', opens: 'cross the chasm' },
  lantern: { name: 'Lantern', opens: 'enter dark passages' },
  crampons: { name: 'Crampons', opens: 'climb ice walls' },
  cloak: { name: 'Warm Cloak', opens: 'cross blizzards' },
  torch: { name: 'Torch', opens: 'drive off wolves' },
};

// Hazard glyph -> the gear that opens it.
export const HAZARD_GEAR = {
  '=': 'rope',
  '*': 'crampons',
  D: 'lantern',
  ':': 'lantern',
  '%': 'cloak',
};

export const GEAR_BIT = { rope: 1, lantern: 2, crampons: 4, cloak: 8, torch: 16 };

export const ENEMY_TYPES = {
  wolf: { glyph: 'w', name: 'Cave Wolf', hp: 8, dmg: 3 },
  sprite: { glyph: 's', name: 'Stone Sprite', hp: 10, dmg: 4 },
  beast: { glyph: 'B', name: 'The Grey Beast', hp: 16, dmg: 5 },
};

// The region (1-9) where each piece of gear is cached, so the quest panel
// can tell the player where to look for the gear its hazard needs.
export const GEAR_REGION = { rope: 2, torch: 2, lantern: 3, cloak: 4, crampons: 5 };

export function makeEnemy(type, x, y) {
  const t = ENEMY_TYPES[type];
  return { type, glyph: t.glyph, name: t.name, hp: t.hp, maxHp: t.hp, dmg: t.dmg, x, y, isBeast: type === 'beast' };
}

export function regionOf(x, y) {
  return Math.floor(y / REGION_H) * 3 + Math.floor(x / REGION_W);
}

export function regionRect(index) {
  const rx = index % 3;
  const ry = Math.floor(index / 3);
  return {
    x0: rx * REGION_W,
    y0: ry * REGION_H,
    x1: rx * REGION_W + REGION_W - 1,
    y1: ry * REGION_H + REGION_H - 1,
  };
}

// Terrain scatter per region: glyph -> chance a floor cell becomes it.
const BIOMES = [
  { ',': 0.22, T: 0.04 },
  { T: 0.16, ',': 0.14 },
  { '#': 0.07, o: 0.02 },
  { ',': 0.18, o: 0.06 },
  { '*': 0.04, ',': 0.06 },
  {},
  { ':': 0.1, ',': 0.05 },
  { '*': 0.1, '#': 0.03 },
  { '%': 0.05, ',': 0.05 },
];

// Where each cache sits: gear caches first, so the gate gear is always found
// in an earlier region than the hazard it opens.
const CACHE_PLAN = [
  { gear: 'rope', region: 1 },
  { gear: 'torch', region: 1 },
  { gear: 'lantern', region: 2 },
  { gear: 'cloak', region: 3 },
  { gear: 'crampons', region: 4 },
  { gear: 'herb', region: 4 },
  { gear: 'herb', region: 6 },
];

const ENEMY_PLAN = [
  { type: 'wolf', region: 1, n: 2 },
  { type: 'wolf', region: 2, n: 2 },
  { type: 'wolf', region: 4, n: 2 },
  { type: 'sprite', region: 5, n: 2 },
  { type: 'sprite', region: 6, n: 1 },
];

function isPlainFloor(ch) {
  return ch === '.' || ch === ',';
}

// A random interior tile of a region that is plain floor, or null.
function randomFloorTile(rng, grid, region, tries) {
  const r = regionRect(region);
  for (let i = 0; i < tries; i += 1) {
    const x = r.x0 + 1 + rng.int(REGION_W - 2);
    const y = r.y0 + 1 + rng.int(REGION_H - 2);
    if (isPlainFloor(grid[y][x])) return { x, y };
  }
  for (let y = r.y0 + 1; y <= r.y1 - 1; y += 1) {
    for (let x = r.x0 + 1; x <= r.x1 - 1; x += 1) {
      if (isPlainFloor(grid[y][x])) return { x, y };
    }
  }
  return null;
}

export function buildMap(rng, quest) {
  const grid = [];
  for (let y = 0; y < MAP_H; y += 1) grid.push(new Array(MAP_W).fill('.'));

  // Outer border: the mountain holds you in.
  for (let x = 0; x < MAP_W; x += 1) {
    grid[0][x] = '#';
    grid[MAP_H - 1][x] = '#';
  }
  for (let y = 0; y < MAP_H; y += 1) {
    grid[y][0] = '#';
    grid[y][MAP_W - 1] = '#';
  }

  // Region walls with one narrow pass (+) on each shared edge.
  const gates = [];
  for (let ry = 0; ry < 2; ry += 1) {
    const y = (ry + 1) * REGION_H - 1;
    for (let x = 1; x < MAP_W - 1; x += 1) grid[y][x] = '#';
    for (let rx = 0; rx < 3; rx += 1) {
      const x = rx * REGION_W + 15;
      grid[y][x] = '+';
      gates.push({ x, y, a: ry * 3 + rx, b: (ry + 1) * 3 + rx });
    }
  }
  for (let rx = 0; rx < 2; rx += 1) {
    const x = (rx + 1) * REGION_W - 1;
    for (let y = 1; y < MAP_H - 1; y += 1) grid[y][x] = '#';
    for (let ry = 0; ry < 3; ry += 1) {
      const y = ry * REGION_H + 6;
      grid[y][x] = '+';
      gates.push({ x, y, a: ry * 3 + rx, b: ry * 3 + rx + 1 });
    }
  }

  // Biome scatter inside each region (never on a wall or a gate).
  for (let region = 0; region < 9; region += 1) {
    const r = regionRect(region);
    const biome = BIOMES[region];
    for (let y = r.y0 + 1; y <= r.y1 - 1; y += 1) {
      for (let x = r.x0 + 1; x <= r.x1 - 1; x += 1) {
        const roll = rng.next();
        let acc = 0;
        for (const [glyph, chance] of Object.entries(biome)) {
          acc += chance;
          if (roll < acc) {
            grid[y][x] = glyph;
            break;
          }
        }
      }
    }
  }

  // The Chasm Cut (region 6) is always split by a chasm band: only a rope
  // carries you across. Its gates stay open; the band is the gate.
  const chasmY = regionRect(5).y0 + 5;
  for (let x = regionRect(5).x0 + 1; x <= regionRect(5).x1 - 1; x += 1) {
    grid[chasmY][x] = '=';
  }

  // The quest region's gates are its hazard: you cannot enter without the gear.
  for (const gate of gates) {
    if (gate.a === quest.target || gate.b === quest.target) {
      grid[gate.y][gate.x] = quest.hazard;
    }
  }
  // The same hazard litters the quest region itself.
  if (quest.hazard === '*') {
    const r = regionRect(quest.target);
    for (let i = 0; i < 14; i += 1) {
      const t = randomFloorTile(rng, grid, quest.target, 10);
      if (t) grid[t.y][t.x] = '*';
    }
  } else if (quest.hazard === '%') {
    for (let i = 0; i < 12; i += 1) {
      const t = randomFloorTile(rng, grid, quest.target, 10);
      if (t) grid[t.y][t.x] = '%';
    }
  } else if (quest.hazard === 'D') {
    for (let i = 0; i < 16; i += 1) {
      const t = randomFloorTile(rng, grid, quest.target, 10);
      if (t) grid[t.y][t.x] = ':';
    }
  }

  // The trailhead stone, where the run starts and must end.
  const start = { x: 15, y: 5 };
  grid[start.y][start.x] = 'S';

  // Supply caches.
  const caches = new Map();
  for (const plan of CACHE_PLAN) {
    const t = randomFloorTile(rng, grid, plan.region, 60);
    if (!t) continue;
    grid[t.y][t.x] = '!';
    caches.set(`${t.x},${t.y}`, { gear: plan.gear, taken: false });
  }

  // Signposts: one carries the true clue, one a word from the mountain.
  const signs = new Map();
  grid[3][10] = '?';
  signs.set('10,3', quest.clue);
  grid[16][40] = '?';
  signs.set('40,16', 'The mountain listens. The stones remember every step.');

  // The quest objective: a relic, an altar, or the beast itself.
  let objective = null;
  if (quest.kind === 'beast') {
    const t = randomFloorTile(rng, grid, quest.target, 80);
    objective = { x: t ? t.x : 45, y: t ? t.y : 30, glyph: null, beast: true };
  } else {
    const t = randomFloorTile(rng, grid, quest.target, 80);
    const pos = t || { x: 45, y: 30 };
    grid[pos.y][pos.x] = quest.objectiveGlyph;
    objective = { x: pos.x, y: pos.y, glyph: quest.objectiveGlyph, beast: false };
  }

  // Foes, kept clear of the start, the caches and the objective.
  const enemies = [];
  const placed = [];
  const clearOf = (x, y) => {
    if (Math.abs(x - start.x) + Math.abs(y - start.y) <= 4) return false;
    if (objective && Math.abs(x - objective.x) + Math.abs(y - objective.y) <= 1) return false;
    for (const p of placed) {
      if (Math.abs(x - p.x) + Math.abs(y - p.y) <= 2) return false;
    }
    return true;
  };
  for (const plan of ENEMY_PLAN) {
    for (let i = 0; i < plan.n; i += 1) {
      let spot = null;
      for (let tries = 0; tries < 60 && !spot; tries += 1) {
        const t = randomFloorTile(rng, grid, plan.region, 1);
        if (t && clearOf(t.x, t.y)) spot = t;
      }
      if (!spot) continue;
      const enemy = makeEnemy(plan.type, spot.x, spot.y);
      enemies.push(enemy);
      placed.push(spot);
      // Loose rocks near a wolf make the LURE choice worth taking.
      if (plan.type === 'wolf' && rng.chance(0.7)) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = spot.x + dx;
          const ny = spot.y + dy;
          if (isPlainFloor(grid[ny][nx]) && rng.chance(0.6)) grid[ny][nx] = 'o';
        }
      }
    }
  }
  if (quest.kind === 'beast') {
    const beast = makeEnemy('beast', objective.x, objective.y);
    enemies.push(beast);
  }

  return { grid, gates, caches, signs, objective, start, enemies };
}
