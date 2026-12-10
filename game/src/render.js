// render.js — drawing the pass and the panel.
//
// One job: turn a game state into the page. The map is a <pre> of ASCII
// with one span per tile so the wall, the trail, the player and the
// dangers each read at a glance. The side panel carries everything the
// judge needs to see: seed, region, quest, clue, gear, HP and the log.
// The encounter box and the end screen are part of the same render.

// CSS class per tile character.
const TILE_CLASS = {
  '#': 't-wall',
  '.': 't-floor',
  '+': 't-door',
  '~': 't-water',
  '^': 't-cliff',
  T: 't-tree',
  o: 't-rock',
  '*': 't-star',
  g: 't-gear',
  '!': 't-mark',
  S: 't-shrine',
  B: 't-beast',
  X: 't-rubble',
};

function escapeHtml(ch) {
  return ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch;
}

// The map, player included, as coloured spans. The player is always @.
export function renderMap(grid, player) {
  const lines = [];
  for (let y = 0; y < grid.length; y++) {
    let line = '';
    for (let x = 0; x < grid[y].length; x++) {
      if (x === player.x && y === player.y) {
        line += '<span class="t-player">@</span>';
        continue;
      }
      const ch = grid[y][x];
      const cls = TILE_CLASS[ch] || 't-floor';
      line += `<span class="${cls}">${escapeHtml(ch)}</span>`;
    }
    lines.push(line);
  }
  return lines.join('\n');
}

function hpBar(hp, maxHp) {
  const filled = Math.max(0, Math.round((hp / maxHp) * 20));
  return '[' + '#'.repeat(filled) + '-'.repeat(20 - filled) + `] ${hp}/${maxHp}`;
}

function gearName(id) {
  const names = {
    rope: 'Climbing Rope',
    lantern: 'Storm Lantern',
    charm: 'Wolfbane Charm',
    meat: 'Dried Meat',
    herbs: 'Mountain Herbs',
    'goat-friend': 'Goat Friend',
  };
  return names[id] || id;
}

// The whole page for one state. `state` is the game object main.js owns.
export function render(state) {
  const $ = (id) => document.getElementById(id);
  const mapEl = $('map');
  if (mapEl) mapEl.innerHTML = renderMap(state.grid, state.player);

  const set = (id, text) => {
    const el = $(id);
    if (el) el.textContent = text;
  };
  set('seed', `Seed: ${state.seed}`);
  set('region', `Region: ${state.region} / 9 — ${state.regionName}`);
  set('quest', `Quest: ${state.quest.title}`);
  set('clue', state.quest.clue);
  set('gear', state.gear.length ? state.gear.map(gearName).join(', ') : '— none yet —');
  const needed = state.quest.gearNeeded;
  const gearRow = document.getElementById('gear');
  if (gearRow && !state.hasGear(needed)) {
    gearRow.textContent += `   (need: ${gearName(needed)} — ${state.quest.type === 'relic' ? 'Crag Steps, Region 4' : state.quest.type === 'curse' ? 'Old Mill Ford, Region 5' : 'Wolf Hollow, Region 3'})`;
  }
  set('hp', `HP ${hpBar(state.hp, state.maxHp)}`);
  set('turns', `Turns: ${state.turns}   •   Objective: ${state.objectiveDone ? 'DONE — return to the Trailhead' : state.quest.objective}`);
  set('phase', state.returning ? 'RETURN — the pass has changed' : state.objectiveDone ? 'OBJECTIVE DONE' : 'OUTWARD');

  const logEl = $('log');
  if (logEl) {
    logEl.innerHTML = state.log
      .slice(-8)
      .map((line) => `<div>${escapeHtml(line)}</div>`)
      .join('');
  }

  // Encounter box: the ordinary encounter and its real choice.
  const box = $('encounter');
  if (box) {
    if (state.encounter) {
      const enc = state.encounter;
      const options = enc.options
        .map((opt, i) => {
          const usable = !opt.needs || state.gear.includes(opt.needs);
          const need = opt.needs ? ` [needs ${gearName(opt.needs)}]` : '';
          const cls = usable ? '' : ' class="opt-locked"';
          return `<div${cls}>[${i + 1}] ${escapeHtml(opt.label)} — ${escapeHtml(opt.hint)}${need}</div>`;
        })
        .join('');
      box.innerHTML =
        `<div class="enc-title">ENCOUNTER — ${escapeHtml(enc.name)}</div>` +
        `<div class="enc-text">${escapeHtml(enc.text)}</div>` +
        `<div class="enc-options">${options}</div>` +
        `<div class="enc-keys">Press 1 / 2 / 3 to choose.</div>`;
      box.classList.remove('hidden');
    } else {
      box.classList.add('hidden');
      box.innerHTML = '';
    }
  }

  // End screen: the run's outcome, its numbers, and the credits line.
  const end = $('end');
  if (end) {
    if (state.over) {
      const win = state.outcome === 'win';
      end.innerHTML =
        `<div class="end-banner">${win ? '★ QUEST COMPLETE ★' : '✝ THE MOUNTAIN KEEPS YOU ✝'}</div>` +
        `<div class="end-text">${escapeHtml(state.outcomeText)}</div>` +
        `<div class="end-stats">Seed ${state.seed} • ${escapeHtml(state.quest.title)} • ${state.turns} turns • HP ${Math.max(0, state.hp)}/${state.maxHp} • Gear: ${state.gear.map(gearName).join(', ') || 'none'}</div>` +
        `<div class="end-credits">Art: original ASCII — no external assets. Press R to climb again.</div>`;
      end.classList.remove('hidden');
    } else {
      end.classList.add('hidden');
      end.innerHTML = '';
    }
  }
}
