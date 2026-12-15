// ===== Bastion remnants =====
// Placement is vanilla: the nether_complexes grid (spacing 27, separation 4) picks one start per region and a bastion
// gets 3 of the 5 weights (the fortress the other 2), so the two never share a region. The building itself is not the
// vanilla jigsaw templates (those are hundreds of hand-built NBT pieces): it is a smaller blackstone bastion drawn from
// rules, 33x33 blocks on a blackstone foundation at y 33 with corner towers, two galleries reached by stairs, ramparts
// and three kinds of interior - housing (a basalt pillar hall), a hoglin stable (pens on soul sand) and a treasure room
// (a lava moat around a pedestal with the treasure chest, gold blocks and two magma cube spawners). Walls mix polished
// blackstone bricks with cracked bricks, blackstone and gilded blackstone, and piglins (and hoglins in stables) are
// placed when the chunk generates. Chests use the vanilla bastion loot tables.
const Bastion = {
  startIn(g, rx, rz) {
    const r = RNG(hash32(g.s >>> 0, rx, rz, 30084232));
    const cx = rx * 27 + r.int(23), cz = rz * 27 + r.int(23);
    return r.int(5) < 2 ? null : [cx, cz];
  },
  layout(g, cx, cz) {
    const key = 'B' + cx + ',' + cz; const C = g._struct || (g._struct = new Map()); if (C.has(key)) return C.get(key);
    const R = RNG(hash32(g.s >>> 0, cx, cz, 0x42415354));
    const ox = cx * 16 + 8, oz = cz * 16 + 8, y0 = 33;
    const kind = ['housing', 'housing', 'stables', 'treasure'][R.int(4)], rot = R.int(4);
    const L = { ox, oz, y0, kind, rot, bb: { x0: ox - 17, x1: ox + 17, z0: oz - 17, z1: oz + 17 }, mobs: [], chests: [], spawners: [] };
    // chests (local x, y, z, loot, local facing) and mobs
    const E = 3; // local east
    if (kind === 'treasure') { L.chests.push([0, 7, 0, 'bastion_treasure', E], [-12, 9, 0, 'bastion_other', E], [12, 17, 0, 'bastion_other', 2]); L.spawners.push([-6, 1, 6], [6, 1, -6]); }
    else if (kind === 'stables') L.chests.push([-12, 9, 0, 'bastion_hoglin_stable', E], [0, 1, 7, 'bastion_hoglin_stable', 0], [12, 17, 0, 'bastion_other', 2]);
    else L.chests.push([-12, 9, 0, 'bastion_other', E], [3, 1, 0, 'bastion_other', E], [12, 17, 0, 'bastion_other', 2]);
    const piglins = kind === 'housing' ? 6 : kind === 'stables' ? 3 : 4;
    for (let i = 0; i < piglins; i++) { if (R() < 0.5) { const a = R() * Math.PI * 2, d = 5 + R() * 3; L.mobs.push(['piglin', Math.round(Math.cos(a) * d), 1, Math.round(Math.sin(a) * d)]); } else { const s = R.int(4), t = R.int(13) - 6; const p = [[t, -12], [t, 12], [-12, t], [12, t]][s]; L.mobs.push(['piglin', p[0], 9, p[1]]); } }
    if (kind === 'stables') for (let i = 0; i < 4; i++) L.mobs.push(['hoglin', (i < 2 ? -8 : 8), 1, i % 2 ? 4 : -4]);
    if (kind === 'housing' || kind === 'treasure') L.mobs.push(['piglin', 0, 17, -12]);
    C.set(key, L); return L;
  },
  near(g, x0, z0, x1, z1) {
    const out = []; const cx0 = (x0 >> 4) - 3, cx1 = (x1 >> 4) + 3, cz0 = (z0 >> 4) - 3, cz1 = (z1 >> 4) + 3;
    for (let rx = Math.floor(cx0 / 27); rx <= Math.floor(cx1 / 27); rx++) for (let rz = Math.floor(cz0 / 27); rz <= Math.floor(cz1 / 27); rz++) {
      const s = this.startIn(g, rx, rz); if (!s) continue;
      const L = this.layout(g, s[0], s[1]); if (L.bb.x1 < x0 || L.bb.x0 > x1 || L.bb.z1 < z0 || L.bb.z0 > z1) continue;
      out.push(L);
    }
    return out;
  },
  at(g, x, y, z) { for (const L of this.near(g, x, z, x, z)) if (x >= L.bb.x0 && x <= L.bb.x1 && z >= L.bb.z0 && z <= L.bb.z1 && y >= L.y0 - 2 && y <= L.y0 + 30) return L; return null; },
  // local <-> world (four rotations)
  toWorld(L, lx, lz) { const r = L.rot; return r === 0 ? [L.ox + lx, L.oz + lz] : r === 1 ? [L.ox - lz, L.oz + lx] : r === 2 ? [L.ox - lx, L.oz - lz] : [L.ox + lz, L.oz - lx]; },
  toLocal(L, X, Z) { const dx = X - L.ox, dz = Z - L.oz, r = L.rot; return r === 0 ? [dx, dz] : r === 1 ? [dz, -dx] : r === 2 ? [-dx, -dz] : [-dz, dx]; },
  face(L, f) { // a local horizontal facing turned into the world
    const v = [[0, -1], [0, 1], [-1, 0], [1, 0]][f]; const [wx, wz] = this.toWorld({ ox: 0, oz: 0, rot: L.rot }, v[0], v[1]);
    return wz < 0 ? 0 : wz > 0 ? 1 : wx < 0 ? 2 : 3;
  },
  // the block at a local position (undefined = leave the terrain)
  cell(L, lx, ly, lz, rnd) {
    const ax = Math.abs(lx), az = Math.abs(lz), d = Math.max(ax, az); if (d > 16) return undefined;
    const BR = BID.polished_blackstone_bricks, CR = BID.cracked_polished_blackstone_bricks, BS = BID.blackstone, PB = BID.polished_blackstone, GB = BID.gilded_blackstone, WL = BID.polished_blackstone_brick_wall;
    const wall = () => { const q = rnd(1); return q < 0.025 ? GB : q < 0.18 ? CR : q < 0.24 ? BS : BR; };
    const floor = () => { const q = rnd(2); return q < 0.03 ? GB : q < 0.6 ? BS : PB; };
    const H = 22, T = L.kind === 'treasure';
    const tower = ax >= 12 && az >= 12, t = ax >= az ? lz : lx; // t runs along the wall
    if (ly < 0) {
      if (T && d <= 3) return ly === -1 ? BID.lava : BS;
      return ly === -1 ? BR : undefined;
    }
    if (ly === 0) { if (T && d <= 3) return d <= 1 ? BR : BID.lava; if (T && d === 4) return BR; return L.kind === 'stables' && d <= 9 && rnd(3) < 0.35 ? BID.soul_sand : (rnd(4) < 0.006 ? BID.gold_block : floor()); }
    // corner towers: a shell up to H+5 with floors at the gallery levels and crenels
    if (tower) {
      const shell = ax === 16 || az === 16 || ax === 12 || az === 12;
      if (ly > H + 6) return undefined;
      if (ly === H + 6) return shell && ((lx + lz) & 1) === 0 ? WL : 0;
      if (ly === H + 5) return floor();
      if (shell) { if ((ax === 12 || az === 12) && ax < 16 && az < 16 && (ly === 9 || ly === 10 || ly === 17 || ly === 18 || ly === H + 1 || ly === H + 2) && Math.min(ax, az) === 14) return 0; return wall(); }
      if (ly === 8 || ly === 16 || ly === H) return floor();
      return 0;
    }
    // outer wall (2 thick) with doors, windows and crenels
    if (d >= 15) {
      if (ly > H + 1) return undefined;
      if (ly === H + 1) return d === 16 && (t & 1) === 0 ? WL : 0;
      if (ly === H) return floor();
      if (ax >= 15 && az <= 2 && ly <= 4) return 0; // doorway (local west and east)
      if (ax >= 15 && az <= 1 && ly === 5) return 0;
      const m = ((t % 8) + 8) % 8; if (ly >= 11 && ly <= 13 && (m === 3 || m === 4)) return 0;
      return wall();
    }
    if (ly > H + 1) return undefined;
    // the ramparts walk (d 13-14) at the top
    if (ly === H) return d >= 13 ? floor() : 0;
    // stairs: ground -> gallery 8 along local south (lz 11..14), gallery 8 -> 16 along local north (lz -14..-11)
    if (az >= 11 && az <= 14 && lz > 0 && lx >= -8 && lx <= -1) { const k = lx + 8, sy = k + 1; if (ly === sy) return mkb(BID.polished_blackstone_brick_stairs, this.face(L, 3)); if (ly < sy) return BR; if (ly <= 9) return 0; }
    if (az >= 11 && az <= 14 && lz < 0 && lx >= 1 && lx <= 8) { const k = lx - 1, sy = 9 + k; if (ly === sy) return mkb(BID.polished_blackstone_brick_stairs, this.face(L, 3)); if (ly > 8 && ly < sy) return BR; if (ly > 8 && ly <= 17) return 0; }
    // galleries (d 10-14) at 8 and 16 with railings
    if (d >= 10) {
      if (ly === 8 || ly === 16) return floor();
      if ((ly === 9 || ly === 17) && d === 10 && !(lz >= 10 && lx >= -8 && lx <= 0 && ly === 9) && !(lz <= -10 && lx >= 0 && lx <= 9 && ly === 17) && !(T && lx === 0 && lz === -10)) return WL;
      if (ly >= 12 && ly <= 15 && d === 12 && (ax === 6 || az === 6)) return mkb(BID.iron_chain, 0); // chains under the upper gallery
      return 0;
    }
    // interior
    if (T) {
      if (d <= 1 && ly <= 5) return BR;
      if (d <= 1 && ly === 6) return ax === 1 && az === 1 ? BID.gold_block : (lx === 0 && lz === 0 ? BR : GB);
      if (lx === 0 && lz <= -2 && lz >= -9 && ly === 7) return BR; // the bridge from the gallery to the pedestal
      if (ly === 1 && d === 4) return mkb(BID.polished_blackstone_brick_wall, 0);
      return 0;
    }
    if (L.kind === 'housing') {
      if (d <= 1) return BID.polished_basalt; // a basalt pillar through the hall
      if (ly >= 1 && ly <= 4 && d === 2 && ax === 2 && az === 2) return BID.basalt;
      return 0;
    }
    // stables: pens of brick walls with gaps
    if ((ax === 5 && az <= 7 && az !== 0) && ly <= 2) return WL;
    return 0;
  },
  apply(g, cx, cz, r) {
    const x0 = cx * 16, z0 = cz * 16; const Ls = this.near(g, x0, z0, x0 + 15, z0 + 15); if (!Ls.length) return;
    const c = structCtx(r, cx, cz, 0); r.be = r.be || [];
    for (const L of Ls) {
      for (let X = Math.max(x0, L.bb.x0); X <= Math.min(x0 + 15, L.bb.x1); X++) for (let Z = Math.max(z0, L.bb.z0); Z <= Math.min(z0 + 15, L.bb.z1); Z++) {
        const [lx, lz] = this.toLocal(L, X, Z); if (Math.max(Math.abs(lx), Math.abs(lz)) > 16) continue;
        for (let ly = -2; ly <= 29; ly++) {
          const Y = L.y0 + ly; const v = this.cell(L, lx, ly, lz, (k) => c.rnd(X, Y, Z, k)); if (v === undefined) continue;
          c.set(X, Y, Z, v);
        }
        // foundation: the outer ring and a grid of pillars go down to the ground
        const ax = Math.abs(lx), az = Math.abs(lz);
        if (Math.max(ax, az) >= 15 || (ax % 8 < 2 && az % 8 < 2)) for (let Y = L.y0 - 2; Y > 5; Y--) { const b = c.get(X, Y, Z) & ID_MASK; if (b && !BLOCKS[b].fluid) break; c.set(X, Y, Z, BID.blackstone); }
      }
      for (const [lx, ly, lz, loot, f] of L.chests) { const [X, Z] = this.toWorld(L, lx, lz), Y = L.y0 + ly; if (!c.inside(X, Z)) continue; c.set(X, Y, Z, mkb(BID.chest, this.face(L, f))); r.be.push({ type: 'chest', x: X, y: Y, z: Z, loot, lootSeed: hash32(X, Y, Z, 0x43485354) }); }
      for (const [lx, ly, lz] of L.spawners) { const [X, Z] = this.toWorld(L, lx, lz), Y = L.y0 + ly; if (!c.inside(X, Z)) continue; c.set(X, Y, Z, BID.spawner); r.be.push({ type: 'spawner', x: X, y: Y, z: Z, mob: 'magma_cube', delay: 20 }); }
      for (const [mob, lx, ly, lz] of L.mobs) { const [X, Z] = this.toWorld(L, lx, lz), Y = L.y0 + ly; if (!c.inside(X, Z)) continue; r.be.push({ type: 'spawn_entity', kind: 'bastion_mob', mob, x: X, y: Y, z: Z, ex: X + 0.5, ey: Y, ez: Z + 0.5 }); }
    }
  },
};
(function () {
  const gn = WorldGen.prototype.generateNether;
  WorldGen.prototype.generateNether = function (cx, cz) {
    const r = gn.call(this, cx, cz);
    if (this.structures && !this.flat) try { Bastion.apply(this, cx, cz, r); } catch (e) { console.warn('bastion', e); }
    return r;
  };
})();
