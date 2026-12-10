// rng.js — seeded randomness for When the Mountain Calls.
//
// One deterministic generator drives the whole mountain: the same seed
// always builds the same pass, the same quest and the same encounters.
// Nothing here reads the clock or the network, so a run is reproducible
// from its seed alone.

// FNV-1a over a string, folded to a 32-bit unsigned seed.
export function hashSeed(value) {
  const text = String(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// Mulberry32: a tiny, fast, well-behaved 32-bit generator.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Small wrapper with the helpers the game needs.
export class Rng {
  constructor(seed) {
    this.next = mulberry32(hashSeed(seed));
  }

  // Float in [0, 1).
  float() {
    return this.next();
  }

  // Integer in [min, max] inclusive.
  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  // A die roll: 1..sides.
  dice(sides) {
    return 1 + Math.floor(this.next() * sides);
  }

  // True with probability p (0..1).
  chance(p) {
    return this.next() < p;
  }

  // One element of a non-empty array.
  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  // A shuffled copy of an array (Fisher-Yates).
  shuffle(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }
}
