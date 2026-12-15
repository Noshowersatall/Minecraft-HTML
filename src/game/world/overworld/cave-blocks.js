// ===== Cave blocks: amethyst, dripstone, lush caves; the spyglass =====
// Budding amethyst grows buds (AmethystClusterBlock stages small → medium → large → cluster, 1 in 5 random ticks), a
// cluster drops 4 amethyst shards to a pickaxe (Fortune adds), 2 otherwise. Tinted glass blocks light. The spyglass
// zooms to a tenth of the field of view with its scope. Pointed dripstone has its five thicknesses from its neighbours,
// doubles fall damage onto a stalagmite and breaks when it loses support. Moss spreads with bone meal, azaleas grow into
// azalea trees, cave vines carry glow berries (pick them, or bone meal for more), big dripleaves tilt under you and drop
// you after a moment, small dripleaves are two blocks tall, spore blossoms shed spores, glow lichen glows (light 7).
(function () {
  const F = FACING_NAMES; const FACE6 = ['north', 'south', 'west', 'east', 'down', 'up'];
  const isDrip = (v, down) => (v & ID_MASK) === BID.pointed_dripstone && !!((v >>> META_SHIFT) & 1) === down;
  // PointedDripstoneBlock.calculateDripstoneThickness
  const thickness = (v, get) => {
    const down = !!((v >>> META_SHIFT) & 1); const d = down ? -1 : 1;
    const tip = get(0, d, 0);
    if (isDrip(tip, !down)) return 'tip_merge';
    if (!isDrip(tip, down)) return 'tip';
    const base = get(0, -d, 0);
    if (!isDrip(base, down)) return 'base';
    return isDrip(get(0, 2 * d, 0), down) ? 'middle' : 'frustum';
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = v >>> META_SHIFT; const n = def.name;
    if (def.amethystBud) return { name: n, props: { facing: FACE6[m % 6], waterlogged: false } };
    if (def.dripstone) return { name: n, props: { vertical_direction: m & 1 ? 'down' : 'up', thickness: get ? thickness(v, get) : 'tip', waterlogged: false } };
    if (def.caveVines) return { name: n, props: n === 'cave_vines' ? { berries: !!(m & 1), age: 0 } : { berries: !!(m & 1) } };
    if (def.lichen) { const p = { waterlogged: false }; for (let d = 0; d < 6; d++) p[FACE6[d]] = !!(m & (1 << d)); return { name: n, props: p }; }
    if (def.dripleaf === 'big') return { name: n, props: { facing: F[m & 3], tilt: ['none', 'unstable', 'partial', 'full'][(m >> 2) & 3], waterlogged: false } };
    if (def.dripleaf === 'stem') return { name: n, props: { facing: F[m & 3], waterlogged: false } };
    if (def.dripleaf === 'small') return { name: n, props: { facing: F[m & 3], half: m & 4 ? 'upper' : 'lower', waterlogged: false } };
    if (n === 'hanging_roots') return { name: n, props: { waterlogged: false } };
    return vs(def, v, get);
  };
  // ---- shapes ----
  const s = 1 / 16; const box = (a) => [a[0] * s, a[1] * s, a[2] * s, a[3] * s, a[4] * s, a[5] * s];
  const BUD_H = { small_amethyst_bud: [3, 4], medium_amethyst_bud: [4, 3], large_amethyst_bud: [5, 3], amethyst_cluster: [7, 3] };
  const budBox = (n, f) => { const [h, o] = BUD_H[n]; const lo = o, hi = 16 - o; // AmethystClusterBlock shapes
    return box([[lo, lo, 16 - h, hi, hi, 16], [lo, lo, 0, hi, hi, h], [16 - h, lo, lo, 16, hi, hi], [0, lo, lo, h, hi, hi], [lo, 16 - h, lo, hi, 16, hi], [lo, 0, lo, hi, h, hi]][f]); };
  const leafBox = (m) => { const t = (m >> 2) & 3; return t === 3 ? null : [box([0, 11, 0, 16, t === 2 ? 13 : 15, 16])]; };
  const bc = blockCollision;
  blockCollision = function (v, get) {
    const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT;
    if (d.amethystBud) return [budBox(d.name, m % 6)];
    if (d.dripstone) return [box([5, 0, 5, 11, 16, 11])];
    if (d.id === BID.moss_carpet) return [box([0, 0, 0, 16, 1, 16])];
    if (d.azalea) return [box([0, 8, 0, 16, 16, 16]), box([6, 0, 6, 10, 8, 10])];
    if (d.dripleaf === 'big') return leafBox(m);
    if (d.caveVines || d.lichen || d.dripleaf || d.id === BID.spore_blossom || d.id === BID.hanging_roots) return null;
    return bc(v, get);
  };
  const bsel = blockSelectionBoxes;
  blockSelectionBoxes = function (v, get) {
    const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT;
    if (d.amethystBud) return [budBox(d.name, m % 6)];
    if (d.dripstone) return [box([4, 0, 4, 12, 16, 12])];
    if (d.id === BID.moss_carpet) return [box([0, 0, 0, 16, 1, 16])];
    if (d.azalea) return [box([0, 0, 0, 16, 16, 16])];
    if (d.dripleaf === 'big') return [box([0, 11, 0, 16, 15, 16])];
    if (d.dripleaf) return [box([2, 0, 2, 14, d.dripleaf === 'small' ? 13 : 16, 14])];
    if (d.caveVines) return [box([1, 0, 1, 15, 16, 15])];
    if (d.id === BID.spore_blossom) return [box([2, 13, 2, 14, 16, 14])];
    if (d.id === BID.hanging_roots) return [box([2, 10, 2, 14, 16, 14])];
    if (d.lichen) { const o = []; for (let f = 0; f < 6; f++) if (m & (1 << f)) o.push(box([[0, 0, 0, 16, 16, 1], [0, 0, 15, 16, 16, 16], [0, 0, 0, 1, 16, 16], [15, 0, 0, 16, 16, 16], [0, 0, 0, 16, 1, 16], [0, 15, 0, 16, 16, 16]][f])); return o.length ? o : [box([0, 0, 0, 16, 1, 16])]; }
    return bsel(v, get);
  };
  // ---- support ----
  const sup = BlockLogic.isSupported;
  const solid = (dim, x, y, z, face) => BlockLogic.supportSolid(dim, x, y, z, face);
  const SOIL = () => [BID.grass_block, BID.dirt, BID.coarse_dirt, BID.podzol, BID.moss_block, BID.rooted_dirt, BID.clay, BID.farmland, BID.mud].filter(x => x !== undefined);
  BlockLogic.isSupported = function (dim, x, y, z, v, def) {
    const m = v >>> META_SHIFT; const below = dim.getBlock(x, y - 1, z), above = dim.getBlock(x, y + 1, z);
    if (def.amethystBud) { const f = m % 6; const D = DIRS[OPP[f]]; return solid(dim, x + D[0], y + D[1], z + D[2], f); }
    if (def.dripstone) return m & 1 ? solid(dim, x, y + 1, z, 4) || isDrip(above, true) : solid(dim, x, y - 1, z, 5) || isDrip(below, false);
    if (def.id === BID.moss_carpet) return !!(below & ID_MASK) && !BLOCKS[below & ID_MASK].fluid;
    if (def.azalea) return SOIL().includes(below & ID_MASK);
    if (def.caveVines) { const a = above & ID_MASK; return a === BID.cave_vines_plant || a === BID.cave_vines || solid(dim, x, y + 1, z, 4); }
    if (def.id === BID.spore_blossom || def.id === BID.hanging_roots) return solid(dim, x, y + 1, z, 4);
    if (def.lichen) { if (!(m & 63)) return false; for (let f = 0; f < 6; f++) if (m & (1 << f)) { const D = DIRS[f]; if (!solid(dim, x + D[0], y + D[1], z + D[2], OPP[f])) return false; } return true; }
    if (def.dripleaf === 'big' || def.dripleaf === 'stem') { const b = below & ID_MASK; const ok = b === BID.big_dripleaf_stem || SOIL().includes(b); return ok; }
    if (def.dripleaf === 'small') return m & 4 ? (below & ID_MASK) === BID.small_dripleaf : SOIL().includes(below & ID_MASK) && (above & ID_MASK) === BID.small_dripleaf;
    return sup.apply(this, arguments);
  };
  // ---- placement ----
  for (const b of BLOCKS) if (b.amethystBud) b.placeMeta = (g, x, y, z, face) => face;
  BLOCKS[BID.pointed_dripstone].placeMeta = (g, x, y, z, face) => { if (face === 4) return 1; if (face === 5) return 0; const d = g.dim; return solid(d, x, y - 1, z, 5) || isDrip(d.getBlock(x, y - 1, z), false) ? 0 : 1; };
  BLOCKS[BID.glow_lichen].placeMeta = (g, x, y, z, face) => 1 << OPP[face];
  BLOCKS[BID.big_dripleaf].placeMeta = (g, x, y, z, face, pf) => { const d = g.dim; const b = d.getBlock(x, y - 1, z) & ID_MASK; if (b === BID.big_dripleaf) d.setBlock(x, y - 1, z, mkb(BID.big_dripleaf_stem, (d.getBlock(x, y - 1, z) >>> META_SHIFT) & 3)); return OPP[pf]; };
  BLOCKS[BID.small_dripleaf].placeMeta = (g, x, y, z, face, pf) => { const d = g.dim; const up = d.getBlock(x, y + 1, z); if (up && !BLOCKS[up & ID_MASK].replaceable) return false; d.setBlock(x, y + 1, z, mkb(BID.small_dripleaf, 4 | OPP[pf])); return OPP[pf]; };
  BLOCKS[BID.cave_vines].placeMeta = (g, x, y, z) => { const d = g.dim; const a = d.getBlock(x, y + 1, z) & ID_MASK; if (a === BID.cave_vines) d.setBlock(x, y + 1, z, mkb(BID.cave_vines_plant, (d.getBlock(x, y + 1, z) >>> META_SHIFT) & 1)); return 0; };
  // items
  const add = (id, p, look, name) => { if (ITEMS[id]) { if (name) ITEMS[id].name = name; return ITEMS[id]; } texReg(id, 'item'); if (look) ITEM_LOOK[id] = look; const d = I(id, p || {}); if (name) d.name = name; return d; };
  add('amethyst_shard', {}, ['gem', '#9a5ad8', '#c890f0', '#5a2a8a'], 'Amethyst Shard');
  add('glow_berries', { food: { hunger: 2, sat: 0.4 }, places: 'cave_vines' }, ['ball', '#e8a030', '#ffd060', '#8a5010'], 'Glow Berries');
  add('spyglass', { maxStack: 1 }, ['stick', '#b87a3a', '#e0a060', '#6a4018', '#9a5ad8'], 'Spyglass');
  for (const n of ['small_amethyst_bud', 'medium_amethyst_bud', 'large_amethyst_bud', 'amethyst_cluster', 'pointed_dripstone', 'glow_lichen', 'hanging_roots', 'spore_blossom', 'small_dripleaf', 'big_dripleaf']) if (ITEMS[n]) ITEMS[n].flat = true;
  shaped('amethyst_block', 1, ['AA', 'AA'], { A: 'amethyst_shard' });
  shaped('tinted_glass', 2, [' A ', 'AGA', ' A '], { A: 'amethyst_shard', G: 'glass' });
  shaped('spyglass', 1, ['A', 'C', 'C'], { A: 'amethyst_shard', C: 'copper_ingot' });
  shaped('dripstone_block', 1, ['PP', 'PP'], { P: 'pointed_dripstone' });
  shaped('moss_carpet', 3, ['MM'], { M: 'moss_block' });
  if (ITEMS.mossy_cobblestone) shapeless('mossy_cobblestone', 1, ['cobblestone', 'moss_block']);
  if (ITEMS.mossy_stone_bricks) shapeless('mossy_stone_bricks', 1, ['stone_bricks', 'moss_block']);
  // ---- drops ----
  const gd = getBlockDrops;
  getBlockDrops = function (v, tool, silk, fortune = 0) {
    const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT; const shears = tool && tool.id === 'shears';
    if (d.amethystBud) { if (silk) return [makeStack(d.name, 1)]; if (d.id !== BID.amethyst_cluster) return []; const pick = tool && /_pickaxe$/.test(tool.id); return [makeStack('amethyst_shard', pick ? 4 * (fortune ? Math.max(1, 1 + Math.floor(Math.random() * (fortune + 2)) - 1) : 1) : 2)]; }
    if (d.caveVines) return m & 1 ? [makeStack('glow_berries', 1)] : [];
    if (d.lichen) { if (!shears) return []; let n = 0; for (let f = 0; f < 6; f++) if (m & (1 << f)) n++; return [makeStack('glow_lichen', n)]; }
    if (d.id === BID.hanging_roots || d.dripleaf === 'small') return shears || silk ? (d.dripleaf === 'small' && (m & 4) ? [] : [makeStack(d.name, 1)]) : [];
    if (d.id === BID.azalea_leaves || d.id === BID.flowering_azalea_leaves) {
      if (shears || silk) return [makeStack(d.name, 1)];
      const o = []; if (Math.random() < [1 / 20, 1 / 16, 1 / 12, 1 / 10, 1 / 10][Math.min(4, fortune)]) o.push(makeStack(d.id === BID.azalea_leaves ? 'azalea' : 'flowering_azalea', 1)); if (Math.random() < 1 / 50) o.push(makeStack('stick', 1 + (Math.random() < 0.5 ? 1 : 0))); return o;
    }
    if (d.dripstone) return [makeStack('pointed_dripstone', 1)];
    return gd(v, tool, silk, fortune);
  };
  // ---- growth, interaction ----
  B_RANDOM[BID.budding_amethyst] = 1;
  const NEXT = { small_amethyst_bud: 'medium_amethyst_bud', medium_amethyst_bud: 'large_amethyst_bud', large_amethyst_bud: 'amethyst_cluster' };
  const rt = BlockLogic.randomTick;
  BlockLogic.randomTick = function (dim, x, y, z, v, def) {
    if (def.id === BID.budding_amethyst) { // BuddingAmethystBlock.randomTick
      if (Math.random() >= 0.2) return; const f = Math.floor(Math.random() * 6); const D = DIRS[f]; const X = x + D[0], Y = y + D[1], Z = z + D[2];
      const t = dim.getBlock(X, Y, Z); const td = BLOCKS[t & ID_MASK];
      if (!(t & ID_MASK) || (t & ID_MASK) === BID.water && ((t >>> META_SHIFT) & 15) === 0) dim.setBlock(X, Y, Z, mkb(BID.small_amethyst_bud, f));
      else if (td.amethystBud && NEXT[td.name] && ((t >>> META_SHIFT) % 6) === f) dim.setBlock(X, Y, Z, mkb(BID[NEXT[td.name]], f));
      return;
    }
    return rt.apply(this, arguments);
  };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const id = hit.v & ID_MASK; const m = hit.v >>> META_SHIFT;
    if ((id === BID.cave_vines || id === BID.cave_vines_plant) && (m & 1)) {
      this.dim.setBlock(hit.x, hit.y, hit.z, mkb(id, m & ~1)); this.spawnItem(this.player.dim, hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, makeStack('glow_berries', 1));
      this.sound.at('block.cave_vines.pick_berries', hit.x, hit.y, hit.z, 1, 0.8 + Math.random() * 0.4, 'block'); this.swingHand(); return true;
    }
    return ib.call(this, hit);
  };
  const abm = Game.prototype.applyBoneMeal;
  Game.prototype.applyBoneMeal = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT;
    const green = () => this.particles.colored(dim.id, x + 0.5, y + 0.8, z + 0.5, 0x60e060, 10, 0.8, 0.02, 20);
    if (d.caveVines) { if (m & 1) return false; dim.setBlock(x, y, z, mkb(d.id, 1)); green(); return true; }
    if (d.id === BID.moss_block) { // MossBlock.performBonemeal: moss spreads over stone and dirt around, with plants on it
      if (dim.getBlock(x, y + 1, z) & ID_MASK) return false;
      const ok = (i) => [BID.stone, BID.dirt, BID.grass_block, BID.deepslate, BID.tuff, BID.granite, BID.diorite, BID.andesite, BID.cobblestone, BID.coarse_dirt, BID.podzol].includes(i);
      for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
        if (Math.random() < 0.25 && (Math.abs(dx) === 3 || Math.abs(dz) === 3)) continue;
        for (let dy = 2; dy >= -2; dy--) { const X = x + dx, Y = y + dy, Z = z + dz; const b = dim.getBlock(X, Y, Z) & ID_MASK; if (!ok(b) && b !== BID.moss_block) continue; if (dim.getBlock(X, Y + 1, Z) & ID_MASK) continue;
          dim.setBlock(X, Y, Z, BID.moss_block); const t = Math.random();
          if (t < 0.08) dim.setBlock(X, Y + 1, Z, BID.moss_carpet); else if (t < 0.25 && BID.short_grass !== undefined) dim.setBlock(X, Y + 1, Z, BID.short_grass); else if (t < 0.27) dim.setBlock(X, Y + 1, Z, Math.random() < 0.5 ? BID.azalea : BID.flowering_azalea);
          break; }
      }
      green(); return true;
    }
    if (d.azalea) { if (Math.random() < 0.45) { dim.setBlock(x, y, z, 0); if ((dim.getBlock(x, y - 1, z) & ID_MASK) !== BID.rooted_dirt) dim.setBlock(x, y - 1, z, BID.rooted_dirt); AzaleaTree.grow(dim, x, y, z); } green(); return true; }
    if (d.id === BID.glow_lichen) { // spread one face to a neighbour
      for (let k = 0; k < 6; k++) { const D = DIRS[Math.floor(Math.random() * 4)]; const X = x + D[0], Z = z + D[2]; const t = dim.getBlock(X, y, Z) & ID_MASK; if (t) continue; let faces = 0; for (let f = 0; f < 6; f++) { const E = DIRS[f]; if (solid(dim, X + E[0], y + E[1], Z + E[2], OPP[f])) faces |= 1 << f; } if (faces) { dim.setBlock(X, y, Z, mkb(BID.glow_lichen, faces & (m | 15))); green(); return true; } }
      return false;
    }
    if (d.id === BID.rooted_dirt) { if (dim.getBlock(x, y - 1, z) & ID_MASK) return false; dim.setBlock(x, y - 1, z, BID.hanging_roots); green(); return true; }
    if (d.dripleaf === 'small') { // grows into a big dripleaf 2-5 tall
      const by = m & 4 ? y - 1 : y; const f = m & 3; const h = 2 + Math.floor(Math.random() * 4);
      for (let k = 0; k < h; k++) { if (k > 1 && (dim.getBlock(x, by + k, z) & ID_MASK)) break; dim.setBlock(x, by + k, z, k === h - 1 || (dim.getBlock(x, by + k + 1, z) & ID_MASK) ? mkb(BID.big_dripleaf, f) : mkb(BID.big_dripleaf_stem, f)); if ((dim.getBlock(x, by + k, z) & ID_MASK) === BID.big_dripleaf) break; }
      green(); return true;
    }
    if (d.dripleaf === 'big' || d.dripleaf === 'stem') { let ty = y; while ((dim.getBlock(x, ty, z) & ID_MASK) === BID.big_dripleaf_stem) ty++; if ((dim.getBlock(x, ty, z) & ID_MASK) !== BID.big_dripleaf || (dim.getBlock(x, ty + 1, z) & ID_MASK)) return false; const f = (dim.getBlock(x, ty, z) >>> META_SHIFT) & 3; dim.setBlock(x, ty, z, mkb(BID.big_dripleaf_stem, f)); dim.setBlock(x, ty + 1, z, mkb(BID.big_dripleaf, f)); green(); return true; }
    return abm.apply(this, arguments);
  };
  const AzaleaTree = window.AzaleaTree = {
    grow(dim, x, y, z) {
      const h = 4 + Math.floor(Math.random() * 2);
      for (let k = 0; k < h; k++) dim.setBlock(x, y + k, z, BID.oak_log);
      for (let dy = h - 2; dy <= h + 1; dy++) { const r = dy >= h + 1 ? 1 : 2; for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) === r && Math.abs(dz) === r && Math.random() < 0.6) continue; if (dim.getBlock(x + dx, y + dy, z + dz) & ID_MASK) continue;
        dim.setBlock(x + dx, y + dy, z + dz, Math.random() < 0.25 ? BID.flowering_azalea_leaves : BID.azalea_leaves);
      } }
    },
  };
  // ---- big dripleaf tilting (BigDripleafBlock: unstable at once, partial after 10 ticks, full after 10 more, back after 100) ----
  const st = BlockLogic.scheduledTick;
  BlockLogic.scheduledTick = function (dim, x, y, z, kind) {
    if (kind === 'dripleaf') {
      const v = dim.getBlock(x, y, z); if ((v & ID_MASK) !== BID.big_dripleaf) return; const m = v >>> META_SHIFT; const t = (m >> 2) & 3; const g = BlockLogic.game;
      const nt = t === 1 ? 2 : t === 2 ? 3 : 0; dim.setBlock(x, y, z, mkb(BID.big_dripleaf, (m & 3) | (nt << 2)));
      if (g) g.sound.at(nt === 0 ? 'block.big_dripleaf.tilt_up' : 'block.big_dripleaf.tilt_down', x, y, z, 1, 0.8 + Math.random() * 0.4, 'block');
      if (nt) dim.scheduleTick(x, y, z, nt === 2 ? 10 : 100, 'dripleaf');
      return;
    }
    return st.apply(this, arguments);
  };
  // the player standing on a dripleaf; fall damage on stalagmites; spore blossom spores
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    const p = this.player; const w = this.world; if (!p || !w || p.dead) return r;
    const d = this.dim; const bx = Math.floor(p.x), by = Math.floor(p.y - 0.1), bz = Math.floor(p.z);
    const under = d.getBlock(bx, by, bz);
    if ((under & ID_MASK) === BID.big_dripleaf && p.onGround && !((under >>> META_SHIFT) & 12)) { d.setBlock(bx, by, bz, mkb(BID.big_dripleaf, ((under >>> META_SHIFT) & 3) | 4)); d.scheduleTick(bx, by, bz, 10, 'dripleaf'); }
    if (this.scoping && w.tickCount % 5 === 0 && window.Advancements) { const eh = this.raycastEntity(256); if (eh && eh.e.isMob) { if (eh.e.mobType === 'ghast') Advancements.event(this, 'spyglass_at_ghast'); if (/dragon/.test(eh.e.mobType || '')) Advancements.event(this, 'spyglass_at_dragon'); } }
    if (this.particles && w.tickCount % 3 === 0) {
      for (let i = 0; i < 12; i++) {
        const x = bx + Math.floor(Math.random() * 21) - 10, y = by + Math.floor(Math.random() * 13) - 4, z = bz + Math.floor(Math.random() * 21) - 10;
        if ((d.getBlock(x, y, z) & ID_MASK) !== BID.spore_blossom) continue;
        this.particles.colored(d.id, x + 0.3 + Math.random() * 0.4, y + 0.7, z + 0.3 + Math.random() * 0.4, 0x6ab84a, 2, 3, -0.01, 60);
      }
    }
    return r;
  };
  const ol = Player.prototype.onLand;
  Player.prototype.onLand = function (dist) {
    const blk = this.dimObj.getBlock(Math.floor(this.x), Math.floor(this.y - 0.2), Math.floor(this.z));
    if (isDrip(blk, false) && this.survivalLike && this.game.world.rules.fall_damage) { // PointedDripstoneBlock.fallOn: (distance + 2.5) doubled
      const dmg = Math.ceil((dist + 2.5 - 3) * 2); if (dmg > 0) { this.hurt(dmg, 'stalagmite', true); this.game.sound.play('entity.player.big_fall', [this.x, this.y, this.z], 1, 1, 'player'); } return;
    }
    return ol.apply(this, arguments);
  };

  // ---- the spyglass ----
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (stack && stack.id === 'spyglass') { if (!this.scoping) { this.scoping = { t: 0 }; this.sound.play('item.spyglass.use', [this.player.x, this.player.y + 1.6, this.player.z], 1, 1, 'player'); Spyglass.show(true); } return true; }
    return ui.apply(this, arguments);
  };
  const ru = Game.prototype.releaseUse;
  Game.prototype.releaseUse = function () { if (this.scoping) { this.scoping = null; Spyglass.show(false); this.sound.play('item.spyglass.stop_using', [this.player.x, this.player.y + 1.6, this.player.z], 1, 1, 'player'); } return ru.apply(this, arguments); };
  const fp = Game.prototype.frameParams;
  Game.prototype.frameParams = function () {
    const r = fp.apply(this, arguments);
    if (this.scoping) { const st = this.player && this.player.heldStack(); if (!st || st.id !== 'spyglass' || this.player.dead) { this.scoping = null; Spyglass.show(false); } else { r.fov = (this.settings && this.settings.fov || 70) * 0.1; this.curFov = r.fov; } }
    return r;
  };
  const Spyglass = window.Spyglass = {
    el: null,
    show(on) {
      if (!this.el) { this.el = document.createElement('div'); this.el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;display:none;background:radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 0, rgba(0,0,0,0) min(42vh,42vw), rgba(10,10,10,0.9) calc(min(42vh,42vw) + 2px), #000 calc(min(42vh,42vw) + 8px))'; document.body.appendChild(this.el); }
      this.el.style.display = on ? 'block' : 'none';
    },
  };
})();
