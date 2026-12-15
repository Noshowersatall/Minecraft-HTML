// ===== Pale gardens, bamboo, scaffolding, copper torches / lanterns / bars / chains, new boats =====
// Eyeblossoms open at night and close by day (with their sounds). Pale hanging moss hangs under pale oak leaves; pale
// moss spreads with bone meal. Bamboo (BambooStalkBlock): a shoot becomes a stalk, a stalk grows up to 12-16 tall on
// random ticks (or bone meal), with small and large leaves near the top; breaking it breaks everything above.
// Scaffolding (ScaffoldingBlock): stands up to 6 blocks out from a supported column; stand on its top, sneak to climb
// down through it, jump inside it to climb up; anything farther than 7 from support falls. Copper torches give light 14;
// copper lanterns, bars and chains weather like other copper. Cherry, mangrove and pale oak boats.
(function () {
  const F = FACING_NAMES;
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = v >>> META_SHIFT; const n = def.name;
    if (def.bamboo) return { name: n, props: { age: m & 1, leaves: ['none', 'small', 'large'][(m >> 1) & 3] || 'none', stage: (m >> 3) & 1 } };
    if (def.scaffolding) return { name: n, props: { distance: m & 7, bottom: !!(m & 8), waterlogged: false } };
    if (def.hangingMoss) return { name: n, props: { tip: !!(m & 1) } };
    if (def.paleCarpet) return { name: n, props: { bottom: true, north: 'none', east: 'none', south: 'none', west: 'none' } };
    if (def.copperTorch) { const w = m & 7; return w ? { name: 'copper_wall_torch', props: { facing: F[OPP[w - 1]] } } : { name: 'copper_torch', props: {} }; }
    return vs(def, v, get);
  };
  const s = 1 / 16;
  const SCAF_TOP = [0, 14 * s, 0, 1, 1, 1];
  const bc = blockCollision;
  blockCollision = function (v, get) {
    const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT;
    if (d.bamboo) return [[6.5 * s, 0, 6.5 * s, 9.5 * s, 1, 9.5 * s]];
    if (d.scaffolding) return [SCAF_TOP];
    if (d.paleCarpet) return [[0, 0, 0, 1, s, 1]];
    if (d.hangingMoss || d.eyeblossom || d.bambooSapling) return null;
    if (d.chain) { const a = m & 3; return [a === 1 ? [0, 6.5 * s, 6.5 * s, 1, 9.5 * s, 9.5 * s] : a === 2 ? [6.5 * s, 6.5 * s, 0, 9.5 * s, 9.5 * s, 1] : [6.5 * s, 0, 6.5 * s, 9.5 * s, 1, 9.5 * s]]; }
    return bc(v, get);
  };
  const bs = blockSelectionBoxes;
  blockSelectionBoxes = function (v, get) {
    const d = BLOCKS[v & ID_MASK];
    if (d.scaffolding) return [[0, 0, 0, 1, 1, 1]];
    if (d.bamboo) return [[5 * s, 0, 5 * s, 11 * s, 1, 11 * s]];
    if (d.bambooSapling) return [[4 * s, 0, 4 * s, 12 * s, 12 * s, 12 * s]];
    if (d.hangingMoss) return [[1 * s, 0, 1 * s, 15 * s, 1, 15 * s]];
    if (d.paleCarpet) return [[0, 0, 0, 1, s, 1]];
    if (d.chain) return [blockCollision(v, get)[0]];
    return bs(v, get);
  };
  // scaffolding: stand on the top, sneak to go down through it, climb inside it
  const cb = Entity.prototype.collectBoxes;
  Entity.prototype.collectBoxes = function (bb, out) {
    const r = cb.call(this, bb, out);
    if (out && out.length) {
      const dim = this.dimObj; if (!dim) return r;
      for (let i = out.length - 1; i >= 0; i--) {
        const b = out[i]; const x = Math.floor(b[0] + 0.01), y = Math.floor(b[1] + 0.01), z = Math.floor(b[2] + 0.01);
        if (!BLOCKS[dim.getBlock(x, y, z) & ID_MASK].scaffolding || b[4] - b[1] > 0.2) continue;
        // only a surface for someone above it and not sneaking
        if ((this.isPlayer && this.sneaking) || this.y < b[4] - 0.01) out.splice(i, 1);
      }
    }
    return r;
  };
  // sneaking inside scaffolding goes down rather than holding on like a ladder
  const uf = Entity.prototype.updateFluids;
  Entity.prototype.updateFluids = function () {
    const r = uf.apply(this, arguments);
    if (this.onClimbable && this.isPlayer && this.input && this.input.sneak) { const dim = this.dimObj; if (dim && BLOCKS[dim.getBlock(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z)) & ID_MASK].scaffolding) { this.onClimbable = false; this.vy = Math.max(this.vy, -0.15); } }
    return r;
  };
  const SOIL = () => [BID.grass_block, BID.dirt, BID.coarse_dirt, BID.podzol, BID.moss_block, BID.pale_moss_block, BID.rooted_dirt, BID.mud, BID.sand, BID.red_sand, BID.gravel, BID.mycelium].filter(x => x !== undefined);
  const scafDist = (dim, x, y, z) => { // ScaffoldingBlock.getDistance
    const b = dim.getBlock(x, y - 1, z); const bd = BLOCKS[b & ID_MASK];
    let d = 7; if (bd.scaffolding) d = (b >>> META_SHIFT) & 7; else if (B_SOLID[b & ID_MASK] && bd.fullCube) return 0;
    for (let k = 0; k < 4; k++) { const n = dim.getBlock(x + DIRS[k][0], y, z + DIRS[k][2]); if (BLOCKS[n & ID_MASK].scaffolding) { d = Math.min(d, ((n >>> META_SHIFT) & 7) + 1); if (d === 1) break; } }
    return d;
  };
  const sup = BlockLogic.isSupported;
  BlockLogic.isSupported = function (dim, x, y, z, v, def) {
    const below = dim.getBlock(x, y - 1, z) & ID_MASK;
    if (def.bamboo || def.bambooSapling) return below === BID.bamboo || below === BID.bamboo_sapling || SOIL().includes(below);
    if (def.hangingMoss) { const a = dim.getBlock(x, y + 1, z) & ID_MASK; return a === BID.pale_hanging_moss || BLOCKS[a].leaves || BlockLogic.supportSolid(dim, x, y + 1, z, 4); }
    if (def.eyeblossom) return SOIL().includes(below) || below === BID.farmland;
    if (def.paleCarpet) return !!below;
    if (def.scaffolding) return scafDist(dim, x, y, z) < 7;
    return sup.apply(this, arguments);
  };
  // the scaffolding's distance and bottom state follow its neighbours
  const ch = BlockLogic.changed;
  BlockLogic.changed = function (dim, x, y, z, old, v) {
    const r = ch.apply(this, arguments);
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) {
      const X = x + dx, Y = y + dy, Z = z + dz; const w = dim.getBlock(X, Y, Z); if (!BLOCKS[w & ID_MASK].scaffolding) continue;
      const d = scafDist(dim, X, Y, Z); if (d >= 7) { dim.scheduleTick(X, Y, Z, 1, 'scaffold'); continue; }
      const below = dim.getBlock(X, Y - 1, Z) & ID_MASK; const bottom = d > 0 && !BLOCKS[below].scaffolding && !B_SOLID[below];
      const want = mkb(BID.scaffolding, d | (bottom ? 8 : 0)); if (w !== want) dim.setBlock(X, Y, Z, want);
    }
    return r;
  };
  const st = BlockLogic.scheduledTick;
  BlockLogic.scheduledTick = function (dim, x, y, z, kind) {
    if (kind === 'scaffold') { const v = dim.getBlock(x, y, z); if (BLOCKS[v & ID_MASK].scaffolding && scafDist(dim, x, y, z) >= 7) this.breakBlock(dim, x, y, z, true); return; }
    return st.apply(this, arguments);
  };
  BLOCKS[BID.scaffolding].placeMeta = (g, x, y, z) => { const d = scafDist(g.dim, x, y, z); if (d >= 7) return false; return d; };
  // bamboo: the item plants a shoot on the ground, or extends a stalk
  BLOCKS[BID.bamboo].placeMeta = (g, x, y, z) => { const b = g.dim.getBlock(x, y - 1, z) & ID_MASK; if (b === BID.bamboo || b === BID.bamboo_sapling) return 0; return false; };
  const tp = Game.prototype.tryPlace;
  Game.prototype.tryPlace = function (hit, stack, hand) {
    if (stack && stack.id === 'bamboo') {
      const d = this.dim; const id = hit.v & ID_MASK;
      if (id === BID.bamboo || id === BID.bamboo_sapling) { let y = hit.y; while ((d.getBlock(hit.x, y + 1, hit.z) & ID_MASK) === BID.bamboo) y++; if (d.getBlock(hit.x, y + 1, hit.z) & ID_MASK) return false; d.setBlock(hit.x, y + 1, hit.z, BID.bamboo); Bamboo.leaves(d, hit.x, y + 1, hit.z); this.sound.at('block.bamboo.place', hit.x, y + 1, hit.z, 1, 1, 'block'); if (!this.player.creative) this.consumeHeld(1, hand); this.swingHand(); return true; }
      if (hit.face === 5 && SOIL().includes(id)) { if (d.getBlock(hit.x, hit.y + 1, hit.z) & ID_MASK) return false; d.setBlock(hit.x, hit.y + 1, hit.z, BID.bamboo_sapling); this.sound.at('block.bamboo_sapling.place', hit.x, hit.y + 1, hit.z, 1, 1, 'block'); if (!this.player.creative) this.consumeHeld(1, hand); this.swingHand(); return true; }
      return false;
    }
    return tp.apply(this, arguments);
  };
  const Bamboo = window.Bamboo = {
    height(d, x, y, z) { let b = y; while ((d.getBlock(x, b - 1, z) & ID_MASK) === BID.bamboo) b--; let t = y; while ((d.getBlock(x, t + 1, z) & ID_MASK) === BID.bamboo) t++; return [b, t]; },
    // the top three get leaves: large, large, small (or small only while short)
    leaves(d, x, y, z) {
      const [b, t] = this.height(d, x, y, z); const h = t - b + 1;
      for (let yy = b; yy <= t; yy++) { const v = d.getBlock(x, yy, z); const m = v >>> META_SHIFT; const fromTop = t - yy; const lv = h < 2 ? 0 : fromTop <= (h >= 4 ? 1 : 0) ? 2 : fromTop === (h >= 4 ? 2 : 1) ? 1 : 0; const nm = (m & 1) | (h > 9 ? 1 : 0) | (lv << 1) | (m & 8); if (nm !== m) d.setBlock(x, yy, z, mkb(BID.bamboo, nm)); }
    },
    grow(d, x, y, z, n) {
      let [b, t] = this.height(d, x, y, z); for (let i = 0; i < n; i++) { const h = t - b + 1; if (h >= 16 || (d.getBlock(x, t + 1, z) & ID_MASK) || ((d.getBlock(x, t, z) >>> META_SHIFT) & 8)) break; t++; d.setBlock(x, t, z, mkb(BID.bamboo, (h + 1 >= 12 && Math.random() < 0.25) || h + 1 >= 16 ? 8 : 0)); }
      this.leaves(d, x, t, z);
    },
  };
  // random ticks: bamboo shoots and stalks grow; eyeblossoms follow the day
  for (const id of [BID.bamboo, BID.bamboo_sapling, BID.open_eyeblossom, BID.closed_eyeblossom]) B_RANDOM[id] = 1;
  const night = (g) => { const t = (g.world.dayTime % 24000 + 24000) % 24000; return t > 12600 && t < 23400; };
  const rt = BlockLogic.randomTick;
  BlockLogic.randomTick = function (dim, x, y, z, v, def) {
    const g = BlockLogic.game;
    if (def.bambooSapling) { if (!(dim.getBlock(x, y + 1, z) & ID_MASK) && Math.random() < 1 / 3) { dim.setBlock(x, y, z, BID.bamboo); dim.setBlock(x, y + 1, z, BID.bamboo); Bamboo.leaves(dim, x, y + 1, z); } return; }
    if (def.bamboo) { if ((dim.getBlock(x, y + 1, z) & ID_MASK) || ((v >>> META_SHIFT) & 8) || Math.random() >= 1 / 3) return; Bamboo.grow(dim, x, y, z, 1); return; }
    if (def.eyeblossom && g) { const want = night(g) ? 'open' : 'closed'; if (def.eyeblossom !== want) { dim.setBlock(x, y, z, BID[want + '_eyeblossom']); g.sound.at(want === 'open' ? 'block.eyeblossom.open' : 'block.eyeblossom.close', x, y, z, 1, 1, 'block'); } return; }
    return rt.apply(this, arguments);
  };
  const abm = Game.prototype.applyBoneMeal;
  Game.prototype.applyBoneMeal = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK];
    const green = () => this.particles.colored(dim.id, x + 0.5, y + 0.8, z + 0.5, 0x60e060, 10, 0.8, 0.02, 20);
    if (d.bambooSapling) { if (dim.getBlock(x, y + 1, z) & ID_MASK) return false; dim.setBlock(x, y, z, BID.bamboo); dim.setBlock(x, y + 1, z, BID.bamboo); Bamboo.leaves(dim, x, y + 1, z); green(); return true; }
    if (d.bamboo) { const [, t] = Bamboo.height(dim, x, y, z); if ((dim.getBlock(x, t + 1, z) & ID_MASK) || ((dim.getBlock(x, t, z) >>> META_SHIFT) & 8)) return false; Bamboo.grow(dim, x, y, z, 1 + Math.floor(Math.random() * 2)); green(); return true; }
    if (d.id === BID.pale_moss_block) {
      if (dim.getBlock(x, y + 1, z) & ID_MASK) return false;
      for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) { if (Math.random() < 0.3) continue; for (let dy = 2; dy >= -2; dy--) { const X = x + dx, Y = y + dy, Z = z + dz; const b = dim.getBlock(X, Y, Z) & ID_MASK; if (![BID.stone, BID.dirt, BID.grass_block, BID.deepslate, BID.pale_moss_block, BID.coarse_dirt, BID.podzol].includes(b) || (dim.getBlock(X, Y + 1, Z) & ID_MASK)) continue; dim.setBlock(X, Y, Z, BID.pale_moss_block); if (Math.random() < 0.15) dim.setBlock(X, Y + 1, Z, BID.pale_moss_carpet); break; } }
      green(); return true;
    }
    if (d.hangingMoss) { let t = y; while ((dim.getBlock(x, t - 1, z) & ID_MASK) === BID.pale_hanging_moss) t--; if (dim.getBlock(x, t - 1, z) & ID_MASK) return false; dim.setBlock(x, t, z, BID.pale_hanging_moss); dim.setBlock(x, t - 1, z, mkb(BID.pale_hanging_moss, 1)); green(); return true; }
    return abm.apply(this, arguments);
  };
  const gd = getBlockDrops;
  getBlockDrops = function (v, tool, silk, fortune = 0) {
    const d = BLOCKS[v & ID_MASK];
    if (d.bamboo || d.bambooSapling) return [makeStack('bamboo', 1)];
    if (d.hangingMoss) return (tool && tool.id === 'shears') || silk ? [makeStack('pale_hanging_moss', 1)] : [];
    if (d.scaffolding) return [makeStack('scaffolding', 1)];
    if (d.newWood === 'pale_oak' && d.leaves && !(tool && tool.id === 'shears') && !silk) { const o = []; if (Math.random() < [1 / 20, 1 / 16, 1 / 12, 1 / 10, 1 / 10][Math.min(4, fortune)]) o.push(makeStack('pale_oak_sapling', 1)); if (Math.random() < 1 / 50) o.push(makeStack('stick', 1)); return o; }
    return gd(v, tool, silk, fortune);
  };
  // the hanging moss's tip, and eyeblossoms when the player is near at dusk/dawn
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    const p = this.player, w = this.world; if (!p || !w || w.tickCount % 20 !== 11) return r;
    const d = this.dim; const want = night(this) ? 'open' : 'closed';
    for (let i = 0; i < 24; i++) { const x = Math.floor(p.x) + Math.floor(Math.random() * 33) - 16, y = Math.floor(p.y) + Math.floor(Math.random() * 13) - 6, z = Math.floor(p.z) + Math.floor(Math.random() * 33) - 16; const def = BLOCKS[d.getBlock(x, y, z) & ID_MASK]; if (def.eyeblossom && def.eyeblossom !== want && Math.random() < 0.3) { d.setBlock(x, y, z, BID[want + '_eyeblossom']); this.sound.at(want === 'open' ? 'block.eyeblossom.open' : 'block.eyeblossom.close', x, y, z, 1, 1, 'block'); } }
    return r;
  };
  // ---- items, recipes, boats ----
  const add = (id, p, look, name) => { if (ITEMS[id]) return ITEMS[id]; texReg(id, 'item'); if (look) ITEM_LOOK[id] = look; const d = I(id, p || {}); if (name) d.name = name; return d; };
  add('copper_nugget', {}, ['ball', '#c87a4a', '#e8a070', '#7a4020'], 'Copper Nugget');
  for (const n of ['bamboo', 'scaffolding', 'pale_hanging_moss', 'open_eyeblossom', 'closed_eyeblossom', 'pale_oak_sapling', 'copper_torch', 'pale_oak_door', 'bamboo_door']) if (ITEMS[n]) ITEMS[n].flat = true;
  for (const b of BLOCKS) if ((b.copperKind === 'lantern' || b.copperKind === 'chain' || b.copperKind === 'bars') && ITEMS[b.name]) { ITEMS[b.name].flat = true; ITEMS[b.name].blockTex = false; }
  for (const w of ['pale_oak']) {
    const P = w + '_planks';
    shapeless(P, 4, [w + '_log']);
    shaped(w + '_stairs', 4, ['M  ', 'MM ', 'MMM'], { M: P }); shaped(w + '_slab', 6, ['MMM'], { M: P });
    shaped(w + '_fence', 3, ['PSP', 'PSP'], { P, S: 'stick' }); shaped(w + '_door', 3, ['PP', 'PP', 'PP'], { P }); shaped(w + '_trapdoor', 2, ['PPP', 'PPP'], { P });
    shapeless(w + '_button', 1, [P]); shaped(w + '_fence_gate', 1, ['SPS', 'SPS'], { P, S: 'stick' }); shaped(w + '_pressure_plate', 1, ['PP'], { P });
    TAGS.planks.push(P); TAGS.logs.push(w + '_log'); FUEL[P] = 300; FUEL[w + '_log'] = 300; SMELT[w + '_log'] = ['charcoal', 0.15];
  }
  { const P = 'bamboo_planks';
    shaped('bamboo_block', 1, ['BBB', 'BBB', 'BBB'], { B: 'bamboo' }); shapeless(P, 2, ['bamboo_block']); shaped('bamboo_mosaic', 1, ['S', 'S'], { S: 'bamboo_slab' });
    shaped('bamboo_stairs', 4, ['M  ', 'MM ', 'MMM'], { M: P }); shaped('bamboo_slab', 6, ['MMM'], { M: P });
    shaped('bamboo_mosaic_stairs', 4, ['M  ', 'MM ', 'MMM'], { M: 'bamboo_mosaic' }); shaped('bamboo_mosaic_slab', 6, ['MMM'], { M: 'bamboo_mosaic' });
    shaped('bamboo_fence', 3, ['PSP', 'PSP'], { P, S: 'stick' }); shaped('bamboo_door', 3, ['PP', 'PP', 'PP'], { P }); shaped('bamboo_trapdoor', 2, ['PPP', 'PPP'], { P });
    shapeless('bamboo_button', 1, [P]); shaped('bamboo_fence_gate', 1, ['SPS', 'SPS'], { P, S: 'stick' }); shaped('bamboo_pressure_plate', 1, ['PP'], { P });
    shaped('stick', 1, ['B', 'B'], { B: 'bamboo' }); shaped('scaffolding', 6, ['BSB', 'B B', 'B B'], { B: 'bamboo', S: 'string' });
    TAGS.planks.push(P); FUEL[P] = 300; FUEL.bamboo = 50; FUEL.scaffolding = 50; FUEL.bamboo_block = 300; }
  shapeless('copper_nugget', 9, ['copper_ingot']); shaped('copper_ingot', 1, ['NNN', 'NNN', 'NNN'], { N: 'copper_nugget' });
  shaped('copper_torch', 4, ['N', 'C', 'S'], { N: 'copper_nugget', C: '#coals', S: 'stick' });
  shaped('copper_lantern', 1, ['NNN', 'NTN', 'NNN'], { N: 'copper_nugget', T: 'copper_torch' });
  shaped('copper_bars', 16, ['CCC', 'CCC'], { C: 'copper_ingot' });
  shaped('copper_chain', 1, ['N', 'I', 'N'], { N: 'copper_nugget', I: 'copper_ingot' });
  shapeless('gray_dye', 1, ['closed_eyeblossom']); shapeless('orange_dye', 1, ['open_eyeblossom']);
  for (const w of ['cherry', 'mangrove', 'pale_oak']) {
    if (!BOAT_WOODS.includes(w)) BOAT_WOODS.push(w); // so saved boats keep their wood
    MODELS['boat_' + w] = MODELS.boat; ENTITY_TEX_PATHS['boat_' + w] = ['entity/boat/' + w + '.png'];
    SKIN_PAINTERS['boat_' + w] = () => paintModelSkin('boat_' + w, (name, c, face, x, y) => { const base = WOOD_COL[w][0]; if (name.includes('paddle')) return ['#8a6a3a', 1, 10]; return [(y % 4 === 3) ? WOOD_COL[w][1] : base, 1, 16]; });
    if (!ITEMS[w + '_boat']) { I(w + '_boat', { maxStack: 1, boat: w }); texReg(w + '_boat', 'item'); ITEM_LOOK[w + '_boat'] = ['boat', WOOD_COL[w][0], '#e0c090', WOOD_COL[w][1]]; }
    shaped(w + '_boat', 1, ['P P', 'PPP'], { P: w + '_planks' });
  }
  if (TAGS.wooden_slabs) TAGS.wooden_slabs.push('pale_oak_slab', 'bamboo_slab', 'bamboo_mosaic_slab');
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['eyeblossom.open', 'eyeblossom.close', 'bamboo.place', 'bamboo_sapling.place', 'pale_hanging_moss.idle']) s.add('block.' + k); for (const k of ['bamboo', 'bamboo_sapling', 'bamboo_wood', 'scaffolding', 'chain']) for (const a of ['break', 'step', 'place', 'hit', 'fall']) s.add('block.' + k + '.' + a); return s; };
})();
