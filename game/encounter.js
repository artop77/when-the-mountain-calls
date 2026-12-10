// encounter.js — the tactical choice in an ordinary encounter.
// When a foe stands next to you the game pauses and offers four moves.
// Each one changes how the fight ends: damage, position, and who bleeds.
// STRIKE hits now. FALL BACK gives ground for a choke point. TORCH drives
// off wolves. LURE pulls the foe across loose rock, where it hurts itself.
export function isChokeTile(game, x, y) {
  if (game.tileAt(x, y) === '+') return true;
  const wall = (wx, wy) => game.tileAt(wx, wy) === '#';
  return (wall(x - 1, y) && wall(x + 1, y)) || (wall(x, y - 1) && wall(x, y + 1));
}

// A choke point (or being braced on one) makes your strikes hit harder and
// the foe's bites land softer.
export function chokeBonus(game) {
  return isChokeTile(game, game.player.x, game.player.y) || game.braced;
}

export function strikeDamage(game) {
  return 4 + (chokeBonus(game) ? 2 : 0);
}

export function enemyDamage(game, enemy) {
  const raw = enemy.dmg - (chokeBonus(game) ? Math.floor(enemy.dmg / 2) : 0);
  return Math.max(1, raw);
}

// The steps a lured foe would take toward you (at most two), so the menu can
// say honestly whether loose rock lies on its path. A lure starts by giving
// ground one step, so the foe has ground to charge across: the preview
// mirrors that, stepping you back first and then the foe forward.
export function lurePreview(game, enemy) {
  const dx = game.player.x - enemy.x;
  const dy = game.player.y - enemy.y;
  const axes = Math.abs(dx) >= Math.abs(dy)
    ? [[Math.sign(dx), 0], [0, Math.sign(dy)]]
    : [[0, Math.sign(dy)], [Math.sign(dx), 0]];
  let back = null;
  for (const [sx, sy] of axes) {
    if (sx === 0 && sy === 0) continue;
    const nx = game.player.x + sx;
    const ny = game.player.y + sy;
    if (game.passable(nx, ny) && !game.enemyAt(nx, ny)) {
      back = { x: nx, y: ny };
      break;
    }
  }
  if (!back) return { back: null, steps: [], rocks: 0 };
  const steps = [];
  let x = enemy.x;
  let y = enemy.y;
  let rocks = 0;
  for (let i = 0; i < 2; i += 1) {
    const s = game.enemyStepToward({ x, y }, back.x, back.y, enemy);
    if (!s) break;
    steps.push(s);
    if (game.tileAt(s.x, s.y) === 'o') rocks += 1;
    x = s.x;
    y = s.y;
  }
  return { back, steps, rocks };
}

// The step FALL BACK would take (one step directly away from the foe), or
// null when there is no room. Shared by the menu, the choice, and the pilot.
export function fallbackStep(game, enemy) {
  const dx = game.player.x - enemy.x;
  const dy = game.player.y - enemy.y;
  const axes = Math.abs(dx) >= Math.abs(dy)
    ? [[Math.sign(dx), 0], [0, Math.sign(dy)]]
    : [[0, Math.sign(dy)], [Math.sign(dx), 0]];
  for (const [sx, sy] of axes) {
    if (sx === 0 && sy === 0) continue;
    const nx = game.player.x + sx;
    const ny = game.player.y + sy;
    if (game.passable(nx, ny) && !game.enemyAt(nx, ny)) return { x: nx, y: ny };
  }
  return null;
}

export function describeOptions(game) {
  const e = game.encounter.enemy;
  const sd = strikeDamage(game);
  const choke = chokeBonus(game);
  const hasTorch = game.gearHas('torch');
  const preview = lurePreview(game, e);
  const rocks = preview.rocks;
  const steps = preview.steps;
  return [
    {
      key: '1',
      letter: 'A',
      name: 'STRIKE',
      enabled: true,
      detail:
        `Hit now for ${sd}${choke ? ' (choke +2)' : ''}. ` +
        (e.hp <= sd ? 'It dies.' : `It bites back for ${enemyDamage(game, e)} if it lives.`),
    },
    {
      key: '2',
      letter: 'F',
      name: 'FALL BACK',
      enabled: true,
      detail: choke
        ? 'Give ground 1 step; it follows. You hold the choke: its bites are halved.'
        : 'Give ground 1 step; it follows. Fall onto a narrow + pass to halve its bites and strike +2.',
    },
    {
      key: '3',
      letter: 'T',
      name: 'TORCH',
      enabled: hasTorch,
      detail: !hasTorch
        ? 'You carry no torch.'
        : e.type === 'wolf'
          ? 'Flame drives it off — it flees, no fight.'
          : 'It flinches from the flame: 2 damage, and it gives ground.',
    },
    {
      key: '4',
      letter: 'L',
      name: 'LURE',
      enabled: preview.back !== null,
      detail: preview.back === null
        ? 'No room to give ground — it will not be drawn out.'
        : rocks > 0
          ? `Give ground and shout — it charges ${steps.length} step${steps.length === 1 ? '' : 's'} across loose rock for ${4 * rocks} damage and staggers.`
          : 'Give ground and shout — it charges in angry and bites weaker (-2), but no loose rock lies between you.',
    },
  ];
}

// Resolve one encounter choice. Returns true when the choice was spent (a
// turn passed); false when nothing happened (no torch, no room to fall back).
export function resolveChoice(game, key) {
  const enc = game.encounter;
  if (!enc) return false;
  const e = enc.enemy;
  game.turn += 1;

  if (key === '1') {
    const dmg = strikeDamage(game);
    game.braced = false;
    game.log(`You strike the ${e.name} for ${dmg}.`);
    if (game.damageEnemy(e, dmg)) return true;
    if (game.encounterStaggered) {
      game.encounterStaggered = false;
      game.log(`It staggers, off balance — no bite this turn.`);
    } else {
      game.damagePlayer(enemyDamage(game, e), `a ${e.name.toLowerCase()}'s bite`);
    }
    game.afterChoice();
    return true;
  }

  if (key === '2') {
    const step = fallbackStep(game, e);
    if (!step) {
      game.turn -= 1;
      game.log('No room to fall back!');
      return false;
    }
    game.player.x = step.x;
    game.player.y = step.y;
    game.braced = isChokeTile(game, game.player.x, game.player.y);
    game.log(game.braced ? 'You fall back onto the narrow pass — braced.' : 'You give ground.');
    const follow = game.enemyStepToward(e, game.player.x, game.player.y, e);
    if (follow) {
      e.x = follow.x;
      e.y = follow.y;
    }
    game.afterChoice();
    return true;
  }

  if (key === '3') {
    if (!game.gearHas('torch')) {
      game.turn -= 1;
      game.log('You have no torch.');
      return false;
    }
    if (e.type === 'wolf') {
      game.log('You thrust the torch forward — the wolf yelps and flees.');
      for (let i = 0; i < 4; i += 1) {
        const step = game.enemyStepAway(e, game.player.x, game.player.y, e);
        if (!step) break;
        e.x = step.x;
        e.y = step.y;
      }
      game.endEncounter();
      return true;
    }
    game.log('The flame makes it flinch.');
    if (game.damageEnemy(e, 2)) return true;
    const step = game.enemyStepAway(e, game.player.x, game.player.y, e);
    if (step) {
      e.x = step.x;
      e.y = step.y;
    }
    game.afterChoice();
    return true;
  }

  if (key === '4') {
    // Lure: give ground one step, then the foe charges up to two steps toward
    // you — across whatever loose rock lies between. A staggered foe cannot
    // bite back; a merely angry one bites weaker.
    const preview = lurePreview(game, e);
    if (!preview.back) {
      game.turn -= 1;
      game.log('No room to draw it out.');
      return false;
    }
    game.player.x = preview.back.x;
    game.player.y = preview.back.y;
    game.log('You give ground, stamp and shout. It lunges at you.');
    for (const s of preview.steps) {
      e.x = s.x;
      e.y = s.y;
      if (game.tileAt(s.x, s.y) === 'o') {
        game.setTile(s.x, s.y, '.');
        game.log('The loose rocks give way under it!');
        if (game.damageEnemy(e, 4)) return true;
        game.encounterStaggered = true;
      }
    }
    if (game.isAdjacent(e, game.player)) {
      if (game.encounterStaggered) {
        game.encounterStaggered = false;
        game.log('It staggers, off balance — no bite this turn.');
      } else {
        game.damagePlayer(Math.max(1, e.dmg - 2), `a ${e.name.toLowerCase()}'s reckless bite`);
      }
    }
    game.afterChoice();
    return true;
  }

  game.turn -= 1;
  return false;
}
