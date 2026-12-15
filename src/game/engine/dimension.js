// ===== Chunk storage, lighting engine and chunk streaming for one dimension =====
class Chunk {
  constructor(dim, cx, cz) {
    this.dim = dim; this.cx = cx; this.cz = cz;
    this.sections = new Array(SECTIONS).fill(null);
    this.light = new Array(SECTIONS).fill(null);
    this.biomes = null; this.meshes = new Array(SECTIONS).fill(null);
    this.dirty = 0; this.ready = false; this.modified = false; this.colors = null;
    this.blockEntities = new Map(); this.pendingEntities = null; this.inactiveTime = 0;
  }
}
const LQ = 1 << 20, LQM = LQ - 1;
class Dimension {
  constructor(world, id) {
    this.world = world; this.id = id; this.hasSky = id === 0;
    this.chunks = new Map(); this.requested = new Set();
    this.qx = new Int32Array(LQ); this.qy = new Int32Array(LQ); this.qz = new Int32Array(LQ); this.qv = new Uint8Array(LQ);
    this.ix = new Int32Array(LQ); this.iy = new Int32Array(LQ); this.iz = new Int32Array(LQ);
    this.lastChunk = null;
    this.scheduled = []; // {t, x,y,z, kind}
    this.scheduledSet = new Set();
    this.entities = [];
  }
  chunk(cx, cz) {
    const lc = this.lastChunk; if (lc && lc.cx === cx && lc.cz === cz) return lc;
    const c = this.chunks.get(cx * 4194304 + (cz + 2097152)); if (c) this.lastChunk = c; return c;
  }
  isLoaded(x, z) { const c = this.chunk(x >> 4, z >> 4); return !!(c && c.ready); }
  getBlock(x, y, z) {
    if (y < WORLD_MIN_Y || y > WORLD_MAX_Y) return 0;
    const c = this.chunk(x >> 4, z >> 4); if (!c || !c.ready) return 0;
    const s = c.sections[(y - WORLD_MIN_Y) >> 4]; if (!s) return 0;
    return s[((y & 15) << 8) | ((z & 15) << 4) | (x & 15)];
  }
  getLight(x, y, z) { // sky<<4|block, -1 if unloaded
    if (y > WORLD_MAX_Y) return this.hasSky ? 0xF0 : 0; if (y < WORLD_MIN_Y) return 0;
    const c = this.chunk(x >> 4, z >> 4); if (!c || !c.ready) return -1;
    const s = c.light[(y - WORLD_MIN_Y) >> 4]; if (!s) return this.hasSky ? 0xF0 : 0;
    return s[((y & 15) << 8) | ((z & 15) << 4) | (x & 15)];
  }
  setLightRaw(c, x, y, z, val) {
    const si = (y - WORLD_MIN_Y) >> 4;
    let s = c.light[si];
    if (!s) { s = c.light[si] = new Uint8Array(4096); s.fill(this.hasSky ? 0xF0 : 0); }
    s[((y & 15) << 8) | ((z & 15) << 4) | (x & 15)] = val;
    this.markDirtyAt(c, x, y, z);
  }
  markDirtyAt(c, x, y, z) {
    const sy = (y - WORLD_MIN_Y) >> 4;
    c.dirty |= 1 << sy;
    const ly = y & 15, lx = x & 15, lz = z & 15;
    if (ly === 0 && sy > 0) c.dirty |= 1 << (sy - 1);
    if (ly === 15 && sy < SECTIONS - 1) c.dirty |= 1 << (sy + 1);
    if (lx === 0 || lx === 15 || lz === 0 || lz === 15) {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        if ((dx === -1 && lx !== 0) || (dx === 1 && lx !== 15) || (dz === -1 && lz !== 0) || (dz === 1 && lz !== 15)) continue;
        const n = this.chunk(c.cx + dx, c.cz + dz);
        if (n) { n.dirty |= 1 << sy; if (ly === 0 && sy > 0) n.dirty |= 1 << (sy - 1); if (ly === 15 && sy < SECTIONS - 1) n.dirty |= 1 << (sy + 1); }
      }
    }
  }
  // ---- light BFS ----
  lightIncrease(n, sky) {
    let h = 0, t = n;
    const qx = this.qx, qy = this.qy, qz = this.qz;
    const shift = sky ? 4 : 0, mask = sky ? 0x0F : 0xF0;
    while (h !== t) {
      const x = qx[h], y = qy[h], z = qz[h]; h = (h + 1) & LQM;
      const L = this.getLight(x, y, z); if (L < 0) continue;
      const lv = (L >> shift) & 15; if (lv <= 1) continue;
      for (let d = 0; d < 6; d++) {
        const nx = x + DIRS[d][0], ny = y + DIRS[d][1], nz = z + DIRS[d][2];
        if (ny < WORLD_MIN_Y || ny > WORLD_MAX_Y) continue;
        const c = this.chunk(nx >> 4, nz >> 4); if (!c || !c.ready) continue;
        const v = this.getBlock(nx, ny, nz);
        const op = blockLightOpacity(v); if (op >= 15) continue;
        const nl = (sky && d === 4 && lv === 15 && op === 0) ? 15 : lv - Math.max(1, op);
        if (nl <= 0) continue;
        const cur = this.getLight(nx, ny, nz);
        if (((cur >> shift) & 15) < nl) {
          this.setLightRaw(c, nx, ny, nz, (cur & mask) | (nl << shift));
          qx[t] = nx; qy[t] = ny; qz[t] = nz; t = (t + 1) & LQM;
        }
      }
    }
  }
  lightDecrease(n, sky) {
    // queue in q* with qv = old level; re-light candidates collected into i*
    let h = 0, t = n, it = 0;
    const qx = this.qx, qy = this.qy, qz = this.qz, qv = this.qv;
    const shift = sky ? 4 : 0, mask = sky ? 0x0F : 0xF0;
    while (h !== t) {
      const x = qx[h], y = qy[h], z = qz[h], old = qv[h]; h = (h + 1) & LQM;
      for (let d = 0; d < 6; d++) {
        const nx = x + DIRS[d][0], ny = y + DIRS[d][1], nz = z + DIRS[d][2];
        if (ny < WORLD_MIN_Y || ny > WORLD_MAX_Y) continue;
        const c = this.chunk(nx >> 4, nz >> 4); if (!c || !c.ready) continue;
        const cur = this.getLight(nx, ny, nz); const lv = (cur >> shift) & 15;
        if (lv === 0) continue;
        if (lv < old || (sky && d === 4 && old === 15 && lv === 15)) {
          let keep = 0;
          if (!sky) { keep = blockLightEmission(this.getBlock(nx, ny, nz)); }
          this.setLightRaw(c, nx, ny, nz, (cur & mask) | (keep << shift));
          qx[t] = nx; qy[t] = ny; qz[t] = nz; qv[t] = lv; t = (t + 1) & LQM;
          if (keep) { this.ix[it] = nx; this.iy[it] = ny; this.iz[it] = nz; it = (it + 1) & LQM; }
        } else {
          this.ix[it] = nx; this.iy[it] = ny; this.iz[it] = nz; it = (it + 1) & LQM;
        }
      }
    }
    // copy relight seeds to increase queue
    for (let i = 0; i < it; i++) { qx[i] = this.ix[i]; qy[i] = this.iy[i]; qz[i] = this.iz[i]; }
    return it;
  }
  updateLightAt(x, y, z, oldV, newV) {
    const c = this.chunk(x >> 4, z >> 4); if (!c) return;
    const oldOp = blockLightOpacity(oldV), newOp = blockLightOpacity(newV);
    const oldE = blockLightEmission(oldV), newE = blockLightEmission(newV);
    // block light
    {
      const cur = this.getLight(x, y, z), lv = cur & 15;
      let n = 0;
      if (newE < lv || newOp > oldOp) {
        this.setLightRaw(c, x, y, z, (cur & 0xF0) | newE);
        this.qx[0] = x; this.qy[0] = y; this.qz[0] = z; this.qv[0] = lv;
        n = this.lightDecrease(1, false);
        if (newE) { this.qx[n] = x; this.qy[n] = y; this.qz[n] = z; n++; }
        this.lightIncrease(n, false);
      } else if (newE > lv) {
        this.setLightRaw(c, x, y, z, (cur & 0xF0) | newE);
        this.qx[0] = x; this.qy[0] = y; this.qz[0] = z; this.lightIncrease(1, false);
      }
      if (newOp < oldOp) {
        let k = 0; for (let d = 0; d < 6; d++) { this.qx[k] = x + DIRS[d][0]; this.qy[k] = y + DIRS[d][1]; this.qz[k] = z + DIRS[d][2]; k++; }
        this.lightIncrease(k, false);
      }
    }
    if (this.hasSky) {
      const cur = this.getLight(x, y, z), lv = cur >> 4;
      if (newOp > oldOp && lv > 0) {
        this.setLightRaw(c, x, y, z, cur & 0x0F);
        this.qx[0] = x; this.qy[0] = y; this.qz[0] = z; this.qv[0] = lv;
        const n = this.lightDecrease(1, true);
        this.lightIncrease(n, true);
      }
      if (newOp < oldOp) {
        let k = 0; for (let d = 0; d < 6; d++) { this.qx[k] = x + DIRS[d][0]; this.qy[k] = y + DIRS[d][1]; this.qz[k] = z + DIRS[d][2]; k++; }
        this.lightIncrease(k, true);
      }
    }
  }
  edgeExchange(c) {
    // push border cells of this chunk and facing border cells of loaded neighbours
    const x0 = c.cx * 16, z0 = c.cz * 16;
    for (const sky of this.hasSky ? [false, true] : [false]) {
      let n = 0;
      const shift = sky ? 4 : 0;
      const push = (x, y, z) => { this.qx[n] = x; this.qy[n] = y; this.qz[n] = z; n = (n + 1) & LQM; };
      for (let side = 0; side < 4; side++) {
        const dx = side === 2 ? -1 : side === 3 ? 1 : 0, dz = side === 0 ? -1 : side === 1 ? 1 : 0;
        const nb = this.chunk(c.cx + dx, c.cz + dz); if (!nb || !nb.ready) continue;
        for (let si = 0; si < SECTIONS; si++) {
          const a = c.light[si], b = nb.light[si];
          if (!a && !b && this.hasSky) continue; // both all-sky
          const yb = WORLD_MIN_Y + si * 16;
          for (let ly = 0; ly < 16; ly++) for (let k = 0; k < 16; k++) {
            let ax, az, bx, bz;
            if (dx) { ax = dx < 0 ? 0 : 15; bx = dx < 0 ? 15 : 0; az = bz = k; } else { az = dz < 0 ? 0 : 15; bz = dz < 0 ? 15 : 0; ax = bx = k; }
            const la = a ? a[(ly << 8) | (az << 4) | ax] : 0xF0, lb = b ? b[(ly << 8) | (bz << 4) | bx] : 0xF0;
            const va = (la >> shift) & 15, vb = (lb >> shift) & 15;
            if (va > vb + 1) push(x0 + ax, yb + ly, z0 + az);
            else if (vb > va + 1) push(x0 + dx * 16 + bx, yb + ly, z0 + dz * 16 + bz);
          }
        }
      }
      if (n) this.lightIncrease(n, sky);
    }
  }
  // ---- block access with updates ----
  setBlock(x, y, z, v, flags = 0) {
    if (y < WORLD_MIN_Y || y > WORLD_MAX_Y) return false;
    const c = this.chunk(x >> 4, z >> 4); if (!c || !c.ready) return false;
    const si = (y - WORLD_MIN_Y) >> 4;
    let s = c.sections[si];
    const idx = ((y & 15) << 8) | ((z & 15) << 4) | (x & 15);
    const old = s ? s[idx] : 0;
    if (old === v) return false;
    if (!s) { s = c.sections[si] = new Uint16Array(4096); }
    s[idx] = v;
    c.modified = true; c.blocksDirty = true;
    this.markDirtyAt(c, x, y, z);
    if ((old & ID_MASK) !== (v & ID_MASK) && BLOCKS[old & ID_MASK].blockEntity && !(flags & 4)) c.blockEntities.delete(x + ',' + y + ',' + z);
    if (blockLightOpacity(old) !== blockLightOpacity(v) || blockLightEmission(old) !== blockLightEmission(v)) this.updateLightAt(x, y, z, old, v);
    if (!(flags & 1)) this.world.blockChanged(this, x, y, z, old, v);
    return true;
  }
  getBE(x, y, z) { const c = this.chunk(x >> 4, z >> 4); return c ? c.blockEntities.get(x + ',' + y + ',' + z) : null; }
  setBE(x, y, z, be) { const c = this.chunk(x >> 4, z >> 4); if (c) { c.blockEntities.set(x + ',' + y + ',' + z, be); c.modified = true; } }
  scheduleTick(x, y, z, delay, kind) {
    const k = x + ',' + y + ',' + z + ',' + kind;
    if (this.scheduledSet.has(k)) return;
    this.scheduledSet.add(k);
    this.scheduled.push({ t: this.world.tickCount + Math.max(1, delay), x, y, z, kind, k });
  }
  // ---- meshing support ----
  fillPadded(c, sy, P, L) {
    if (!c.sections[sy]) return false;
    const yb = WORLD_MIN_Y + sy * 16;
    const defL = this.hasSky ? 0xF0 : 0;
    const nb = this._nb || (this._nb = new Array(9));
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const ch = (dx || dz) ? this.chunk(c.cx + dx, c.cz + dz) : c; nb[(dz + 1) * 3 + dx + 1] = ch && ch.ready ? ch : null; }
    const secs = this._secs || (this._secs = new Array(9)), lts = this._lts || (this._lts = new Array(9));
    for (let dy = -1; dy <= 16; dy++) {
      const y = yb + dy; const out = y < WORLD_MIN_Y || y > WORLD_MAX_Y;
      const si = (y - WORLD_MIN_Y) >> 4; const ly = y & 15;
      for (let k = 0; k < 9; k++) { const ch = nb[k]; secs[k] = ch && !out ? ch.sections[si] : null; lts[k] = ch && !out ? ch.light[si] : null; }
      const outL = y > WORLD_MAX_Y ? defL : 0;
      let pi = (dy + 1) * PADA;
      for (let dz = -1; dz <= 16; dz++) {
        const cz = dz < 0 ? 0 : dz > 15 ? 2 : 1, lz = dz & 15;
        const rowBase = (ly << 8) | (lz << 4);
        for (let dx = -1; dx <= 16; dx++, pi++) {
          const ci = cz * 3 + (dx < 0 ? 0 : dx > 15 ? 2 : 1);
          if (out || !nb[ci]) { P[pi] = 0; L[pi] = out ? outL : defL; continue; }
          const ii = rowBase | (dx & 15);
          const sec = secs[ci]; P[pi] = sec ? sec[ii] : 0;
          const lt = lts[ci]; L[pi] = lt ? lt[ii] : defL;
        }
      }
    }
    return true;
  }
  chunkColors(c) {
    if (c.colors) return c.colors;
    const col = new Int32Array(256 * 3);
    const R = 2;
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      let gr = 0, gg = 0, gb = 0, fr = 0, fg = 0, fb = 0, wr = 0, wg = 0, wb = 0, n = 0;
      for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
        const wx = c.cx * 16 + x + dx, wz = c.cz * 16 + z + dz;
        const ch = this.chunk(wx >> 4, wz >> 4); if (!ch || !ch.biomes) continue;
        const b0 = BIOMES[ch.biomes[((wz & 15) << 4) | (wx & 15)]];
        const b = VP.colormap.grass ? (b0._vc || (b0._vc = Object.assign({ water: b0.water }, vanillaBiomeColors(b0)))) : b0;
        gr += b.grass >> 16; gg += (b.grass >> 8) & 255; gb += b.grass & 255;
        fr += b.foliage >> 16; fg += (b.foliage >> 8) & 255; fb += b.foliage & 255;
        wr += b.water >> 16; wg += (b.water >> 8) & 255; wb += b.water & 255; n++;
      }
      if (!n) n = 1;
      const i = (z * 16 + x) * 3;
      col[i] = ((gr / n) << 16) | ((gg / n) << 8) | (gb / n);
      col[i + 1] = ((fr / n) << 16) | ((fg / n) << 8) | (fb / n);
      col[i + 2] = ((wr / n) << 16) | ((wg / n) << 8) | (wb / n);
    }
    let all = true; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const ch = this.chunk(c.cx + dx, c.cz + dz); if (!ch || !ch.biomes) all = false; }
    if (all) c.colors = col;
    return col;
  }
  neighborsReady(c) {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const n = this.chunk(c.cx + dx, c.cz + dz); if (!n || !n.ready) return false; }
    return true;
  }
  biomeAt(x, z) { const c = this.chunk(x >> 4, z >> 4); if (!c || !c.biomes) return this.id === 1 ? BIO.nether_wastes : BIO.plains; return BIOMES[c.biomes[((z & 15) << 4) | (x & 15)]]; }
  // highest non-air block that blocks motion or is liquid
  heightAt(x, z) {
    const c = this.chunk(x >> 4, z >> 4); if (!c || !c.ready) return -1000;
    for (let si = SECTIONS - 1; si >= 0; si--) {
      const s = c.sections[si]; if (!s) continue;
      for (let ly = 15; ly >= 0; ly--) { const v = s[(ly << 8) | ((z & 15) << 4) | (x & 15)]; const id = v & ID_MASK; if (id && (B_SOLID[id] || BLOCKS[id].fluid || BLOCKS[id].leaves)) return WORLD_MIN_Y + si * 16 + ly; }
    }
    return WORLD_MIN_Y - 1;
  }
  // first sky-exposed y (for rain)
  rainHeight(x, z) {
    const c = this.chunk(x >> 4, z >> 4); if (!c || !c.ready) return -1000;
    for (let si = SECTIONS - 1; si >= 0; si--) {
      const s = c.sections[si]; if (!s) continue;
      for (let ly = 15; ly >= 0; ly--) { const v = s[(ly << 8) | ((z & 15) << 4) | (x & 15)]; const id = v & ID_MASK; if (id && (B_SOLID[id] || BLOCKS[id].fluid || BLOCKS[id].leaves)) return WORLD_MIN_Y + si * 16 + ly + 1; }
    }
    return WORLD_MIN_Y;
  }
}
