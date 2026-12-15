// ===== Water flowing out of waterlogged blocks =====
// FlowingFluid: a waterlogged block is a water source, so water flows out of its open sides (not through a full face,
// such as the bottom of a bottom slab).
(function () {
  // a face is closed when the block's shape covers all of it
  BlockLogic.aquaOpen = function (v, d) {
    let boxes; try { boxes = blockCollision(v & ~(32 << META_SHIFT), () => 0); } catch (e) { return true; } if (!boxes) return true;
    const e = 1e-4;
    for (const b of boxes) {
      const [x0, y0, z0, x1, y1, z1] = b;
      const fx = x0 <= e && x1 >= 1 - e, fy = y0 <= e && y1 >= 1 - e, fz = z0 <= e && z1 >= 1 - e;
      if (d === 4 && y0 <= e && fx && fz) return false; if (d === 5 && y1 >= 1 - e && fx && fz) return false;
      if (d === 0 && z0 <= e && fx && fy) return false; if (d === 1 && z1 >= 1 - e && fx && fy) return false;
      if (d === 2 && x0 <= e && fy && fz) return false; if (d === 3 && x1 >= 1 - e && fy && fz) return false;
    }
    return true;
  };
  BlockLogic.aquaFlow = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); if (!aquaV(v) || BLOCKS[v & ID_MASK].fluid) return;
    const id = BID.water;
    const bv = dim.getBlock(x, y - 1, z);
    if (y > WORLD_MIN_Y && this.aquaOpen(v, 4) && this.canFlowInto(bv, id) && !aquaV(bv) && (bv & ID_MASK) !== id) {
      if ((bv & ID_MASK) === BID.lava) { dim.setBlock(x, y - 1, z, (bv >>> META_SHIFT) === 0 ? BID.obsidian : BID.stone); return; }
      this.flowInto(dim, x, y - 1, z, bv, id, 8);
    }
    const dists = [99, 99, 99, 99]; let minD = 99;
    for (let d = 0; d < 4; d++) {
      if (!this.aquaOpen(v, d)) continue;
      const nx = x + DIRS[d][0], nz = z + DIRS[d][2]; const nv = dim.getBlock(nx, y, nz);
      if (aquaV(nv) || !this.canFlowInto(nv, id) || this.fluidLevel(nv, 'water') === 0) continue;
      dists[d] = this.holeDistance(dim, nx, y, nz, id, d, 1, 4); minD = Math.min(minD, dists[d]);
    }
    for (let d = 0; d < 4; d++) {
      if (!this.aquaOpen(v, d)) continue;
      if (minD !== 99 && dists[d] !== minD) continue;
      const nx = x + DIRS[d][0], nz = z + DIRS[d][2]; const nv = dim.getBlock(nx, y, nz);
      if (aquaV(nv) || !this.canFlowInto(nv, id)) continue;
      const nl = this.fluidLevel(nv, 'water'); if (nl >= 0 && nl <= 1) continue;
      this.flowInto(dim, nx, y, nz, nv, id, 1);
    }
  };
  const sch = BlockLogic.scheduledTick;
  BlockLogic.scheduledTick = function (dim, x, y, z, kind) { if (kind === 'aquaflow') return this.aquaFlow(dim, x, y, z); return sch.apply(this, arguments); };
  const ch = BlockLogic.changed;
  BlockLogic.changed = function (dim, x, y, z, old, v) { const r = ch.apply(this, arguments); if (aquaV(v) && !BLOCKS[v & ID_MASK].fluid && B_AQUA[v & ID_MASK] === 2) dim.scheduleTick(x, y, z, 5, 'aquaflow'); return r; };
  const nc = BlockLogic.neighborChanged;
  BlockLogic.neighborChanged = function (dim, x, y, z) { const r = nc.apply(this, arguments); const v = dim.getBlock(x, y, z); if (B_AQUA[v & ID_MASK] === 2 && aquaV(v)) dim.scheduleTick(x, y, z, 5, 'aquaflow'); return r; };
})();
