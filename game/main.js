// main.js — boot the game: normal play, a staged screenshot (?shot=), or the
// drive-test (?autotest=1). The game is turn-based and renders on state
// change; nothing ticks on its own.
import { Game } from './game.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';
import { runAutotest } from './autotest.js';

if (typeof window !== 'undefined') {
  window.__errors = [];
  window.addEventListener('error', (event) => {
    window.__errors.push(String(event.message || event.error || 'error'));
  });
}

const params = new URLSearchParams(window.location.search);
const rawSeed = Number(params.get('seed'));
const seed = Number.isFinite(rawSeed) && rawSeed > 0 ? Math.floor(rawSeed) : 20261210;

const holder = { game: new Game(seed) };
if (typeof window !== 'undefined') window.__game = holder.game;

const shot = params.get('shot');
const autotest = params.get('autotest');
const knownShots = new Set(['cover', 'encounter', 'return', 'end']);
if (shot) {
  if (!knownShots.has(shot)) console.warn(`unknown ?shot=${shot}; playing normally`);
  const staged = knownShots.has(shot) ? stageShot(shot, holder.game) : { screen: 'play' };
  render(holder.game);
  document.title = `shot:${shot}:${staged.screen}`;
} else if (autotest) {
  const result = runAutotest();
  const el = document.getElementById('test-status');
  if (el) el.textContent = result.lines.join('\n');
  document.title = result.ok ? 'AUTOTEST PASS' : 'AUTOTEST FAIL';
  render(holder.game);
} else {
  render(holder.game);
  attachInput(holder, () => render(holder.game));
}
