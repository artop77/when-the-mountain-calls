// input.js — keyboard turns: arrows/WASD to move, digits and letters to
// answer an encounter, H for a herb, R to retry the seed, N for a new one.
// One keypress is one turn; nothing moves on its own.
import { hashSeed } from './rng.js';

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  W: [0, -1],
  S: [0, 1],
  A: [-1, 0],
  D: [1, 0],
};

function randomSeed() {
  const buf = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
    return buf[0] % 2147483647;
  }
  return hashSeed(String(Date.now()));
}

export function attachInput(holder, renderFn) {
  window.addEventListener('keydown', (event) => {
    const game = holder.game;
    const key = event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) {
      event.preventDefault();
    }
    if (game.phase === 'encounter') {
      if (game.encounterChoice(key.toLowerCase())) renderFn();
      return;
    }
    if (game.phase === 'over' || game.phase === 'won') {
      if (key === 'r' || key === 'R') {
        game.init(game.seed);
        renderFn();
      } else if (key === 'n' || key === 'N') {
        game.init(randomSeed());
        renderFn();
      }
      return;
    }
    if (key === 'h' || key === 'H') {
      if (game.useHerb()) renderFn();
      return;
    }
    // Wait a turn: rest where you stand and let the mountain move.
    if (key === '.' || key === 'x' || key === 'X') {
      game.turn += 1;
      game.enemiesAct();
      renderFn();
      return;
    }
    const step = MOVE_KEYS[key];
    if (step) {
      if (game.move(step[0], step[1])) renderFn();
      else renderFn();
    }
  });
}
