// ===== Round 2c: rails, minecarts (vanilla "old" minecart physics), boats, riding =====
// RailShape order: 0 NS, 1 EW, 2 ASC_EAST, 3 ASC_WEST, 4 ASC_NORTH, 5 ASC_SOUTH, 6 SE, 7 SW, 8 NW, 9 NE
const RAIL_EXITS = [[[0, 0, -1], [0, 0, 1]], [[-1, 0, 0], [1, 0, 0]], [[-1, -1, 0], [1, 0, 0]], [[-1, 0, 0], [1, -1, 0]], [[0, 0, -1], [0, -1, 1]], [[0, -1, -1], [0, 0, 1]], [[0, 0, 1], [1, 0, 0]], [[0, 0, 1], [-1, 0, 0]], [[0, 0, -1], [-1, 0, 0]], [[0, 0, -1], [1, 0, 0]]];
const RAIL_DIRS = [[0, 1], [2, 3], [2, 3], [2, 3], [0, 1], [0, 1], [1, 3], [1, 2], [0, 2], [0, 3]]; // horizontal connections (DIRS indices)
const Rails = {
  isRail(v) { return !!BLOCKS[v & ID_MASK].rail; },
  shape(v) { const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT; return d.rail === 'normal' ? (m & 15) : (m & 7); },
  withShape(v, sh) { const d = BLOCKS[v & ID_MASK]; const m = v >>> META_SHIFT; return mkb(d.id, d.rail === 'normal' ? sh : (m & 8) | sh); },
  // a rail that could connect at horizontal neighbour d of (x,y,z): same level, one up or one down
  neighbor(dim, x, y, z, d) {
    const nx = x + DIRS[d][0], nz = z + DIRS[d][2];
    for (const dy of [0, 1, -1]) if (this.isRail(dim.getBlock(nx, y + dy, nz))) return { x: nx, y: y + dy, z: nz, dy };
    return null;
  },
  connectsTo(dim, r, x, z) { const v = dim.getBlock(r.x, r.y, r.z); return RAIL_DIRS[this.shape(v)].some(d => r.x + DIRS[d][0] === x && r.z + DIRS[d][2] === z); },
  freeConnections(dim, x, y, z) { // how many of this rail's exits lead to an actual rail
    const v = dim.getBlock(x, y, z); let n = 0;
    for (const d of RAIL_DIRS[this.shape(v)]) { const r = this.neighbor(dim, x, y, z, d); if (r && this.connectsTo(dim, r, x, z)) n++; }
    return n;
  },
  // simplified vanilla RailState.place: straight/curve from connectable neighbours, then slope towards a raised neighbour
  computeShape(dim, x, y, z, v) {
    const straightOnly = BLOCKS[v & ID_MASK].rail !== 'normal';
    const c = [0, 1, 2, 3].map(d => { const r = this.neighbor(dim, x, y, z, d); return r && (this.connectsTo(dim, r, x, z) || this.freeConnections(dim, r.x, r.y, r.z) < 2) ? r : null; });
    const [n, s, w, e] = c.map(Boolean);
    let sh = -1;
    if ((n || s) && !w && !e) sh = 0; else if ((w || e) && !n && !s) sh = 1;
    if (!straightOnly) { if (s && e && !n && !w) sh = 6; else if (s && w && !n && !e) sh = 7; else if (n && w && !s && !e) sh = 8; else if (n && e && !s && !w) sh = 9; }
    if (sh < 0) { if (!straightOnly && (n || s) && (e || w)) sh = s ? (e ? 6 : 7) : (e ? 9 : 8); else if (n || s) sh = 0; else if (w || e) sh = 1; else sh = this.shape(v) <= 1 ? this.shape(v) : 0; }
    if (sh === 0) { if (c[0] && c[0].dy === 1) sh = 4; else if (c[1] && c[1].dy === 1) sh = 5; }
    else if (sh === 1) { if (c[3] && c[3].dy === 1) sh = 2; else if (c[2] && c[2].dy === 1) sh = 3; }
    return sh;
  },
  onPlace(dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const sh = this.computeShape(dim, x, y, z, v);
    dim.setBlock(x, y, z, this.withShape(v, sh), 1);
    // let neighbouring rails with a free end turn towards the new rail
    for (let d = 0; d < 4; d++) {
      const r = this.neighbor(dim, x, y, z, d); if (!r || this.connectsTo(dim, r, x, z)) continue;
      if (this.freeConnections(dim, r.x, r.y, r.z) >= 2) continue;
      const rv = dim.getBlock(r.x, r.y, r.z); const nsh = this.computeShape(dim, r.x, r.y, r.z, rv);
      if (nsh !== this.shape(rv)) dim.setBlock(r.x, r.y, r.z, this.withShape(rv, nsh), 1);
    }
    if (BLOCKS[v & ID_MASK].rail === 'powered' || BLOCKS[v & ID_MASK].rail === 'activator') this.updatePowered(dim, x, y, z, dim.getBlock(x, y, z));
  },
  neighborChanged(dim, x, y, z, v) { },
  // vanilla PoweredRailBlock: powered directly, or through up to 8 connected powered rails that are
  directPower(dim, x, y, z) { return RS.inputLevel(dim, x, y, z) > 0 || RS.inputLevel(dim, x, y + 1, z) > 0; },
  chainPowered(dim, x, y, z, sh, dirIdx, depth, seen) {
    if (depth >= 8) return false;
    const ex = RAIL_EXITS[sh][dirIdx]; const asc = sh >= 2 && sh <= 5;
    let nx = x + ex[0], ny = y + ex[1] + (asc ? 1 : 0), nz = z + ex[2];
    let nv = dim.getBlock(nx, ny, nz);
    if (!this.isRail(nv)) { ny--; nv = dim.getBlock(nx, ny, nz); }
    if ((nv & ID_MASK) !== (dim.getBlock(x, y, z) & ID_MASK)) return false; // powered rails chain with powered rails, activator rails with activator rails
    const key = nx + ',' + ny + ',' + nz; if (seen.has(key)) return false; seen.add(key);
    const nsh = this.shape(nv);
    if ((sh === 0 || sh === 4 || sh === 5) !== (nsh === 0 || nsh === 4 || nsh === 5)) return false; // must run along the same axis
    if (this.directPower(dim, nx, ny, nz)) return true;
    return this.chainPowered(dim, nx, ny, nz, nsh, dirIdx, depth + 1, seen);
  },
  updatePowered(dim, x, y, z, v) {
    const sh = this.shape(v); const m = v >>> META_SHIFT;
    const seen = new Set([x + ',' + y + ',' + z]);
    const p = this.directPower(dim, x, y, z) || this.chainPowered(dim, x, y, z, sh, 0, 0, seen) || this.chainPowered(dim, x, y, z, sh, 1, 0, seen);
    if (p !== !!(m & 8)) dim.setBlock(x, y, z, mkb(v & ID_MASK, (m & 7) | (p ? 8 : 0)));
  },
  detectorCheck(game, dim, x, y, z, v) {
    const any = game.entities.some(e => e.type === 'minecart' && !e.removed && e.dim === dim.id && Math.floor(e.x) === x && Math.floor(e.z) === z && Math.abs(e.y - y) < 1);
    const m = v >>> META_SHIFT;
    if (any) dim.scheduleTick(x, y, z, 20, 'detector');
    else if (m & 8) { dim.setBlock(x, y, z, mkb(v & ID_MASK, m & 7)); BlockLogic.changed(dim, x, y - 1, z, 0, 0); }
  },
};

// ---- models ----
MODELS.minecart = { tex: [64, 32], yOffset: 0.375, parts: {
  bottom: { p: [0, 4, 0], r: [Math.PI / 2, 0, 0], c: [{ o: [-10, -8, -1], s: [20, 16, 2], uv: [0, 10] }] },
  front: { p: [-9, 4, 0], r: [0, Math.PI * 1.5, 0], c: [{ o: [-8, -9, -1], s: [16, 8, 2], uv: [0, 0] }] },
  back: { p: [9, 4, 0], r: [0, Math.PI / 2, 0], c: [{ o: [-8, -9, -1], s: [16, 8, 2], uv: [0, 0] }] },
  left: { p: [0, 4, -7], r: [0, Math.PI, 0], c: [{ o: [-8, -9, -1], s: [16, 8, 2], uv: [0, 0] }] },
  right: { p: [0, 4, 7], c: [{ o: [-8, -9, -1], s: [16, 8, 2], uv: [0, 0] }] },
} };
MODELS.boat = { tex: [128, 64], yOffset: 0.375, parts: {
  bottom: { p: [0, 3, 1], r: [Math.PI / 2, 0, 0], c: [{ o: [-14, -9, -3], s: [28, 16, 3], uv: [0, 0] }] },
  back: { p: [-15, 4, 4], r: [0, Math.PI * 1.5, 0], c: [{ o: [-13, -7, -1], s: [18, 6, 2], uv: [0, 19] }] },
  front: { p: [15, 4, 0], r: [0, Math.PI / 2, 0], c: [{ o: [-8, -7, -1], s: [16, 6, 2], uv: [0, 27] }] },
  right: { p: [0, 4, -9], r: [0, Math.PI, 0], c: [{ o: [-14, -7, -1], s: [28, 6, 2], uv: [0, 35] }] },
  left: { p: [0, 4, 9], c: [{ o: [-14, -7, -1], s: [28, 6, 2], uv: [0, 43] }] },
  lpaddle: { p: [3, -5, 9], r: [0, 0, Math.PI / 16], c: [{ o: [-1, 0, -5], s: [2, 2, 18], uv: [62, 0] }, { o: [-1.001, -3, 8], s: [1, 6, 7], uv: [62, 0] }] },
  rpaddle: { p: [3, -5, -9], r: [0, Math.PI, Math.PI / 16], c: [{ o: [-1, 0, -5], s: [2, 2, 18], uv: [62, 20] }, { o: [0.001, -3, 8], s: [1, 6, 7], uv: [62, 20] }] },
} };
const BOAT_WOODS = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak'];
ENTITY_TEX_PATHS.minecart = ['entity/minecart.png'];
for (const w of BOAT_WOODS) { MODELS['boat_' + w] = MODELS.boat; ENTITY_TEX_PATHS['boat_' + w] = ['entity/boat/' + w + '.png']; }
SKIN_PAINTERS.minecart = () => paintModelSkin('minecart', (name, c, face, x, y, w, h) => [(x === 0 || y === 0 || x === w - 1 || y === h - 1) ? '#5a5a5e' : '#8a8a90', 1, 14]);
for (const w of BOAT_WOODS) SKIN_PAINTERS['boat_' + w] = () => paintModelSkin('boat_' + w, (name, c, face, x, y) => { const base = WOOD_COL[w][0]; if (name.includes('paddle')) return ['#8a6a3a', 1, 10]; return [(y % 4 === 3) ? WOOD_COL[w][1] : base, 1, 16]; });

// ---- shared vehicle behaviour ----
class Vehicle extends Entity {
  constructor(game, dim, x, y, z) { super(game, dim, x, y, z); this.isVehicle = true; this.passenger = null; this.damage = 0; this.hurtTime = 0; this.stepHeight = 0; this.pyaw = this.yaw; }
  hurt(amount, attacker) {
    if (this.removed) return false;
    const p = attacker && attacker.isPlayer ? attacker : null;
    this.hurtTime = 10; this.damage += amount * 10;
    if ((p && p.creative) || this.damage > 40) {
      if (this.passenger) this.passenger.dismount();
      this.removed = true;
      if (!(p && p.creative) && this.game.world.rules.entity_drops) this.game.spawnItem(this.dim, this.x, this.y + 0.3, this.z, makeStack(this.dropItem, 1));
    }
    return true;
  }
  positionRider() { const r = this.passenger; if (!r) return; r.x = this.x; r.y = this.y + this.riderY; r.z = this.z; r.vx = r.vy = r.vz = 0; r.fallDistance = 0; }
  pushOthers() {
    for (const e of this.game.entities) {
      if (e === this || e.removed || e.dim !== this.dim || !(e.isMob || e.isVehicle)) continue;
      const dx = e.x - this.x, dz = e.z - this.z; const lim = (e.w + this.w) / 2; if (Math.abs(dx) >= lim || Math.abs(dz) >= lim || Math.abs(e.y - this.y) > 1) continue;
      const d = Math.hypot(dx, dz) || 0.01; const k = 0.05 * (1 - d / (lim * 1.42));
      if (k <= 0) continue;
      e.vx += dx / d * k; e.vz += dz / d * k; this.vx -= dx / d * k; this.vz -= dz / d * k;
    }
  }
}
class Minecart extends Vehicle {
  constructor(game, dim, x, y, z) { super(game, dim, x, y, z); this.type = 'minecart'; this.w = 0.98; this.h = 0.7; this.riderY = -0.35; this.dropItem = 'minecart'; this.pitch = 0; }
  railPos(x, y, z) { // vanilla AbstractMinecart.getPos
    const dim = this.dimObj; const i = Math.floor(x); let j = Math.floor(y); const k = Math.floor(z);
    if (Rails.isRail(dim.getBlock(i, j - 1, k))) j--;
    const v = dim.getBlock(i, j, k); if (!Rails.isRail(v)) return null;
    const sh = Rails.shape(v); const asc = sh >= 2 && sh <= 5; y = j; if (asc) y = j + 1;
    const [a, b] = RAIL_EXITS[sh];
    const x0 = i + 0.5 + a[0] * 0.5, y0 = j + 0.0625 + a[1] * 0.5, z0 = k + 0.5 + a[2] * 0.5;
    const x1 = i + 0.5 + b[0] * 0.5, y1 = j + 0.0625 + b[1] * 0.5, z1 = k + 0.5 + b[2] * 0.5;
    const dx = x1 - x0, dy = (y1 - y0) * 2, dz = z1 - z0;
    let t; if (dx === 0) t = z - k; else if (dz === 0) t = x - i; else t = ((x - x0) * dx + (z - z0) * dz) * 2;
    x = x0 + dx * t; y = y0 + dy * t; z = z0 + dz * t;
    if (dy < 0) y += 1; else if (dy > 0) y += 0.5;
    return [x, y, z];
  }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.yaw; this.age++;
    if (this.hurtTime > 0) this.hurtTime--; if (this.damage > 0) this.damage--;
    if (this.passenger && (this.passenger.removed || this.passenger.dead || this.passenger.vehicle !== this)) this.passenger = null;
    const dim = this.dimObj; if (!dim.isLoaded(Math.floor(this.x), Math.floor(this.z))) return;
    if (this.y < WORLD_MIN_Y - 64) { this.removed = true; return; }
    this.vy -= 0.04;
    let bx = Math.floor(this.x), by = Math.floor(this.y), bz = Math.floor(this.z);
    if (Rails.isRail(dim.getBlock(bx, by - 1, bz))) by--;
    const rv = dim.getBlock(bx, by, bz);
    this.updateFluids();
    if (Rails.isRail(rv)) this.moveAlongTrack(bx, by, bz, rv);
    else {
      const max = this.inWater ? 0.2 : 0.4;
      this.vx = clamp(this.vx, -max, max); this.vz = clamp(this.vz, -max, max);
      if (this.onGround) { this.vx *= 0.5; this.vy *= 0.5; this.vz *= 0.5; }
      this.move(this.vx, this.vy, this.vz);
      if (!this.onGround) { this.vx *= 0.95; this.vy *= 0.95; this.vz *= 0.95; }
    }
    // orientation from motion
    const hx = this.x - this.px, hz = this.z - this.pz;
    if (hx * hx + hz * hz > 1e-6) this.yaw = Math.atan2(-hz, hx);
    this.pitch = Math.atan2(this.y - this.py, Math.hypot(hx, hz) || 1) * (Math.hypot(hx, hz) > 1e-3 ? 1 : 0);
    this.pushOthers();
    this.positionRider();
  }
  moveAlongTrack(bx, by, bz, rv) {
    const dim = this.dimObj; this.fallDistance = 0;
    const def = BLOCKS[rv & ID_MASK]; const meta = rv >>> META_SHIFT;
    const old = this.railPos(this.x, this.y, this.z);
    let y = by; let powered = false, braking = false;
    if (def.rail === 'powered') { powered = !!(meta & 8); braking = !powered; }
    if (def.rail === 'detector' && !(meta & 8)) { dim.setBlock(bx, by, bz, mkb(def.id, meta | 8)); BlockLogic.changed(dim, bx, by - 1, bz, 0, 0); dim.scheduleTick(bx, by, bz, 20, 'detector'); }
    let slope = 0.0078125; if (this.inWater) slope *= 0.2;
    const sh = Rails.shape(rv);
    if (sh === 2) { this.vx -= slope; y++; } else if (sh === 3) { this.vx += slope; y++; } else if (sh === 4) { this.vz += slope; y++; } else if (sh === 5) { this.vz -= slope; y++; }
    const [a, b] = RAIL_EXITS[sh];
    let ex = b[0] - a[0], ez = b[2] - a[2]; const len = Math.hypot(ex, ez);
    if (this.vx * ex + this.vz * ez < 0) { ex = -ex; ez = -ez; }
    const speed = Math.min(2, Math.hypot(this.vx, this.vz));
    this.vx = speed * ex / len; this.vz = speed * ez / len;
    const r = this.passenger;
    if (r && r.isPlayer) {
      const f = r.input.f * 0.98, s = r.input.s * 0.98; const ix = (-Math.sin(r.yaw) * f + Math.cos(r.yaw) * s) * 0.098, iz = (-Math.cos(r.yaw) * f - Math.sin(r.yaw) * s) * 0.098;
      if (ix * ix + iz * iz > 1e-4 && this.vx * this.vx + this.vz * this.vz < 0.01) { this.vx += ix * 0.1; this.vz += iz * 0.1; braking = false; }
    }
    if (braking) { const h = Math.hypot(this.vx, this.vz); if (h < 0.03) { this.vx = 0; this.vy = 0; this.vz = 0; } else { this.vx *= 0.5; this.vy = 0; this.vz *= 0.5; } }
    const x0 = bx + 0.5 + a[0] * 0.5, z0 = bz + 0.5 + a[2] * 0.5, x1 = bx + 0.5 + b[0] * 0.5, z1 = bz + 0.5 + b[2] * 0.5;
    const dx = x1 - x0, dz = z1 - z0; let t;
    if (dx === 0) t = this.z - bz; else if (dz === 0) t = this.x - bx; else t = ((this.x - x0) * dx + (this.z - z0) * dz) * 2;
    this.x = x0 + dx * t; this.y = y; this.z = z0 + dz * t;
    const m = this.passenger ? 0.75 : 1; const max = this.inWater ? 0.2 : 0.4;
    this.move(clamp(m * this.vx, -max, max), 0, clamp(m * this.vz, -max, max));
    if (a[1] !== 0 && Math.floor(this.x) - bx === a[0] && Math.floor(this.z) - bz === a[2]) this.y += a[1];
    else if (b[1] !== 0 && Math.floor(this.x) - bx === b[0] && Math.floor(this.z) - bz === b[2]) this.y += b[1];
    // natural slowdown
    const fr = this.passenger ? 0.997 : (this.inWater ? 0.95 : 0.96); this.vx *= fr; this.vy = 0; this.vz *= fr;
    const nw = this.railPos(this.x, this.y, this.z);
    if (nw && old) {
      const dy = (old[1] - nw[1]) * 0.05; const h = Math.hypot(this.vx, this.vz);
      if (h > 0) { this.vx *= (h + dy) / h; this.vz *= (h + dy) / h; }
      this.y = nw[1];
    }
    const nbx = Math.floor(this.x), nbz = Math.floor(this.z);
    if (nbx !== bx || nbz !== bz) { const h = Math.hypot(this.vx, this.vz); this.vx = h * (nbx - bx); this.vz = h * (nbz - bz); }
    if (powered) {
      const h = Math.hypot(this.vx, this.vz);
      if (h > 0.01) { this.vx += this.vx / h * 0.06; this.vz += this.vz / h * 0.06; }
      else if (sh === 1) { if (RS.isSolid(dim.getBlock(bx - 1, by, bz))) this.vx = 0.02; else if (RS.isSolid(dim.getBlock(bx + 1, by, bz))) this.vx = -0.02; }
      else if (sh === 0) { if (RS.isSolid(dim.getBlock(bx, by, bz - 1))) this.vz = 0.02; else if (RS.isSolid(dim.getBlock(bx, by, bz + 1))) this.vz = -0.02; }
    }
  }
}
class Boat extends Vehicle {
  constructor(game, dim, x, y, z, wood) { super(game, dim, x, y, z); this.type = 'boat'; this.wood = wood || 'oak'; this.w = 1.375; this.h = 0.5625; this.riderY = -0.45; this.dropItem = this.wood === 'bamboo' ? 'bamboo_raft' : this.wood + '_boat'; this.deltaRot = 0; this.status = 'air'; this.paddle = 0; }
  waterInfo() {
    const dim = this.dimObj; const bb = this.aabb(); let level = -Infinity, inWater = false, under = false;
    for (let x = Math.floor(bb[0]); x <= Math.floor(bb[3] - 1e-6); x++) for (let z = Math.floor(bb[2]); z <= Math.floor(bb[5] - 1e-6); z++) for (let y = Math.floor(bb[1]); y <= Math.floor(bb[4] + 0.001); y++) {
      const v = dim.getBlock(x, y, z); if (BLOCKS[v & ID_MASK].fluid !== 'water') continue;
      const m = v >>> META_SHIFT; const lvl = (m & 8) ? 0 : (m & 7); const top = y + ((dim.getBlock(x, y + 1, z) & ID_MASK) === BID.water ? 1 : (8 - lvl) / 9);
      if (bb[1] < top) { inWater = true; level = Math.max(level, top); }
      if (top > bb[4] + 0.001 && y >= Math.floor(bb[4])) under = true;
    }
    return { inWater, level, under };
  }
  groundFriction() {
    const dim = this.dimObj; const bb = this.aabb(); let sum = 0, n = 0;
    for (let x = Math.floor(bb[0]); x <= Math.floor(bb[3] - 1e-6); x++) for (let z = Math.floor(bb[2]); z <= Math.floor(bb[5] - 1e-6); z++) { const v = dim.getBlock(x, Math.floor(bb[1] - 0.001), z); if (B_SOLID[v & ID_MASK]) { sum += BLOCKS[v & ID_MASK].slip; n++; } }
    return n ? sum / n : 0;
  }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.yaw; this.age++;
    if (this.hurtTime > 0) this.hurtTime--; if (this.damage > 0) this.damage--;
    if (this.passenger && (this.passenger.removed || this.passenger.dead || this.passenger.vehicle !== this)) this.passenger = null;
    const dim = this.dimObj; if (!dim.isLoaded(Math.floor(this.x), Math.floor(this.z))) return;
    if (this.y < WORLD_MIN_Y - 64) { this.removed = true; return; }
    const wi = this.waterInfo(); const oldStatus = this.status;
    const gf = wi.inWater ? 0 : this.groundFriction();
    this.status = wi.under ? 'under' : wi.inWater ? 'water' : gf > 0 ? 'land' : 'air';
    // vanilla Boat.floatBoat
    let grav = -0.04, buoy = 0, inv = 0.05;
    if (oldStatus === 'air' && this.status === 'water') { this.y = wi.level - this.h + 0.101; this.vy = 0; }
    else {
      if (this.status === 'water') { buoy = (wi.level - this.y) / this.h; inv = 0.9; }
      else if (this.status === 'under') { buoy = 0.01; inv = 0.45; }
      else if (this.status === 'air') inv = 0.9;
      else if (this.status === 'land') { inv = gf; if (this.passenger) inv /= 2; }
      this.vx *= inv; this.vz *= inv; this.vy += grav; this.deltaRot *= inv;
      if (buoy > 0) this.vy = (this.vy + buoy * 0.06153846) * 0.75;
    }
    // vanilla Boat.controlBoat (left/right turn 1 degree per tick, forward 0.04, back 0.005)
    const r = this.passenger;
    if (r && r.isPlayer) {
      const inp = r.input; let f = 0; const left = inp.s < 0, right = inp.s > 0, fwd = inp.f > 0, back = inp.f < 0;
      if (left) this.deltaRot += Math.PI / 180; if (right) this.deltaRot -= Math.PI / 180;
      if (right !== left && !fwd && !back) f += 0.005;
      this.yaw += this.deltaRot; r.yaw += this.deltaRot;
      if (fwd) f += 0.04; if (back) f -= 0.005;
      this.vx += -Math.sin(this.yaw) * f; this.vz += -Math.cos(this.yaw) * f;
      if (fwd || back || left || right) this.paddle += 0.4;
    } else this.yaw += this.deltaRot;
    this.move(this.vx, this.vy, this.vz);
    this.pushOthers();
    this.positionRider();
  }
}

// ---- riding ----
Player.prototype.mount = function (v) { if (this.vehicle || v.passenger) return false; this.vehicle = v; v.passenger = this; this.flying = false; this.sneaking = false; v.positionRider(); this.px = this.x; this.py = this.y; this.pz = this.z; return true; };
Player.prototype.dismount = function () {
  const v = this.vehicle; if (!v) return; this.vehicle = null; if (v.passenger === this) v.passenger = null;
  const dim = this.dimObj; const free = (x, y, z) => { const bb = this.aabb(x, y, z); return !this.collectBoxes(bb, []).some(b => b[0] < bb[3] && b[3] > bb[0] && b[1] < bb[4] && b[4] > bb[1] && b[2] < bb[5] && b[5] > bb[2]); };
  const cands = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
  for (const [dx, dz] of cands) for (const dy of [0, 1, -1]) { const x = v.x + dx * (v.w / 2 + 0.5), y = Math.floor(v.y) + dy, z = v.z + dz * (v.w / 2 + 0.5); if (free(x, y, z) && B_SOLID[dim.getBlock(Math.floor(x), y - 1, Math.floor(z)) & ID_MASK]) { this.x = x; this.y = y; this.z = z; this.px = x; this.py = y; this.pz = z; return; } }
  this.y = v.y + v.h; this.py = this.y;
};
