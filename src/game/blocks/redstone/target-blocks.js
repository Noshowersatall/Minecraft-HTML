// ===== Target blocks =====
// A projectile's hit gives a signal by how close to the centre it lands (TargetBlock), held 20 ticks for arrows and 8 for
// other projectiles. Also here: projectileHit, which finds where a stopped projectile went into a block (candles use it
// too), and the vibration a landing projectile makes.
(function () {
  const G = () => BlockLogic.game || Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const K = (d, x, y, z) => d + ':' + x + ',' + y + ',' + z;
  const notify = (dim, x, y, z) => { const v = dim.getBlock(x, y, z); BlockLogic.changed(dim, x, y, z, v, v); };
  const onServer = () => !(typeof Net !== 'undefined' && Net.isClient);
  const Target = window.Target = {
    until: new Map(),
    hit(g, dim, bx, by, bz, px, py, pz, face, arrow) {
      const v = dim.getBlock(bx, by, bz); if ((v & ID_MASK) !== BID.target) return;
      const k = K(dim.id, bx, by, bz); const now = g.world.tickCount; if ((this.until.get(k) || 0) > now) return; // a pending tick: no new signal
      const fr = (a) => Math.abs(a - Math.floor(a) - 0.5);
      const ax = face >> 1; const d = ax === 2 ? Math.max(fr(px), fr(pz)) : ax === 0 ? Math.max(fr(px), fr(py)) : Math.max(fr(py), fr(pz));
      const p = Math.max(1, Math.ceil(15 * Math.max(0, Math.min(1, (0.5 - d) / 0.5))));
      const dur = arrow ? 20 : 8; this.until.set(k, now + dur);
      dim.setBlock(bx, by, bz, mkb(BID.target, p)); dim.scheduleTick(bx, by, bz, dur, 'target');
    },
  };
  // where a projectile that stopped at (x, y, z) moving (vx, vy, vz) went into a block: the block, the point and the face
  const projectileHit = window.projectileHit = (dim, x, y, z, vx, vy, vz) => {
    const L = Math.hypot(vx, vy, vz); if (!L) return null; const n = Math.ceil(L * 1.2 / 0.01) + 2; const sx = vx / L * 0.01, sy = vy / L * 0.01, sz = vz / L * 0.01;
    let cx = x, cy = y, cz = z, bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
    for (let i = 0; i < n; i++) {
      const nx = cx + sx, ny = cy + sy, nz = cz + sz; const fx = Math.floor(nx), fy = Math.floor(ny), fz = Math.floor(nz);
      if (fx !== bx || fy !== by || fz !== bz) {
        const v = dim.getBlock(fx, fy, fz); const boxes = v ? blockCollision(v, null) : null;
        if (boxes && boxes.length) { const face = fx !== bx ? (fx > bx ? 2 : 3) : fy !== by ? (fy > by ? 4 : 5) : (fz > bz ? 0 : 1); return { x: fx, y: fy, z: fz, px: nx, py: ny, pz: nz, face, v }; }
        bx = fx; by = fy; bz = fz;
      }
      cx = nx; cy = ny; cz = nz;
    }
    return null;
  };
  if (typeof Arrow !== 'undefined') {
    const at = Arrow.prototype.tick;
    Arrow.prototype.tick = function () {
      const was = this.stuck; const vx = this.vx, vy = this.vy, vz = this.vz;
      const r = at.apply(this, arguments);
      if (!was && this.stuck && this.dimObj) {
        const h = projectileHit(this.dimObj, this.x, this.y, this.z, vx, vy, vz); const g = this.game;
        if (h) { if ((h.v & ID_MASK) === BID.target) Target.hit(g, this.dimObj, h.x, h.y, h.z, h.px, h.py, h.pz, h.face, true); Vibes.emit(g, this.dimObj, h.px, h.py, h.pz, 2, false); }
      }
      return r;
    };
  }
  if (typeof Thrown !== 'undefined') {
    const im = Thrown.prototype.impact;
    Thrown.prototype.impact = function (e) {
      if (!e && this.dimObj) { const h = projectileHit(this.dimObj, this.x, this.y, this.z, this.vx, this.vy, this.vz); if (h) { if ((h.v & ID_MASK) === BID.target) Target.hit(this.game, this.dimObj, h.x, h.y, h.z, h.px, h.py, h.pz, h.face, false); Vibes.emit(this.game, this.dimObj, h.px, h.py, h.pz, 2, false); } }
      return im.apply(this, arguments);
    };
  }
  const wf = RS.weakFrom;
  RS.weakFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'target') return M(v) & 15;
    return wf.apply(this, arguments);
  };
  const sf = RS.strongFrom;
  RS.strongFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'target') return 0;
    return sf.apply(this, arguments);
  };
  const bst = BlockLogic.scheduledTick;
  BlockLogic.scheduledTick = function (dim, x, y, z, kind) {
    const v = dim.getBlock(x, y, z); const id = v & ID_MASK; const m = M(v);
    if (kind === 'target') { if (id === BID.target && (m & 15)) dim.setBlock(x, y, z, BID.target); return; }
    return bst.apply(this, arguments);
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = M(v); const n = def.name;
    if (def.targetBlock) return { name: n, props: { power: m & 15 } };
    return vs.apply(this, arguments);
  };
  // recipe
  shaped('target', 1, [' R ', 'RHR', ' R '], { R: 'redstone', H: 'hay_block' });
})();
