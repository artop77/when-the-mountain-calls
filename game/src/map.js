// map.js — the seeded mountain pass.
//
// The pass is a 64x24 grid of ASCII tiles. Nine regions sit in a 3x3 grid,
// each a carved room, joined by corridors so every region can be reached
// from every other. The layout is fixed; the scatter inside it (trees,
// rocks, streams, cliffs) and the placement of gear and encounters come
// from the seed.
//
// Tiles:
//   # wall   . floor   + doorway   ~ stream   ^ cliff   T pine
//   o rock   * snowdrift / relic  g gear cache   ! encounter
//   S shrine   B beast den   X rubble (rockfall)

export const MAP_W = 64;
export const MAP_H = 24;

// The nine regions, in reading order. The name is what the side panel
// shows; the blurb is the line the log prints on first entry.
export const REGIONS = [
  { id: 1, name: 'Trailhead', blurb: 'Boots on the trail. The mountain waits.' },
  { id: 2, name: 'Pine Gate', blurb: 'Tall pines close over the path.' },
  { id: 3, name: 'Wolf Hollow', blurb: 'Something howls, far off. Or near.' },
  { id: 4, name: 'Crag Steps', blurb: 'Stone steps climb between the crags.' },
  { id: 5, name: 'Old Mill Ford', blurb: 'A ruined mill wheel turns in the stream.' },
  { id: 6, name: 'Shrine Hollow', blurb: 'Prayer flags snap in the wind.' },
  { id: 7, name: 'River Bend', blurb: 'The river bends cold around the rocks.' },
  { id: 8, name: 'Beast Crags', blurb: 'Claw marks score the cliff face.' },
  { id: 9, name: 'The Summit', blurb: 'The wind up here has teeth.' },
];

// Geometry of one region's room: 19 wide, 6 tall, 1-cell walls between.
export function regionRect(id) {
  const col = (id - 1) % 3;
  const row = Math.floor((id - 1) / 3);
  const x0 = 1 + col * 21;
  const y0 = 1 + row * 7;
  return { x0, y0, w: 19, h: 6, cx: x0 + 9, cy: y0 + 2 };
}

// Region id (1-9) for a cell, or 0 when the cell is corridor or wall.
export function regionAt(x, y) {
  for (const region of REGIONS) {
    const r = regionRect(region.id);
    if (x >= r.x0 && x < r.x0 + r.w && y >= r.y0 && y < r.y0 + r.h) return region.id;
  }
  return 0;
}

export function regionName(id) {
  const found = REGIONS.find((r) => r.id === id);
  return found ? found.name : 'Mountain Pass';
}

// Corridor lanes: the rows and columns the trails run on (the three
// region-centre rows and the three region-centre columns). Scatter and
// cliffs must never land on a lane: a single tree on a one-wide crossing
// would seal a whole region off from the pass.
const LANE_ROWS = [3, 10, 17];
const LANE_COLS = [10, 31, 52];
function isLane(x, y) {
  return LANE_ROWS.includes(y) || LANE_COLS.includes(x);
}

// Tiles the adventurer may step on.
export const WALKABLE = new Set(['.', '+', '~', 'g', '!', '*', 'S', 'B']);

export function isWalkable(tile) {
  return WALKABLE.has(tile);
}

function emptyGrid() {
  const grid = [];
  for (let y = 0; y < MAP_H; y++) grid.push(new Array(MAP_W).fill('#'));
  return grid;
}

function carveRoom(grid, rect) {
  for (let y = rect.y0; y < rect.y0 + rect.h; y++) {
    for (let x = rect.x0; x < rect.x0 + rect.w; x++) grid[y][x] = '.';
  }
}

function carveHCorridor(grid, x1, x2, y) {
  for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) {
    if (grid[y][x] === '#') grid[y][x] = '.';
  }
}

function carveVCorridor(grid, y1, y2, x) {
  for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) {
    if (grid[y][x] === '#') grid[y][x] = '.';
  }
}

// A random floor cell inside a region, clear of the centre 3x3.
function freeCellIn(grid, rng, id) {
  const r = regionRect(id);
  for (let tries = 0; tries < 60; tries++) {
    const x = rng.int(r.x0 + 1, r.x0 + r.w - 2);
    const y = rng.int(r.y0 + 1, r.y0 + r.h - 2);
    const nearCentre = Math.abs(x - r.cx) <= 1 && Math.abs(y - r.cy) <= 1;
    if (grid[y][x] === '.' && !nearCentre) return { x, y };
  }
  return { x: r.cx + 3, y: r.cy };
}

// Build the whole pass for a seed. `quest` carries the goal kind and the
// region the goal sits in. Returns the grid plus every placed thing.
export function buildMountain(rng, quest) {
  const grid = emptyGrid();

  // Rooms first.
  for (const region of REGIONS) carveRoom(grid, regionRect(region.id));

  // Corridors: every horizontal and vertical neighbour pair, so the
  // nine regions form one connected pass.
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const a = regionRect(row * 3 + col + 1);
      const b = regionRect(row * 3 + col + 2);
      carveHCorridor(grid, a.cx, b.cx, a.cy);
      grid[a.cy][b.x0 - 1] = '+';
      grid[a.cy][a.x0 + a.w] = '+';
    }
  }
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 2; row++) {
      const a = regionRect(row * 3 + col + 1);
      const b = regionRect((row + 1) * 3 + col + 1);
      carveVCorridor(grid, a.cy, b.cy, a.cx);
      grid[b.y0 - 1][a.cx] = '+';
      grid[a.y0 + a.h][a.cx] = '+';
    }
  }

  // Scatter: pines and rocks inside rooms, never on a centre, never on
  // a corridor lane (the trails stay clear, so every region stays open).
  for (const region of REGIONS) {
    const r = regionRect(region.id);
    for (let y = r.y0; y < r.y0 + r.h; y++) {
      for (let x = r.x0; x < r.x0 + r.w; x++) {
        if (x === r.cx && y === r.cy) continue;
        if (isLane(x, y)) continue;
        const roll = rng.float();
        if (roll < 0.05) grid[y][x] = 'T';
        else if (roll < 0.09) grid[y][x] = 'o';
      }
    }
  }

  // The stream bends through River Bend (region 7).
  const r7 = regionRect(7);
  for (let x = r7.x0 + 2; x < r7.x0 + r7.w - 2; x++) {
    const y = r7.y0 + 1 + ((x - r7.x0) % 3 === 0 ? 1 : 0);
    if (grid[y][x] === '.') grid[y][x] = '~';
  }

  // Cliffs crowd Beast Crags (region 8) — never on a corridor lane.
  const r8 = regionRect(8);
  for (let i = 0; i < 8; i++) {
    const x = rng.int(r8.x0 + 1, r8.x0 + r8.w - 2);
    const y = rng.int(r8.y0, r8.y0 + r8.h - 1);
    if (isLane(x, y)) continue;
    if (grid[y][x] === '.' && !(x === r8.cx && y === r8.cy)) grid[y][x] = '^';
  }

  // The quest goal: a relic cairn, a shrine, or a beast den.
  const goalRegion = regionRect(quest.goalRegion);
  const goal = { x: goalRegion.cx, y: goalRegion.cy - 1, kind: quest.goalTile };
  grid[goal.y][goal.x] = quest.goalTile;

  // Gear caches: one per gear id, each in its own home region.
  const gearSpots = [];
  for (const gear of quest.gearSpots) {
    const cell = freeCellIn(grid, rng, gear.region);
    grid[cell.y][cell.x] = 'g';
    gearSpots.push({ x: cell.x, y: cell.y, gearId: gear.id });
  }

  // Ordinary encounters: one marker in each middle region.
  const encounterSpots = [];
  for (const id of [2, 3, 4, 5, 6, 7, 8]) {
    const cell = freeCellIn(grid, rng, id);
    if (grid[cell.y][cell.x] !== '.') continue;
    grid[cell.y][cell.x] = '!';
    encounterSpots.push({ x: cell.x, y: cell.y, region: id });
  }

  const spawn = regionRect(1);
  return {
    grid,
    spawn: { x: spawn.cx, y: spawn.cy },
    goal,
    gearSpots,
    encounterSpots,
  };
}

// Breadth-first path over walkable tiles. Used by the screenshot shots
// to walk the adventurer through real turns, and by nothing else.
export function findPath(grid, from, to) {
  const key = (x, y) => `${x},${y}`;
  const prev = new Map();
  const queue = [from];
  prev.set(key(from.x, from.y), null);
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) {
      const path = [];
      let node = cur;
      while (node) {
        path.unshift(node);
        node = prev.get(key(node.x, node.y));
      }
      return path.slice(1);
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      if (!isWalkable(grid[ny][nx])) continue;
      if (prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return [];
}

// The return journey changes the pass. Called once, when the quest
// objective is complete: the old east trail is sealed by rockfall, a low
// trail opens beneath the cliffs, and snowdrifts blow across the high
// regions. Returns the lines the log should print about it.
export function applyReturnChange(grid, rng) {
  const lines = [];
  // Seal the corridor between Old Mill Ford (5) and Shrine Hollow (6).
  const r5 = regionRect(5);
  const r6 = regionRect(6);
  for (let x = r5.x0 + r5.w; x < r6.x0; x++) grid[r5.cy][x] = 'X';
  grid[r5.cy - 1][r5.x0 + r5.w] = 'X';
  grid[r5.cy + 1][r5.x0 + r5.w] = 'X';
  lines.push('Rockfall seals the old trail east of the mill ford!');
  // The slide also drops rubble on the north-south trail above it.
  const r2 = regionRect(2);
  const gapY = r2.y0 + r2.h; // the wall row between Pine Gate and the mill
  grid[gapY][r2.cx] = 'X';
  grid[gapY][r2.cx - 1] = 'X';
  lines.push('Rubble chokes the trail down from Pine Gate, too.');

  // A low trail opens along the foot of the pass (row y = 22).
  for (let x = 10; x <= 52; x++) {
    if (grid[22][x] === '#') grid[22][x] = '.';
  }
  grid[22][10] = '+';
  grid[22][52] = '+';
  // Doorways down to it from River Bend and the Summit's feet.
  const r7 = regionRect(7);
  const r9 = regionRect(9);
  for (let y = r7.y0 + r7.h; y <= 22; y++) if (grid[y][r7.cx] === '#') grid[y][r7.cx] = '.';
  for (let y = r9.y0 + r9.h; y <= 22; y++) if (grid[y][r9.cx] === '#') grid[y][r9.cx] = '.';
  grid[r7.y0 + r7.h][r7.cx] = '+';
  grid[r9.y0 + r9.h][r9.cx] = '+';
  lines.push('A low trail opens beneath the cliffs — the way back is new.');

  // Storm: snowdrifts across the high regions.
  let drifts = 0;
  for (let tries = 0; tries < 200 && drifts < 14; tries++) {
    const id = rng.pick([7, 8, 9]);
    const r = regionRect(id);
    const x = rng.int(r.x0, r.x0 + r.w - 1);
    const y = rng.int(r.y0, r.y0 + r.h - 1);
    if (grid[y][x] === '.') {
      grid[y][x] = '*';
      drifts++;
    }
  }
  lines.push('Snow blows sideways. The pass you knew is gone.');
  return lines;
}
