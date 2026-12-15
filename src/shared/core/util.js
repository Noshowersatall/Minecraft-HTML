'use strict';
// ===== Shared utilities (runs in main thread AND in the worldgen worker) =====
const WORLD_MIN_Y = -64, WORLD_HEIGHT = 384, WORLD_MAX_Y = WORLD_MIN_Y + WORLD_HEIGHT - 1; // -64..319
const SECTIONS = WORLD_HEIGHT / 16; // 24
const NETHER_HEIGHT_SECTIONS = 8;   // nether uses y 0..127 (stored with same section layout, offset applies)
const SEA_LEVEL = 63;

function hash32(a, b, c, d) {
  // deterministic integer hash of up to 4 ints -> uint32
  let h = 0x9E3779B1 ^ (a | 0);
  h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B);
  h ^= (b | 0) + 0x632BE5AB; h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35);
  h ^= (c | 0) + 0x1B873593; h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B);
  h ^= (d | 0) + 0x7FEB352D; h = Math.imul(h ^ (h >>> 15), 0x846CA68B);
  return (h ^ (h >>> 16)) >>> 0;
}

// Small fast seeded RNG (mulberry32)
function RNG(seed) {
  let s = seed >>> 0;
  const r = function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (n) => Math.floor(r() * n);
  r.range = (a, b) => a + Math.floor(r() * (b - a + 1));
  return r;
}

// Java String.hashCode for text seeds; numeric seeds parsed as 64-bit
function seedFromString(str) {
  str = String(str).trim();
  if (str === '') return null;
  if (/^-?\d+$/.test(str)) {
    try {
      let b = BigInt(str);
      const min = -(1n << 63n), max = (1n << 63n) - 1n;
      if (b >= min && b <= max) return b.toString();
    } catch (e) { }
  }
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  return String(h);
}
function randomSeedString() {
  const hi = BigInt(Math.floor(Math.random() * 0x7fffffff)) * (Math.random() < 0.5 ? -1n : 1n);
  const lo = BigInt(Math.floor(Math.random() * 0xffffffff));
  return ((hi << 32n) | lo).toString();
}
// fold 64-bit seed string to a 32-bit int for our noise
function seedTo32(seedStr) {
  let b = BigInt(seedStr);
  b = BigInt.asUintN(64, b);
  const lo = Number(b & 0xffffffffn), hi = Number(b >> 32n);
  return hash32(lo, hi, 0x51ed, 0x2701);
}

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function smoothstep(e0, e1, x) { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
function chunkKey(cx, cz) { return cx * 4194304 + (cz + 2097152); } // numeric, collision-free for |cz| < 2^21
function keyCX(k) { return Math.floor(k / 4194304); }
function keyCZ(k) { return k - Math.floor(k / 4194304) * 4194304 - 2097152; }
