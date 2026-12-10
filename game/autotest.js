// autotest.js — the drive-test: play the real game end to end and check
// every promise in the brief. Runs in the browser (?autotest=1) and writes
// PASS/FAIL lines to #test-status. No mocks: it plays through the same
// Game, the same turns and the same encounters a human would.
import { Game } from './game.js';
import { GEAR_BIT, HAZARD_GEAR, regionOf } from './map.js';
import { autoPlayTo, recklessRun } from './shots.js';

export function runAutotest() {
  const lines = [];
  let pass = 0;
  let fail = 0;
  const check = (name, ok, detail) => {
    lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}: ${detail}`);
    if (ok) pass += 1;
    else fail += 1;
  };

  // 1. Nine regions, one quest, a true clue, on several seeds.
  for (const seed of [20261210, 7, 42, 99, 12345]) {
    const g = new Game(seed);
    const fullGear = 31;
    const seen = new Set();
    for (let region = 0; region < 9; region += 1) {
      const r = g.map.grid;
      let tx = -1;
      let ty = -1;
      outer: for (let y = 1; y < r.length - 1; y += 1) {
        for (let x = 1; x < r[y].length - 1; x += 1) {
          if (regionOf(x, y) === region && (r[y][x] === '.' || r[y][x] === ',')) {
            tx = x;
            ty = y;
            break outer;
          }
        }
      }
      if (tx >= 0 && g.bfsPath(g.player.x, g.player.y, (x, y) => x === tx && y === ty, fullGear)) {
        seen.add(region);
      }
    }
    check(`seed ${seed} reaches all 9 regions`, seen.size === 9, `${seen.size}/9 reachable`);
    check(`seed ${seed} has one quest`, ['relic', 'curse', 'beast'].includes(g.quest.kind), g.quest.title);
    check(
      `seed ${seed} clue names the true region`,
      g.quest.clue.includes(`Region ${g.quest.target + 1}`),
      g.quest.clue,
    );
    if (g.quest.kind === 'beast') {
      check(`seed ${seed} beast dens in its region`, !!g.beastEnemy() && regionOf(g.beastEnemy().x, g.beastEnemy().y) === g.quest.target, g.beastEnemy() ? `beast at ${g.beastEnemy().x},${g.beastEnemy().y}` : 'no beast');
    } else {
      check(
        `seed ${seed} objective sits in its region`,
        !!g.map.objective && regionOf(g.map.objective.x, g.map.objective.y) === g.quest.target,
        `objective at ${g.map.objective.x},${g.map.objective.y} region ${regionOf(g.map.objective.x, g.map.objective.y) + 1}`,
      );
    }
  }

  // 2. Gear gates danger: each hazard blocks without its gear, opens with it.
  // Tested on a scratch tile, so the check does not depend on the hazard
  // happening to appear on this seed's map.
  const g = new Game(20261210);
  const scratch = { x: g.player.x, y: g.player.y + 1 };
  for (const [ch, gear] of Object.entries(HAZARD_GEAR)) {
    const before = g.tileAt(scratch.x, scratch.y);
    g.setTile(scratch.x, scratch.y, ch);
    check(`hazard ${ch} blocks without ${gear}`, !g.passable(scratch.x, scratch.y, 0), `tile ${scratch.x},${scratch.y}`);
    check(`hazard ${ch} opens with ${gear}`, g.passable(scratch.x, scratch.y, GEAR_BIT[gear]), `tile ${scratch.x},${scratch.y}`);
    g.setTile(scratch.x, scratch.y, before);
  }

  // 3. The objective completes, the pass shifts, and the way back stays open.
  const gr = new Game(20261210);
  const obj = gr.map.objective;
  if (gr.quest.kind === 'beast') {
    autoPlayTo(gr, {
      goalAt: (x, y, gg) => {
        const b = gg.beastEnemy();
        return b !== null && Math.abs(b.x - x) + Math.abs(b.y - y) === 1;
      },
      goalNow: (gg) => gg.objectiveDone,
      target: (gg) => {
        const b = gg.beastEnemy();
        return b ? { x: b.x, y: b.y } : null;
      },
      maxSteps: 900,
    });
  } else {
    autoPlayTo(gr, {
      goalAt: (x, y) => obj !== null && x === obj.x && y === obj.y,
      goalNow: (gg) => gg.objectiveDone,
      target: () => (obj ? { x: obj.x, y: obj.y } : null),
      maxSteps: 900,
    });
  }
  check('objective completes by playing', gr.objectiveDone, `turn ${gr.turn}, phase ${gr.phase}, quest ${gr.quest.title}`);
  check('pass shifts after the objective', gr.passShifted && gr.shiftChanges.length >= 3, gr.shiftChanges.join(' | '));
  check(
    'way back stays open after the shift',
    gr.objectiveDone && !!gr.bfsPath(gr.player.x, gr.player.y, (x, y) => regionOf(x, y) === 0, gr.gearMask()),
    gr.objectiveDone ? 'BFS to Region 1 with current gear' : 'objective never completed, so no shift to check',
  );

  // 4. The run can be won: walk home after the objective.
  autoPlayTo(gr, {
    goalAt: (x, y) => regionOf(x, y) === 0,
    goalNow: (gg) => gg.phase === 'won',
    target: () => ({ x: 15, y: 5 }),
    maxSteps: 900,
  });
  check('run can be won', gr.phase === 'won', `turn ${gr.turn}, outcome: ${gr.outcome() ? gr.outcome().title : 'none'}`);

  // 5. Death ends the run and reports its outcome.
  const gd = new Game(20261210);
  recklessRun(gd, 1200);
  check('death ends the run', gd.phase === 'over', `turn ${gd.turn}, cause: ${gd.deathCause}`);
  const oc = gd.outcome();
  check('death reports an outcome', !!oc && oc.text.length > 20, oc ? oc.text : 'no outcome');

  // 6. No console errors were raised while all of this ran.
  const errors = (typeof window !== 'undefined' && window.__errors) || [];
  check('zero console errors', errors.length === 0, errors.length === 0 ? 'none raised' : errors.slice(0, 3).join(' | '));

  lines.push(`AUTOTEST ${fail === 0 ? 'PASS' : 'FAIL'} ${pass}/${pass + fail}`);
  return { lines, ok: fail === 0 };
}
