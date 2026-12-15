// ===== Cherry and mangrove wood, pink petals, mud; sculk sensors, catalysts and shriekers =====
// Cherry saplings grow cherry trees and mangrove propagules mangrove trees; the full wood sets craft like the others.
// Pink petals stack 1-4 (bone meal adds one). A water bottle on dirt makes mud; mud + wheat packed mud.
// SculkSensorBlock: footsteps (not sneaking), blocks broken or placed and landing within 8 blocks make it click and give
// a redstone signal (15 near, weaker farther) for 30 ticks, then it rests 10. A shrieker within 8 blocks of a sensor
// that heard a player shrieks (no warden comes). SculkCatalystBlock: a mob dying within 8 blocks blooms it and spreads
// sculk over the ground where it died.
(function () {
  const F = FACING_NAMES;
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = v >>> META_SHIFT; const n = def.name;
    if (n === 'mangrove_propagule') return { name: n, props: { hanging: !!(m & 1), age: m & 1 ? 4 : 0, stage: 0, waterlogged: false } };
    if (def.petals) return { name: n, props: { facing: F[m & 3], flower_amount: ((m >> 2) & 3) + 1 } };
    if (n === 'mangrove_roots') return { name: n, props: { waterlogged: false } };
    if (def.sculkSensor) return { name: n, props: { sculk_sensor_phase: ['inactive', 'active', 'cooldown'][m & 3] || 'inactive', power: (m >> 2) & 15, waterlogged: false } };
    if (def.catalyst) return { name: n, props: { bloom: !!(m & 1) } };
    if (def.shrieker) return { name: n, props: { shrieking: !!(m & 1), can_summon: !!(m & 2), waterlogged: false } };
    return vs(def, v, get);
  };
  const s = 1 / 16; const HALF = [[0, 0, 0, 1, 8 * s, 1]];
  const bc = blockCollision; blockCollision = function (v, get) { const d = BLOCKS[v & ID_MASK]; if (d.petals || d.sculkVein) return null; if (d.sculkSensor || d.shrieker) return HALF; return bc(v, get); };
  const bs = blockSelectionBoxes; blockSelectionBoxes = function (v, get) { const d = BLOCKS[v & ID_MASK]; if (d.petals) return [[0, 0, 0, 1, 3 * s, 1]]; if (d.sculkSensor || d.shrieker) return HALF; return bs(v, get); };
  const SOIL = () => [BID.grass_block, BID.dirt, BID.coarse_dirt, BID.podzol, BID.moss_block, BID.rooted_dirt, BID.mud, BID.muddy_mangrove_roots, BID.clay, BID.farmland].filter(x => x !== undefined);
  const sup = BlockLogic.isSupported;
  BlockLogic.isSupported = function (dim, x, y, z, v, def) {
    if (def.petals) return [BID.grass_block, BID.dirt, BID.coarse_dirt, BID.podzol, BID.moss_block, BID.rooted_dirt, BID.mud, BID.farmland].includes(dim.getBlock(x, y - 1, z) & ID_MASK);
    if (def.name === 'mangrove_propagule') return (v >>> META_SHIFT) & 1 ? (dim.getBlock(x, y + 1, z) & ID_MASK) === BID.mangrove_leaves : SOIL().includes(dim.getBlock(x, y - 1, z) & ID_MASK);
    if (def.name === 'cherry_sapling') return SOIL().includes(dim.getBlock(x, y - 1, z) & ID_MASK);
    return sup.apply(this, arguments);
  };
  BLOCKS[BID.pink_petals].placeMeta = (g, x, y, z, face, pf) => OPP[pf];
  // more petals on a petal block; bone meal
  const tp = Game.prototype.tryPlace;
  Game.prototype.tryPlace = function (hit, stack, hand) {
    if (stack && stack.id === 'pink_petals' && (hit.v & ID_MASK) === BID.pink_petals) { const m = hit.v >>> META_SHIFT; if (((m >> 2) & 3) === 3) return false; this.dim.setBlock(hit.x, hit.y, hit.z, mkb(BID.pink_petals, m + 4)); if (!this.player.creative) this.consumeHeld(1, hand); this.swingHand(); return true; }
    return tp.apply(this, arguments);
  };
  const abm = Game.prototype.applyBoneMeal;
  Game.prototype.applyBoneMeal = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT;
    if (d.petals) { if (((m >> 2) & 3) < 3) dim.setBlock(x, y, z, mkb(d.id, m + 4)); else this.spawnItem(dim.id, x + 0.5, y + 0.5, z + 0.5, makeStack('pink_petals', 1)); return true; }
    return abm.apply(this, arguments);
  };
  const gd = getBlockDrops;
  getBlockDrops = function (v, tool, silk, fortune = 0) {
    const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT;
    if (d.petals) return [makeStack('pink_petals', ((m >> 2) & 3) + 1)];
    if (d.newWood && d.leaves && !(tool && tool.id === 'shears') && !silk) { const o = []; const sap = d.newWood === 'cherry' ? 'cherry_sapling' : null; if (sap && Math.random() < [1 / 20, 1 / 16, 1 / 12, 1 / 10, 1 / 10][Math.min(4, fortune)]) o.push(makeStack(sap, 1)); if (Math.random() < 1 / 50) o.push(makeStack('stick', 1 + (Math.random() < 0.5 ? 1 : 0))); return o; }
    if (d.newWood && d.leaves) return [makeStack(d.name, 1)];
    return gd(v, tool, silk, fortune);
  };
  // saplings
  const gt = BlockLogic.growTree;
  BlockLogic.growTree = function (dim, x, y, z, type) {
    if (type === 'mangrove') { const gen = this.game && this.game.worldGen; if (!gen || !gen.mangrove) return; dim.setBlock(x, y, z, 0, 1); const R = RNG((Math.random() * 4294967296) >>> 0); gen.mangrove({ inside: () => true, get: (a, b, c) => dim.getBlock(a, b, c), set: (a, b, c, w) => dim.setBlock(a, b, c, w) }, x, y - 1, z, R); return; }
    return gt.apply(this, arguments);
  };
  // items and recipes
  for (const n of ['pink_petals', 'cherry_sapling', 'mangrove_propagule']) if (ITEMS[n]) ITEMS[n].flat = true;
  for (const w of ['cherry', 'mangrove']) {
    const P = w + '_planks';
    shapeless(P, 4, [w + '_log']);
    shaped(w + '_stairs', 4, ['M  ', 'MM ', 'MMM'], { M: P }); shaped(w + '_slab', 6, ['MMM'], { M: P });
    shaped(w + '_fence', 3, ['PSP', 'PSP'], { P, S: 'stick' }); shaped(w + '_door', 3, ['PP', 'PP', 'PP'], { P }); shaped(w + '_trapdoor', 2, ['PPP', 'PPP'], { P });
    shapeless(w + '_button', 1, [P]); shaped(w + '_fence_gate', 1, ['SPS', 'SPS'], { P, S: 'stick' }); shaped(w + '_pressure_plate', 1, ['PP'], { P });
    TAGS.planks.push(P); TAGS.logs.push(w + '_log');
    FUEL[P] = 300; FUEL[w + '_log'] = 300; SMELT[w + '_log'] = ['charcoal', 0.15];
    if (ITEMS[w + '_door']) { ITEMS[w + '_door'].flat = true; ITEMS[w + '_door'].blockTex = false; }
  }
  if (TAGS.wooden_slabs) TAGS.wooden_slabs.push('cherry_slab', 'mangrove_slab');
  shapeless('pink_dye', 1, ['pink_petals']);
  shapeless('packed_mud', 1, ['mud', 'wheat']);
  if (ITEMS.mud_bricks) shaped('mud_bricks', 4, ['PP', 'PP'], { P: 'packed_mud' });
  shapeless('muddy_mangrove_roots', 1, ['mud', 'mangrove_roots']);
  // a water bottle on dirt makes mud
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (stack && hit && stack.id === 'potion' && (!stack.potion || stack.potion === 'water') && [BID.dirt, BID.coarse_dirt, BID.rooted_dirt].includes(hit.v & ID_MASK)) {
      this.dim.setBlock(hit.x, hit.y, hit.z, BID.mud); this.sound.at('entity.generic.splash', hit.x, hit.y, hit.z, 1, 1, 'block');
      if (!this.player.creative) { if (hand === 'main') this.player.inv[this.player.selected] = makeStack('glass_bottle', 1); else this.player.offhand = makeStack('glass_bottle', 1); }
      this.swingHand(); return true;
    }
    return ui.apply(this, arguments);
  };

  // ---- sculk ----
  const Sculk = window.Sculk = {
    sensors: [], scanAt: -1e9,
    scan(g) { // sculk sensors and shriekers near the player (refreshed every 2 seconds)
      const p = g.player, d = g.dim; const out = [], sh = []; const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z);
      for (let dx = -12; dx <= 12; dx++) for (let dz = -12; dz <= 12; dz++) for (let dy = -10; dy <= 10; dy++) { const id = d.getBlock(bx + dx, by + dy, bz + dz) & ID_MASK; if (id === BID.sculk_sensor) out.push([bx + dx, by + dy, bz + dz]); else if (id === BID.shrieker || id === BID.sculk_shrieker) sh.push([bx + dx, by + dy, bz + dz]); }
      this.sensors = out; this.shriekers = sh;
    },
    vibrate(g, x, y, z, byPlayer) {
      const d = g.dim; let heard = false;
      for (const [sx, sy, sz] of this.sensors) {
        const dist = Math.hypot(sx + 0.5 - x, sy + 0.5 - y, sz + 0.5 - z); if (dist > 8) continue;
        const v = d.getBlock(sx, sy, sz); if ((v & ID_MASK) !== BID.sculk_sensor || (v >>> META_SHIFT) & 3) continue;
        const pw = Math.max(1, 15 - Math.floor(dist * 15 / 8)); d.setBlock(sx, sy, sz, mkb(BID.sculk_sensor, 1 | (pw << 2))); d.scheduleTick(sx, sy, sz, 30, 'sensor');
        g.sound.at('block.sculk_sensor.clicking', sx, sy, sz, 1, 0.8 + Math.random() * 0.2, 'block'); g.particles.colored(d.id, sx + 0.5, sy + 0.6, sz + 0.5, 0x2ad0e0, 6, 0.6, 0.04, 14); heard = true;
        if (byPlayer) for (const [hx, hy, hz] of this.shriekers || []) if (Math.hypot(hx - sx, hy - sy, hz - sz) <= 8) this.shriek(g, hx, hy, hz);
      }
      return heard;
    },
    shriek(g, x, y, z) {
      const d = g.dim; const v = d.getBlock(x, y, z); if ((v & ID_MASK) !== BID.sculk_shrieker || ((v >>> META_SHIFT) & 1)) return;
      d.setBlock(x, y, z, mkb(BID.sculk_shrieker, (v >>> META_SHIFT) | 1)); d.scheduleTick(x, y, z, 90, 'shrieker');
      g.sound.at('block.sculk_shrieker.shriek', x, y, z, 2, 0.6 + Math.random() * 0.4, 'block');
      for (let i = 0; i < 6; i++) g.particles.colored(d.id, x + 0.5, y + 0.6 + i * 0.3, z + 0.5, 0x2a8aa0, 3, 0.4, 0.05, 30);
    },
  };
  const st = BlockLogic.scheduledTick;
  BlockLogic.scheduledTick = function (dim, x, y, z, kind) {
    const v = dim.getBlock(x, y, z); const m = v >>> META_SHIFT;
    if (kind === 'sensor') { if ((v & ID_MASK) !== BID.sculk_sensor) return; if ((m & 3) === 1) { dim.setBlock(x, y, z, mkb(BID.sculk_sensor, 2)); dim.scheduleTick(x, y, z, 10, 'sensor'); const g = BlockLogic.game; if (g) g.sound.at('block.sculk_sensor.clicking_stop', x, y, z, 1, 1, 'block'); } else dim.setBlock(x, y, z, BID.sculk_sensor); return; }
    if (kind === 'shrieker') { if ((v & ID_MASK) === BID.sculk_shrieker) dim.setBlock(x, y, z, mkb(BID.sculk_shrieker, m & ~1)); return; }
    if (kind === 'catalyst') { if ((v & ID_MASK) === BID.sculk_catalyst) dim.setBlock(x, y, z, BID.sculk_catalyst); return; }
    return st.apply(this, arguments);
  };
  const wf = RS.weakFrom; RS.weakFrom = function (dim, x, y, z, d) { const v = dim.getBlock(x, y, z); if ((v & ID_MASK) === BID.sculk_sensor) return ((v >>> META_SHIFT) & 3) === 1 ? (v >>> META_SHIFT) >> 2 : 0; return wf.apply(this, arguments); };
  const sf = RS.strongFrom; RS.strongFrom = function (dim, x, y, z, d) { const v = dim.getBlock(x, y, z); if ((v & ID_MASK) === BID.sculk_sensor) return d === 4 && ((v >>> META_SHIFT) & 3) === 1 ? (v >>> META_SHIFT) >> 2 : 0; return sf.apply(this, arguments); };
  const ch = BlockLogic.changed;
  BlockLogic.changed = function (dim, x, y, z, old, v) {
    const r = ch.apply(this, arguments); const g = BlockLogic.game;
    // (block-change vibrations: 99_nredstone, with their frequencies)
    return r;
  };
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    const p = this.player, w = this.world; if (!p || !w || p.dead) return r;
    if (this.particles && w.tickCount % 3 === 0) { const d = this.dim; for (let i = 0; i < 14; i++) { const x = Math.floor(p.x) + Math.floor(Math.random() * 25) - 12, y = Math.floor(p.y) + Math.floor(Math.random() * 17) - 4, z = Math.floor(p.z) + Math.floor(Math.random() * 25) - 12; if ((d.getBlock(x, y, z) & ID_MASK) !== BID.cherry_leaves || (d.getBlock(x, y - 1, z) & ID_MASK)) continue; if (Math.random() < 0.4) this.particles.colored(d.id, x + Math.random(), y - 0.05, z + Math.random(), 0xf4b8d8, 1, 0.2, -0.03, 80); } }
    if (w.tickCount - Sculk.scanAt >= 40) { Sculk.scanAt = w.tickCount; Sculk.scan(this); }
    if (Sculk.sensors.length && w.tickCount % 10 === 0) {
      const moved = Math.hypot(p.x - (p._sxp ?? p.x), p.z - (p._szp ?? p.z)); p._sxp = p.x; p._szp = p.z;
      if (moved > 0.3 && p.onGround && !p.sneaking && !p.spectator) Sculk.vibrate(this, p.x, p.y, p.z, true);
      for (const e of this.entities) if (e.isMob && !e.dead && e.dim === p.dim && Math.abs(e.x - p.x) < 16 && Math.abs(e.z - p.z) < 16 && (Math.abs(e.vx) + Math.abs(e.vz)) > 0.05 && e.onGround) { Sculk.vibrate(this, e.x, e.y, e.z, false); break; }
    }
    return r;
  };
  // catalysts: a mob dying nearby spreads sculk
  const die = Mob.prototype.die;
  Mob.prototype.die = function () {
    const r = die.apply(this, arguments); const g = this.game; if (!g || this.dim !== g.dim.id) return r;
    const d = g.dim; const x = Math.floor(this.x), y = Math.floor(this.y), z = Math.floor(this.z);
    let cat = null; for (let dx = -8; dx <= 8 && !cat; dx++) for (let dz = -8; dz <= 8 && !cat; dz++) for (let dy = -8; dy <= 8; dy++) if ((d.getBlock(x + dx, y + dy, z + dz) & ID_MASK) === BID.sculk_catalyst) { cat = [x + dx, y + dy, z + dz]; break; }
    if (!cat) return r;
    d.setBlock(cat[0], cat[1], cat[2], mkb(BID.sculk_catalyst, 1)); d.scheduleTick(cat[0], cat[1], cat[2], 8, 'catalyst'); g.sound.at('block.sculk_catalyst.bloom', cat[0], cat[1], cat[2], 2, 0.6 + Math.random() * 0.4, 'block');
    const n = 3 + Math.floor(Math.random() * 6); const ok = (id) => id && B_SOLID[id] && BLOCKS[id].fullCube && !BLOCKS[id].sculk && !BLOCKS[id].catalyst && id !== BID.bedrock && !BLOCKS[id].blockEntity;
    for (let i = 0; i < n * 3; i++) { const X = x + Math.floor(Math.random() * 5) - 2, Z = z + Math.floor(Math.random() * 5) - 2; for (let dy = 1; dy >= -2; dy--) { const id = d.getBlock(X, y + dy - 1, Z) & ID_MASK; if (ok(id) && !(d.getBlock(X, y + dy, Z) & ID_MASK)) { d.setBlock(X, y + dy - 1, Z, BID.sculk); if (Math.random() < 0.3) d.setBlock(X, y + dy, Z, mkb(BID.sculk_vein, 16)); g.sound.at('block.sculk.spread', X, y + dy, Z, 1, 1, 'block'); break; } } }
    return r;
  };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['sculk_sensor.clicking', 'sculk_sensor.clicking_stop', 'sculk_shrieker.shriek', 'sculk_catalyst.bloom', 'sculk.spread', 'sculk.charge']) s.add('block.' + k); s.add('entity.generic.splash'); return s; };
})();
