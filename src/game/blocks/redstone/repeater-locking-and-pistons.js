// ===== Repeater locking and pistons =====
// A repeater locks when a powered repeater or comparator points into its side. Pistons: quasi-connectivity (they also read
// the power around the block above them) and the vanilla PistonStructureResolver: slime (and honey) blocks drag their
// neighbours along, at most 12 blocks move, glazed terracotta does not stick, some blocks break, moving slime launches
// entities.
(function () {
  const G = () => BlockLogic.game || Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const notify = (dim, x, y, z) => { const v = dim.getBlock(x, y, z); BlockLogic.changed(dim, x, y, z, v, v); };
  // repeater locking: a powered repeater or comparator pointing into its side
  const locked = (dim, x, y, z, meta) => {
    const f = meta & 3;
    for (const sd of f < 2 ? [2, 3] : [0, 1]) {
      const sx = x + DIRS[sd][0], sz = z + DIRS[sd][2]; const nv = dim.getBlock(sx, y, sz); const nid = nv & ID_MASK; const nm = M(nv);
      if (nid === BID.repeater && (nm & 3) === OPP[sd] && (nm & 16)) return true;
      if (nid === BID.comparator && (nm & 3) === OPP[sd]) { const b = dim.getBE(sx, y, sz); if (b && b.out > 0) return true; }
    }
    return false;
  };
  window.repeaterLocked = locked;
  // pistons: quasi-connectivity (a piston also reads the power around the block above it)
  const pistonPowered = (dim, x, y, z, f) => RS.inputLevel(dim, x, y, z, f) > 0 || RS.inputLevel(dim, x, y + 1, z, 4) > 0;
  const up = RS.update;
  RS.update = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const id = v & ID_MASK; if (!id) return; const def = BLOCKS[id]; const meta = M(v);
    if (def.redstone === 'repeater' && locked(dim, x, y, z, meta)) return;
    if (def.redstone === 'piston') { const f = meta & 7; if (pistonPowered(dim, x, y, z, f) !== !!(meta & 8)) dim.scheduleTick(x, y, z, 1, 'piston'); return; }
    return up.apply(this, arguments);
  };
  const sch = RS.scheduled;
  RS.scheduled = function (dim, x, y, z, kind, v, def) {
    const meta = M(v);
    if (kind === 'repeater' && def.redstone === 'repeater' && locked(dim, x, y, z, meta)) return;
    if (kind === 'piston' && def.redstone === 'piston') { const f = meta & 7; const want = pistonPowered(dim, x, y, z, f); if (want && !(meta & 8)) this.pistonExtend(dim, x, y, z, v, def); else if (!want && (meta & 8)) this.pistonRetract(dim, x, y, z, v, def); return; }
    return sch.apply(this, arguments);
  };
  // =============== pistons: PistonStructureResolver (slime blocks, 12 block limit) ===============
  const SLIME = BID.slime_block, HONEY = BID.honey_block;
  const sticky = (id) => id === SLIME || (HONEY !== undefined && id === HONEY);
  const stick = (a, b) => { const x = a & ID_MASK, y = b & ID_MASK; if ((x === SLIME && y === HONEY) || (x === HONEY && y === SLIME)) return false; return sticky(x) || sticky(y); };
  const GLAZED = new Uint8Array(1024); for (const b of BLOCKS) if (/glazed_terracotta$/.test(b.name)) GLAZED[b.id] = 1;
  const EXTRA_DESTROY = new Uint8Array(1024); for (const b of BLOCKS) if (/^(pumpkin|carved_pumpkin|jack_o_lantern|melon|dragon_egg|cake|flower_pot)$/.test(b.name) || /^potted_/.test(b.name) || /_head$|_skull$/.test(b.name) || b.shulkerBox !== undefined || b.cocoa) EXTRA_DESTROY[b.id] = 1;
  const reaction = (v) => { // 'air' | 'normal' | 'destroy' | 'block' | 'pushonly'
    const id = v & ID_MASK; if (!id) return 'air'; const d = BLOCKS[id];
    if (EXTRA_DESTROY[id]) return 'destroy';
    const m = RS.movable(v); if (m === 'empty') return 'air'; if (m === 'destroy') return 'destroy'; if (m === 'block' || d.immovable) return 'block';
    if (id === BID.crying_obsidian || id === BID.respawn_anchor || id === BID.reinforced_deepslate) return 'block';
    if (GLAZED[id]) return 'pushonly';
    return 'normal';
  };
  const pushable = (v, y, motion, allowDestroy, facing) => {
    if (y < WORLD_MIN_Y || y > WORLD_MAX_Y) return false;
    const r = reaction(v); if (r === 'air') return true;
    if (motion === 4 && y === WORLD_MIN_Y) return false; if (motion === 5 && y === WORLD_MAX_Y) return false;
    if (r === 'block') return false; if (r === 'destroy') return allowDestroy; if (r === 'pushonly') return motion === facing;
    return true;
  };
  const Pistons = window.PistonResolver = {
    resolve(dim, px, py, pz, facing, extending) {
      const pd = extending ? facing : OPP[facing]; const D = DIRS[pd], F = DIRS[facing];
      const start = extending ? [px + F[0], py + F[1], pz + F[2]] : [px + 2 * F[0], py + 2 * F[1], pz + 2 * F[2]];
      const toPush = [], toDestroy = []; const key = (p) => p[0] + ',' + p[1] + ',' + p[2]; const has = (p) => toPush.findIndex(q => q[0] === p[0] && q[1] === p[1] && q[2] === p[2]);
      const at = (p) => dim.getBlock(p[0], p[1], p[2]); const rel = (p, d, n) => [p[0] + DIRS[d][0] * n, p[1] + DIRS[d][1] * n, p[2] + DIRS[d][2] * n];
      const isPiston = (p) => p[0] === px && p[1] === py && p[2] === pz;
      const branch = (p) => {
        const s = at(p);
        for (let d = 0; d < 6; d++) { if ((d >> 1) === (pd >> 1)) continue; const q = rel(p, d, 1); if (stick(at(q), s) && !line(q, d)) return false; }
        return true;
      };
      const line = (origin, dir) => {
        let s = at(origin);
        if (!(s & ID_MASK)) return true;
        if (!pushable(s, origin[1], pd, false, dir)) return true;
        if (isPiston(origin)) return true;
        if (has(origin) >= 0) return true;
        let i = 1; if (i + toPush.length > 12) return false;
        while (sticky(s & ID_MASK)) {
          const q = rel(origin, OPP[pd], i); const prev = s; s = at(q);
          if (!(s & ID_MASK) || !stick(prev, s) || !pushable(s, q[1], pd, false, OPP[pd]) || isPiston(q)) break;
          if (++i + toPush.length > 12) return false;
        }
        let l = 0; for (let i1 = i - 1; i1 >= 0; i1--) { toPush.push(rel(origin, OPP[pd], i1)); l++; }
        let j1 = 1;
        for (;;) {
          const p1 = rel(origin, pd, j1); const j = has(p1);
          if (j > -1) {
            const a = toPush.slice(0, j), b = toPush.slice(toPush.length - l), c = toPush.slice(j, toPush.length - l); toPush.length = 0; toPush.push(...a, ...b, ...c);
            for (let k = 0; k <= j + l; k++) { const p2 = toPush[k]; if (sticky(at(p2) & ID_MASK) && !branch(p2)) return false; }
            return true;
          }
          s = at(p1);
          if (!(s & ID_MASK)) return true;
          if (!pushable(s, p1[1], pd, true, pd) || isPiston(p1)) return false;
          if (reaction(s) === 'destroy') { toDestroy.push(p1); return true; }
          if (toPush.length >= 12) return false;
          toPush.push(p1); l++; j1++;
        }
      };
      const s0 = at(start);
      if (!pushable(s0, start[1], pd, false, facing)) { if (extending && reaction(s0) === 'destroy') { toDestroy.push(start); return { toPush, toDestroy, pd }; } return null; }
      if (!line(start, pd)) return null;
      for (let i = 0; i < toPush.length; i++) { const p = toPush[i]; if (sticky(at(p) & ID_MASK) && !branch(p)) return null; }
      return { toPush, toDestroy, pd };
    },
    move(dim, px, py, pz, facing, extending, def) {
      const g = G(); const F = DIRS[facing];
      const head = [px + F[0], py + F[1], pz + F[2]];
      const headWas = dim.getBlock(head[0], head[1], head[2]);
      if (!extending && (headWas & ID_MASK) === BID.piston_head) dim.setBlock(head[0], head[1], head[2], 0, 1);
      const res = this.resolve(dim, px, py, pz, facing, extending); if (!res) return false;
      const D = DIRS[res.pd];
      for (let i = res.toDestroy.length - 1; i >= 0; i--) { const p = res.toDestroy[i]; const bv = dim.getBlock(p[0], p[1], p[2]); const drops = BLOCKS[bv & ID_MASK].fluid ? [] : getBlockDrops(bv, null, false); dim.setBlock(p[0], p[1], p[2], 0); for (const s of drops) g.spawnItem(dim, p[0] + 0.5, p[1] + 0.5, p[2] + 0.5, s); }
      const moved = res.toPush.map(p => [p[0], p[1], p[2], dim.getBlock(p[0], p[1], p[2])]);
      const before = new Map(); const snap = (x, y, z) => { const k = x + ',' + y + ',' + z; if (!before.has(k)) before.set(k, dim.getBlock(x, y, z)); };
      for (const m of moved) { snap(m[0], m[1], m[2]); snap(m[0] + D[0], m[1] + D[1], m[2] + D[2]); } { const k = head[0] + ',' + head[1] + ',' + head[2]; if (!before.has(k)) before.set(k, headWas); }
      const dest = new Set(moved.map(m => (m[0] + D[0]) + ',' + (m[1] + D[1]) + ',' + (m[2] + D[2])));
      for (const m of moved) dim.setBlock(m[0], m[1], m[2], 0, 1);
      for (let i = moved.length - 1; i >= 0; i--) { const m = moved[i]; dim.setBlock(m[0] + D[0], m[1] + D[1], m[2] + D[2], m[3], 1); }
      if (extending) dim.setBlock(head[0], head[1], head[2], mkb(BID.piston_head, facing | (def.piston === 'sticky' ? 8 : 0)), 1);
      // block updates where blocks left and where they arrived
      const touched = []; for (const m of moved) { touched.push([m[0], m[1], m[2]]); touched.push([m[0] + D[0], m[1] + D[1], m[2] + D[2]]); } touched.push(head);
      const seenT = new Set(); for (const t of touched) { const k = t[0] + ',' + t[1] + ',' + t[2]; if (seenT.has(k)) continue; seenT.add(k); const nv = dim.getBlock(t[0], t[1], t[2]); const ov = before.has(k) ? before.get(k) : nv; if (ov !== nv) BlockLogic.changed(dim, t[0], t[1], t[2], ov, nv); }
      // entities in the way are pushed; moving slime launches them along the push axis
      const boxes = moved.map(m => [m[0] + D[0], m[1] + D[1], m[2] + D[2], m[3]]); if (extending) boxes.push([head[0], head[1], head[2], 0]);
      for (const b of boxes) {
        const slime = (b[3] & ID_MASK) === SLIME; const bb = [b[0] - (D[0] < 0 ? 0.01 : 0), b[1] - 0.01, b[2] - (D[2] < 0 ? 0.01 : 0), b[0] + 1 + (D[0] > 0 ? 0.01 : 0), b[1] + 1 + (D[1] > 0 ? 0.5 : 0.01), b[2] + 1 + (D[2] > 0 ? 0.01 : 0)];
        for (const e of g.entitiesInBox(dim, ...bb)) {
          if (e._pushed === g.world.tickCount) continue; e._pushed = g.world.tickCount;
          e.x += D[0] * 0.6; e.y += Math.max(0, D[1]) * 0.6; e.z += D[2] * 0.6;
          if (slime) { if (D[0]) e.vx = D[0]; if (D[1]) e.vy = D[1]; if (D[2]) e.vz = D[2]; }
        }
      }
      return true;
    },
  };
  RS.pistonExtend = function (dim, x, y, z, v, def) {
    const f = M(v) & 7;
    if (!Pistons.move(dim, x, y, z, f, true, def)) return;
    dim.setBlock(x, y, z, mkb(def.id, f | 8), 1); notify(dim, x, y, z);
    G().sound.at('block.piston.extend', x + 0.5, y + 0.5, z + 0.5, 0.5, Math.random() * 0.25 + 0.6);
    Vibes.emit(G(), dim, x + 0.5, y + 0.5, z + 0.5, 10, false);
  };
  RS.pistonRetract = function (dim, x, y, z, v, def) {
    const f = M(v) & 7; const dn = DIRS[f]; const hx = x + dn[0], hy = y + dn[1], hz = z + dn[2];
    dim.setBlock(x, y, z, mkb(def.id, f), 1);
    let pulled = false;
    if (def.piston === 'sticky') {
      const fv = dim.getBlock(hx + dn[0], hy + dn[1], hz + dn[2]);
      if ((fv & ID_MASK) && reaction(fv) === 'normal' && pushable(fv, hy + dn[1], OPP[f], false, f)) pulled = Pistons.move(dim, x, y, z, f, false, def);
    }
    if (!pulled && (dim.getBlock(hx, hy, hz) & ID_MASK) === BID.piston_head) dim.setBlock(hx, hy, hz, 0, 1);
    if (!pulled) BlockLogic.changed(dim, hx, hy, hz, mkb(BID.piston_head, f), dim.getBlock(hx, hy, hz)); notify(dim, x, y, z);
    G().sound.at('block.piston.contract', x + 0.5, y + 0.5, z + 0.5, 0.5, Math.random() * 0.15 + 0.6);
    Vibes.emit(G(), dim, x + 0.5, y + 0.5, z + 0.5, 9, false);
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = M(v); const n = def.name;
    if (def.id === BID.repeater && get) { const r = vs.apply(this, arguments); if (r && r.props) { const L = locked({ getBlock: (x, y, z) => get(x, y, z), getBE: () => null }, 0, 0, 0, m); r.props.locked = !!L; } return r; }
    return vs.apply(this, arguments);
  };
  VDYNAMIC[BID.repeater] = 1;
})();
