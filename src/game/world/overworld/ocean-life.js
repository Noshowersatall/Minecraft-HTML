// ===== Ocean life: waterlogged plants, corals, sea pickles, bubble columns, flower pots =====
// Kelp (KelpBlock: grows 14% of random ticks up to age 25 while water is above), seagrass and tall seagrass, corals
// (CoralPlantBlock / CoralFanBlock / CoralWallFanBlock / CoralBlock: die into their dead forms after 60-100 ticks out of
// water), sea pickles (1-4, light 6/9/12/15 under water, none out of it; bone meal on a coral block spreads them),
// bubble columns (BubbleColumnBlock: water above soul sand pushes up, above magma pulls down; air is refilled inside)
// and flower pots (FlowerPotBlock with every pottable plant this game has).
// A waterlogged cell renders and behaves as a water source; breaking the plant leaves the water.
(function () {
  // ---- sounds of the new blocks (block.<type>.<action>) ----
  for (const b of BLOCKS) if (b.vsound && !SOUND_TYPES[b.vsound]) { const t = SOUND_TYPES[b.vsound] = { vol: 1, pitch: 1 }; for (const a of ['break', 'step', 'place', 'hit', 'fall']) t[a] = 'block.' + b.vsound + '.' + a; }
  const se = soundEventIds;
  soundEventIds = function () {
    const s = se();
    for (const b of BLOCKS) if (b.id >= BID.kelp && b.vsound) for (const a of ['break', 'step', 'place', 'hit', 'fall']) s.add('block.' + b.vsound + '.' + a);
    for (const k of ['bubble_column.bubble_pop', 'bubble_column.upwards_ambient', 'bubble_column.upwards_inside', 'bubble_column.whirlpool_ambient', 'bubble_column.whirlpool_inside', 'amethyst_block.chime', 'amethyst_block.resonate', 'big_dripleaf.tilt_down', 'big_dripleaf.tilt_up', 'cave_vines.pick_berries', 'respawn_anchor.ambient', 'respawn_anchor.charge', 'respawn_anchor.deplete', 'respawn_anchor.set_spawn', 'lodestone.place', 'soul_sand.step', 'glow_lichen.place']) s.add('block.' + k);
    for (const k of ['lodestone_compass.lock', 'spyglass.use', 'spyglass.stop_using', 'spear.attack', 'spear.hit', 'spear.lunge_1', 'spear.lunge_2', 'spear.lunge_3', 'spear.use', 'spear_wood.attack', 'spear_wood.hit', 'spear_wood.use', 'glow_berries.pick', 'bone_meal.use']) s.add('item.' + k);
    s.add('entity.generic.explode');
    return s;
  };

  const F = FACING_NAMES; const WL = 32; const CORALS = ['tube', 'brain', 'bubble', 'fire', 'horn'];
  // ---- block states ----
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = v >>> META_SHIFT; const n = def.name;
    if (def.kelp) return n === 'kelp' ? { name: 'kelp', props: { age: Math.min(25, m & 31) } } : { name: 'kelp_plant', props: {} };
    if (n === 'seagrass') return { name: n, props: {} };
    if (n === 'tall_seagrass') return { name: n, props: { half: m & 1 ? 'upper' : 'lower' } };
    if (def.seaPickle) return { name: n, props: { pickles: (m & 3) + 1, waterlogged: !!(m & WL) } };
    if (def.bubble) return { name: n, props: { drag: !!(m & 1) } };
    if (def.coral && def.fan) { const w = m & 7; if (!w) return { name: n, props: { waterlogged: !!(m & WL) } }; return { name: n.replace('_coral_fan', '_coral_wall_fan'), props: { facing: F[(w - 1) & 3], waterlogged: !!(m & WL) } }; }
    if (def.coral) return { name: n, props: { waterlogged: !!(m & WL) } };
    if (def.flowerPot) { const p = POT_PLANTS[m] || ''; return { name: p ? 'potted_' + p : 'flower_pot', props: {} }; }
    return vs(def, v, get);
  };
  VDYNAMIC[BID.pointed_dripstone] = 1;

  // ---- rendering: the water of a waterlogged cell ----
  const vb = Mesher.vBlock;
  Mesher.vBlock = function (def, v, x, y, z) { const r = vb.apply(this, arguments); if (def.aqua && aquaV(v)) this.liquid(BLOCKS[BID.water], BID.water, x, y, z, this.cellLight(x, y, z)); return r; };
  const bm = Mesher.blockModel;
  Mesher.blockModel = function (def, v, x, y, z, sy) { const r = bm.apply(this, arguments); if (def.aqua && aquaV(v)) this.liquid(BLOCKS[BID.water], BID.water, x, y, z, this.cellLight(x, y, z)); return r; };

  // ---- shapes ----
  const s = 1 / 16;
  const SHAPES = {};
  SHAPES.pickle = [[[6, 0, 6, 10, 6, 10]], [[3, 0, 3, 13, 6, 13]], [[2, 0, 2, 14, 6, 14]], [[2, 0, 2, 14, 7, 14]]];
  const box = (a) => [a[0] * s, a[1] * s, a[2] * s, a[3] * s, a[4] * s, a[5] * s];
  const POT = [box([5, 0, 5, 11, 6, 11])];
  const noColl = (d) => d.kelp || d.seagrass || d.bubble || (d.coral && !d.coralBlock);
  const bc = blockCollision;
  blockCollision = function (v, get) {
    const d = BLOCKS[v & ID_MASK];
    if (noColl(d)) return null;
    if (d.seaPickle) return SHAPES.pickle[(v >>> META_SHIFT) & 3].map(box);
    if (d.flowerPot) return POT;
    return bc(v, get);
  };
  const bsel = blockSelectionBoxes;
  blockSelectionBoxes = function (v, get) {
    const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT;
    if (d.seaPickle) return SHAPES.pickle[m & 3].map(box);
    if (d.flowerPot) return POT;
    if (d.coral && d.fan && (m & 7)) { const f = (m & 7) - 1; return [box([[0, 4, 5, 16, 12, 16], [0, 4, 0, 16, 12, 11], [5, 4, 0, 16, 12, 16], [0, 4, 0, 11, 12, 16]][f])]; }
    if (d.coral && !d.coralBlock) return [box(d.fan ? [2, 0, 2, 14, 4, 14] : [2, 0, 2, 14, 15, 14])];
    if (d.kelp || d.seagrass) return [box([2, 0, 2, 14, d.name === 'seagrass' ? 12 : 16, 14])];
    if (d.bubble) return [];
    return bsel(v, get);
  };
  // non-vanilla fallback boxes (no resource pack)
  const bbx = blockBoxes;
  blockBoxes = function (def, v, get) {
    if (def.seaPickle) { const t = TL('sea_pickle'); return [{ from: [6, 0, 6], to: [10, 6, 10], faces: allFaces(t) }]; }
    if (def.flowerPot) { const t = TL('flower_pot'); return [{ from: [5, 0, 5], to: [11, 6, 11], faces: allFaces(t) }]; }
    return bbx(def, v, get);
  };

  // ---- water: waterlogged cells keep their water ----
  const cfi = BlockLogic.canFlowInto;
  BlockLogic.canFlowInto = function (v, id) { const d = BLOCKS[v & ID_MASK]; if (d.aqua) return false; return cfi.call(this, v, id); };
  const ch = BlockLogic.changed;
  BlockLogic.changed = function (dim, x, y, z, old, v) {
    const r = ch.apply(this, arguments);
    if (aquaV(old) && !(v & ID_MASK)) { dim.setBlock(x, y, z, BID.water); return r; }
    const id = v & ID_MASK, d = BLOCKS[id];
    if ((d.coral || d.coralBlock) && !d.dead && old !== v) dim.scheduleTick(x, y, z, 60 + Math.floor(Math.random() * 40), 'coral');
    Bubbles.near(dim, x, y, z, old, v);
    return r;
  };
  const nc = BlockLogic.neighborChanged;
  BlockLogic.neighborChanged = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK];
    if (d.coralBlock && !d.dead) dim.scheduleTick(x, y, z, 60 + Math.floor(Math.random() * 40), 'coral');
    return nc.apply(this, arguments);
  };
  const isWaterCell = (v) => { const id = v & ID_MASK; return (id === BID.water) || aquaV(v); };
  const st = BlockLogic.scheduledTick;
  BlockLogic.scheduledTick = function (dim, x, y, z, kind) {
    if (kind === 'coral') {
      const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK]; if (!(d.coral || d.coralBlock) || d.dead) return;
      let wet;
      if (d.coralBlock) { wet = false; for (const D of DIRS) if (isWaterCell(dim.getBlock(x + D[0], y + D[1], z + D[2]))) { wet = true; break; } }
      else wet = aquaV(v);
      if (!wet) dim.setBlock(x, y, z, mkb(BID['dead_' + d.name], v >>> META_SHIFT));
      return;
    }
    if (kind === 'bubble') return Bubbles.rebuild(dim, x, y, z);
    return st.apply(this, arguments);
  };
  // support
  const sup = BlockLogic.isSupported;
  const solidUnder = (dim, x, y, z) => BlockLogic.supportSolid(dim, x, y - 1, z, 5);
  BlockLogic.isSupported = function (dim, x, y, z, v, def) {
    const m = v >>> META_SHIFT; const below = dim.getBlock(x, y - 1, z) & ID_MASK;
    if (def.kelp) return below === BID.kelp || below === BID.kelp_plant || (B_SOLID[below] && below !== BID.magma_block && BLOCKS[below].fullCube);
    if (def.id === BID.seagrass) return solidUnder(dim, x, y, z);
    if (def.id === BID.tall_seagrass) return m & 1 ? below === BID.tall_seagrass : solidUnder(dim, x, y, z) && (dim.getBlock(x, y + 1, z) & ID_MASK) === BID.tall_seagrass;
    if (def.seaPickle) return solidUnder(dim, x, y, z) || BLOCKS[below].coralBlock !== undefined;
    if (def.coral && !def.coralBlock) { const w = def.fan ? m & 7 : 0; if (!w) return solidUnder(dim, x, y, z); const D = DIRS[OPP[(w - 1) & 3]]; return BlockLogic.supportSolid(dim, x + D[0], y, z + D[2], (w - 1) & 3); }
    if (def.bubble) return true;
    return sup.apply(this, arguments);
  };
  // placement
  const waterSource = (cur) => (cur & ID_MASK) === BID.water && ((cur >>> META_SHIFT) & 15) === 0;
  BLOCKS[BID.kelp].placeMeta = (g, x, y, z, face, pf, cur) => { if (!waterSource(cur)) return false; const b = g.dim.getBlock(x, y - 1, z) & ID_MASK; if (b === BID.kelp) g.dim.setBlock(x, y - 1, z, BID.kelp_plant); return Math.floor(Math.random() * 25); };
  BLOCKS[BID.seagrass].placeMeta = (g, x, y, z, face, pf, cur) => waterSource(cur) ? 0 : false;
  BLOCKS[BID.sea_pickle].placeMeta = (g, x, y, z, face, pf, cur) => waterSource(cur) ? WL : 0;
  for (const b of BLOCKS) if (b.coral && !b.coralBlock) b.placeMeta = (g, x, y, z, face, pf, cur) => { let m = waterSource(cur) ? WL : 0; if (b.fan) { if (face === 4) return false; if (face < 4) m |= 1 + face; } else if (face !== 5 && !BlockLogic.supportSolid(g.dim, x, y - 1, z, 5)) return false; return m; };
  BLOCKS[BID.flower_pot].placeMeta = () => 0;
  // sea pickles stack up to four; using a plant on a flower pot pots it
  const tp = Game.prototype.tryPlace;
  Game.prototype.tryPlace = function (hit, stack, hand) {
    if (stack && stack.id === 'sea_pickle' && (hit.v & ID_MASK) === BID.sea_pickle) {
      const m = hit.v >>> META_SHIFT; if ((m & 3) === 3) return false;
      this.dim.setBlock(hit.x, hit.y, hit.z, mkb(BID.sea_pickle, m + 1)); this.sound.at('block.slime_block.place', hit.x, hit.y, hit.z, 1, 1, 'block'); if (!this.player.creative) this.consumeHeld(1, hand); this.swingHand(); return true;
    }
    return tp.apply(this, arguments);
  };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    if ((hit.v & ID_MASK) === BID.flower_pot) {
      const p = this.player; const m = hit.v >>> META_SHIFT; const st = p.heldStack();
      if (!m) {
        const i = st ? POT_PLANTS.indexOf(st.id) : -1; if (i <= 0 || !BID[st.id] && !ITEMS[st.id]) return false;
        this.dim.setBlock(hit.x, hit.y, hit.z, mkb(BID.flower_pot, i)); if (!p.creative) this.consumeHeld(1); this.swingHand(); return true;
      }
      const plant = POT_PLANTS[m]; if (st && POT_PLANTS.indexOf(st.id) > 0) return true;
      if (ITEMS[plant]) { if (!st) p.inv[p.selected] = makeStack(plant, 1); else if (!p.give(makeStack(plant, 1))) this.spawnItem(p.dim, p.x, p.y + 1, p.z, makeStack(plant, 1)); }
      this.dim.setBlock(hit.x, hit.y, hit.z, mkb(BID.flower_pot, 0)); this.swingHand(); return true;
    }
    return ib.call(this, hit);
  };
  // ---- drops ----
  const gd = getBlockDrops;
  getBlockDrops = function (v, tool, silk, fortune = 0) {
    const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT; const shears = tool && tool.id === 'shears';
    if (d.kelp) return [makeStack('kelp', 1)];
    if (d.id === BID.seagrass) return shears ? [makeStack('seagrass', 1)] : [];
    if (d.id === BID.tall_seagrass) return shears ? [makeStack('seagrass', 2)] : [];
    if (d.seaPickle) return [makeStack('sea_pickle', (m & 3) + 1)];
    if (d.bubble) return [];
    if (d.flowerPot) { const o = [makeStack('flower_pot', 1)]; const p = POT_PLANTS[m]; if (p && ITEMS[p]) o.push(makeStack(p, 1)); return o; }
    if (d.coral && !d.coralBlock) return silk ? [makeStack(d.name, 1)] : [];
    if (d.coralBlock && !d.dead) return [makeStack(silk ? d.name : 'dead_' + d.name, 1)];
    return gd(v, tool, silk, fortune);
  };
  for (const n of ['kelp', 'seagrass', 'sea_pickle', 'flower_pot']) if (ITEMS[n]) ITEMS[n].flat = true;
  for (const c of CORALS) for (const k of [c + '_coral', 'dead_' + c + '_coral', c + '_coral_fan', 'dead_' + c + '_coral_fan']) if (ITEMS[k]) ITEMS[k].flat = true;
  shaped('flower_pot', 1, ['B B', ' B '], { B: 'brick' });
  if (ITEMS.dried_kelp && ITEMS.kelp && !SMELT.kelp) SMELT.kelp = ['dried_kelp', 0.1];

  // ---- kelp growth; bone meal ----
  B_RANDOM[BID.kelp] = 1;
  const rt = BlockLogic.randomTick;
  BlockLogic.randomTick = function (dim, x, y, z, v, def) {
    if (def.id === BID.kelp) {
      const age = (v >>> META_SHIFT) & 31; if (age >= 25 || Math.random() >= 0.14) return;
      if (!waterSource(dim.getBlock(x, y + 1, z))) return;
      dim.setBlock(x, y + 1, z, mkb(BID.kelp, age + 1)); dim.setBlock(x, y, z, BID.kelp_plant); return;
    }
    return rt.apply(this, arguments);
  };
  const abm = Game.prototype.applyBoneMeal;
  Game.prototype.applyBoneMeal = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT;
    if (d.id === BID.seagrass) { if (!waterSource(dim.getBlock(x, y + 1, z))) return false; dim.setBlock(x, y, z, BID.tall_seagrass); dim.setBlock(x, y + 1, z, mkb(BID.tall_seagrass, 1)); this.particles.colored(dim.id, x + 0.5, y + 0.8, z + 0.5, 0x60e060, 10, 0.8, 0.02, 20); return true; }
    if (d.kelp) { let ty = y; while ((dim.getBlock(x, ty + 1, z) & ID_MASK) === BID.kelp_plant || (dim.getBlock(x, ty + 1, z) & ID_MASK) === BID.kelp) ty++; const top = dim.getBlock(x, ty, z); if (!waterSource(dim.getBlock(x, ty + 1, z))) return false; dim.setBlock(x, ty + 1, z, mkb(BID.kelp, Math.min(25, ((top >>> META_SHIFT) & 31) + 1))); if ((top & ID_MASK) === BID.kelp) dim.setBlock(x, ty, z, BID.kelp_plant); return true; }
    if (d.seaPickle && (m & WL) && BLOCKS[dim.getBlock(x, y - 1, z) & ID_MASK].coralBlock && !BLOCKS[dim.getBlock(x, y - 1, z) & ID_MASK].dead) { // SeaPickleBlock.performBonemeal
      for (let i = 0; i < 12; i++) { const X = x + Math.floor(Math.random() * 5) - 2, Z = z + Math.floor(Math.random() * 5) - 2; for (let dy = -2; dy <= 2; dy++) { const Y = y + dy; if (waterSource(dim.getBlock(X, Y, Z)) && BLOCKS[dim.getBlock(X, Y - 1, Z) & ID_MASK].coralBlock) { dim.setBlock(X, Y, Z, mkb(BID.sea_pickle, WL | Math.floor(Math.random() * 4))); break; } } }
      dim.setBlock(x, y, z, mkb(BID.sea_pickle, WL | 3)); return true;
    }
    return abm.apply(this, arguments);
  };

  // ---- bubble columns ----
  const Bubbles = window.Bubbles = {
    busy: 0,
    base(id) { return id === BID.soul_sand ? 0 : id === BID.magma_block ? 1 : -1; },
    // anything that could start, stop or change a column schedules a rebuild of the column above the lowest cell
    near(dim, x, y, z, old, v) {
      if (this.busy) return; const oi = old & ID_MASK, ni = v & ID_MASK;
      const rel = (i) => i === BID.soul_sand || i === BID.magma_block || i === BID.bubble_column || i === BID.water;
      if (!rel(oi) && !rel(ni)) return;
      dim.scheduleTick(x, y, z, 5, 'bubble');
    },
    rebuild(dim, x, y, z) {
      // find the bottom: walk down through water / column cells
      let b = y; while (b > WORLD_MIN_Y) { const c = dim.getBlock(x, b, z) & ID_MASK; if (c === BID.water || c === BID.bubble_column) b--; else break; }
      const drag = this.base(dim.getBlock(x, b, z) & ID_MASK);
      this.busy++;
      try {
        for (let yy = b + 1; yy <= WORLD_MAX_Y; yy++) {
          const v = dim.getBlock(x, yy, z); const id = v & ID_MASK;
          const src = (id === BID.water && ((v >>> META_SHIFT) & 15) === 0) || id === BID.bubble_column; if (!src) break;
          const want = drag < 0 ? BID.water : mkb(BID.bubble_column, drag);
          if (v !== want) dim.setBlock(x, yy, z, want);
        }
      } finally { this.busy--; }
    },
  };
  const uf = Entity.prototype.updateFluids;
  Entity.prototype.updateFluids = function () {
    const r = uf.apply(this, arguments);
    if (this.bubbleColumn && !(this.type === 'boat')) {
      const dim = this.dimObj || (this.game && this.game.dimById && this.game.dimById(this.dim)); if (!dim) return r;
      const above = dim.getBlock(Math.floor(this.x), Math.floor(this.y + this.h * 0.5) + 1, Math.floor(this.z)) & ID_MASK;
      const top = above !== BID.bubble_column && above !== BID.water;
      if (this.bubbleColumn > 0) this.vy = top ? Math.min(1.8, this.vy + 0.1) : Math.min(0.7, this.vy + 0.06);
      else this.vy = Math.max(top ? -0.9 : -0.3, this.vy - 0.03);
      if (this.isPlayer && this.air !== undefined) this.air = Math.min(300, this.air + 5);
    }
    return r;
  };
  // ambience and particles around the player
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    const p = this.player; const w = this.world; if (!p || !w || !this.particles) return r;
    if (w.tickCount % 4 === 0) {
      const d = this.dim; const px = Math.floor(p.x), py = Math.floor(p.y), pz = Math.floor(p.z);
      for (let i = 0; i < 10; i++) {
        const x = px + Math.floor(Math.random() * 17) - 8, y = py + Math.floor(Math.random() * 11) - 5, z = pz + Math.floor(Math.random() * 17) - 8;
        const v = d.getBlock(x, y, z); if ((v & ID_MASK) !== BID.bubble_column) continue;
        const down = (v >>> META_SHIFT) & 1;
        this.particles.colored(d.id, x + 0.5, y + (down ? 0.9 : 0.1), z + 0.5, 0xd8f4ff, 2, 0.3, down ? -0.06 : 0.12, 14);
        if (Math.random() < 0.02) this.sound.at(down ? 'block.bubble_column.whirlpool_ambient' : 'block.bubble_column.upwards_ambient', x, y, z, 0.6, 0.9 + Math.random() * 0.15, 'block');
      }
    }
    if (p.bubbleColumn && w.tickCount % 30 === 0) this.sound.at(p.bubbleColumn > 0 ? 'block.bubble_column.upwards_inside' : 'block.bubble_column.whirlpool_inside', p.x, p.y, p.z, 0.7, 1, 'block');
    return r;
  };
})();
