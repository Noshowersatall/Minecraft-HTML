// ===== Round 2c: containers (hopper, dropper, dispenser), comparator, observer =====
const CONTAINER_SLOTS = { chest: 27, furnace: 3, hopper: 5, dropper: 9, dispenser: 9 };
function containerAt(dim, x, y, z) {
  const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
  const type = def.blockEntity; const n = CONTAINER_SLOTS[type]; if (!n) return null;
  let be = dim.getBE(x, y, z);
  if (!be) { be = { type, x, y, z, items: new Array(n).fill(null) }; if (type === 'furnace') Object.assign(be, { burn: 0, burnTotal: 0, cook: 0 }); dim.setBE(x, y, z, be); }
  if (!be.items) be.items = new Array(n).fill(null);
  return be;
}
function markBE(dim, be) { const c = dim.chunk(be.x >> 4, be.z >> 4); if (c) c.modified = true; }
// slots a hopper may insert into, given the direction the items travel (dir = DIRS index from source to target)
function insertSlots(be, dir, id) {
  if (be.type === 'furnace') { if (dir === 4) return [0]; return FUEL[id] ? [1] : []; }
  return [...Array(be.items.length).keys()];
}
function extractSlots(be) { return be.type === 'furnace' ? [2, 1].filter(i => i === 2 || (be.items[1] && be.items[1].id === 'bucket')) : [...Array(be.items.length).keys()]; }
// insert up to n items of stack s into be; returns number inserted
function insertInto(be, s, n, dir) {
  let left = n;
  const slots = insertSlots(be, dir, s.id); const max = itemMaxStack(s.id);
  for (const i of slots) { const t = be.items[i]; if (t && sameItem(t, s) && t.count < max) { const k = Math.min(max - t.count, left); t.count += k; left -= k; if (!left) break; } }
  if (left) for (const i of slots) { if (!be.items[i]) { const k = Math.min(max, left); be.items[i] = Object.assign({}, s, { count: k }); left -= k; if (!left) break; } }
  return n - left;
}
function containerSignal(be) {
  if (!be || !be.items) return 0; let f = 0, any = false;
  for (const s of be.items) if (s && s.count > 0) { any = true; f += s.count / itemMaxStack(s.id); }
  if (!any) return 0; f /= be.items.length;
  return Math.floor(f * 14) + 1;
}

// ---- hopper (vanilla HopperBlockEntity: 8 tick cooldown, push one item then pull one item) ----
const Hoppers = {
  tick(game, dim, be) {
    if (be.cooldown > 0) be.cooldown--;
    if (be.cooldown > 0) return;
    const v = dim.getBlock(be.x, be.y, be.z); if ((v & ID_MASK) !== BID.hopper) return;
    const meta = v >>> META_SHIFT; if (meta & 8) return; // locked by redstone
    if (!be.items) be.items = new Array(5).fill(null);
    let moved = false;
    if (be.items.some(Boolean)) moved = this.push(dim, be, meta & 7);
    if (be.items.some(s => !s || s.count < itemMaxStack(s.id))) moved = this.pull(game, dim, be) || moved;
    if (moved) { be.cooldown = 8; markBE(dim, be); }
  },
  push(dim, be, f) {
    const d = f === 4 ? 4 : f; const tx = be.x + DIRS[d][0], ty = be.y + DIRS[d][1], tz = be.z + DIRS[d][2];
    const target = containerAt(dim, tx, ty, tz); if (!target) return false;
    for (let i = 0; i < be.items.length; i++) {
      const s = be.items[i]; if (!s) continue;
      const wasEmpty = target.type === 'hopper' && !target.items.some(Boolean);
      if (insertInto(target, s, 1, d) === 1) {
        s.count--; if (s.count <= 0) be.items[i] = null;
        if (wasEmpty) target.cooldown = 8;
        markBE(dim, target); return true;
      }
    }
    return false;
  },
  pull(game, dim, be) {
    const src = containerAt(dim, be.x, be.y + 1, be.z);
    if (src) {
      for (const i of extractSlots(src)) {
        const s = src.items[i]; if (!s) continue;
        if (insertInto(be, s, 1, 4) === 1) { s.count--; if (s.count <= 0) src.items[i] = null; markBE(dim, src); return true; }
      }
      return false;
    }
    if (B_FULL[dim.getBlock(be.x, be.y + 1, be.z) & ID_MASK]) return false;
    // pick up item entities resting in or above the bowl
    for (const e of game.entities) {
      if (e.type !== 'item' || e.removed || e.dim !== dim.id) continue;
      if (e.x < be.x || e.x > be.x + 1 || e.z < be.z || e.z > be.z + 1 || e.y < be.y + 10 / 16 - 0.01 || e.y > be.y + 2) continue;
      const k = insertInto(be, e.stack, e.stack.count, 4);
      if (k > 0) { e.stack.count -= k; if (e.stack.count <= 0) e.removed = true; return true; }
    }
    return false;
  },
  updateLock(dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const meta = v >>> META_SHIFT;
    const powered = RS.inputLevel(dim, x, y, z) > 0;
    if (powered !== !!(meta & 8)) dim.setBlock(x, y, z, mkb(BID.hopper, (meta & 7) | (powered ? 8 : 0)), 1);
  },
};

// ---- dropper & dispenser ----
const Dispensers = {
  update(dim, x, y, z, v) {
    const meta = v >>> META_SHIFT;
    // vanilla quasi-connectivity: also powered if the block above would be powered
    const powered = RS.inputLevel(dim, x, y, z) > 0 || RS.inputLevel(dim, x, y + 1, z) > 0;
    const triggered = !!(meta & 8);
    if (powered && !triggered) { dim.scheduleTick(x, y, z, 4, 'dispense'); dim.setBlock(x, y, z, mkb(v & ID_MASK, meta | 8), 1); }
    else if (!powered && triggered) dim.setBlock(x, y, z, mkb(v & ID_MASK, meta & ~8), 1);
  },
  frontPos(x, y, z, f) { return [x + 0.5 + 0.7 * DIRS[f][0], y + 0.5 + 0.7 * DIRS[f][1], z + 0.5 + 0.7 * DIRS[f][2]]; },
  spawnItem(game, dim, stack, f, pos, speed = 6) {
    const tri = (b) => b * (Math.random() - Math.random());
    const y = pos[1] - (f >= 4 ? 0.125 : 0.15625);
    const e = new ItemEntity(game, dim.id, pos[0], y - 0.125, pos[2], stack);
    const g = Math.random() * 0.1 + 0.2;
    e.vx = DIRS[f][0] * g + tri(0.0172275 * speed); e.vy = 0.2 + tri(0.0172275 * speed); e.vz = DIRS[f][2] * g + tri(0.0172275 * speed);
    e.pickupDelay = 10; game.addEntity(e);
  },
  dispense(game, dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK]; if (!def.dispenser) return;
    const f = (v >>> META_SHIFT) & 7; const be = containerAt(dim, x, y, z);
    let slot = -1, n = 0; for (let i = 0; i < be.items.length; i++) if (be.items[i] && Math.floor(Math.random() * ++n) === 0) slot = i;
    if (slot < 0) { game.sound.at('block.dispenser.fail', x, y, z, 1, 1.2); return; } // levelEvent 1001
    const s = be.items[slot]; const it = ITEMS[s.id];
    const fx = x + DIRS[f][0], fy = y + DIRS[f][1], fz = z + DIRS[f][2];
    const take = () => { s.count--; if (s.count <= 0) be.items[slot] = null; markBE(dim, be); };
    const pos = this.frontPos(x, y, z, f);
    let ok = true, sound = 'click';
    if (def.dispenser === 'dropper') {
      const target = containerAt(dim, fx, fy, fz);
      if (target) { if (insertInto(target, s, 1, f) === 1) { take(); markBE(dim, target); } else ok = false; }
      else { this.spawnItem(game, dim, Object.assign({}, s, { count: 1 }), f, pos); take(); }
    } else ok = this.behave(game, dim, be, slot, s, it, f, fx, fy, fz, pos, take);
    if (ok === 'drop') { this.spawnItem(game, dim, Object.assign({}, s, { count: 1 }), f, pos); take(); ok = true; }
    // levelEvents 1000 (dispense), 1001 (fail), 1002 (launch a projectile)
    if (this._launched && ok) game.sound.at('block.dispenser.launch', x, y, z, 1, 1.2); else game.sound.at(ok ? 'block.dispenser.dispense' : 'block.dispenser.fail', x, y, z, 1, ok ? 1 : 1.2); this._launched = false;
    if (ok) game.particles.colored(dim.id, pos[0], pos[1], pos[2], 0x9a9a9a, 5, 0.3, 0.03, 12);
  },
  // dispenser item behaviours (subset of vanilla DispenseItemBehavior registry); returns true, false (failed) or 'drop'
  behave(game, dim, be, slot, s, it, f, fx, fy, fz, pos, take) {
    const front = dim.getBlock(fx, fy, fz); const fdef = BLOCKS[front & ID_MASK];
    const shootProj = (proj) => { const l = Math.hypot(DIRS[f][0], DIRS[f][1] + 0.1, DIRS[f][2]); const g = () => (Math.random() - Math.random()) * 0.0075 * 6 * 1.4; proj.vx = (DIRS[f][0] / l + g()) * 1.1; proj.vy = ((DIRS[f][1] + 0.1) / l + g()) * 1.1; proj.vz = (DIRS[f][2] / l + g()) * 1.1; game.addEntity(proj); take(); };
    if (s.id === 'arrow') { const a = new Arrow(game, dim.id, pos[0], pos[1], pos[2], 0, 0, 0, null, 2); a.pickup = true; shootProj(a); this._launched = true; return true; }
    if (s.id === 'snowball' || s.id === 'egg') { shootProj(new Thrown(game, dim.id, pos[0], pos[1], pos[2], s.id, null)); this._launched = true; return true; }
    if (s.id === 'water_bucket' || s.id === 'lava_bucket') {
      if (!(front & ID_MASK) || fdef.replaceable && !fdef.fluid) { dim.setBlock(fx, fy, fz, mkb(s.id === 'water_bucket' ? BID.water : BID.lava, 0)); be.items[slot] = makeStack('bucket', 1); markBE(dim, be); game.sound.at(s.id === 'lava_bucket' ? 'item.bucket.empty_lava' : 'item.bucket.empty', fx, fy, fz); return true; }
      return 'drop';
    }
    if (s.id === 'bucket') {
      if (fdef.fluid && (front >>> META_SHIFT) === 0) {
        const filled = makeStack(fdef.fluid === 'water' ? 'water_bucket' : 'lava_bucket', 1); dim.setBlock(fx, fy, fz, 0);
        if (s.count === 1) be.items[slot] = filled; else { take(); if (insertInto(be, filled, 1, -1) !== 1) this.spawnItem(game, dim, filled, f, pos); }
        markBE(dim, be); return true;
      }
      return 'drop';
    }
    if (s.id === 'flint_and_steel') {
      let ok = false;
      if (fdef.tnt) { dim.setBlock(fx, fy, fz, 0); game.spawnTNT(dim, fx, fy, fz, 80); ok = true; }
      else if (!(front & ID_MASK) && (BlockLogic.supportSolid(dim, fx, fy - 1, fz, 5) || BlockLogic.fireValidLocation(dim, fx, fy, fz))) { BlockLogic.setFire(dim, fx, fy, fz, 0); ok = true; }
      if (ok) { s.damage = (s.damage || 0) + 1; if (s.damage >= it.durability) be.items[slot] = null; markBE(dim, be); }
      return ok;
    }
    if (s.id === 'tnt') { if (front & ID_MASK && !fdef.replaceable) return false; game.spawnTNT(dim, fx, fy, fz, 80); take(); return true; }
    if (it.spawnEgg) { const m = new Mob(game, dim.id, fx + 0.5, fy, fz + 0.5, it.spawnEgg); m.yaw = Math.random() * Math.PI * 2; game.addEntity(m); take(); return true; }
    if (s.id === 'bone_meal') { if (game.applyBoneMeal(dim, fx, fy, fz)) { take(); return true; } return false; }
    if (s.id === 'minecart' && fdef.rail) { game.addEntity(new Minecart(game, dim.id, fx + 0.5, fy + 0.0625, fz + 0.5)); take(); return true; }
    if (it.boat && (fdef.fluid === 'water' || BLOCKS[dim.getBlock(fx, fy - 1, fz) & ID_MASK].fluid === 'water')) { const b = new Boat(game, dim.id, fx + 0.5, fdef.fluid ? fy + 0.9 : fy, fz + 0.5, it.boat); b.yaw = [Math.PI, 0, Math.PI / 2, -Math.PI / 2, 0, 0][f]; if (it.chestBoat && typeof makeChestBoat === 'function') makeChestBoat(b, s.id); game.addEntity(b); take(); return true; }
    if (it.armor) { const p = game.player; if (p.dim === dim.id && !p.dead && Math.abs(p.x - fx - 0.5) < 1 && p.y < fy + 1 && p.y + p.h > fy && Math.abs(p.z - fz - 0.5) < 1 && !p.armor[it.armor.slot]) { p.armor[it.armor.slot] = Object.assign({}, s, { count: 1 }); take(); return true; } }
    return 'drop';
  },
};

// ---- comparator ----
const Comparators = {
  sideInput(dim, x, y, z, f) {
    let m = 0;
    for (const sd of f < 2 ? [2, 3] : [0, 1]) {
      const sx = x + DIRS[sd][0], sz = z + DIRS[sd][2]; const nv = dim.getBlock(sx, y, sz); const nid = nv & ID_MASK; const nm = nv >>> META_SHIFT;
      if (nid === BID.redstone_wire) m = Math.max(m, nm & 15);
      else if (nid === BID.redstone_block) m = 15;
      else if (nid === BID.repeater && (nm & 3) === OPP[sd] && (nm & 16)) m = 15;
      else if (nid === BID.comparator && (nm & 3) === OPP[sd]) { const b = dim.getBE(sx, y, sz); m = Math.max(m, b && b.out || 0); }
    }
    return m;
  },
  rearInput(dim, x, y, z, f) {
    const b = OPP[f]; const rx = x + DIRS[b][0], rz = z + DIRS[b][2];
    const rv = dim.getBlock(rx, y, rz);
    let p = RS.weakFrom(dim, rx, y, rz, f);
    if (RS.isSolid(rv)) p = Math.max(p, RS.weakLevel(dim, rx, y, rz));
    if (rv & ID_MASK && (rv & ID_MASK) === BID.redstone_wire) p = Math.max(p, (rv >>> META_SHIFT) & 15);
    const be = CONTAINER_SLOTS[BLOCKS[rv & ID_MASK].blockEntity] ? containerAt(dim, rx, y, rz) : null;
    if (be) p = Math.max(p, containerSignal(be));
    else if (RS.isSolid(rv)) { const r2x = rx + DIRS[b][0], r2z = rz + DIRS[b][2]; const v2 = dim.getBlock(r2x, y, r2z); if (CONTAINER_SLOTS[BLOCKS[v2 & ID_MASK].blockEntity]) p = Math.max(p, containerSignal(containerAt(dim, r2x, y, r2z))); }
    return p;
  },
  compute(dim, x, y, z, meta) {
    const f = meta & 3; const rear = this.rearInput(dim, x, y, z, f), side = this.sideInput(dim, x, y, z, f);
    return (meta & 4) ? Math.max(0, rear - side) : (side > rear ? 0 : rear);
  },
  tick(game, dim, be) {
    const v = dim.getBlock(be.x, be.y, be.z); if ((v & ID_MASK) !== BID.comparator) return;
    if (this.compute(dim, be.x, be.y, be.z, v >>> META_SHIFT) !== (be.out || 0)) dim.scheduleTick(be.x, be.y, be.z, 2, 'comparator');
  },
  scheduled(dim, x, y, z, v) {
    const meta = v >>> META_SHIFT; let be = dim.getBE(x, y, z); if (!be) { be = { type: 'comparator', x, y, z, out: 0 }; dim.setBE(x, y, z, be); }
    const out = this.compute(dim, x, y, z, meta); if (out === (be.out || 0)) return;
    be.out = out;
    const nv = mkb(BID.comparator, (meta & 7) | (out > 0 ? 8 : 0));
    if (nv !== v) dim.setBlock(x, y, z, nv); else BlockLogic.changed(dim, x, y, z, v, v);
    const fx = x + DIRS[meta & 3][0], fz = z + DIRS[meta & 3][2]; RS.update(dim, fx, y, fz);
    if (RS.isSolid(dim.getBlock(fx, y, fz))) for (let d = 0; d < 6; d++) RS.update(dim, fx + DIRS[d][0], y + DIRS[d][1], fz + DIRS[d][2]);
  },
};

// ---- observer: 2-tick pulse out of its back when the watched block changes ----
const Observers = {
  notify(dim, x, y, z) { // a block at x,y,z changed: wake observers looking at it
    for (let d = 0; d < 6; d++) {
      const ox = x + DIRS[d][0], oy = y + DIRS[d][1], oz = z + DIRS[d][2];
      const ov = dim.getBlock(ox, oy, oz); if ((ov & ID_MASK) !== BID.observer) continue;
      const om = ov >>> META_SHIFT; if ((om & 7) !== OPP[d] || (om & 8)) continue;
      dim.scheduleTick(ox, oy, oz, 2, 'observer');
    }
  },
  scheduled(dim, x, y, z, v) {
    const meta = v >>> META_SHIFT;
    if (meta & 8) dim.setBlock(x, y, z, mkb(BID.observer, meta & 7));
    else { dim.setBlock(x, y, z, mkb(BID.observer, meta | 8)); dim.scheduleTick(x, y, z, 2, 'observer'); }
    const b = OPP[meta & 7]; const bx = x + DIRS[b][0], by = y + DIRS[b][1], bz = z + DIRS[b][2];
    RS.update(dim, bx, by, bz); for (let d = 0; d < 6; d++) RS.update(dim, bx + DIRS[d][0], by + DIRS[d][1], bz + DIRS[d][2]);
  },
};
