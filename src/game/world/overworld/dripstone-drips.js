// ===== Dripstone drips =====
// PointedDripstoneBlock: a stalactite whose base hangs from a block with water (or lava) on top drips; drips fill a
// cauldron below it (water 17.6 % of random ticks, lava 5.9 %), and the stalactite slowly grows longer (1.1 %), or the
// stalagmite under it.
(function () {
  const isDrip = (v, down) => (v & ID_MASK) === BID.pointed_dripstone && !!((v >>> META_SHIFT) & 1) === down;
  const rootOf = (d, x, y, z) => { let ry = y; while (isDrip(d.getBlock(x, ry + 1, z), true)) ry++; return ry; };
  const fluidAbove = (d, x, ry, z) => { const v = d.getBlock(x, ry + 2, z); const id = v & ID_MASK; if (id === BID.water || aquaV(v)) return 'water'; if (id === BID.lava) return 'lava'; return null; };
  B_RANDOM[BID.pointed_dripstone] = 1;
  const rt = BlockLogic.randomTick;
  BlockLogic.randomTick = function (dim, x, y, z, v, def) {
    if (def.id !== BID.pointed_dripstone) return rt.apply(this, arguments);
    if (!isDrip(v, true) || isDrip(dim.getBlock(x, y - 1, z), true)) return; // hanging tips only
    const ry = rootOf(dim, x, y, z); const fl = fluidAbove(dim, x, ry, z); if (!fl || !B_SOLID[dim.getBlock(x, ry + 1, z) & ID_MASK]) return;
    // fill a cauldron below (within 11 blocks)
    if (Math.random() < (fl === 'water' ? 0.17578125 : 0.05859375)) {
      for (let k = 1; k <= 11; k++) { const b = dim.getBlock(x, y - k, z); const id = b & ID_MASK; if (!id) continue;
        if (id === BID.cauldron) dim.setBlock(x, y - k, z, fl === 'water' ? mkb(BID.water_cauldron, 1) : BID.lava_cauldron);
        else if (id === BID.water_cauldron && fl === 'water') { const l = b >>> META_SHIFT; if (l < 3) dim.setBlock(x, y - k, z, mkb(BID.water_cauldron, l + 1)); }
        const g = BlockLogic.game; if (g) g.sound.at(fl === 'water' ? 'block.pointed_dripstone.drip_water_into_cauldron' : 'block.pointed_dripstone.drip_lava_into_cauldron', x, y - k, z, 2, 1, 'block');
        break; }
    }
    // grow (water only): the stalactite gets one block longer (up to 7), or the stalagmite below it grows
    if (fl === 'water' && Math.random() < 0.011377778) {
      if (Math.random() < 0.5) { if (ry - y < 6 && !(dim.getBlock(x, y - 1, z) & ID_MASK) && !(dim.getBlock(x, y - 2, z) & ID_MASK)) dim.setBlock(x, y - 1, z, mkb(BID.pointed_dripstone, 1)); }
      else { // PointedDripstoneBlock.growStalagmiteBelow: the floor under the tip (within 10) gets a stalagmite, or a longer one
        for (let k = 1; k <= 10; k++) { const b = dim.getBlock(x, y - k, z); const id = b & ID_MASK; if (!id) continue;
          if (isDrip(b, false)) { let t = y - k; while (isDrip(dim.getBlock(x, t + 1, z), false)) t++; if (!(dim.getBlock(x, t + 1, z) & ID_MASK) && !(dim.getBlock(x, t + 2, z) & ID_MASK) && t - (y - k) < 6) dim.setBlock(x, t + 1, z, BID.pointed_dripstone); }
          else if (BlockLogic.supportSolid(dim, x, y - k, z, 5) && !(dim.getBlock(x, y - k + 1, z) & ID_MASK) && k > 2) dim.setBlock(x, y - k + 1, z, BID.pointed_dripstone);
          break; }
      }
    }
  };
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    const p = this.player, w = this.world; if (!p || !w || !this.particles || w.tickCount % 2) return r;
    const d = this.dim; const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z);
    for (let i = 0; i < 16; i++) {
      const x = bx + Math.floor(Math.random() * 25) - 12, y = by + Math.floor(Math.random() * 17) - 4, z = bz + Math.floor(Math.random() * 25) - 12;
      const v = d.getBlock(x, y, z); if (!isDrip(v, true) || isDrip(d.getBlock(x, y - 1, z), true)) continue;
      const fl = fluidAbove(d, x, rootOf(d, x, y, z), z); if (!fl || Math.random() > 0.3) continue;
      this.particles.colored(d.id, x + 0.5, y + 0.1, z + 0.5, fl === 'water' ? 0x4a7aff : 0xff8a20, 1, 0.05, -0.15, 20);
      if (Math.random() < 0.15) this.sound.at(fl === 'water' ? 'block.pointed_dripstone.drip_water' : 'block.pointed_dripstone.drip_lava', x, y, z, 0.3, 0.9 + Math.random() * 0.2, 'block');
    }
    return r;
  };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['drip_water', 'drip_lava', 'drip_water_into_cauldron', 'drip_lava_into_cauldron', 'land']) s.add('block.pointed_dripstone.' + k); return s; };
})();
