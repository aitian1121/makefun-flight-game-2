// Deterministic randomness: the archipelago is the same on every visit,
// so a pilot can learn the coast the way a real mail pilot would.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    // xorshift32 — tiny, fast, good enough for trees and clouds.
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function rngRange(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function rngPick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

// Stable 2D hash for ground texture variation: same cell, same shade.
export function cellHash(x, z) {
  let h = Math.imul(Math.floor(x / 95), 374761393) + Math.imul(Math.floor(z / 95), 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth value noise built from layered sines — no tables, no assets.
export function ridgeNoise(x, z) {
  const a = Math.sin(x * 0.0041 + z * 0.0023) * 0.5;
  const b = Math.sin(x * -0.0017 + z * 0.0052 + 1.7) * 0.32;
  const c = Math.sin((x + z) * 0.0091 + 4.1) * 0.18;
  return a + b + c; // roughly -1..1
}
