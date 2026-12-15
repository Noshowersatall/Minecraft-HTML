// ===== Crimson and warped forests: blocks, growth, bone meal, fog, sounds, spores and spawning =====
// NyliumBlock (decays to netherrack under an opaque block; bone meal grows the forest's vegetation; bone meal on
// netherrack next to nylium spreads it), FungusBlock (bone meal: 40% chance of a planted huge fungus on its own nylium),
// NetherVines / GrowingPlantHeadBlock (weeping vines grow down and twisting vines up; the tip ages to 25 and grows 10%
// of random ticks; bone meal adds 1+ blocks while nextDouble() < 0.826; breaking a piece breaks everything hanging
// from it; drops 33% or with shears), roots and sprouts (sprouts only with shears), gilded blackstone (10% gold nuggets
// 2-5, better with Fortune), biome fog (0x330808 wastes, 0x330303 crimson, 0x1A051A warped), per-biome ambient loops,
// additions and mood, crimson/warped spores, and the biome spawn lists (crimson: hoglin 9, piglin 5, zombified piglin
// 1; warped: enderman 1). Hoglins back away from warped fungus and portals (HoglinAi.isNearRepellent).
(function () {
  // ---- sounds ----
  for (const k of ['nylium', 'stem', 'nether_wood', 'fungus', 'roots', 'nether_sprouts', 'wart_block', 'shroomlight', 'weeping_vines', 'gilded_blackstone', 'basalt', 'chain', 'suspicious_sand', 'suspicious_gravel']) {
    const t = SOUND_TYPES[k] = { vol: 1, pitch: 1 }; for (const a of ['break', 'step', 'place', 'hit', 'fall']) t[a] = 'block.' + k + '.' + a;
  }
  const bst = blockSoundType;
  blockSoundType = function (v) { const d = BLOCKS[v & ID_MASK]; if (d && d.vsound && SOUND_TYPES[d.vsound]) return SOUND_TYPES[d.vsound]; return bst(v); };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const b of ['crimson_forest', 'warped_forest', 'nether_wastes', 'soul_sand_valley', 'basalt_deltas']) for (const k of ['loop', 'additions', 'mood']) s.add('ambient.' + b + '.' + k); s.add('entity.hoglin.retreat'); return s; };

  // ---- block states ----
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    if (def.netherVine) return { name: def.name + ((v >>> META_SHIFT) & 1 ? '_plant' : ''), props: {} };
    return vs(def, v, get);
  };
  for (const n of ['crimson_fungus', 'warped_fungus', 'crimson_roots', 'warped_roots', 'nether_sprouts', 'weeping_vines', 'twisting_vines', 'iron_chain']) if (ITEMS[n]) ITEMS[n].flat = true;
  // iron chain: a thin post along its axis
  const bc = blockCollision;
  blockCollision = function (v, get) {
    const id = v & ID_MASK; const def = BLOCKS[id];
    if (def && def.chain) { const a = (v >>> META_SHIFT) & 3, s = 1 / 16; return [a === 0 ? [6.5 * s, 0, 6.5 * s, 9.5 * s, 1, 9.5 * s] : a === 1 ? [0, 6.5 * s, 6.5 * s, 1, 9.5 * s, 9.5 * s] : [6.5 * s, 6.5 * s, 0, 9.5 * s, 9.5 * s, 1]]; }
    return bc(v, get);
  };
  const sel = blockSelectionBoxes;
  blockSelectionBoxes = function (v, get) {
    const def = BLOCKS[v & ID_MASK]; const s = 1 / 16;
    if (def && def.netherVine) return [[4 * s, 0, 4 * s, 12 * s, (def.netherVine < 0 ? 16 : 15) * s, 12 * s]];
    if (def && def.fungus) return [[4 * s, 0, 4 * s, 12 * s, 9 * s, 12 * s]];
    if (def && (def.id === BID.crimson_roots || def.id === BID.warped_roots)) return [[2 * s, 0, 2 * s, 14 * s, 13 * s, 14 * s]];
    if (def && def.id === BID.nether_sprouts) return [[0, 0, 0, 1, 3 * s, 1]];
    return sel(v, get);
  };

  // ---- survival rules ----
  const NYL = () => [BID.crimson_nylium, BID.warped_nylium];
  const plantSoil = (b) => NYL().includes(b) || [BID.grass_block, BID.dirt, BID.coarse_dirt, BID.podzol, BID.farmland, BID.mycelium].filter(x => x !== undefined).includes(b);
  const sup = BlockLogic.isSupported;
  BlockLogic.isSupported = function (dim, x, y, z, v, def) {
    if (def.fungus || def.netherPlant) return plantSoil(dim.getBlock(x, y - 1, z) & ID_MASK);
    if (def.netherVine) { const d = def.netherVine; const n = dim.getBlock(x, y - d, z); if ((n & ID_MASK) === def.id) return true; return this.supportSolid(dim, x, y - d, z, d < 0 ? 4 : 5); }
    return sup.call(this, dim, x, y, z, v, def);
  };
  // a vine piece is the "plant" body when more of the same vine continues in its growth direction
  const nc = BlockLogic.neighborChanged;
  BlockLogic.neighborChanged = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    const r = nc.apply(this, arguments);
    if (def && def.netherVine && (dim.getBlock(x, y, z) & ID_MASK) === def.id) {
      const m = v >>> META_SHIFT; const next = (dim.getBlock(x, y + def.netherVine, z) & ID_MASK) === def.id;
      const want = next ? (m | 1) : (m & ~1); if (want !== m) dim.setBlock(x, y, z, mkb(def.id, want));
    }
    if (def && def.nylium && (dim.getBlock(x, y, z) & ID_MASK) === def.id) { const a = dim.getBlock(x, y + 1, z); if (blockLightOpacity(a) >= 15 && !BLOCKS[a & ID_MASK].slab) { /* NyliumBlock.canBeNylium fails: decays on its next random tick */ } }
    return r;
  };
  for (const n of ['crimson_nylium', 'warped_nylium', 'weeping_vines', 'twisting_vines']) B_RANDOM[BID[n]] = 1;
  const rt = BlockLogic.randomTick;
  BlockLogic.randomTick = function (dim, x, y, z, v, def) {
    if (def.nylium) { const a = dim.getBlock(x, y + 1, z); if (blockLightOpacity(a) >= 15) dim.setBlock(x, y, z, BID.netherrack); return; }
    if (def.netherVine) {
      const m = v >>> META_SHIFT; if (m & 1) return; const age = (m >> 1) & 31;
      if (age < 25 && Math.random() < 0.1) { const ny = y + def.netherVine; if (!(dim.getBlock(x, ny, z) & ID_MASK)) { dim.setBlock(x, ny, z, mkb(def.id, Math.min(25, age + 1) << 1)); dim.setBlock(x, y, z, mkb(def.id, m | 1)); } }
      return;
    }
    return rt.call(this, dim, x, y, z, v, def);
  };

  // ---- drops ----
  const gd = getBlockDrops;
  getBlockDrops = function (v, tool, silk, fortune = 0) {
    const def = BLOCKS[v & ID_MASK]; const shears = tool && tool.id === 'shears';
    if (def.netherVine) { const vid = def.name; if (shears || silk || Math.random() < [0.33, 0.55, 0.77, 1][Math.min(3, fortune)]) return [makeStack(vid, 1)]; return []; }
    if (def.id === BID.nether_sprouts) return shears || silk ? [makeStack('nether_sprouts', 1)] : [];
    if (def.drops && def.drops.gilded) { if (!silk && Math.random() < [0.1, 0.14285715, 0.25, 1][Math.min(3, fortune)]) return [makeStack('gold_nugget', 2 + Math.floor(Math.random() * 4))]; return [makeStack('gilded_blackstone', 1)]; }
    if (def.suspicious) return [];
    return gd(v, tool, silk, fortune);
  };

  // ---- bone meal ----
  const vegetation = (dim, x, y, z, w, bonemeal) => { // NetherForestVegetationFeature (bonemeal: spread 3, height 1)
    let n = 0;
    for (let i = 0; i < (bonemeal ? 32 : 64); i++) {
      const xx = x + Math.floor(Math.random() * 7) - 3, yy = y + Math.floor(Math.random() * 3) - 1, zz = z + Math.floor(Math.random() * 7) - 3;
      if (dim.getBlock(xx, yy + 1, zz) & ID_MASK) continue; const b = dim.getBlock(xx, yy, zz) & ID_MASK; if (!NYL().includes(b)) continue;
      const q = Math.random() * 100; let id;
      if (w === 'crimson') id = q < 87 ? BID.crimson_roots : q < 98 ? BID.crimson_fungus : BID.warped_fungus;
      else id = q < 85 ? BID.warped_roots : q < 98 ? BID.warped_fungus : q < 99 ? BID.crimson_roots : BID.crimson_fungus;
      dim.setBlock(xx, yy + 1, zz, id); n++;
    }
    if (w === 'warped') { // + nether sprouts, and 1 in 8 a twisting vine
      for (let i = 0; i < 24; i++) { const xx = x + Math.floor(Math.random() * 7) - 3, yy = y + Math.floor(Math.random() * 3) - 1, zz = z + Math.floor(Math.random() * 7) - 3; if ((dim.getBlock(xx, yy, zz) & ID_MASK) === BID.warped_nylium && !(dim.getBlock(xx, yy + 1, zz) & ID_MASK)) { dim.setBlock(xx, yy + 1, zz, BID.nether_sprouts); n++; } }
      if (Math.random() < 0.125 && !(dim.getBlock(x, y + 1, z) & ID_MASK)) { const h = 1 + Math.floor(Math.random() * 3); for (let j = 0; j < h && !(dim.getBlock(x, y + 1 + j, z) & ID_MASK); j++) dim.setBlock(x, y + 1 + j, z, mkb(BID.twisting_vines, j === h - 1 ? 0 : 1)); }
    }
    return n > 0;
  };
  const growVine = (dim, x, y, z, def) => { // GrowingPlantHeadBlock.performBonemeal
    let tx = x, ty = y, tz = z; while ((dim.getBlock(tx, ty + def.netherVine, tz) & ID_MASK) === def.id) ty += def.netherVine;
    let n = 1; while (Math.random() < 0.826) n++;
    let grew = false; let age = ((dim.getBlock(tx, ty, tz) >>> META_SHIFT) >> 1) & 31;
    for (let k = 0; k < n; k++) { const ny = ty + def.netherVine; if (ny < WORLD_MIN_Y || ny > WORLD_MAX_Y || (dim.getBlock(tx, ny, tz) & ID_MASK)) break; dim.setBlock(tx, ty, tz, mkb(def.id, (age << 1) | 1)); age = Math.min(25, age + 1); dim.setBlock(tx, ny, tz, mkb(def.id, age << 1)); ty = ny; grew = true; }
    return grew;
  };
  const growFungus = (dim, x, y, z, def) => {
    const below = dim.getBlock(x, y - 1, z) & ID_MASK; if (below !== BID[def.fungus + '_nylium']) return false;
    if (Math.random() >= 0.4) return true; // FungusBlock.isBonemealSuccess: 40%
    const get = (xx, yy, zz) => dim.getBlock(xx, yy, zz), set = (xx, yy, zz, v) => dim.setBlock(xx, yy, zz, v);
    const R = Object.assign(() => Math.random(), { int: (n) => Math.floor(Math.random() * n) });
    dim.setBlock(x, y, z, 0); if (!NetherForest.huge(get, set, R, x, y, z, def.fungus, true, false)) dim.setBlock(x, y, z, def.id);
    return true;
  };
  const abm = Game.prototype.applyBoneMeal;
  Game.prototype.applyBoneMeal = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    let ok = null;
    if (def.nylium) ok = !(dim.getBlock(x, y + 1, z) & ID_MASK) && vegetation(dim, x, y, z, def.nylium, true);
    else if (def.id === BID.netherrack) { // NetherrackBlock.performBonemeal: a nylium in the 3x3x3 around it spreads
      if (dim.getBlock(x, y + 1, z) & ID_MASK && blockLightOpacity(dim.getBlock(x, y + 1, z)) >= 15) ok = false;
      else { let c = 0, w = 0; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const b = dim.getBlock(x + dx, y + dy, z + dz) & ID_MASK; if (b === BID.crimson_nylium) c++; else if (b === BID.warped_nylium) w++; }
        ok = c + w > 0; if (ok) dim.setBlock(x, y, z, (c && w ? Math.random() < 0.5 : c) ? BID.crimson_nylium : BID.warped_nylium); }
    } else if (def.fungus) ok = growFungus(dim, x, y, z, def);
    else if (def.netherVine) ok = growVine(dim, x, y, z, def);
    if (ok === null) return abm.call(this, dim, x, y, z);
    if (ok) this.particles.colored(dim.id, x + 0.5, y + 0.8, z + 0.5, 0x60e060, 10, 0.8, 0.02, 20);
    return ok;
  };

  // ---- recipes ----
  for (const w of ['crimson', 'warped']) { shaped(w + '_planks', 4, ['S'], { S: w + '_stem' }); if (!TAGS.planks.includes(w + '_planks')) TAGS.planks.push(w + '_planks'); }
  shaped('nether_wart_block', 1, ['WWW', 'WWW', 'WWW'], { W: 'nether_wart' });
  shaped('polished_blackstone', 4, ['BB', 'BB'], { B: 'blackstone' });
  shaped('polished_blackstone_bricks', 4, ['BB', 'BB'], { B: 'polished_blackstone' });
  shaped('polished_blackstone_brick_stairs', 4, ['B  ', 'BB ', 'BBB'], { B: 'polished_blackstone_bricks' });
  shaped('polished_blackstone_brick_slab', 6, ['BBB'], { B: 'polished_blackstone_bricks' });
  shaped('polished_blackstone_brick_wall', 6, ['BBB', 'BBB'], { B: 'polished_blackstone_bricks' });
  shaped('polished_basalt', 4, ['BB', 'BB'], { B: 'basalt' });
  shaped('iron_chain', 1, ['N', 'I', 'N'], { N: 'iron_nugget', I: 'iron_ingot' });
  SMELT.polished_blackstone_bricks = ['cracked_polished_blackstone_bricks', 0.1]; SMELT.basalt = ['smooth_basalt', 0.1]; if (!ITEMS.smooth_basalt) delete SMELT.basalt;
  if (typeof STONECUT !== 'undefined') {
    STONECUT.blackstone = [['polished_blackstone', 1], ['chiseled_polished_blackstone', 1], ['polished_blackstone_bricks', 1], ['polished_blackstone_brick_slab', 2], ['polished_blackstone_brick_stairs', 1], ['polished_blackstone_brick_wall', 1]];
    STONECUT.polished_blackstone = [['chiseled_polished_blackstone', 1], ['polished_blackstone_bricks', 1], ['polished_blackstone_brick_slab', 2], ['polished_blackstone_brick_stairs', 1], ['polished_blackstone_brick_wall', 1]];
    STONECUT.polished_blackstone_bricks = [['polished_blackstone_brick_slab', 2], ['polished_blackstone_brick_stairs', 1], ['polished_blackstone_brick_wall', 1]];
    STONECUT.basalt = [['polished_basalt', 1]];
  }
  shaped('chiseled_polished_blackstone', 1, ['S', 'S'], { S: 'polished_blackstone_brick_slab' });

  // ---- fog, ambience, spores ----
  const netherBiome = (g, x, z) => { const b = g.dim.biomeAt(Math.floor(x), Math.floor(z)); return b && b.nether ? b : BIO.nether_wastes; };
  NetherForest.at = netherBiome;
  const fp = Game.prototype.frameParams;
  Game.prototype.frameParams = function (partial) {
    const fr = fp.call(this, partial);
    if (this.dim && this.dim.id === 1 && this.player && fr.fogColor && Math.abs(fr.fogColor[0] - 0.2) < 1e-6 && Math.abs(fr.fogColor[1] - 0.03) < 1e-6) {
      const b = netherBiome(this, this.player.x, this.player.z); const c = b.fog || 0x330808;
      const t = [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
      const cur = this._nfog || (this._nfog = t.slice()); for (let i = 0; i < 3; i++) cur[i] += (t[i] - cur[i]) * 0.04;
      fr.fogColor = cur.slice(); fr.skyColor = fr.fogColor;
    }
    return fr;
  };
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    const p = this.player; if (!p || !this.dim || this.dim.id !== 1 || p.dead) return r;
    const b = netherBiome(this, p.x, p.z); if (b === BIO.nether_wastes || !this.particles) return r;
    // ambient particles: crimson spores drift down, warped spores rise, ash falls in soul sand valleys, white ash in basalt deltas
    const crimson = b === BIO.crimson_forest;
    if (b === BIO.soul_sand_valley || b === BIO.basalt_deltas) {
      const white = b === BIO.basalt_deltas; const n = white ? 10 : 3;
      for (let i = 0; i < n; i++) { const x = p.x + (Math.random() - 0.5) * 24, y = p.y + (Math.random() - 0.3) * 14, z = p.z + (Math.random() - 0.5) * 24; if (this.dim.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)) & ID_MASK) continue; if (this.particles.list.length > 1800) break;
        this.particles.list.push({ dim: 1, x, y, z, vx: (Math.random() - 0.5) * 0.01, vy: -0.012 - Math.random() * 0.01, vz: (Math.random() - 0.5) * 0.01, life: 80 + Math.random() * 60 | 0, layer: TEX.index.white_wool, u: 0.2, v: 0.2, size: 0.03 + Math.random() * 0.025, g: 0, tint: white ? 0xd8d8d8 : 0x6a6a6a }); }
      return r;
    }
    for (let i = 0; i < 4; i++) {
      const x = p.x + (Math.random() - 0.5) * 24, y = p.y + (Math.random() - 0.5) * 16, z = p.z + (Math.random() - 0.5) * 24;
      const v = this.dim.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)); if (v & ID_MASK) continue;
      if (this.particles.list.length > 1800) break;
      this.particles.list.push({ dim: 1, x, y, z, vx: (Math.random() - 0.5) * 0.004, vy: crimson ? -0.004 : 0.006, vz: (Math.random() - 0.5) * 0.004, life: 60 + Math.random() * 60 | 0, layer: TEX.index.white_wool, u: 0.2, v: 0.2, size: 0.04 + Math.random() * 0.03, g: 0, tint: crimson ? 0xb03028 : 0x40c8c0 });
    }
    return r;
  };

  // ---- spawning ----
  const CRIMSON = [['zombified_piglin', 1], ['hoglin', 9], ['piglin', 5]], WARPED = [['enderman', 1]];
  const pm = pickMonster;
  pickMonster = function (game, dim, x, y, z, dark) {
    if (dim.id === 1 && !(game.worldGen && typeof Fortress !== 'undefined' && Fortress.pieceAt(game.worldGen, x, y, z))) {
      const b = dim.biomeAt(x, z);
      if (b === BIO.crimson_forest || b === BIO.warped_forest) {
        const below = dim.getBlock(x, y - 1, z) & ID_MASK; if (below === BID.nether_wart_block) return null;
        return pickW(b === BIO.crimson_forest ? CRIMSON : WARPED)[0];
      }
    }
    return pm(game, dim, x, y, z, dark);
  };
  // hoglins avoid warped fungus and portals within 8 blocks
  const H = MOB_TYPES.hoglin, hb = H.brain;
  H.brain = function (m, p, w) {
    if (w.tickCount % 20 === m.eid % 20) {
      m.repel = null; const bx = Math.floor(m.x), by = Math.floor(m.y), bz = Math.floor(m.z);
      for (let dy = -2; dy <= 3 && !m.repel; dy++) for (let dx = -7; dx <= 7 && !m.repel; dx++) for (let dz = -7; dz <= 7; dz++) { const id = m.game.dim.getBlock(bx + dx, by + dy, bz + dz) & ID_MASK; if (id === BID.warped_fungus || id === BID.nether_portal) { m.repel = [bx + dx + 0.5, bz + dz + 0.5]; break; } }
      if (m.repel && m.dim === m.game.dim.id) { if (!m.retreating) m.game.sound.play('entity.hoglin.retreat', [m.x, m.y + 1, m.z], 1, 1, 'hostile'); m.retreating = true; } else m.retreating = false;
    }
    if (m.repel && m.growAge >= 0 && m.dim === m.game.dim.id) { const dx = m.x - m.repel[0], dz = m.z - m.repel[1]; const d = Math.hypot(dx, dz) || 1; if (d < 9) { m.target = null; m.steer(m.x + dx / d * 6, m.z + dz / d * 6, m.T.speed * 1.0); return; } }
    return hb.call(this, m, p, w);
  };
})();

// ---------- bastion remnants: loot tables (chests/bastion_*, 1.21.11) and the piglins and hoglins placed with them ----------
(function () {
  const G = (a, b) => ({ ench: [a, b] });
  const book = (e) => ({ book: e });
  Object.assign(LOOT_TABLES, {
    bastion_treasure: [
      { rolls: [3, 3], entries: [['netherite_ingot', 15], ['ancient_debris', 10], ['netherite_scrap', 8], ['ancient_debris', 4, 2, 2], ['diamond_sword', 6, 1, 1, G(20, 39)], ['diamond_chestplate', 6, 1, 1, G(20, 39)], ['diamond_helmet', 6, 1, 1, G(20, 39)], ['diamond_leggings', 6, 1, 1, G(20, 39)], ['diamond_boots', 6, 1, 1, G(20, 39)], ['diamond_sword', 6], ['diamond_chestplate', 5], ['diamond_helmet', 5], ['diamond_boots', 5], ['diamond_leggings', 5], ['diamond', 5, 2, 6], ['enchanted_golden_apple', 2]] },
      { rolls: [3, 4], entries: [['spectral_arrow', 1, 12, 25], ['gold_block', 1, 2, 5], ['iron_block', 1, 2, 5], ['gold_ingot', 1, 3, 9], ['iron_ingot', 1, 3, 9], ['crying_obsidian', 1, 3, 5], ['quartz', 1, 8, 23], ['gilded_blackstone', 1, 5, 15], ['magma_cream', 1, 3, 8]] },
      { rolls: [1, 1], entries: [['netherite_upgrade_smithing_template', 1]] },
      { rolls: [1, 1], entries: [[null, 11], ['snout_armor_trim_smithing_template', 1]] },
    ],
    bastion_other: [
      { rolls: [1, 1], entries: [['diamond_pickaxe', 6, 1, 1, G(5, 30)], ['diamond_shovel', 6], ['crossbow', 6, 1, 1, G(5, 30)], ['ancient_debris', 12], ['netherite_scrap', 4], ['spectral_arrow', 10, 10, 22], [null, 9], [null, 5], ['golden_carrot', 12, 6, 17], ['golden_apple', 9], ['enchanted_book', 10, 1, 1, book('soul_speed')]] },
      { rolls: [2, 2], entries: [['iron_sword', 2, 1, 1, G(5, 30)], ['iron_block', 2], ['golden_boots', 1, 1, 1, book('soul_speed')], ['golden_axe', 1, 1, 1, G(5, 30)], ['gold_block', 2], ['crying_obsidian', 1], ['gold_ingot', 2, 1, 6], ['iron_ingot', 2, 1, 6], ['golden_sword', 1], ['golden_chestplate', 1], ['golden_helmet', 1], ['golden_leggings', 1], ['golden_boots', 1], ['crying_obsidian', 2, 1, 5]] },
      { rolls: [3, 4], entries: [['string', 1, 1, 6], ['leather', 1, 1, 3], ['arrow', 1, 5, 17], ['iron_nugget', 1, 2, 6], ['gold_nugget', 1, 2, 6]] },
      { rolls: [1, 1], entries: [[null, 9], ['netherite_upgrade_smithing_template', 1]] },
      { rolls: [1, 1], entries: [[null, 11], ['snout_armor_trim_smithing_template', 1]] },
    ],
    bastion_hoglin_stable: [
      { rolls: [1, 1], entries: [['diamond_shovel', 15, 1, 1, G(5, 30)], ['diamond_pickaxe', 12, 1, 1, G(5, 30)], ['netherite_scrap', 8], ['ancient_debris', 12], ['ancient_debris', 5, 2, 2], ['saddle', 12], ['gold_block', 16, 2, 4], ['golden_carrot', 10, 8, 17], ['golden_apple', 10]] },
      { rolls: [3, 4], entries: [['golden_axe', 1, 1, 1, G(5, 30)], ['crying_obsidian', 1, 1, 5], ['glowstone', 1, 3, 6], ['gilded_blackstone', 1, 2, 5], ['soul_sand', 1, 2, 7], ['crimson_nylium', 1, 2, 7], ['gold_nugget', 1, 2, 8], ['leather', 1, 1, 3], ['arrow', 1, 5, 17], ['string', 1, 3, 8], ['porkchop', 1, 2, 5], ['cooked_porkchop', 1, 2, 5], ['crimson_fungus', 1, 2, 7], ['crimson_roots', 1, 2, 7]] },
      { rolls: [1, 1], entries: [[null, 9], ['netherite_upgrade_smithing_template', 1]] },
      { rolls: [1, 1], entries: [[null, 11], ['snout_armor_trim_smithing_template', 1]] },
    ],
  });
  // entries with a fixed enchantment (the Soul Speed book and boots)
  const rl = rollLoot;
  rollLoot = function (table, r) {
    const T = LOOT_TABLES[table]; if (!T || !T.some(p => p.entries.some(e => e[4] && e[4].book))) return rl(table, r);
    const plain = T.map(p => ({ rolls: p.rolls, entries: p.entries.map(e => e[4] && e[4].book ? [e[0], e[1], e[2], e[3], { book: e[4].book }] : e) }));
    const out = [];
    for (const pool of plain) {
      const n = pool.rolls[0] + Math.floor(r() * (pool.rolls[1] - pool.rolls[0] + 1)); const total = pool.entries.reduce((a, e) => a + e[1], 0);
      for (let i = 0; i < n; i++) {
        let k = r() * total; let e = pool.entries[0]; for (const x of pool.entries) { k -= x[1]; if (k < 0) { e = x; break; } }
        if (!e[0] || !ITEMS[e[0]]) continue;
        const s = makeStack(e[0], e[2] ? e[2] + Math.floor(r() * (e[3] - e[2] + 1)) : 1);
        if (e[4] && e[4].ench) { const lv = e[4].ench[0] + Math.floor(r() * (e[4].ench[1] - e[4].ench[0] + 1)); const list = selectEnchantments(new JavaRandom(Math.floor(r() * 2147483647)), s.id, lv); if (list.length) { s.ench = {}; for (const [en, l] of list) s.ench[en] = l; } }
        if (e[4] && e[4].book && ENCHANTS[e[4].book]) { const l = 1 + Math.floor(r() * 3); if (s.id === 'enchanted_book') s.stored = { [e[4].book]: l }; else s.ench = { [e[4].book]: l }; }
        out.push(s);
      }
    }
    return out;
  };
  GenSpawns.handlers.bastion_mob = (g, dim, be) => { if (!MOB_TYPES[be.mob]) return; const m = new Mob(g, dim.id, be.ex, be.ey, be.ez, be.mob); m.persistent = true; m.yaw = m.bodyYaw = Math.random() * Math.PI * 2; g.addEntity(m); };
})();
