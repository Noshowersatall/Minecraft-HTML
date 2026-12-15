// ===== Entity base: AABB collision, fluids, step-up =====
let NEXT_EID = 1;
class Entity {
  constructor(game, dim, x, y, z) {
    this.game = game; this.dim = dim; this.eid = NEXT_EID++;
    this.x = x; this.y = y; this.z = z; this.px = x; this.py = y; this.pz = z;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.w = 0.6; this.h = 1.8; this.yaw = 0; this.pitch = 0; this.pyaw = 0;
    this.onGround = false; this.hCollide = false; this.vCollide = false;
    this.inWater = false; this.inLava = false; this.eyeInWater = false; this.eyeInLava = false;
    this.fallDistance = 0; this.age = 0; this.dead = false; this.removed = false;
    this.stepHeight = 0.6; this.gravity = 0.08; this.drag = 0.98;
    this.fireTicks = 0; this.inWeb = false; this.onClimbable = false;
  }
  get dimObj() { return this.game.world.dims[this.dim]; }
  aabb(x = this.x, y = this.y, z = this.z) { const hw = this.w / 2; return [x - hw, y, z - hw, x + hw, y + this.h, z + hw]; }
  collectBoxes(bb, out) {
    out.length = 0;
    const dim = this.dimObj;
    const x0 = Math.floor(bb[0]), x1 = Math.floor(bb[3] - 1e-7), y0 = Math.floor(bb[1]) - 1, y1 = Math.floor(bb[4] - 1e-7), z0 = Math.floor(bb[2]), z1 = Math.floor(bb[5] - 1e-7);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      if (!dim.isLoaded(x, z)) { out.push([x, -1e6, z, x + 1, 1e6, z + 1]); continue; }
      for (let y = y0; y <= y1; y++) {
        const v = dim.getBlock(x, y, z); if (!v) continue;
        const def = BLOCKS[v & ID_MASK];
        if (!def.solid && def.model !== 'boxes') continue;
        const bxs = blockCollision(v, (dx, dy, dz) => dim.getBlock(x + dx, y + dy, z + dz));
        if (!bxs) continue;
        for (const b of bxs) out.push([x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5]]);
      }
    }
    return out;
  }
  static clipAxis(boxes, bb, axis, d) {
    const a0 = axis, a1 = axis + 3;
    const o1 = axis === 0 ? 1 : 0, o2 = axis === 2 ? 1 : 2;
    for (const b of boxes) {
      if (bb[o1 + 3] <= b[o1] + 1e-9 || bb[o1] >= b[o1 + 3] - 1e-9) continue;
      if (bb[o2 + 3] <= b[o2] + 1e-9 || bb[o2] >= b[o2 + 3] - 1e-9) continue;
      if (d > 0 && bb[a1] <= b[a0] + 1e-7) { const m = b[a0] - bb[a1]; if (m < d) d = Math.max(0, m); }
      else if (d < 0 && bb[a0] >= b[a1] - 1e-7) { const m = b[a1] - bb[a0]; if (m > d) d = Math.min(0, m); }
    }
    return d;
  }
  move(dx, dy, dz) {
    if (!(Number.isFinite(dx) && Number.isFinite(dy) && Number.isFinite(dz))) { dx = dy = dz = 0; this.vx = this.vy = this.vz = 0; }
    if (this.inWeb) { dx *= 0.25; dy *= 0.05; dz *= 0.25; this.vx = 0; this.vy = 0; this.vz = 0; this.inWeb = false; }
    // SweetBerryBushBlock.entityInside: makeStuckInBlock(0.8, 0.75, 0.8) (not for dropped items)
    if (this.inBerry) { if (this.type !== 'item') { dx *= 0.8; dy *= 0.75; dz *= 0.8; this.vx = 0; this.vy = 0; this.vz = 0; } this.inBerry = 0; }
    // sneaking edge protection
    if (this.sneakEdge && this.onGround) {
      const step = 0.05;
      const boxes0 = [];
      const hasGround = (ox, oz) => { const bb = this.aabb(this.x + ox, this.y - this.stepHeight, this.z + oz); bb[4] = this.y; this.collectBoxes(bb, boxes0); return boxes0.some(b => b[4] > bb[1] && b[1] < this.y && b[0] < bb[3] && b[3] > bb[0] && b[2] < bb[5] && b[5] > bb[2]); };
      while (dx !== 0 && !hasGround(dx, 0)) { if (Math.abs(dx) < step) dx = 0; else dx -= Math.sign(dx) * step; }
      while (dz !== 0 && !hasGround(0, dz)) { if (Math.abs(dz) < step) dz = 0; else dz -= Math.sign(dz) * step; }
      while (dx !== 0 && dz !== 0 && !hasGround(dx, dz)) { if (Math.abs(dx) < step) dx = 0; else dx -= Math.sign(dx) * step; if (Math.abs(dz) < step) dz = 0; else dz -= Math.sign(dz) * step; }
    }
    const odx = dx, ody = dy, odz = dz;
    const bb0 = this.aabb();
    const ex = [Math.min(bb0[0], bb0[0] + dx) - 0.01, Math.min(bb0[1], bb0[1] + dy) - 0.01, Math.min(bb0[2], bb0[2] + dz) - 0.01, Math.max(bb0[3], bb0[3] + dx) + 0.01, Math.max(bb0[4], bb0[4] + dy) + this.stepHeight + 0.01, Math.max(bb0[5], bb0[5] + dz) + 0.01];
    const boxes = this.collectBoxes(ex, this._boxes || (this._boxes = []));
    const res = this.sweep(boxes, bb0, dx, dy, dz);
    let [rx, ry, rz] = res;
    // step up
    const wasGround = this.onGround || (ody !== ry && ody < 0);
    if (this.stepHeight > 0 && wasGround && (rx !== odx || rz !== odz)) {
      const up = this.sweep(boxes, bb0, odx, this.stepHeight, odz);
      // settle down
      const bb1 = bb0.slice(); bb1[0] += up[0]; bb1[3] += up[0]; bb1[1] += up[1]; bb1[4] += up[1]; bb1[2] += up[2]; bb1[5] += up[2];
      const down = Entity.clipAxis(boxes, bb1, 1, -up[1] + Math.min(0, ody));
      const sx = up[0], sy = up[1] + down, sz = up[2];
      if (sx * sx + sz * sz > rx * rx + rz * rz + 1e-7) { rx = sx; ry = sy; rz = sz; }
    }
    this.x += rx; this.y += ry; this.z += rz;
    this.hCollide = rx !== odx || rz !== odz;
    this.vCollide = ry !== ody;
    this.onGround = ody < 0 && ry !== ody;
    if (rx !== odx) this.vx = 0;
    if (rz !== odz) this.vz = 0;
    if (ry !== ody) this.vy = 0;
    // fall distance
    if (this.onGround) { if (this.fallDistance > 0) this.onLand(this.fallDistance); this.fallDistance = 0; }
    else if (ry < 0) this.fallDistance -= ry;
  }
  sweep(boxes, bb0, dx, dy, dz) {
    const bb = bb0.slice();
    dy = Entity.clipAxis(boxes, bb, 1, dy); bb[1] += dy; bb[4] += dy;
    const xFirst = Math.abs(dx) > Math.abs(dz);
    if (xFirst) { dx = Entity.clipAxis(boxes, bb, 0, dx); bb[0] += dx; bb[3] += dx; dz = Entity.clipAxis(boxes, bb, 2, dz); }
    else { dz = Entity.clipAxis(boxes, bb, 2, dz); bb[2] += dz; bb[5] += dz; dx = Entity.clipAxis(boxes, bb, 0, dx); }
    return [dx, dy, dz];
  }
  onLand(dist) { }
  updateFluids() {
    const dim = this.dimObj;
    const bb = this.aabb();
    this.inWater = false; this.inLava = false; this.onClimbable = false; this.inFire = false; this.bubbleColumn = 0;
    let fx = 0, fz = 0;
    const x0 = Math.floor(bb[0] + 0.001), x1 = Math.floor(bb[3] - 0.001), y0 = Math.floor(bb[1] + 0.001), y1 = Math.floor(bb[4] - 0.001), z0 = Math.floor(bb[2] + 0.001), z1 = Math.floor(bb[5] - 0.001);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
      if (def.web) this.inWeb = true;
      if (def.berryBush) this.inBerry = 1 + ((v >>> META_SHIFT) & 3);
      if (def.fire) { if (bb[1] < y + 1) this.inFire = true; continue; }
      if (def.aqua && aquaV(v)) { if (bb[1] < y + 8 / 9) { this.inWater = true; if (def.bubble) this.bubbleColumn = (v >>> META_SHIFT) & 1 ? -1 : 1; } continue; }
      if (!def.fluid) continue;
      const m = v >>> META_SHIFT; const lvl = (m & 8) ? 0 : (m & 7);
      const top = y + ((dim.getBlock(x, y + 1, z) & ID_MASK) === def.id ? 1 : (8 - lvl) / 9);
      if (bb[1] >= top) continue;
      if (def.fluid === 'water') {
        this.inWater = true;
        // flow vector
        if (m !== 0) for (let d = 0; d < 4; d++) {
          const n = dim.getBlock(x + DIRS[d][0], y, z + DIRS[d][2]);
          if ((n & ID_MASK) === def.id) { const nm = n >>> META_SHIFT; const nl = (nm & 8) ? 0 : nm & 7; const diff = nl - lvl; fx += DIRS[d][0] * diff; fz += DIRS[d][2] * diff; }
          else if (!B_SOLID[n & ID_MASK]) { fx += DIRS[d][0] * 2; fz += DIRS[d][2] * 2; }
        }
      } else this.inLava = true;
    }
    const fl = Math.hypot(fx, fz);
    if (fl > 0 && this.inWater) { this.vx += fx / fl * 0.014; this.vz += fz / fl * 0.014; }
    const ey = this.y + (this.eyeHeight ? this.eyeHeight() : this.h * 0.85);
    const ev = dim.getBlock(Math.floor(this.x), Math.floor(ey), Math.floor(this.z)); const ed = BLOCKS[ev & ID_MASK];
    this.eyeInWater = false; this.eyeInLava = false;
    if (ed.aqua && aquaV(ev) && ey - Math.floor(ey) < 8 / 9) this.eyeInWater = true;
    if (ed.fluid) {
      const m = ev >>> META_SHIFT; const lvl = (m & 8) ? 0 : (m & 7);
      const top = Math.floor(ey) + ((dim.getBlock(Math.floor(this.x), Math.floor(ey) + 1, Math.floor(this.z)) & ID_MASK) === ed.id ? 1 : (8 - lvl) / 9);
      if (ey < top) { if (ed.fluid === 'water') this.eyeInWater = true; else this.eyeInLava = true; }
    }
    const fv = dim.getBlock(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z));
    if (BLOCKS[fv & ID_MASK].climbable) this.onClimbable = true;
    if (this.inWater) this.fallDistance = 0;
    if (this.onGround && !this.sneaking) { const u = dim.getBlock(Math.floor(this.x), Math.floor(this.y - 0.05), Math.floor(this.z)); if (BLOCKS[u & ID_MASK].campfire) this.onCampfire = BLOCKS[u & ID_MASK].soulCampfire ? 2 : true; else this.onCampfire = false; } else this.onCampfire = false;
  }
  lightAt() {
    const l = this.dimObj.getLight(Math.floor(this.x), Math.floor(this.y + this.h * 0.6), Math.floor(this.z));
    return l < 0 ? [1, 0] : [(l >> 4) / 15, (l & 15) / 15];
  }
  intersects(bb2) { const bb = this.aabb(); return bb[0] < bb2[3] && bb[3] > bb2[0] && bb[1] < bb2[4] && bb[4] > bb2[1] && bb[2] < bb2[5] && bb[5] > bb2[2]; }
  distTo(e) { return Math.hypot(this.x - e.x, this.y - e.y, this.z - e.z); }
}
