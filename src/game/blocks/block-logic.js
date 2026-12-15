// ===== Block behaviour: updates, fluids, gravity, plants, redstone, furnaces, drops =====
const B_LOG = new Uint8Array(1024); for (const b of BLOCKS) if (b.name.endsWith('_log')) B_LOG[b.id] = 1;
const BlockLogic = {
  game: null,
  isReplaceable(v) { const d = BLOCKS[v & ID_MASK]; return d.replaceable || d.id === 0; },
  changed(dim, x, y, z, old, v) {
    if (B_LOG[old & ID_MASK] && !B_LOG[v & ID_MASK]) this.flagLeaves(dim, x, y, z);
    if ((v & ID_MASK) === BID.fire && (old & ID_MASK) !== BID.fire) dim.scheduleTick(x, y, z, 30 + (Math.random() * 10 | 0), 'fire');
    if (old !== v) Observers.notify(dim, x, y, z);
    if (BLOCKS[v & ID_MASK].rail && !BLOCKS[old & ID_MASK].rail) Rails.onPlace(dim, x, y, z);
    { const bt = BLOCKS[v & ID_MASK].blockEntity; if ((bt === 'hopper' || bt === 'comparator' || bt === 'dropper' || bt === 'dispenser') && !dim.getBE(x, y, z)) { if (bt === 'comparator') dim.setBE(x, y, z, { type: 'comparator', x, y, z, out: 0 }); else containerAt(dim, x, y, z); } }
    // notify self + neighbours
    this.neighborChanged(dim, x, y, z, old);
    for (let d = 0; d < 6; d++) this.neighborChanged(dim, x + DIRS[d][0], y + DIRS[d][1], z + DIRS[d][2], old, d);
    // redstone components two blocks away (strong power through solid blocks)
    if (this.isRedstoneRelevant(old) || this.isRedstoneRelevant(v)) {
      for (let d = 0; d < 6; d++) {
        const nx = x + DIRS[d][0], ny = y + DIRS[d][1], nz = z + DIRS[d][2];
        if (B_FULL[dim.getBlock(nx, ny, nz) & ID_MASK]) for (let e = 0; e < 6; e++) RS.update(dim, nx + DIRS[e][0], ny + DIRS[e][1], nz + DIRS[e][2]);
      }
    }
  },
  isRedstoneRelevant(v) { const d = BLOCKS[v & ID_MASK]; return !!(d.redstone || d.power); },
  flagLeaves(dim, x, y, z) {
    for (let dy = -4; dy <= 4; dy++) for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      const v = dim.getBlock(x + dx, y + dy, z + dz); const id = v & ID_MASK;
      if (B_LEAF[id] && !((v >>> META_SHIFT) & 3)) dim.setBlock(x + dx, y + dy, z + dz, mkb(id, (v >>> META_SHIFT) | 2), 1);
    }
  },
  neighborChanged(dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const id = v & ID_MASK; if (!id) return;
    const def = BLOCKS[id];
    if (def.concretePowder && this.touchesWater(dim, x, y, z)) { dim.setBlock(x, y, z, BID[def.concretePowder + '_concrete']); return; }
    if (def.gravity) { const b = dim.getBlock(x, y - 1, z); if (this.canFallInto(b)) dim.scheduleTick(x, y, z, 2, 'fall'); }
    if (def.fluid) dim.scheduleTick(x, y, z, this.fluidDelay(dim, def), 'fluid');
    if (!this.isSupported(dim, x, y, z, v, def)) { this.breakBlock(dim, x, y, z, true); return; }
    if (id === BID.farmland || id === BID.dirt_path) { const a = dim.getBlock(x, y + 1, z); if (B_SOLID[a & ID_MASK] && BLOCKS[a & ID_MASK].fullCube) dim.setBlock(x, y, z, BID.dirt); }
    if (def.redstone || def.tnt || def.door || def.trapdoor || def.gate || def.rail === 'powered' || def.rail === 'activator') RS.update(dim, x, y, z);
    if (def.hopper) Hoppers.updateLock(dim, x, y, z);
    if (def.rail) Rails.neighborChanged(dim, x, y, z, v);
    // water next to lava
    if (id === BID.lava) this.lavaContact(dim, x, y, z, v);
  },
  canFallInto(v) { const id = v & ID_MASK; if (!id) return true; const d = BLOCKS[id]; return d.fluid || (d.replaceable && !d.solid); },
  fluidDelay(dim, def) { return def.fluid === 'water' ? 5 : (dim.id === 1 ? 10 : 30); },
  supportSolid(dim, x, y, z, face) {
    const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK];
    if (d.fullCube && d.solid) return true;
    if (d.slab) { const m = v >>> META_SHIFT; return m === 2 || (face === 5 && m === 1) || (face === 4 && m === 0); }
    if (d.stairs) return face === 5 ? !((v >>> META_SHIFT) & 4) : true;
    if (d.id === BID.farmland || d.soulSand || d.piston) return true;
    return false;
  },
  isSupported(dim, x, y, z, v, def) {
    const id = def.id; const meta = v >>> META_SHIFT;
    const below = dim.getBlock(x, y - 1, z) & ID_MASK;
    if (def.plant && !def.crop) {
      if (id === BID.sugar_cane) {
        if (below === BID.sugar_cane) return true;
        if (![BID.grass_block, BID.dirt, BID.sand, BID.red_sand, BID.podzol, BID.coarse_dirt].includes(below)) return false;
        for (let d = 0; d < 4; d++) { const n = dim.getBlock(x + DIRS[d][0], y - 1, z + DIRS[d][2]) & ID_MASK; if (n === BID.water || n === BID.ice) return true; }
        return false;
      }
      if (id === BID.cactus) {
        if (below !== BID.cactus && below !== BID.sand && below !== BID.red_sand) return false;
        for (let d = 0; d < 4; d++) { const n = dim.getBlock(x + DIRS[d][0], y, z + DIRS[d][2]) & ID_MASK; if (B_SOLID[n] || BLOCKS[n].fluid === 'lava') return false; }
        return true;
      }
      if (id === BID.dead_bush) return [BID.sand, BID.red_sand, BID.dirt, BID.grass_block, BID.coarse_dirt, BID.podzol, BID.farmland].includes(below);
      return [BID.grass_block, BID.dirt, BID.podzol, BID.coarse_dirt, BID.farmland].includes(below);
    }
    if (def.crop) return below === (def.crop.soil ? BID[def.crop.soil] : BID.farmland);
    if (def.model === 'torch') {
      const w = meta & 7;
      if (!w) return this.supportSolid(dim, x, y - 1, z, 5) || (BLOCKS[below].fence);
      const dn = DIRS[w - 1]; return this.supportSolid(dim, x + dn[0], y, z + dn[2], OPP[w - 1]);
    }
    if (id === BID.redstone_wire || def.redstone === 'plate' || id === BID.repeater || id === BID.comparator || def.rail) return this.supportSolid(dim, x, y - 1, z, 5);
    if (def.snowLayer) return this.supportSolid(dim, x, y - 1, z, 5) || below === BID.ice || BLOCKS[below].leaves;
    if (def.redstone === 'button' || id === BID.lever) {
      const a = meta & 7;
      if (a === 4) return this.supportSolid(dim, x, y - 1, z, 5);
      if (a === 5) return this.supportSolid(dim, x, y + 1, z, 4);
      const dn = DIRS[OPP[a]]; return this.supportSolid(dim, x + dn[0], y, z + dn[2], a);
    }
    if (id === BID.ladder) { const f = meta & 3; const dn = DIRS[OPP[f]]; return this.supportSolid(dim, x + dn[0], y, z + dn[2], f); }
    if (def.door) {
      const upper = meta & 8;
      if (upper) return (dim.getBlock(x, y - 1, z) & ID_MASK) === id;
      return (dim.getBlock(x, y + 1, z) & ID_MASK) === id && this.supportSolid(dim, x, y - 1, z, 5);
    }
    if (def.bed) {
      const head = meta & 4; const f = meta & 3; const dn = DIRS[f];
      const ox = head ? -dn[0] : dn[0], oz = head ? -dn[2] : dn[2];
      return (dim.getBlock(x + ox, y, z + oz) & ID_MASK) === id;
    }
    if (id === BID.fire) return this.supportSolid(dim, x, y - 1, z, 5) || this.fireValidLocation(dim, x, y, z);
    if (def.carpet) return (below !== 0);
    if (def.lantern) {
      if (meta & 1) { const a = dim.getBlock(x, y + 1, z); const ad = BLOCKS[a & ID_MASK]; return this.supportSolid(dim, x, y + 1, z, 4) || ad.fence || ad.wall || ad.pane; }
      return this.supportSolid(dim, x, y - 1, z, 5) || BLOCKS[below].fence || BLOCKS[below].wall || BLOCKS[below].pane;
    }
    if (def.pistonHead) { const f = meta & 7; const dn = DIRS[f]; const b = dim.getBlock(x - dn[0], y - dn[1], z - dn[2]); return BLOCKS[b & ID_MASK].piston && ((b >>> META_SHIFT) & 8); }
    return true;
  },
  // break with drops (by world, not player)
  breakBlock(dim, x, y, z, drop) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.door) { const m = v >>> META_SHIFT; const oy = (m & 8) ? y - 1 : y + 1; if ((dim.getBlock(x, oy, z) & ID_MASK) === def.id) dim.setBlock(x, oy, z, 0, 1); }
    this.dropContainer(dim, x, y, z);
    dim.setBlock(x, y, z, 0);
    if (drop && this.game.world.rules.block_drops && !(def.door && (v >>> META_SHIFT) & 8)) for (const s of getBlockDrops(v, null, false)) this.game.spawnItem(dim, x + 0.5, y + 0.3, z + 0.5, s);
  },
  dropContainer(dim, x, y, z) {
    const be = dim.getBE(x, y, z); if (!be) return;
    for (const s of be.items || []) if (s && s.count > 0) this.game.spawnItem(dim, x + 0.5, y + 0.5, z + 0.5, s);
    be.items = [];
  },
  scheduledTick(dim, x, y, z, kind) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    switch (kind) {
      case 'fall':
        if (def.gravity && this.canFallInto(dim.getBlock(x, y - 1, z))) { dim.setBlock(x, y, z, 0); this.game.spawnFallingBlock(dim, x, y, z, v); }
        break;
      case 'fluid': if (def.fluid) this.fluidTick(dim, x, y, z, v, def); break;
      case 'fire': if (def.id === BID.fire) this.fireTick(dim, x, y, z, v); break;
      default: RS.scheduled(dim, x, y, z, kind, v, def);
    }
  },
  // ---- fluids ----
  fluidLevel(v, fluid) { const d = BLOCKS[v & ID_MASK]; if (d.fluid !== fluid) return -1; const m = v >>> META_SHIFT; return (m & 8) ? 0 : (m & 7); },
  fluidTick(dim, x, y, z, v, def) {
    const fl = def.fluid; const id = def.id; const meta = v >>> META_SHIFT;
    const drop = (fl === 'lava' && dim.id === 0) ? 2 : 1;
    const isSource = meta === 0;
    if (fl === 'lava' && this.lavaContact(dim, x, y, z, v)) return;
    if (!isSource) {
      // recompute level
      let newMeta;
      const above = dim.getBlock(x, y + 1, z);
      if ((above & ID_MASK) === id || (fl === 'water' && aquaV(above) && !BLOCKS[above & ID_MASK].fluid)) newMeta = 8; // waterlogged blocks are water sources too
      else {
        let best = 99, sources = 0;
        for (let d = 0; d < 4; d++) {
          const n = dim.getBlock(x + DIRS[d][0], y, z + DIRS[d][2]);
          if ((n & ID_MASK) !== id) { if (fl === 'water' && aquaV(n) && !BLOCKS[n & ID_MASK].fluid && BlockLogic.aquaOpen(n, OPP[d])) { sources++; best = 0; } continue; }
          const nm = n >>> META_SHIFT;
          if (nm === 0) sources++;
          const lv = (nm & 8) ? 0 : nm;
          best = Math.min(best, lv);
        }
        const below = dim.getBlock(x, y - 1, z);
        const rule = fl === 'water' ? this.game.world.rules.water_source_conversion : this.game.world.rules.lava_source_conversion;
        if (sources >= 2 && rule && (B_SOLID[below & ID_MASK] || ((below & ID_MASK) === id && (below >>> META_SHIFT) === 0))) newMeta = 0;
        else newMeta = best + drop;
      }
      if (newMeta !== 8 && newMeta > 7) { dim.setBlock(x, y, z, 0); return; }
      if (newMeta !== meta) { dim.setBlock(x, y, z, mkb(id, newMeta)); v = mkb(id, newMeta); }
    }
    const m = v >>> META_SHIFT;
    // flow down
    const bv = dim.getBlock(x, y - 1, z);
    if (y > WORLD_MIN_Y && this.canFlowInto(bv, id)) {
      if (fl === 'water' && (bv & ID_MASK) === BID.lava) { dim.setBlock(x, y - 1, z, (bv >>> META_SHIFT) === 0 ? BID.obsidian : BID.stone); this.game.sound.at('block.lava.extinguish', x, y, z, 0.5, 2.6 + (Math.random() - Math.random()) * 0.8); return; }
      if (fl === 'lava' && (bv & ID_MASK) === BID.water) { dim.setBlock(x, y - 1, z, BID.stone); this.game.sound.at('block.lava.extinguish', x, y, z, 0.5, 2.6 + (Math.random() - Math.random()) * 0.8); return; }
      this.flowInto(dim, x, y - 1, z, bv, id, 8);
      if (!isSource) return;
    }
    const level = (m & 8) ? 0 : m;
    const next = level + drop;
    if (next > 7) return;
    if (!isSource && (m & 8) === 0 && this.canFlowInto(bv, id) && (bv & ID_MASK) !== id) return;
    // choose directions toward nearest drop (within 4 blocks)
    const dists = [99, 99, 99, 99];
    let minD = 99;
    for (let d = 0; d < 4; d++) {
      const nx = x + DIRS[d][0], nz = z + DIRS[d][2];
      const nv = dim.getBlock(nx, y, nz);
      if (!this.canFlowInto(nv, id) || this.fluidLevel(nv, fl) === 0) continue;
      dists[d] = this.holeDistance(dim, nx, y, nz, id, d, 1, fl === 'lava' && dim.id === 0 ? 2 : 4);
      minD = Math.min(minD, dists[d]);
    }
    for (let d = 0; d < 4; d++) {
      if (dists[d] === 99 && minD !== 99) continue;
      if (dists[d] !== minD && minD !== 99) continue;
      const nx = x + DIRS[d][0], nz = z + DIRS[d][2];
      const nv = dim.getBlock(nx, y, nz);
      if (!this.canFlowInto(nv, id)) continue;
      const nl = this.fluidLevel(nv, fl);
      if (nl >= 0 && nl <= next) continue;
      this.flowInto(dim, nx, y, nz, nv, id, next);
    }
  },
  holeDistance(dim, x, y, z, id, fromDir, depth, max) {
    const below = dim.getBlock(x, y - 1, z);
    if (this.canFlowInto(below, id)) return depth;
    if (depth >= max) return 99;
    let best = 99;
    for (let d = 0; d < 4; d++) {
      if (d === OPP[fromDir]) continue;
      const nx = x + DIRS[d][0], nz = z + DIRS[d][2];
      const nv = dim.getBlock(nx, y, nz);
      if (!this.canFlowInto(nv, id) || this.fluidLevel(nv, BLOCKS[id].fluid) === 0) continue;
      best = Math.min(best, this.holeDistance(dim, nx, y, nz, id, d, depth + 1, max));
    }
    return best;
  },
  canFlowInto(v, id) {
    const nid = v & ID_MASK; if (!nid) return true;
    const d = BLOCKS[nid];
    if (d.fluid) return true;
    if (d.solid || d.door || d.bed || d.redstone === 'button' || nid === BID.lever || nid === BID.ladder || nid === BID.nether_portal) return false;
    return d.replaceable || d.plant || d.crop || d.model === 'torch' || nid === BID.redstone_wire || d.web || d.snowLayer || nid === BID.repeater;
  },
  flowInto(dim, x, y, z, old, id, meta) {
    const oid = old & ID_MASK;
    if (oid && oid !== id) {
      const od = BLOCKS[oid];
      if (od.fluid) {
        // water meets lava horizontally
        if (od.fluid === 'lava') { dim.setBlock(x, y, z, (old >>> META_SHIFT) === 0 ? BID.obsidian : BID.cobblestone); this.game.sound.at('block.lava.extinguish', x, y, z, 0.5, 2.6 + (Math.random() - Math.random()) * 0.8); return; }
        if (BLOCKS[id].fluid === 'lava') { dim.setBlock(x, y, z, BID.cobblestone); this.game.sound.at('block.lava.extinguish', x, y, z, 0.5, 2.6 + (Math.random() - Math.random()) * 0.8); return; }
      } else if (this.game.world.rules.block_drops) {
        for (const s of getBlockDrops(old, null, false)) this.game.spawnItem(dim, x + 0.5, y + 0.3, z + 0.5, s);
      }
    }
    dim.setBlock(x, y, z, mkb(id, meta));
  },
  lavaContact(dim, x, y, z, v) {
    for (let d = 0; d < 6; d++) {
      if (d === 4) continue;
      const n = dim.getBlock(x + DIRS[d][0], y + DIRS[d][1], z + DIRS[d][2]) & ID_MASK;
      if (n === BID.water) {
        const meta = v >>> META_SHIFT;
        dim.setBlock(x, y, z, meta === 0 ? BID.obsidian : BID.cobblestone);
        this.game.sound.at('block.lava.extinguish', x, y, z, 0.5, 2.6 + (Math.random() - Math.random()) * 0.8);
        return true;
      }
    }
    return false;
  },
  touchesWater(dim, x, y, z) {
    for (let d = 0; d < 6; d++) { if (d === 4) continue; if ((dim.getBlock(x + DIRS[d][0], y + DIRS[d][1], z + DIRS[d][2]) & ID_MASK) === BID.water) return true; }
    return false;
  },
  // ---- fire (follows the structure of vanilla FireBlock.tick: ageing, burn-out, neighbour burning, spreading) ----
  igniteOdds(v) { return FLAMMABLE[(v & ID_MASK) * 2]; },
  burnOdds(v) { return FLAMMABLE[(v & ID_MASK) * 2 + 1]; },
  fireValidLocation(dim, x, y, z) { for (let d = 0; d < 6; d++) if (this.igniteOdds(dim.getBlock(x + DIRS[d][0], y + DIRS[d][1], z + DIRS[d][2])) > 0) return true; return false; },
  airIgniteOdds(dim, x, y, z) {
    if (dim.getBlock(x, y, z) & ID_MASK) return 0;
    let m = 0; for (let d = 0; d < 6; d++) m = Math.max(m, this.igniteOdds(dim.getBlock(x + DIRS[d][0], y + DIRS[d][1], z + DIRS[d][2]))); return m;
  },
  infiniburn(dim, below) { const id = below & ID_MASK; return id === BID.netherrack || id === BID.magma_block || (dim.id === 2 && id === BID.bedrock); },
  rainingAt(dim, x, y, z) { return dim.id === 0 && this.game.world.weather.rain && dim.rainHeight(x, z) <= y && dim.biomeAt(x, z).rain !== false; },
  nearRain(dim, x, y, z) { return this.rainingAt(dim, x, y, z) || this.rainingAt(dim, x - 1, y, z) || this.rainingAt(dim, x + 1, y, z) || this.rainingAt(dim, x, y, z - 1) || this.rainingAt(dim, x, y, z + 1); },
  fireSpreadAllowed(dim, x, y, z) {
    const r = this.game.world.rules.fire_spread_radius_around_player;
    if (r === 0) return false; if (r < 0) return true;
    const p = this.game.player; if (!p || p.dim !== dim.id) return false;
    const dx = p.x - x - 0.5, dy = p.y - y - 0.5, dz = p.z - z - 0.5; return dx * dx + dy * dy + dz * dz <= r * r;
  },
  setFire(dim, x, y, z, age) { dim.setBlock(x, y, z, mkb(BID.fire, (Math.min(15, age) << 1) | (Math.random() < 0.5 ? 1 : 0))); },
  fireTick(dim, x, y, z, v) {
    dim.scheduleTick(x, y, z, 30 + (Math.random() * 10 | 0), 'fire');
    if (!this.fireSpreadAllowed(dim, x, y, z)) return;
    if (!this.isSupported(dim, x, y, z, v, BLOCKS[BID.fire])) { dim.setBlock(x, y, z, 0); return; }
    const below = dim.getBlock(x, y - 1, z); const inf = this.infiniburn(dim, below);
    const age = (v >>> META_SHIFT) >> 1;
    if (!inf && this.nearRain(dim, x, y, z) && Math.random() < 0.2 + age * 0.03) { dim.setBlock(x, y, z, 0); return; }
    const na = Math.min(15, age + ((Math.random() * 3 | 0) >> 1));
    if (na !== age) dim.setBlock(x, y, z, mkb(BID.fire, (na << 1) | ((v >>> META_SHIFT) & 1)), 1);
    if (!inf) {
      if (!this.fireValidLocation(dim, x, y, z)) { if (!this.supportSolid(dim, x, y - 1, z, 5) || age > 3) dim.setBlock(x, y, z, 0); return; }
      if (age === 15 && Math.random() < 0.25 && !this.igniteOdds(below)) { dim.setBlock(x, y, z, 0); return; }
    }
    const humid = /jungle|swamp|mushroom|peaks|slopes/.test(dim.biomeAt(x, z).name);
    const k = humid ? -50 : 0;
    this.checkBurnOut(dim, x + 1, y, z, 300 + k, age); this.checkBurnOut(dim, x - 1, y, z, 300 + k, age);
    this.checkBurnOut(dim, x, y - 1, z, 250 + k, age); this.checkBurnOut(dim, x, y + 1, z, 250 + k, age);
    this.checkBurnOut(dim, x, y, z - 1, 300 + k, age); this.checkBurnOut(dim, x, y, z + 1, 300 + k, age);
    const diff = this.game.world.difficulty;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 4; dy++) {
      if (!dx && !dy && !dz) continue;
      let l = 100; if (dy > 1) l += (dy - 1) * 100;
      const io = this.airIgniteOdds(dim, x + dx, y + dy, z + dz);
      if (io <= 0) continue;
      let m = Math.floor((io + 40 + diff * 7) / (age + 30)); if (humid) m = m >> 1;
      if (m > 0 && (Math.random() * l | 0) <= m && !this.nearRain(dim, x + dx, y + dy, z + dz)) this.setFire(dim, x + dx, y + dy, z + dz, age + ((Math.random() * 5 | 0) >> 2));
    }
  },
  checkBurnOut(dim, x, y, z, chance, age) {
    const v = dim.getBlock(x, y, z); const bo = this.burnOdds(v);
    if ((Math.random() * chance | 0) >= bo) return;
    const def = BLOCKS[v & ID_MASK];
    if (def.door) { const m = v >>> META_SHIFT; const oy = (m & 8) ? y - 1 : y + 1; if ((dim.getBlock(x, oy, z) & ID_MASK) === def.id) dim.setBlock(x, oy, z, 0, 1); }
    this.dropContainer(dim, x, y, z);
    if ((Math.random() * (age + 10) | 0) < 5 && !this.rainingAt(dim, x, y, z)) this.setFire(dim, x, y, z, age + ((Math.random() * 5 | 0) >> 2));
    else dim.setBlock(x, y, z, 0);
    if (def.tnt) { if (dim.getBlock(x, y, z) & ID_MASK) dim.setBlock(x, y, z, 0); this.game.spawnTNT(dim, x, y, z, 10 + (Math.random() * 20 | 0)); }
  },
  // flint and steel / fire charge style ignition; returns true if something happened
  ignite(dim, x, y, z, face) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.tnt) { dim.setBlock(x, y, z, 0); this.game.spawnTNT(dim, x, y, z, 80); return true; }
    const n = DIRS[face]; const tx = x + n[0], ty = y + n[1], tz = z + n[2];
    const t = dim.getBlock(tx, ty, tz);
    if (t & ID_MASK) return false;
    if (dim === this.game.dim && this.game.tryLightPortal(tx, ty, tz)) return true;
    if (!this.supportSolid(dim, tx, ty - 1, tz, 5) && !this.fireValidLocation(dim, tx, ty, tz)) return false;
    this.setFire(dim, tx, ty, tz, 0);
    return true;
  },
  // ---- random ticks ----
  randomTick(dim, x, y, z, v, def) {
    const id = def.id; const meta = v >>> META_SHIFT;
    const lightAbove = () => { const l = dim.getLight(x, y + 1, z); return l < 0 ? 0 : Math.max(l & 15, Math.max(0, (l >> 4) - Math.round(this.game.world.skyDarken()))); };
    if (id === BID.grass_block) {
      const a = dim.getBlock(x, y + 1, z);
      if (blockLightOpacity(a) >= 15 && !(BLOCKS[a & ID_MASK].snowLayer)) { dim.setBlock(x, y, z, BID.dirt); return; }
      const l = dim.getLight(x, y + 1, z);
      if (l >= 0 && Math.max(l >> 4, l & 15) >= 9) {
        for (let i = 0; i < 4; i++) {
          const tx = x + (Math.random() * 3 | 0) - 1, ty = y + (Math.random() * 5 | 0) - 3, tz = z + (Math.random() * 3 | 0) - 1;
          if ((dim.getBlock(tx, ty, tz) & ID_MASK) !== BID.dirt) continue;
          const ab = dim.getBlock(tx, ty + 1, tz); const al = dim.getLight(tx, ty + 1, tz);
          if (blockLightOpacity(ab) < 15 && !BLOCKS[ab & ID_MASK].fluid && al >= 0 && Math.max(al >> 4, al & 15) >= 4) dim.setBlock(tx, ty, tz, BID.grass_block);
        }
      }
      return;
    }
    if (def.crop) {
      const max = def.crop.stages - 1; if (meta >= max) return;
      if (def.crop.chance) { if (Math.random() < def.crop.chance) dim.setBlock(x, y, z, mkb(id, meta + 1)); return; } // NetherWartBlock: 1 in 10, no light needed
      if (lightAbove() < 9 && (dim.getLight(x, y, z) & 15) < 9) return;
      const soil = dim.getBlock(x, y - 1, z); const moist = ((soil >>> META_SHIFT) & 7) > 0;
      let f = moist ? 4 : 2;
      for (let d = 0; d < 4; d++) { const n = dim.getBlock(x + DIRS[d][0], y - 1, z + DIRS[d][2]); if ((n & ID_MASK) === BID.farmland) f += ((n >>> META_SHIFT) & 7) ? 0.75 : 0.25; }
      if (Math.random() < 1 / (Math.floor(25 / f) + 1)) dim.setBlock(x, y, z, mkb(id, meta + 1));
      return;
    }
    if (id === BID.farmland) {
      let wet = false;
      for (let dx = -4; dx <= 4 && !wet; dx++) for (let dz = -4; dz <= 4 && !wet; dz++) for (let dy = 0; dy <= 1; dy++) if ((dim.getBlock(x + dx, y + dy, z + dz) & ID_MASK) === BID.water) { wet = true; break; }
      if (wet || this.game.world.weather.rain && dim.rainHeight(x, z) <= y + 1) { if ((meta & 7) !== 7) dim.setBlock(x, y, z, mkb(id, 7)); }
      else if ((meta & 7) > 0) dim.setBlock(x, y, z, mkb(id, (meta & 7) - 1));
      else { const a = dim.getBlock(x, y + 1, z) & ID_MASK; const ad = BLOCKS[a]; if (!ad.crop && !ad.stem && !ad.stemAttached) dim.setBlock(x, y, z, BID.dirt); } // FarmBlock.shouldMaintainFarmland: crops and stems
      return;
    }
    if (def.sapling) {
      if (lightAbove() < 9) return;
      if (Math.random() < 1 / 7) { if (!(meta & 1)) dim.setBlock(x, y, z, mkb(id, 1), 1); else this.growTree(dim, x, y, z, def.sapling); }
      return;
    }
    if (id === BID.sugar_cane || id === BID.cactus) {
      if ((dim.getBlock(x, y + 1, z) & ID_MASK) !== 0) return;
      let h = 1; while ((dim.getBlock(x, y - h, z) & ID_MASK) === id) h++;
      if (h >= 3) return;
      if (meta >= 15) { dim.setBlock(x, y, z, mkb(id, 0), 1); dim.setBlock(x, y + 1, z, id); }
      else dim.setBlock(x, y, z, mkb(id, meta + 1), 1);
      return;
    }
    if (def.leaves && !(meta & 1)) {
      // decay if no log within 4 blocks (approximation of vanilla's distance-6 leaf chain). Only leaves flagged
      // after a nearby log/leaf was removed (meta bit 2) are checked, which keeps random ticks cheap.
      for (let dy = -4; dy <= 4; dy++) for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
        if (B_LOG[dim.getBlock(x + dx, y + dy, z + dz) & ID_MASK]) { dim.setBlock(x, y, z, mkb(id, meta & ~2), 1); return; }
      }
      if (!dim.isLoaded(x - 4, z - 4) || !dim.isLoaded(x + 4, z + 4) || !dim.isLoaded(x - 4, z + 4) || !dim.isLoaded(x + 4, z - 4)) return;
      dim.setBlock(x, y, z, 0);
      for (const s of getBlockDrops(v, null, false)) this.game.spawnItem(dim, x + 0.5, y + 0.3, z + 0.5, s);
      return;
    }
    if (id === BID.ice || def.snowLayer) {
      const l = dim.getLight(x, y, z); const bl = id === BID.ice ? Math.max(dim.getLight(x, y + 1, z) & 15, l & 15) : l & 15;
      if (bl > 11) { if (id === BID.ice) dim.setBlock(x, y, z, dim.id === 1 ? 0 : BID.water); else dim.setBlock(x, y, z, 0); }
      return;
    }
    if (id === BID.lava) {
      if (!this.fireSpreadAllowed(dim, x, y, z)) return;
      const n = Math.random() * 3 | 0;
      if (n > 0) {
        let px = x, py = y, pz = z;
        for (let i = 0; i < n; i++) {
          px += (Math.random() * 3 | 0) - 1; py += 1; pz += (Math.random() * 3 | 0) - 1;
          const b = dim.getBlock(px, py, pz);
          if (!(b & ID_MASK)) { if (this.fireValidLocation(dim, px, py, pz)) { this.setFire(dim, px, py, pz, 0); return; } }
          else if (B_SOLID[b & ID_MASK] || BLOCKS[b & ID_MASK].fluid) return;
        }
      } else {
        for (let i = 0; i < 3; i++) {
          const px = x + (Math.random() * 3 | 0) - 1, pz = z + (Math.random() * 3 | 0) - 1;
          if (!(dim.getBlock(px, y + 1, pz) & ID_MASK) && this.igniteOdds(dim.getBlock(px, y, pz)) > 0) this.setFire(dim, px, y + 1, pz, 0);
        }
      }
      return;
    }
    if (id === BID.air) return;
  },
  growTree(dim, x, y, z, type) {
    const gen = this.game.worldGen;
    let t = type === 'dark_oak' ? 'oak' : type; // dark oak needs 2x2 saplings in vanilla; grows a regular tree here
    if (type === 'jungle' && Math.random() < 0.1) t = 'jungle';
    const tree = { x, y, z, type: t, seed: (Math.random() * 4294967296) >>> 0 };
    // check space
    for (let i = 1; i < 6; i++) { const a = dim.getBlock(x, y + i, z) & ID_MASK; if (a && !BLOCKS[a].leaves && !BLOCKS[a].replaceable) return; }
    dim.setBlock(x, y, z, 0, 1);
    const changes = [];
    for (let cz = (z >> 4) - 1; cz <= (z >> 4) + 1; cz++) for (let cx = (x >> 4) - 1; cx <= (x >> 4) + 1; cx++) {
      const x0 = cx * 16, z0 = cz * 16;
      gen.placeTree(tree, x0, z0, (lx, wy, lz, v) => changes.push([x0 + lx, wy, z0 + lz, v]), (lx, wy, lz) => dim.getBlock(x0 + lx, wy, z0 + lz), false);
    }
    for (const [cx, cy, cz, v] of changes) {
      const cur = dim.getBlock(cx, cy, cz) & ID_MASK;
      if (cur === 0 || BLOCKS[cur].replaceable || BLOCKS[cur].leaves || BLOCKS[cur].plant || (cur === BID.grass_block && BLOCKS[v & ID_MASK].name === 'dirt')) dim.setBlock(cx, cy, cz, v);
    }
  },
  // ---- furnace ----
  tickFurnace(dim, be) {
    const items = be.items; const input = items[0], fuel = items[1], out = items[2];
    const recipe = input && SMELT[input.id];
    const canSmelt = recipe && (!out || (out.id === recipe[0] && out.count < itemMaxStack(out.id)));
    const wasLit = be.burn > 0;
    if (be.burn > 0) be.burn--;
    if (be.burn <= 0 && canSmelt && fuel && FUEL[fuel.id]) {
      be.burn = be.burnTotal = FUEL[fuel.id];
      if (fuel.id === 'lava_bucket') items[1] = makeStack('bucket', 1); else { fuel.count--; if (fuel.count <= 0) items[1] = null; }
    }
    if (be.burn > 0 && canSmelt) {
      be.cook = (be.cook || 0) + 1;
      if (be.cook >= 200) {
        be.cook = 0;
        if (out) out.count++; else items[2] = makeStack(recipe[0], 1);
        input.count--; if (input.count <= 0) items[0] = null;
        be.xp = (be.xp || 0) + recipe[1];
      }
    } else if (be.cook > 0) be.cook = Math.max(0, be.cook - 2);
    const lit = be.burn > 0;
    if (lit !== wasLit) {
      const v = dim.getBlock(be.x, be.y, be.z);
      if ((v & ID_MASK) === BID.furnace) dim.setBlock(be.x, be.y, be.z, mkb(BID.furnace, ((v >>> META_SHIFT) & 3) | (lit ? 4 : 0)), 4);
    }
    const c = dim.chunk(be.x >> 4, be.z >> 4); if (c) c.modified = true;
  },
};

// ===== Drops =====
function getBlockDrops(v, tool, silk, fortune = 0) {
  const id = v & ID_MASK; const def = BLOCKS[id]; const meta = v >>> META_SHIFT;
  const r = Math.random;
  const out = [];
  const d = def.drops;
  // Silk Touch: the block drops itself where it would normally drop something else (or nothing)
  if (silk && d !== undefined && def.item !== null && !def.crop && !def.door && !def.bed && !def.fluid && id !== BID.spawner && ITEMS[def.name]) { out.push(makeStack(def.name, def.slab && meta === 2 ? 2 : 1)); return out; }

  if (def.crop) {
    const ripe = meta >= def.crop.stages - 1;
    if (def.id === BID.wheat) { out.push(makeStack('wheat_seeds', ripe ? 1 + binomial(3, 0.5714) : 1)); if (ripe) out.push(makeStack('wheat', 1)); }
    else if (def.id === BID.nether_wart) out.push(makeStack("nether_wart", ripe ? 2 + Math.floor(Math.random() * 3) : 1));
    else out.push(makeStack(def.crop.seed, ripe ? 1 + binomial(3, 0.5714) + 1 : 1));
    return out;
  }
  if (d === null) return out;
  if (d === undefined) { if (def.item) out.push(makeStack(def.item, def.slab && meta === 2 ? 2 : 1)); return out; }
  if (typeof d === 'string') {
    if (d === 'leaves') {
      if (tool && tool.id === 'shears') { out.push(makeStack(def.name, 1)); return out; }
      const sap = def.name.replace('_leaves', '_sapling');
      if (r() < (def.name === 'jungle_leaves' ? [1 / 40, 1 / 36, 1 / 32, 1 / 24, 1 / 10] : [1 / 20, 1 / 16, 1 / 12, 1 / 10, 1 / 10])[Math.min(4, fortune)] && ITEMS[sap]) out.push(makeStack(sap, 1));
      if (r() < 1 / 50) out.push(makeStack('stick', 1 + (r() < 0.5 ? 1 : 0)));
      if ((def.name === 'oak_leaves' || def.name === 'dark_oak_leaves') && r() < 1 / 200) out.push(makeStack('apple', 1));
      return out;
    }
    if (d === 'gravel') { out.push(makeStack(r() < [0.1, 0.14285715, 0.25, 1][Math.min(3, fortune)] ? 'flint' : 'gravel', 1)); return out; }
    out.push(makeStack(d, 1)); return out;
  }
  if (d.ore) {
    let n = d.n[0] + Math.floor(r() * (d.n[1] - d.n[0] + 1));
    if (fortune > 0) { if (d.ore === 'redstone') n += Math.floor(r() * (fortune + 1)); else { const i = Math.max(0, Math.floor(r() * (fortune + 2)) - 1); n *= i + 1; } }
    out.push(makeStack(d.ore, n)); return out;
  }
  if (d.seeds) { if (tool && tool.id === 'shears') out.push(makeStack(def.name, 1)); else if (r() < 0.125) out.push(makeStack('wheat_seeds', 1)); return out; }
  if (d.item) { const n = d.n[0] + Math.floor(r() * (d.n[1] - d.n[0] + 1)); if (n > 0) out.push(makeStack(d.item, n)); return out; }
  return out;
}
function binomial(n, p) { let k = 0; for (let i = 0; i < n; i++) if (Math.random() < p) k++; return k; }
function blockXP(v) { const d = BLOCKS[v & ID_MASK].drops; if (d && d.xp) return d.xp[0] + Math.floor(Math.random() * (d.xp[1] - d.xp[0] + 1)); return 0; }
