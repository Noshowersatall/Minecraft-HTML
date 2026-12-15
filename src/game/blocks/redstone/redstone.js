// ===== Redstone (simplified Java model: strong/weak power, dust networks, torches, repeaters, lamps, pistons, TNT, doors) =====
// vanilla BlockSetType sounds: buttons, pressure plates, doors, trapdoors and fence gates of each material
function blockSetSound(def, kind, what) {
  const n = def.name; let set = 'wooden';
  if (def.weight) set = 'metal'; else if (/^(stone|polished_blackstone)_/.test(n)) set = 'stone'; else if (/^iron_/.test(n)) set = 'iron'; else if (/copper/.test(n)) set = 'copper';
  else if (/^cherry_/.test(n)) set = 'cherry_wood'; else if (/^bamboo_/.test(n)) set = 'bamboo_wood'; else if (/^(crimson|warped)_/.test(n)) set = 'nether_wood';
  if (kind === 'fence_gate') return 'block.' + (set === 'wooden' ? '' : set + '_') + 'fence_gate.' + what;
  if (kind === 'pressure_plate' && (set === 'iron' || set === 'copper')) set = 'metal';
  return 'block.' + set + '_' + kind + '.' + what;
}
const RS = {
  busy: false,
  doorPowered: new Map(),
  // power that block at (x,y,z) emits toward its neighbour in direction d
  weakFrom(dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const id = v & ID_MASK; if (!id) return 0;
    const def = BLOCKS[id]; const meta = v >>> META_SHIFT;
    if (def.power) return def.power;
    switch (def.redstone) {
      case 'lever': case 'button': return (meta & 8) ? 15 : 0;
      case 'plate': return (meta & 1) ? 15 : 0;
      case 'torch': { if (meta & 8) return 0; const w = meta & 7; const att = w ? w - 1 : 4; return d === att ? 0 : 15; }
      case 'repeater': return ((meta & 16) && d === (meta & 3)) ? 15 : 0;
      case 'comparator': { if (d !== (meta & 3)) return 0; const be = dim.getBE(x, y, z); return be && be.out || 0; }
      case 'observer': return (meta & 8) && d === OPP[meta & 7] ? 15 : 0;
      case 'detector': return (meta & 8) ? 15 : 0;
      case 'wire': {
        const p = meta & 15; if (!p) return 0;
        if (d === 4) return p;
        if (d === 5) return 0;
        return this.wirePointsInto(dim, x, y, z, d) ? p : 0;
      }
    }
    return 0;
  },
  strongFrom(dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const id = v & ID_MASK; if (!id) return 0;
    const def = BLOCKS[id]; const meta = v >>> META_SHIFT;
    switch (def.redstone) {
      case 'lever': case 'button': { if (!(meta & 8)) return 0; const a = meta & 7; const att = a === 4 ? 4 : a === 5 ? 5 : OPP[a]; return d === att ? 15 : 0; }
      case 'plate': return (meta & 1) && d === 4 ? 15 : 0;
      case 'torch': return !(meta & 8) && d === 5 ? 15 : 0;
      case 'repeater': return ((meta & 16) && d === (meta & 3)) ? 15 : 0;
      case 'comparator': { if (d !== (meta & 3)) return 0; const be = dim.getBE(x, y, z); return be && be.out || 0; }
      case 'observer': return (meta & 8) && d === OPP[meta & 7] ? 15 : 0;
      case 'detector': return (meta & 8) && d === 4 ? 15 : 0;
    }
    return 0;
  },
  wirePointsInto(dim, x, y, z, d) {
    const c = wireConnections((dx, dy, dz) => dim.getBlock(x + dx, y + dy, z + dz));
    const cnt = c.reduce((a, b) => a + (b ? 1 : 0), 0);
    if (cnt === 0) return true;
    const ns = c[0] || c[1], ew = c[2] || c[3];
    if (ns && !ew) return d === 0 || d === 1;
    if (ew && !ns) return d === 2 || d === 3;
    return !!c[d];
  },
  isSolid(v) { const d = BLOCKS[v & ID_MASK]; return d.fullCube && d.opaque; },
  strongLevel(dim, x, y, z) {
    let m = 0; for (let d = 0; d < 6; d++) { const s = this.strongFrom(dim, x - DIRS[d][0], y - DIRS[d][1], z - DIRS[d][2], d); if (s > m) m = s; } return m;
  },
  weakLevel(dim, x, y, z) {
    let m = this.strongLevel(dim, x, y, z);
    for (let d = 0; d < 6; d++) {
      const nx = x - DIRS[d][0], ny = y - DIRS[d][1], nz = z - DIRS[d][2];
      if ((dim.getBlock(nx, ny, nz) & ID_MASK) === BID.redstone_wire) { const p = this.weakFrom(dim, nx, ny, nz, d); if (p > m) m = p; }
    }
    return m;
  },
  // power received by a component at x,y,z (excluding direction exclude)
  inputLevel(dim, x, y, z, exclude = -1) {
    let m = 0;
    for (let d = 0; d < 6; d++) {
      if (d === exclude) continue;
      const nx = x + DIRS[d][0], ny = y + DIRS[d][1], nz = z + DIRS[d][2];
      const nv = dim.getBlock(nx, ny, nz);
      let p = this.weakFrom(dim, nx, ny, nz, OPP[d]);
      if (this.isSolid(nv)) p = Math.max(p, this.weakLevel(dim, nx, ny, nz));
      if (p > m) m = p;
    }
    return m;
  },
  update(dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const id = v & ID_MASK; if (!id) return;
    const def = BLOCKS[id]; const meta = v >>> META_SHIFT;
    switch (def.redstone) {
      case 'wire': if (!this.busy) this.recomputeWire(dim, x, y, z); return;
      case 'torch': {
        const w = meta & 7; const att = w ? DIRS[w - 1] : [0, -1, 0];
        const powered = this.weakLevel(dim, x + att[0], y + att[1], z + att[2]) > 0;
        const lit = !(meta & 8);
        if (powered === lit) dim.scheduleTick(x, y, z, 2, 'torch');
        return;
      }
      case 'repeater': {
        const want = this.repeaterInput(dim, x, y, z, meta) > 0;
        if (want !== !!(meta & 16)) dim.scheduleTick(x, y, z, (((meta >> 2) & 3) + 1) * 2, 'repeater');
        return;
      }
      case 'lamp': {
        const p = this.inputLevel(dim, x, y, z) > 0; const lit = !!(meta & 1);
        if (p && !lit) dim.setBlock(x, y, z, mkb(id, 1)); else if (!p && lit) dim.scheduleTick(x, y, z, 4, 'lamp');
        return;
      }
      case 'piston': {
        const f = meta & 7; const want = this.inputLevel(dim, x, y, z, f) > 0;
        if (want !== !!(meta & 8)) dim.scheduleTick(x, y, z, 1, 'piston');
        return;
      }
      case 'comparator': { const be = dim.getBE(x, y, z); if (Comparators.compute(dim, x, y, z, meta) !== (be && be.out || 0)) dim.scheduleTick(x, y, z, 2, 'comparator'); return; }
      case 'dispenser': Dispensers.update(dim, x, y, z, v); return;
    }
    if (def.rail === 'powered' || def.rail === 'activator') { Rails.updatePowered(dim, x, y, z, v); return; }
    if (def.tnt) { if (this.inputLevel(dim, x, y, z) > 0) { dim.setBlock(x, y, z, 0); BlockLogic.game.spawnTNT(dim, x, y, z, 80); } return; }
    if (def.gate) {
      const p = this.inputLevel(dim, x, y, z) > 0;
      const key = dim.id + ':' + x + ',' + y + ',' + z;
      const was = !!this.doorPowered.get(key);
      if (p !== was) { this.doorPowered.set(key, p); if (!!(meta & 4) !== p) { dim.setBlock(x, y, z, mkb(def.id, p ? (meta | 4) : (meta & ~4)), 1); BlockLogic.game.sound.at(blockSetSound(def, 'fence_gate', p ? 'open' : 'close'), x, y, z, 1, Math.random() * 0.1 + 0.9); } }
      return;
    }
    if (def.door || def.trapdoor) {
      let p = this.inputLevel(dim, x, y, z) > 0;
      if (def.door) { const oy = (meta & 8) ? y - 1 : y + 1; p = p || this.inputLevel(dim, x, oy, z) > 0; }
      const key = dim.id + ':' + x + ',' + ((def.door && (meta & 8)) ? y - 1 : y) + ',' + z;
      const was = !!this.doorPowered.get(key);
      if (p !== was) {
        this.doorPowered.set(key, p);
        const open = !!(meta & 4);
        if (open !== p) setDoorOpen(dim, x, y, z, p);
      }
    }
  },
  repeaterInput(dim, x, y, z, meta) {
    const f = meta & 3; const b = OPP[f];
    const nx = x + DIRS[b][0], nz = z + DIRS[b][2];
    const nv = dim.getBlock(nx, y, nz);
    let p = this.weakFrom(dim, nx, y, nz, f);
    if (this.isSolid(nv)) p = Math.max(p, this.weakLevel(dim, nx, y, nz));
    return p;
  },
  scheduled(dim, x, y, z, kind, v, def) {
    const id = v & ID_MASK; const meta = v >>> META_SHIFT;
    switch (kind) {
      case 'torch': if (def.redstone === 'torch') {
        const w = meta & 7; const att = w ? DIRS[w - 1] : [0, -1, 0];
        const powered = this.weakLevel(dim, x + att[0], y + att[1], z + att[2]) > 0;
        dim.setBlock(x, y, z, mkb(id, (meta & 7) | (powered ? 8 : 0)));
      } break;
      case 'repeater': if (def.redstone === 'repeater') {
        const want = this.repeaterInput(dim, x, y, z, meta) > 0;
        if (want !== !!(meta & 16)) dim.setBlock(x, y, z, mkb(id, (meta & 15) | (want ? 16 : 0)));
      } break;
      case 'lamp': if (def.redstone === 'lamp' && this.inputLevel(dim, x, y, z) === 0) dim.setBlock(x, y, z, mkb(id, 0)); break;
      case 'button': if (def.redstone === 'button' && (meta & 8)) { dim.setBlock(x, y, z, mkb(id, meta & 7)); BlockLogic.game.sound.at(blockSetSound(def, 'button', 'click_off'), x, y, z); } break;
      case 'plate': if (def.redstone === 'plate' && (meta & 1)) {
        if (BlockLogic.game.entitiesInBox(dim, x, y, z, x + 1, y + 0.25, z + 1).filter(e => def.plateAll || e.type !== 'item').length === 0) { dim.setBlock(x, y, z, mkb(id, 0)); BlockLogic.game.sound.at(blockSetSound(def, 'pressure_plate', 'click_off'), x, y, z); }
        else dim.scheduleTick(x, y, z, 20, 'plate');
      } break;
      case 'comparator': if (def.redstone === 'comparator') Comparators.scheduled(dim, x, y, z, v); break;
      case 'observer': if (def.redstone === 'observer') Observers.scheduled(dim, x, y, z, v); break;
      case 'dispense': if (def.dispenser) Dispensers.dispense(BlockLogic.game, dim, x, y, z); break;
      case 'detector': if (def.rail === 'detector') Rails.detectorCheck(BlockLogic.game, dim, x, y, z, v); break;
      case 'piston': if (def.redstone === 'piston') {
        const f = meta & 7; const want = this.inputLevel(dim, x, y, z, f) > 0;
        if (want && !(meta & 8)) this.pistonExtend(dim, x, y, z, v, def);
        else if (!want && (meta & 8)) this.pistonRetract(dim, x, y, z, v, def);
      } break;
    }
  },
  recomputeWire(dim, x, y, z) {
    // gather network
    const net = new Map(); const order = [];
    const q = [[x, y, z]];
    while (q.length && net.size < 2000) {
      const [cx, cy, cz] = q.pop(); const k = cx + ',' + cy + ',' + cz;
      if (net.has(k)) continue;
      if ((dim.getBlock(cx, cy, cz) & ID_MASK) !== BID.redstone_wire) continue;
      net.set(k, { x: cx, y: cy, z: cz, src: 0, p: 0 }); order.push(k);
      for (const [nx, ny, nz] of this.wireNeighbors(dim, cx, cy, cz)) q.push([nx, ny, nz]);
    }
    // source power per cell
    for (const k of order) {
      const c = net.get(k); let s = 0;
      for (let d = 0; d < 6; d++) {
        const nx = c.x + DIRS[d][0], ny = c.y + DIRS[d][1], nz = c.z + DIRS[d][2];
        const nv = dim.getBlock(nx, ny, nz); const nid = nv & ID_MASK;
        if (nid === BID.redstone_wire) continue;
        let p = this.weakFrom(dim, nx, ny, nz, OPP[d]);
        if (this.isSolid(nv)) p = Math.max(p, this.strongLevel(dim, nx, ny, nz));
        if (p > s) s = p;
      }
      c.src = s; c.p = s;
    }
    // propagate (max - 1 per step)
    const sorted = order.slice().sort((a, b) => net.get(b).p - net.get(a).p);
    const queue = sorted.filter(k => net.get(k).p > 0);
    let guard = 0;
    while (queue.length && guard++ < 100000) {
      const k = queue.shift(); const c = net.get(k);
      for (const [nx, ny, nz] of this.wireNeighbors(dim, c.x, c.y, c.z)) {
        const n = net.get(nx + ',' + ny + ',' + nz); if (!n) continue;
        if (n.p < c.p - 1) { n.p = c.p - 1; queue.push(nx + ',' + ny + ',' + nz); }
      }
    }
    // apply
    this.busy = true;
    const changed = [];
    for (const k of order) {
      const c = net.get(k); const v = dim.getBlock(c.x, c.y, c.z);
      if (((v >>> META_SHIFT) & 15) !== c.p) { dim.setBlock(c.x, c.y, c.z, mkb(BID.redstone_wire, c.p), 1); changed.push(c); }
    }
    this.busy = false;
    // notify components around changed wires
    const seen = new Set();
    for (const c of changed) {
      for (let d = 0; d < 6; d++) {
        const nx = c.x + DIRS[d][0], ny = c.y + DIRS[d][1], nz = c.z + DIRS[d][2];
        const k = nx + ',' + ny + ',' + nz; if (seen.has(k)) continue; seen.add(k);
        const nv = dim.getBlock(nx, ny, nz);
        if ((nv & ID_MASK) === BID.redstone_wire) continue;
        this.update(dim, nx, ny, nz);
        if (this.isSolid(nv)) for (let e = 0; e < 6; e++) { const mx = nx + DIRS[e][0], my = ny + DIRS[e][1], mz = nz + DIRS[e][2]; const k2 = mx + ',' + my + ',' + mz; if (seen.has(k2)) continue; seen.add(k2); if ((dim.getBlock(mx, my, mz) & ID_MASK) !== BID.redstone_wire) this.update(dim, mx, my, mz); }
      }
    }
  },
  wireNeighbors(dim, x, y, z) {
    const out = [];
    const aboveSolid = this.isSolid(dim.getBlock(x, y + 1, z));
    for (let d = 0; d < 4; d++) {
      const nx = x + DIRS[d][0], nz = z + DIRS[d][2];
      const side = dim.getBlock(nx, y, nz);
      if ((side & ID_MASK) === BID.redstone_wire) out.push([nx, y, nz]);
      if (!aboveSolid && (dim.getBlock(nx, y + 1, nz) & ID_MASK) === BID.redstone_wire) out.push([nx, y + 1, nz]);
      if (!this.isSolid(side) && (dim.getBlock(nx, y - 1, nz) & ID_MASK) === BID.redstone_wire) out.push([nx, y - 1, nz]);
    }
    return out;
  },
  movable(v) {
    const id = v & ID_MASK; const d = BLOCKS[id];
    if (!id) return 'empty';
    if (d.fluid || d.replaceable) return 'destroy';
    if (id === BID.comparator) return 'destroy';
    if (id === BID.obsidian || id === BID.bedrock || d.blockEntity || d.pistonHead || id === BID.nether_portal || d.hardness < 0) return 'block';
    if (d.piston && ((v >>> META_SHIFT) & 8)) return 'block';
    if (d.plant || d.crop || d.model === 'torch' || id === BID.redstone_wire || d.redstone === 'button' || id === BID.lever || id === BID.ladder || d.door || d.bed || d.redstone === 'plate' || d.carpet || d.lantern || d.fire || id === BID.repeater || d.web || d.snowLayer) return 'destroy';
    return 'push';
  },
  pistonExtend(dim, x, y, z, v, def) {
    const f = (v >>> META_SHIFT) & 7; const dn = DIRS[f];
    const chain = [];
    let cx = x + dn[0], cy = y + dn[1], cz = z + dn[2];
    for (let i = 0; i <= 12; i++) {
      const bv = dim.getBlock(cx, cy, cz); const m = this.movable(bv);
      if (cy < WORLD_MIN_Y || cy > WORLD_MAX_Y) return;
      if (m === 'empty' || m === 'destroy') { if (m === 'destroy' && bv) { const drops = getBlockDrops(bv, null, false); dim.setBlock(cx, cy, cz, 0, 1); if (!BLOCKS[bv & ID_MASK].fluid) for (const s of drops) BlockLogic.game.spawnItem(dim, cx + 0.5, cy + 0.5, cz + 0.5, s); } break; }
      if (m === 'block') return;
      if (i === 12) return;
      chain.push([cx, cy, cz, bv]);
      cx += dn[0]; cy += dn[1]; cz += dn[2];
    }
    for (let i = chain.length - 1; i >= 0; i--) { const [bx, by, bz, bv] = chain[i]; dim.setBlock(bx + dn[0], by + dn[1], bz + dn[2], bv); }
    dim.setBlock(x, y, z, mkb(def.id, f | 8), 1);
    dim.setBlock(x + dn[0], y + dn[1], z + dn[2], mkb(BID.piston_head, f | (def.piston === 'sticky' ? 8 : 0)));
    BlockLogic.game.pushEntities(dim, x + dn[0], y + dn[1], z + dn[2], dn, chain);
    BlockLogic.game.sound.at('block.piston.extend', x, y, z, 0.5, Math.random() * 0.25 + 0.6);
  },
  pistonRetract(dim, x, y, z, v, def) {
    const f = (v >>> META_SHIFT) & 7; const dn = DIRS[f];
    const hx = x + dn[0], hy = y + dn[1], hz = z + dn[2];
    if ((dim.getBlock(hx, hy, hz) & ID_MASK) === BID.piston_head) dim.setBlock(hx, hy, hz, 0, 1);
    dim.setBlock(x, y, z, mkb(def.id, f), 1);
    if (def.piston === 'sticky') {
      const px = hx + dn[0], py = hy + dn[1], pz = hz + dn[2];
      const bv = dim.getBlock(px, py, pz);
      if (this.movable(bv) === 'push') { dim.setBlock(px, py, pz, 0); dim.setBlock(hx, hy, hz, bv); }
    }
    BlockLogic.changed(dim, hx, hy, hz, 0, 0); BlockLogic.changed(dim, x, y, z, 0, 0);
    BlockLogic.game.sound.at('block.piston.contract', x, y, z, 0.5, Math.random() * 0.15 + 0.6);
  },
};
function setDoorOpen(dim, x, y, z, open) {
  const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK]; const meta = v >>> META_SHIFT;
  if (def.door) {
    const by = (meta & 8) ? y - 1 : y;
    for (const yy of [by, by + 1]) { const w = dim.getBlock(x, yy, z); if ((w & ID_MASK) !== def.id) continue; const m = w >>> META_SHIFT; dim.setBlock(x, yy, z, mkb(def.id, open ? (m | 4) : (m & ~4)), 1); }
  } else if (def.trapdoor) dim.setBlock(x, y, z, mkb(def.id, open ? (meta | 4) : (meta & ~4)), 1);
  BlockLogic.game.sound.at(blockSetSound(def.ironDoor && !/^iron_/.test(def.name) ? Object.assign({}, def, { name: 'iron_' + def.name }) : def, def.trapdoor ? 'trapdoor' : 'door', open ? 'open' : 'close'), x, y, z, 1, Math.random() * 0.1 + 0.9);
}
