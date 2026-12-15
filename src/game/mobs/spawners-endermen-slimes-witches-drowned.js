// ===== Round 2b: dungeon loot, monster spawners, endermen, slimes, witches, drowned, thrown items =====

// ---- loot tables (structure of vanilla chests/simple_dungeon: three pools). Entries for items this game does not
// have yet (saddle, name tag, music discs, horse armor, enchanted book, enchanted golden apple, melon/pumpkin/beetroot
// seeds) keep their weight but produce nothing, so the odds of the remaining items match vanilla.
const LOOT_TABLES = {
  simple_dungeon: [
    { rolls: [1, 3], entries: [[null, 20], ['golden_apple', 15], [null, 2], [null, 2], [null, 15], [null, 15], [null, 20], [null, 10], [null, 15], [null, 5], [null, 10]] },
    { rolls: [1, 4], entries: [['iron_ingot', 10, 1, 4], ['gold_ingot', 5, 1, 4], ['bread', 20], ['wheat', 20, 1, 4], ['bucket', 10], ['redstone', 15, 1, 4], ['coal', 15, 1, 4], [null, 10], [null, 10], [null, 10]] },
    { rolls: [3, 3], entries: [['bone', 10, 1, 8], ['gunpowder', 10, 1, 8], ['rotten_flesh', 10, 1, 8], ['string', 10, 1, 8]] },
  ],
  // chests/abandoned_mineshaft (entries this game lacks keep their weight and produce nothing)
  abandoned_mineshaft: [
    { rolls: [1, 1], entries: [['golden_apple', 20], [null, 1], [null, 30], ['iron_pickaxe', 5], [null, 5]] },
    { rolls: [2, 4], entries: [['iron_ingot', 10, 1, 5], ['gold_ingot', 5, 1, 3], ['redstone', 5, 4, 9], ['lapis_lazuli', 5, 4, 9], ['diamond', 3, 1, 2], ['coal', 10, 3, 8], ['bread', 15, 1, 3], [null, 10], [null, 10], [null, 10]] },
    { rolls: [3, 3], entries: [['rail', 20, 4, 8], ['powered_rail', 5, 1, 4], ['detector_rail', 5, 1, 4], [null, 5], ['torch', 15, 1, 16]] },
  ],
  // chests/ruined_portal
  ruined_portal: [
    { rolls: [4, 8], entries: [['obsidian', 40, 1, 2], ['flint', 40, 1, 4], ['iron_nugget', 40, 9, 18], ['flint_and_steel', 40], [null, 40], ['golden_apple', 15], ['gold_nugget', 15, 4, 24], ['golden_sword', 15], ['golden_axe', 15], ['golden_hoe', 15], ['golden_shovel', 15], ['golden_pickaxe', 15], ['golden_boots', 15], ['golden_chestplate', 15], ['golden_helmet', 15], ['golden_leggings', 15], ['glistering_melon_slice', 5, 4, 12], [null, 5], ['golden_carrot', 5, 4, 12], [null, 5], ['clock', 5], ['gold_ingot', 5, 2, 8], ['bell', 1], [null, 1], ['gold_block', 1, 1, 2]] },
  ],
  // chests/village/village_plains_house (simplified to one table for all village styles)
  village_house: [
    { rolls: [3, 8], entries: [['gold_nugget', 1, 1, 3], ['dandelion', 2], ['poppy', 1], ['potato', 10, 1, 7], ['bread', 10, 1, 4], ['apple', 10, 1, 5], ['book', 1], ['feather', 1], ['emerald', 2, 1, 4], ['oak_sapling', 5, 1, 2], ['wheat_seeds', 10, 1, 5], ['wheat', 10, 1, 7]] },
  ],
};
function rollLoot(table, r) {
  const out = [];
  for (const pool of LOOT_TABLES[table]) {
    const n = pool.rolls[0] + Math.floor(r() * (pool.rolls[1] - pool.rolls[0] + 1));
    const total = pool.entries.reduce((a, e) => a + e[1], 0);
    for (let i = 0; i < n; i++) {
      let k = r() * total; let e = pool.entries[0];
      for (const x of pool.entries) { k -= x[1]; if (k < 0) { e = x; break; } }
      if (!e[0] || !ITEMS[e[0]]) continue;
      const c = e[2] ? e[2] + Math.floor(r() * (e[3] - e[2] + 1)) : 1;
      out.push(makeStack(e[0], c));
    }
  }
  return out;
}
// fill a 27-slot chest: vanilla spreads stacks over random empty slots (and splits some stacks)
function fillLoot(be) {
  const r = RNG(be.lootSeed >>> 0); const items = new Array(27).fill(null);
  const stacks = rollLoot(be.loot, r);
  for (let i = 0; i < stacks.length && stacks.length < 27; i++) { const s = stacks[i]; if (s.count > 1 && r() < 0.3) { const k = 1 + Math.floor(r() * (s.count - 1)); s.count -= k; stacks.push(makeStack(s.id, k)); } }
  const free = []; for (let i = 0; i < 27; i++) free.push(i);
  for (const s of stacks) { if (!free.length) break; const j = Math.floor(r() * free.length); items[free.splice(j, 1)[0]] = s; }
  be.items = items; delete be.loot; delete be.lootSeed;
}

// ---- monster spawner block entity (structure of vanilla BaseSpawner: range 16, 4 attempts within 4 blocks, max 6 nearby, delay 200-799) ----
const Spawners = {
  tick(game, dim, be) {
    if (!be.mob || !MOB_TYPES[be.mob]) return;
    const p = game.player; if (p.dead || p.dim !== dim.id || p.spectator) return;
    const dx = p.x - be.x - 0.5, dy = p.y - be.y - 0.5, dz = p.z - be.z - 0.5; if (dx * dx + dy * dy + dz * dz > 256) return;
    if (game.world.tickCount % 3 === 0) game.particles.colored(dim.id, be.x + Math.random(), be.y + Math.random(), be.z + Math.random(), Math.random() < 0.5 ? 0xff8a20 : 0x505050, 1, 0.1, 0.01, 14, -0.003);
    if (be.delay === undefined || be.delay < 0) be.delay = 20;
    if (be.delay > 0) { be.delay--; return; }
    const T = MOB_TYPES[be.mob]; let spawned = false;
    if (T.hostile && game.world.difficulty === 0) { be.delay = 200 + Math.floor(Math.random() * 600); return; }
    for (let i = 0; i < 4; i++) {
      const x = be.x + (Math.random() - Math.random()) * 4 + 0.5, y = be.y + Math.floor(Math.random() * 3) - 1, z = be.z + (Math.random() - Math.random()) * 4 + 0.5;
      let near = 0; for (const e of game.entities) if (e.isMob && !e.dead && e.mobType === be.mob && e.dim === dim.id && Math.abs(e.x - be.x - 0.5) <= 4.5 && Math.abs(e.y - be.y - 0.5) <= 4.5 && Math.abs(e.z - be.z - 0.5) <= 4.5) near++;
      if (near >= 6) break;
      // space, solid floor and (for monsters) block light <= 11
      const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
      if (!B_SOLID[dim.getBlock(bx, by - 1, bz) & ID_MASK]) continue;
      let free = true; for (let h = 0; h < Math.ceil(T.h); h++) { const v = dim.getBlock(bx, by + h, bz); if (B_SOLID[v & ID_MASK] || BLOCKS[v & ID_MASK].fluid) free = false; }
      if (!free) continue;
      if (T.hostile && T.needsDark !== false) { const L = dim.getLight(bx, by, bz); if (L >= 0 && (L & 15) > 11) continue; }
      const m = new Mob(game, dim.id, x, by, z, be.mob); m.yaw = Math.random() * Math.PI * 2; game.addEntity(m);
      game.particles.colored(dim.id, x, by + 0.5, z, 0x909090, 12, 0.8, 0.05, 20);
      spawned = true;
    }
    if (spawned) be.delay = 200 + Math.floor(Math.random() * 600);
  },
};

// ---- slime chunks: vanilla formula, using java.util.Random semantics on the world seed ----
function javaRandomNextInt(seed64, bound) {
  const MASK = (1n << 48n) - 1n; let s = (seed64 ^ 0x5DEECE66Dn) & MASK;
  const next = (bits) => { s = (s * 0x5DEECE66Dn + 0xBn) & MASK; return Number(BigInt.asIntN(32, s >> BigInt(48 - bits))); };
  let r = next(31); const m = bound - 1;
  if ((bound & m) === 0) return Number((BigInt(bound) * BigInt(r)) >> 31n);
  for (let u = r; ((u - (r = u % bound) + m) | 0) < 0; u = next(31));
  return r;
}
function isSlimeChunk(worldSeed, cx, cz) {
  const a = BigInt(Math.imul(Math.imul(cx, cx), 4987142)), b = BigInt(Math.imul(cx, 5947611)), c = BigInt(Math.imul(cz, cz)) * 4392871n, d = BigInt(Math.imul(cz, 389711));
  let seed; try { seed = BigInt.asIntN(64, BigInt(worldSeed)); } catch (e) { seed = 0n; }
  const s = BigInt.asIntN(64, (seed + a + b + c + d) ^ 987234911n);
  return javaRandomNextInt(s, 10) === 0;
}

// ---- models (Java box-UV layouts so imported vanilla skins map correctly) ----
MODELS.enderman = { tex: [64, 32], parts: {
  head: { p: [0, -13, 0], c: [{ o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 0] }] },
  hat: { p: [0, -13, 0], c: [{ o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 16], g: -0.5 }] },
  body: { p: [0, -14, 0], c: [{ o: [-4, 0, -2], s: [8, 12, 4], uv: [32, 16] }] },
  rarm: { p: [-5, -12, 0], c: [{ o: [-1, -2, -1], s: [2, 30, 2], uv: [56, 0] }] }, larm: { p: [5, -12, 0], c: [{ o: [-1, -2, -1], s: [2, 30, 2], uv: [56, 0], m: true }] },
  rleg: { p: [-2, -5, 0], c: [{ o: [-1, 0, -1], s: [2, 30, 2], uv: [56, 0] }] }, lleg: { p: [2, -5, 0], c: [{ o: [-1, 0, -1], s: [2, 30, 2], uv: [56, 0], m: true }] },
} };
MODELS.slime = { tex: [64, 32], parts: {
  cube: { p: [0, 0, 0], c: [{ o: [-3, 17, -3], s: [6, 6, 6], uv: [0, 16] }] },
  reye: { p: [0, 0, 0], c: [{ o: [-3.25, 18, -3.5], s: [2, 2, 2], uv: [32, 0] }] }, leye: { p: [0, 0, 0], c: [{ o: [1.25, 18, -3.5], s: [2, 2, 2], uv: [32, 4] }] },
  mouth: { p: [0, 0, 0], c: [{ o: [0, 21, -3.5], s: [1, 1, 1], uv: [32, 8] }] },
  outer: { p: [0, 0, 0], c: [{ o: [-4, 16, -4], s: [8, 8, 8], uv: [0, 0] }] },
} };
// witch = villager body + witch hat (nested hat parts flattened to absolute offsets; their tiny tilts are kept)
MODELS.witch = { tex: [64, 128], parts: {
  head: { p: [0, 0, 0], c: [{ o: [-4, -10, -4], s: [8, 10, 8], uv: [0, 0] }] },
  nose: { p: [0, -2, 0], c: [{ o: [-1, -1, -6], s: [2, 4, 2], uv: [24, 0] }, { o: [0, 3, -6.75], s: [1, 1, 1], uv: [0, 0], g: -0.25 }] },
  hat: { p: [-5, -10.03125, -5], c: [{ o: [0, 0, 0], s: [10, 2, 10], uv: [0, 64] }] },
  hat2: { p: [-3.25, -14.03125, -3], r: [-0.0524, 0, 0.0262], c: [{ o: [0, 0, 0], s: [7, 4, 7], uv: [0, 76] }] },
  hat3: { p: [-1.5, -18.03125, -1], r: [-0.157, 0, 0.0785], c: [{ o: [0, 0, 0], s: [4, 4, 4], uv: [0, 87] }] },
  hat4: { p: [0.25, -20.03125, 1], r: [-0.367, 0, 0.183], c: [{ o: [0, 0, 0], s: [1, 2, 1], uv: [0, 95], g: 0.25 }] },
  body: { p: [0, 0, 0], c: [{ o: [-4, 0, -3], s: [8, 12, 6], uv: [16, 20] }, { o: [-4, 0, -3], s: [8, 20, 6], uv: [0, 38], g: 0.5 }] },
  arms: { p: [0, 3, -1], r: [-0.75, 0, 0], c: [{ o: [-8, -2, -2], s: [4, 8, 4], uv: [44, 22] }, { o: [4, -2, -2], s: [4, 8, 4], uv: [44, 22], m: true }, { o: [-4, 2, -2], s: [8, 4, 4], uv: [40, 38] }] },
  rleg: { p: [-2, 12, 0], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 22] }] }, lleg: { p: [2, 12, 0], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 22], m: true }] },
} };
MODELS.drowned = { tex: [64, 64], parts: {
  head: MODELS.zombie.parts.head, body: MODELS.zombie.parts.body, rarm: MODELS.zombie.parts.rarm, rleg: MODELS.zombie.parts.rleg,
  larm: { p: [5, 2, 0], c: [{ o: [-1, -2, -2], s: [4, 12, 4], uv: [32, 48] }] }, lleg: { p: [1.9, 12, 0], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [16, 48] }] },
} };
Object.assign(ENTITY_TEX_PATHS, { enderman: ['entity/enderman/enderman.png'], slime: ['entity/slime/slime.png'], witch: ['entity/witch.png'], drowned: ['entity/zombie/drowned.png'] });

// ---- original fallback skins painted on those UV layouts ----
const SKIN_PAINTERS = {};
function paintModelSkin(type, colorFor, after) {
  const model = MODELS[type]; const [TW, TH] = model.tex;
  const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const ctx = cv.getContext('2d'); const r = RNG(type.length * 131 + 7);
  for (const name in model.parts) for (const c of model.parts[name].c) {
    const [w, h, d] = c.s.map(Math.ceil); const [u, v] = c.uv;
    const regions = { top: [u + d, v, w, d], bottom: [u + d + w, v, w, d], right: [u, v + d, d, h], front: [u + d, v + d, w, h], left: [u + d + w, v + d, d, h], back: [u + d + w + d, v + d, w, h] };
    for (const k in regions) {
      const [x, y, ww, hh] = regions[k];
      for (let yy = 0; yy < hh; yy++) for (let xx = 0; xx < ww; xx++) {
        const col = colorFor(name, c, k, xx, yy, ww, hh); if (!col) continue;
        const p = PAL(col[0]); const s = shade(p, (r() - 0.5) * (col[2] ?? 20));
        ctx.fillStyle = `rgba(${s[0]},${s[1]},${s[2]},${col[1] ?? 1})`; ctx.fillRect(x + xx, y + yy, 1, 1);
      }
    }
    if (after) after(ctx, name, c, regions);
  }
  return cv;
}
SKIN_PAINTERS.enderman = () => paintModelSkin('enderman', (name, c, face, x, y, w, h) => {
  if (name === 'hat') return null;
  if (name === 'head' && face === 'front' && y === 4 && (x <= 2 || x >= w - 3)) return [x === 1 || x === w - 2 ? '#e070ff' : '#c040f0', 1, 6];
  return ['#141414', 1, 10];
});
SKIN_PAINTERS.slime = () => paintModelSkin('slime', (name) => {
  if (name === 'outer') return ['#78c85a', 0.55, 16];
  if (name === 'cube') return ['#5aa83e', 1, 18];
  return ['#2a4a20', 1, 6];
});
SKIN_PAINTERS.witch = () => paintModelSkin('witch', (name, c, face, x, y, w, h) => {
  if (name.startsWith('hat')) return [name === 'hat' && y === 0 ? '#3a2a4a' : '#2a1e36', 1, 14];
  if (name === 'head') { if (face === 'front' && y === 4 && (x === 1 || x === w - 2)) return ['#40a040', 1, 4]; if (face === 'front' && y === 3 && x >= 1 && x < w - 1) return ['#4a3a2a', 1, 4]; return ['#c89a7a', 1, 12]; }
  if (name === 'nose') return ['#b8866a', 1, 10];
  if (name === 'body' && c.g) return ['#4a2a5a', 1, 18];
  if (name === 'body') return ['#5a3a6a', 1, 16];
  if (name === 'arms') return c.s[0] === 8 ? ['#c89a7a', 1, 12] : ['#4a2a5a', 1, 16];
  return ['#3a2a3a', 1, 12];
});
SKIN_PAINTERS.drowned = () => paintModelSkin('drowned', (name, c, face, x, y, w, h) => {
  if (c.g) return null;
  if (name === 'head' && face === 'front' && y === 4 && (x === 1 || x === w - 2)) return ['#40e0e0', 1, 4];
  if (name === 'body') return ['#4a7a6a', 1, 22];
  if (name.includes('leg')) return ['#3a5a6a', 1, 20];
  return ['#5aa8a0', 1, 22];
});

// ---- helpers shared by the new mobs ----
function diffScaled(game, base) { const d = game.world.difficulty; return d === 1 ? Math.min(base / 2 + 1, base) : d === 3 ? base * 1.5 : base; }
function mobTeleport(m, tx, ty, tz) {
  const dim = m.dimObj; let x = Math.floor(tx), y = Math.floor(ty), z = Math.floor(tz);
  if (!dim.isLoaded(x, z)) return false;
  while (y > WORLD_MIN_Y && !B_SOLID[dim.getBlock(x, y - 1, z) & ID_MASK]) y--;
  if (y <= WORLD_MIN_Y) return false;
  const below = BLOCKS[dim.getBlock(x, y - 1, z) & ID_MASK]; if (below.fluid) return false;
  for (let h = 0; h < Math.ceil(m.h); h++) { const v = dim.getBlock(x, y + h, z); if (B_SOLID[v & ID_MASK] || BLOCKS[v & ID_MASK].fluid) return false; }
  const ox = m.x, oy = m.y, oz = m.z;
  m.x = x + 0.5; m.y = y; m.z = z + 0.5; m.px = m.x; m.py = m.y; m.pz = m.z; m.vx = m.vy = m.vz = 0; m.fallDistance = 0;
  const g = m.game; for (const [px, py, pz] of [[ox, oy, oz], [m.x, m.y, m.z]]) g.particles.colored(m.dim, px, py + 1.4, pz, 0xb040e0, 24, 1.2, 0.08, 24);
  g.sound.play('entity.enderman.teleport', [ox, oy + 1, oz], 1, 1, 'hostile'); g.sound.play('entity.enderman.teleport', [m.x, m.y + 1, m.z], 1, 1, 'hostile');
  return true;
}
function endermanRandomTeleport(m) { for (let i = 0; i < 16; i++) if (mobTeleport(m, m.x + (Math.random() - 0.5) * 64, m.y + Math.floor(Math.random() * 64) - 32, m.z + (Math.random() - 0.5) * 64)) return true; return false; }
function endermanTeleportTowards(m, t) {
  let dx = m.x - t.x, dy = m.y + m.h / 2 - (t.y + t.h / 2), dz = m.z - t.z; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  return mobTeleport(m, m.x + (Math.random() - 0.5) * 8 - dx * 16, m.y + Math.floor(Math.random() * 16) - 8 - dy * 16, m.z + (Math.random() - 0.5) * 8 - dz * 16);
}
// vanilla EnderMan.isBeingStaredBy: view vector · direction > 1 - 0.025/distance, line of sight, no carved pumpkin on the head
function playerStaresAt(p, m) {
  if (p.armor[0] && p.armor[0].id === 'carved_pumpkin') return false;
  const lx = -Math.sin(p.yaw) * Math.cos(p.pitch), ly = Math.sin(p.pitch), lz = -Math.cos(p.yaw) * Math.cos(p.pitch);
  let dx = m.x - p.x, dy = m.y + m.eyeHeight() - (p.y + p.eyeHeight()), dz = m.z - p.z; const d = Math.hypot(dx, dy, dz) || 1; dx /= d; dy /= d; dz /= d;
  return lx * dx + ly * dy + lz * dz > 1 - 0.025 / d && m.canSee(p);
}
const ENDERMAN_HOLDABLE = new Set(['grass_block', 'dirt', 'coarse_dirt', 'podzol', 'sand', 'red_sand', 'gravel', 'clay', 'pumpkin', 'carved_pumpkin', 'melon', 'cactus', 'tnt', 'dandelion', 'poppy', 'cornflower', 'oxeye_daisy', 'azure_bluet', 'allium', 'blue_orchid', 'brown_mushroom', 'red_mushroom', 'netherrack', 'soul_sand'].filter(n => BID[n] !== undefined).map(n => BID[n]));
const isUndead = (m) => m.mobType === 'zombie' || m.mobType === 'skeleton' || m.mobType === 'drowned';

// ---- mob definitions ----
MOB_TYPES.enderman = {
  hp: 40, speed: 0.3, w: 0.6, h: 2.9, hostile: true, sounds: 'enderman', noDrown: true, xp: [5, 5], attack: [4.5, 7, 10.5],
  drops: (m) => [['ender_pearl', 0, 1]],
  init(m) { m.carried = 0; m.stare = 0; m.tpTimer = 0; m.angerTime = 0; },
  save(m) { return m.carried ? { c: m.carried } : undefined; }, load(m, x) { m.carried = x.c || 0; },
  onHurt(m, amount, attacker, kind) {
    if (kind === 'arrow') { endermanRandomTeleport(m); return false; } // projectiles never hit; it teleports away
    if (!attacker && Math.random() < 0.9) m.pendingTeleport = true;
    if (attacker && attacker.isPlayer) m.angerTime = 400 + Math.floor(Math.random() * 400);
    return true;
  },
  onDeath(m) { if (m.carried && m.game.world.rules.mob_drops) { const id = BLOCKS[m.carried & ID_MASK].item; if (id && ITEMS[id]) m.game.spawnItem(m.dim, m.x, m.y + 1, m.z, makeStack(id, 1)); } m.carried = 0; },
  tickExtra(m) {
    const dim = m.dimObj; const w = m.game.world;
    // water and rain hurt endermen
    const exposedRain = dim.id === 0 && w.weather.rain && dim.biomeAt(Math.floor(m.x), Math.floor(m.z)).rain !== false && dim.rainHeight(Math.floor(m.x), Math.floor(m.z)) <= Math.floor(m.y + m.h);
    if ((m.inWater || exposedRain) && !m.dead) m.hurt(1, null, 'drown');
    if (m.pendingTeleport && !m.dead) { m.pendingTeleport = false; endermanRandomTeleport(m); }
    if (!w.rules.mob_griefing || m.dead) return;
    if (!m.carried && Math.random() < 1 / 20) { // EndermanTakeBlockGoal
      const x = Math.floor(m.x - 2 + Math.random() * 4), y = Math.floor(m.y + Math.random() * 3), z = Math.floor(m.z - 2 + Math.random() * 4);
      const v = dim.getBlock(x, y, z);
      if (ENDERMAN_HOLDABLE.has(v & ID_MASK)) { m.carried = mkb(v & ID_MASK, 0); dim.setBlock(x, y, z, 0); }
    } else if (m.carried && Math.random() < 1 / 2000) { // EndermanLeaveBlockGoal
      const x = Math.floor(m.x - 1 + Math.random() * 2), y = Math.floor(m.y + Math.random() * 2), z = Math.floor(m.z - 1 + Math.random() * 2);
      const below = dim.getBlock(x, y - 1, z);
      if (!(dim.getBlock(x, y, z) & ID_MASK) && B_FULL[below & ID_MASK] && (below & ID_MASK) !== BID.bedrock && BlockLogic.isSupported(dim, x, y, z, m.carried, BLOCKS[m.carried & ID_MASK])) { dim.setBlock(x, y, z, m.carried); m.carried = 0; }
    }
  },
  customAI(m, p, w) {
    const T = m.T;
    const valid = !p.dead && p.dim === m.dim && p.survivalLike && !p.effects.invisibility;
    let target = m.target && m.target.isPlayer && valid && m.distTo(p) < 64 ? p : (m.target && !m.target.isPlayer && !m.target.dead ? m.target : null);
    if (!target && valid && m.distTo(p) < 64) {
      if (playerStaresAt(p, m)) { if (++m.stare >= 5) { target = p; m.angerTime = 400 + Math.floor(Math.random() * 400); m.game.sound.play('entity.enderman.stare', [m.x, m.y + m.eyeHeight(), m.z], 2.5, 1, 'hostile'); } }
      else m.stare = 0;
    }
    if (target && target.isPlayer && m.angerTime > 0) m.angerTime--;
    if (target && target.isPlayer && m.angerTime <= 0 && m.distTo(target) > 8) target = null;
    m.target = target; m.angry = !!target;
    if (!target) {
      if (!m.wander && Math.random() < 1 / 120) m.wander = { x: m.x + (Math.random() - 0.5) * 16, z: m.z + (Math.random() - 0.5) * 16, t: 200 };
      if (m.wander) { if (--m.wander.t <= 0 || Math.hypot(m.wander.x - m.x, m.wander.z - m.z) < 1) m.wander = null; else m.steer(m.wander.x, m.wander.z, T.speed, true); }
      return;
    }
    m.lookAt(target);
    const d2 = (target.x - m.x) ** 2 + (target.y - m.y) ** 2 + (target.z - m.z) ** 2;
    if (target.isPlayer && playerStaresAt(target, m) && d2 < 16) { endermanRandomTeleport(m); m.tpTimer = 0; return; }
    if (d2 > 256 && ++m.tpTimer >= 30 && endermanTeleportTowards(m, target)) m.tpTimer = 0;
    m.steer(target.x, target.z, T.speed * 1.5);
    m.tryMelee(target, diffScaled(m.game, 7));
  },
  pose(m, sw, sw2, hp) {
    const P = { rarm: { rx: sw2 * 0.25 }, larm: { rx: sw * 0.25 }, rleg: { rx: sw * 0.3 }, lleg: { rx: sw2 * 0.3 }, head: { rx: hp }, hat: { rx: hp } };
    if (m.carried) { P.rarm.rx = -0.5; P.larm.rx = -0.5; P.rarm.rz = 0.05; P.larm.rz = -0.05; }
    if (m.angry) { P.head.dy = -5; }
    if (m.swing > 0) { P.rarm.rx -= Math.sin((10 - m.swing) / 10 * Math.PI) * 0.8; m.swing--; }
    return P;
  },
};
function slimeSetSize(m, s) { m.size = s; m.w = m.h = 0.52 * s; m.health = s * s; m.maxHp = s * s; }
MOB_TYPES.slime = {
  hp: 1, speed: 0.3, w: 0.52, h: 0.52, hostile: true, sounds: 'slime', noDrown: true, needsDark: false, translucentParts: ['outer'],
  xp: (m) => [m.size, m.size], drops: (m) => m.size === 1 ? [['slime_ball', 0, 2]] : [],
  init(m) { slimeSetSize(m, 1 << Math.floor(Math.random() * 3)); m.jumpDelay = Math.floor(Math.random() * 20) + 10; m.squish = 0; },
  save(m) { return { s: m.size }; }, load(m, x) { const hp = m.health; slimeSetSize(m, x.s || 1); m.health = hp; },
  renderScale(m) { const sq = m.squishP !== undefined ? m.squishP : 0; return m.size * 0.999; },
  onDeath(m) {
    if (m.size <= 1) return;
    const n = 2 + Math.floor(Math.random() * 3), s = m.size >> 1;
    for (let i = 0; i < n; i++) { const c = new Mob(m.game, m.dim, m.x + ((i % 2) - 0.5) * s / 4, m.y + 0.5, m.z + ((i >> 1) - 0.5) * s / 4, 'slime'); slimeSetSize(c, s); c.yaw = Math.random() * Math.PI * 2; c.persistent = m.persistent; m.game.addEntity(c); }
  },
  customAI(m, p, w) {
    const valid = !p.dead && p.dim === m.dim && p.survivalLike && !p.effects.invisibility;
    const target = valid && m.distTo(p) < 16 && (m.target === p || m.canSee(p)) ? p : null; m.target = target;
    if (target) { const want = Math.atan2(-(target.x - m.x), -(target.z - m.z)); let d = want - m.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; m.yaw += clamp(d, -0.17, 0.17); }
    else if (Math.random() < 0.0125) m.yaw = Math.random() * Math.PI * 2;
    m.wantJump = false; m.moveSpeed = 0;
    if (m.onGround) {
      if (m.landed === false) { m.landed = true; m.squish = -0.5; m.game.sound.play(m.size <= 1 ? 'entity.slime.squish_small' : 'entity.slime.squish', [m.x, m.y, m.z], 0.4 * m.size, ((Math.random() - Math.random()) * 0.2 + 1) / 0.8, 'hostile'); m.game.particles.colored(m.dim, m.x, m.y + 0.1, m.z, 0x6ac24a, 3 * m.size, m.w, 0.08, 12); }
      if (--m.jumpDelay <= 0) {
        m.jumpDelay = Math.floor(Math.random() * 20) + 10; if (target) m.jumpDelay = Math.floor(m.jumpDelay / 3);
        m.wantJump = true; m.moveSpeed = 0.2 + 0.1 * m.size; m.landed = false; m.squish = 1;
        m.game.sound.play(m.size <= 1 ? 'entity.slime.jump_small' : 'entity.slime.jump', [m.x, m.y, m.z], 0.4 * m.size, ((Math.random() - Math.random()) * 0.2 + 1) * (m.size <= 1 ? 1.4 : 0.8), 'hostile');
      } else { m.vx *= 0.5; m.vz *= 0.5; }
    } else m.moveSpeed = 0.2 + 0.1 * m.size;
    if (m.inWater && m.eyeInWater) m.wantJump = true;
    m.squish *= 0.6;
    // contact damage: only slimes bigger than size 1 deal damage (vanilla Slime.isDealsDamage)
    if (target && m.size > 1 && m.attackCooldown <= 0) {
      const bb = target.aabb(), mb = m.aabb();
      if (bb[0] < mb[3] + 0.1 && bb[3] > mb[0] - 0.1 && bb[1] < mb[4] && bb[4] > mb[1] && bb[2] < mb[5] + 0.1 && bb[5] > mb[2] - 0.1 && m.canSee(target)) {
        m.attackCooldown = 10; if (target.hurt(diffScaled(m.game, m.size), 'mob', false, m)) m.game.sound.play('entity.slime.attack', [m.x, m.y, m.z], 1, (Math.random() - Math.random()) * 0.2 + 1, 'hostile');
      }
    }
  },
  pose(m) { return {}; },
};
MOB_TYPES.witch = {
  hp: 26, speed: 0.25, w: 0.6, h: 1.95, hostile: true, sounds: 'witch', xp: [5, 5],
  drops: () => { const pool = ['glowstone_dust', 'sugar', 'spider_eye', 'glass_bottle', 'gunpowder', 'stick', 'stick', 'redstone']; const out = []; const n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) out.push([pool[Math.floor(Math.random() * pool.length)], 0, 2]); return out; },
  init(m) { m.drink = 0; m.drinkKind = null; m.attackTime = 0; },
  onHurt(m, amount, attacker, kind) { if (kind === 'magic') { m.health += amount * 0.85; } return true; }, // witches resist 85% of magic damage
  customAI(m, p, w) {
    const T = m.T;
    if (m.drink > 0) {
      if (--m.drink === 0) {
        if (m.drinkKind === 'heal') m.health = Math.min(T.hp, m.health + 4);
        if (m.drinkKind === 'fire') m.fireRes = 3600;
        m.drinkKind = null;
      }
    } else if (m.fireTicks > 0 && !(m.fireRes > 0) && Math.random() < 0.15) { m.drink = 32; m.drinkKind = 'fire'; m.game.sound.play('entity.witch.drink', [m.x, m.y + 1, m.z], 1, 0.8 + Math.random() * 0.4, 'hostile'); }
    else if (m.health < T.hp && Math.random() < 0.05) { m.drink = 32; m.drinkKind = 'heal'; m.game.sound.play('entity.witch.drink', [m.x, m.y + 1, m.z], 1, 0.8 + Math.random() * 0.4, 'hostile'); }
    if (m.fireRes > 0) { m.fireRes--; m.fireTicks = 0; }
    const valid = !p.dead && p.dim === m.dim && p.survivalLike && !p.effects.invisibility;
    let target = valid && m.distTo(p) < 16 && (m.target === p || m.canSee(p)) ? p : null; m.target = target;
    if (!target) {
      if (!m.wander && Math.random() < 1 / 120) m.wander = { x: m.x + (Math.random() - 0.5) * 16, z: m.z + (Math.random() - 0.5) * 16, t: 200 };
      if (m.wander) { if (--m.wander.t <= 0 || Math.hypot(m.wander.x - m.x, m.wander.z - m.z) < 1) m.wander = null; else m.steer(m.wander.x, m.wander.z, T.speed * (m.drink ? 0.5 : 1), true); }
      return;
    }
    m.lookAt(target);
    const d = m.distTo(target); const sees = m.canSee(target);
    if (d > 10 || !sees) m.steer(target.x, target.z, T.speed * (m.drink ? 0.5 : 1)); else { m.yaw = Math.atan2(-(target.x - m.x), -(target.z - m.z)); }
    if (m.drink > 0) return;
    if (d <= 10 && sees) { if (--m.attackTime <= 0) { m.attackTime = 60; witchThrow(m, target); } }
    else m.attackTime = Math.max(m.attackTime, 20);
  },
  pose(m, sw, sw2, hp) { return { rleg: { rx: sw * 0.5 }, lleg: { rx: sw2 * 0.5 }, head: { rx: hp }, nose: { rx: hp, dy: m.drink ? 1 : 0 }, hat: {}, arms: {} }; },
};
function witchThrow(m, target) {
  const g = m.game; const hd = Math.hypot(target.x + target.vx - m.x, target.z + target.vz - m.z);
  let effect = 'instant_damage';
  if (hd >= 8 && !target.effects.slowness) effect = 'slowness';
  else if (target.health >= 8 && !target.effects.poison) effect = 'poison';
  else if (hd <= 3 && !target.effects.weakness && Math.random() < 0.25) effect = 'weakness';
  const ey = m.y + m.eyeHeight() - 0.1;
  const t = new Thrown(g, m.dim, m.x, ey, m.z, 'splash_potion', m); t.effect = effect;
  const dx = target.x + target.vx - m.x, dy = target.y + target.eyeHeight() - 1.1 - m.y, dz = target.z + target.vz - m.z;
  t.shoot(dx, dy + hd * 0.2, dz, 0.75, 8); g.addEntity(t);
  g.sound.play('entity.witch.throw', [m.x, m.y + 1, m.z], 1, 0.8 + Math.random() * 0.4, 'hostile');
}
MOB_TYPES.drowned = {
  hp: 20, speed: 0.23, w: 0.6, h: 1.95, hostile: true, sounds: 'drowned', burns: true, armor: 2, noDrown: true, sinks: true, xp: [5, 5], attack: [2, 3, 4.5],
  drops: (m) => { const out = [['rotten_flesh', 0, 2]]; if (m.lastAttackerPlayer > 0 && Math.random() < 0.11) out.push(['copper_ingot', 1, 1]); return out; },
  customAI(m, p, w) {
    const T = m.T; const day = w.skyDarken() < 4 && m.dim === 0;
    const valid = !p.dead && p.dim === m.dim && p.survivalLike && !p.effects.invisibility && (!day || p.inWater);
    let target = valid && m.distTo(p) < 24 && (m.target === p || m.canSee(p)) ? p : null; m.target = target;
    if (m.inWater) {
      m.wantJump = false;
      if (target) {
        const dx = target.x - m.x, dy = target.y - m.y, dz = target.z - m.z; const l = Math.hypot(dx, dy, dz) || 1;
        m.yaw = Math.atan2(-dx, -dz); m.vx += dx / l * 0.02; m.vz += dz / l * 0.02; m.vy += dy / l * 0.03;
        m.lookAt(target); m.tryMelee(target, diffScaled(m.game, 3));
      } else {
        if (!m.wander && Math.random() < 1 / 80) m.wander = { x: m.x + (Math.random() - 0.5) * 12, z: m.z + (Math.random() - 0.5) * 12, t: 160 };
        if (m.wander) { if (--m.wander.t <= 0) m.wander = null; else { const dx = m.wander.x - m.x, dz = m.wander.z - m.z, l = Math.hypot(dx, dz) || 1; m.yaw = Math.atan2(-dx, -dz); m.vx += dx / l * 0.008; m.vz += dz / l * 0.008; } }
      }
      return;
    }
    if (!target) {
      if (!m.wander && Math.random() < 1 / 120) m.wander = { x: m.x + (Math.random() - 0.5) * 16, z: m.z + (Math.random() - 0.5) * 16, t: 200 };
      if (m.wander) { if (--m.wander.t <= 0 || Math.hypot(m.wander.x - m.x, m.wander.z - m.z) < 1) m.wander = null; else m.steer(m.wander.x, m.wander.z, T.speed, true); }
      return;
    }
    m.lookAt(target); m.steer(target.x, target.z, T.speed);
    m.tryMelee(target, diffScaled(m.game, 3));
  },
  pose(m, sw, sw2, hp) {
    const atk = m.swing > 0 ? Math.sin((10 - m.swing) / 10 * Math.PI) * -0.6 : 0; if (m.swing > 0) m.swing--;
    const swim = m.inWater && !m.onGround;
    return { rarm: { rx: -Math.PI / 2 + atk + Math.sin(m.age * 0.067) * 0.05 }, larm: { rx: -Math.PI / 2 + Math.sin(m.age * 0.067 + 1) * 0.05 }, rleg: { rx: swim ? Math.sin(m.age * 0.3) * 0.4 : sw * 0.5 }, lleg: { rx: swim ? -Math.sin(m.age * 0.3) * 0.4 : sw2 * 0.5 }, head: { rx: hp } };
  },
};
// zombies don't drown: after 30 s fully underwater they start converting, 15 s later they become drowned (vanilla Zombie)
MOB_TYPES.zombie.noDrown = true;
MOB_TYPES.zombie.tickExtra = (m) => {
  if (m.dead) return;
  if (m.convert > 0) {
    m.shake = true;
    if (--m.convert === 0) {
      const d = new Mob(m.game, m.dim, m.x, m.y, m.z, 'drowned'); d.yaw = d.bodyYaw = m.yaw; d.persistent = m.persistent; d.health = d.T.hp;
      m.game.addEntity(d); m.removed = true; m.dead = true; m.game.sound.play('entity.zombie.converted_to_drowned', [m.x, m.y + 1, m.z], 2, (Math.random() - Math.random()) * 0.2 + 1, 'hostile');
    }
    return;
  }
  if (m.eyeInWater) { m.inWaterTime = (m.inWaterTime || 0) + 1; if (m.inWaterTime >= 600) m.convert = 300; }
  else m.inWaterTime = 0;
};

// ---- thrown items: snowball, egg, ender pearl, splash potion (witch) ----
const POTION_COLORS = { instant_damage: [0.26, 0.04, 0.04], poison: [0.31, 0.6, 0.19], slowness: [0.35, 0.42, 0.5], weakness: [0.28, 0.3, 0.28] };
class Thrown extends Entity {
  constructor(game, dim, x, y, z, kind, owner) {
    super(game, dim, x, y, z);
    this.type = 'thrown'; this.kind = kind; this.owner = owner; this.w = this.h = 0.25; this.stepHeight = 0;
    this.itemId = kind === 'splash_potion' ? 'glass_bottle' : kind;
    this.grav = kind === 'splash_potion' ? 0.05 : 0.03;
  }
  get tint() { if (this.kind !== 'splash_potion') return null; const c = POTION_COLORS[this.effect] || [0.5, 0.2, 0.6]; return [c[0] * 2, c[1] * 2, c[2] * 2, 1]; }
  // vanilla Projectile.shoot: normalise, add gaussian inaccuracy * 0.0075, scale by velocity
  shoot(x, y, z, vel, inacc) {
    const l = Math.hypot(x, y, z) || 1; const gs = () => { let u = 0, v = 0; while (!u) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    this.vx = (x / l + gs() * 0.0075 * inacc) * vel; this.vy = (y / l + gs() * 0.0075 * inacc) * vel; this.vz = (z / l + gs() * 0.0075 * inacc) * vel;
  }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    if (this.age > 1200) { this.removed = true; return; }
    const dim = this.dimObj; const steps = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vy, this.vz) / 0.2));
    for (let i = 0; i < steps; i++) {
      const nx = this.x + this.vx / steps, ny = this.y + this.vy / steps, nz = this.z + this.vz / steps;
      const v = dim.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz));
      const boxes = blockCollision(v, (a, b, c) => dim.getBlock(Math.floor(nx) + a, Math.floor(ny) + b, Math.floor(nz) + c));
      if (boxes && boxes.some(b => { const lx = nx - Math.floor(nx), ly = ny - Math.floor(ny), lz = nz - Math.floor(nz); return lx >= b[0] && lx <= b[3] && ly >= b[1] && ly <= b[4] && lz >= b[2] && lz <= b[5]; })) { this.impact(null); return; }
      this.x = nx; this.y = ny; this.z = nz;
      for (const e of this.game.livingEntitiesNear(this.dim, this.x, this.y, this.z, 2.5)) {
        if (e === this.owner && this.age < 5) continue;
        const bb = e.aabb(); if (this.x > bb[0] - 0.15 && this.x < bb[3] + 0.15 && this.y > bb[1] - 0.15 && this.y < bb[4] + 0.15 && this.z > bb[2] - 0.15 && this.z < bb[5] + 0.15) { this.impact(e); return; }
      }
    }
    this.updateFluids();
    const drag = this.inWater ? 0.8 : 0.99;
    this.vx *= drag; this.vy *= drag; this.vz *= drag; this.vy -= this.grav;
    if (this.y < WORLD_MIN_Y - 64) this.removed = true;
  }
  impact(e) {
    const g = this.game; this.removed = true;
    if (this.kind === 'snowball') { if (e) { if (e.isPlayer) e.hurt(0, 'thrown', false, this.owner); else e.hurt(0, this.owner, 'thrown'); } g.particles.colored(this.dim, this.x, this.y, this.z, 0xf0f0ff, 8, 0.2, 0.06, 12); return; }
    if (this.kind === 'egg') {
      if (e) { if (e.isPlayer) e.hurt(0, 'thrown', false, this.owner); else e.hurt(0, this.owner, 'thrown'); }
      g.particles.colored(this.dim, this.x, this.y, this.z, 0xf0e0b0, 8, 0.2, 0.06, 12);
      if (Math.random() < 1 / 8) { const n = Math.random() < 1 / 32 ? 4 : 1; for (let i = 0; i < n; i++) { const c = new Mob(g, this.dim, this.x, this.y, this.z, 'chicken'); c.growAge = -24000; c.w = c.T.w * 0.5; c.h = c.T.h * 0.5; g.addEntity(c); } }
      return;
    }
    if (this.kind === 'ender_pearl') {
      g.particles.colored(this.dim, this.x, this.y, this.z, 0xb040e0, 24, 0.6, 0.1, 20);
      const o = this.owner;
      if (o && o.isPlayer && !o.dead && o.dim === this.dim) { o.x = this.x; o.y = this.y; o.z = this.z; o.vx = o.vy = o.vz = 0; o.fallDistance = 0; if (o.survivalLike) o.hurt(5, 'fall', true); g.sound.play('entity.player.teleport', [o.x, o.y + 1, o.z], 1, 1, 'player'); }
      return;
    }
    if (this.kind === 'splash_potion') {
      g.sound.play('entity.splash_potion.break', [this.x, this.y, this.z], 1, Math.random() * 0.1 + 0.9, 'neutral');
      const col = POTION_COLORS[this.effect] || [0.5, 0.2, 0.6]; const hex = ((col[0] * 255) << 16) | ((col[1] * 255) << 8) | (col[2] * 255);
      g.particles.colored(this.dim, this.x, this.y, this.z, hex, 30, 2, 0.12, 25);
      const targets = g.livingEntitiesNear(this.dim, this.x, this.y, this.z, 6);
      for (const t of targets) {
        const d2 = (t.x - this.x) ** 2 + (t.y + t.h / 2 - this.y) ** 2 + (t.z - this.z) ** 2; if (d2 >= 16) continue;
        const prox = t === e ? 1 : 1 - Math.sqrt(d2) / 4;
        if (this.effect === 'instant_damage') {
          const amt = Math.floor(prox * 6 + 0.5); if (amt <= 0) continue;
          if (!t.isPlayer && isUndead(t)) { t.health = Math.min(t.T.hp, t.health + amt); continue; }
          if (t.isPlayer) t.hurt(amt, 'magic', true, this.owner); else t.hurt(amt, this.owner, 'magic');
        } else {
          const base = { poison: 900, slowness: 1800, weakness: 1800 }[this.effect]; const dur = Math.floor(prox * base + 0.5);
          if (dur > 20 && t.isPlayer && !t.creative && !t.spectator) { const cur = t.effects[this.effect]; if (!cur || cur.dur < dur) t.effects[this.effect] = { amp: 0, dur }; }
        }
      }
    }
  }
}

// ---- natural monster selection (vanilla overworld monster weights: spider 100, zombie 95 (+5 zombie villager, folded in),
// skeleton 100, creeper 100, slime 100, enderman 10, witch 5; drowned spawn separately in water) ----
const OVERWORLD_MONSTERS = [['spider', 100], ['zombie', 100], ['skeleton', 100], ['creeper', 100], ['slime', 100], ['enderman', 10], ['witch', 5]];
function pickMonster(game, dim, x, y, z, dark) {
  if (dim.id === 1) { if (!dark) return null; const o = ['zombie', 'zombie', 'skeleton', 'skeleton', 'creeper', 'spider', 'enderman']; return o[Math.floor(Math.random() * o.length)]; }
  let k = Math.random() * 515, t = 'zombie'; for (const [n, wgt] of OVERWORLD_MONSTERS) { k -= wgt; if (k < 0) { t = n; break; } }
  if (t === 'slime') {
    const bio = dim.biomeAt(x, z);
    if (/swamp/.test(bio.name) && y > 50 && y < 70 && Math.random() < 0.5 && Math.random() < game.world.moonBrightness() && dim.getLight(x, y, z) >= 0 && Math.max(dim.getLight(x, y, z) & 15, (dim.getLight(x, y, z) >> 4) - Math.round(game.world.skyDarken())) <= Math.floor(Math.random() * 8)) return 'slime';
    if (Math.random() < 0.1 && y < 40 && isSlimeChunk(game.world.seed, x >> 4, z >> 4)) return 'slime';
    return null;
  }
  return dark ? t : null;
}
