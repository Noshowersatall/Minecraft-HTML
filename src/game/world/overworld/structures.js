// ===== Overworld structures (main thread): tripwires, brushing, the jungle temple puzzle, loot, treasure maps, /locate =====
// TripWireBlock / TripWireHookBlock (strings placed between two hooks facing each other up to 40 blocks apart attach
// them; anything standing in an attached, not disarmed string powers both hooks - weak power around them and strong
// power into the block each hangs on - and is checked again every 10 ticks; breaking the string by hand fires the trap,
// shears disarm it first), BrushItem / BrushableBlockEntity (brush every 10 ticks of holding use, 10 brushes reveal the
// item, the dusted state shows progress and decays when you stop, the brush loses 1 durability per block), the vanilla
// chest and archaeology loot tables of these structures, the shipwreck's buried treasure map (the X and an explorer
// preview of land and water) and /locate structure.
(function () {
  // ---- sounds ----
  for (const k of ['mud_bricks']) { const t = SOUND_TYPES[k] = { vol: 1, pitch: 1 }; for (const a of ['break', 'step', 'place', 'hit', 'fall']) t[a] = 'block.' + k + '.' + a; }
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const k of ['attach', 'detach', 'click_on', 'click_off']) s.add('block.tripwire.' + k); for (const k of ['generic', 'sand', 'gravel', 'sand.complete', 'gravel.complete']) s.add('item.brush.brushing.' + k); s.add('block.piston.contract'); return s; };
  // ---- block states and shapes ----
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = v >>> META_SHIFT;
    if (def.tripwire) { // the connections are worked out from the neighbours (they are not stored: block states have 6 bits)
      const c = [false, false, false, false]; if (get) for (let d = 0; d < 4; d++) { const b = get(DIRS[d][0], 0, DIRS[d][2]); if (b !== undefined && b !== null && (BlockLogic.Tripwire.isWire(b) || (BlockLogic.Tripwire.isHook(b) && ((b >>> META_SHIFT) & 3) === OPP[d]))) c[d] = true; }
      return { name: 'tripwire', props: { attached: !!(m & 2), disarmed: !!(m & 4), powered: !!(m & 1), north: c[0], south: c[1], west: c[2], east: c[3] } };
    }
    if (def.tripwireHook) return { name: 'tripwire_hook', props: { attached: !!(m & 4), facing: FACING_NAMES[m & 3], powered: !!(m & 8) } };
    if (def.suspicious) return { name: def.name, props: { dusted: m & 3 } };
    return vs(def, v, get);
  };
  for (const n of ['tripwire_hook']) if (ITEMS[n]) ITEMS[n].flat = true;
  ITEMS.string.places = 'tripwire'; VDYNAMIC[BID.tripwire] = 1;
  const bcol = blockCollision;
  blockCollision = function (v, get) { const def = BLOCKS[v & ID_MASK]; if (def && (def.tripwire || def.tripwireHook)) return null; return bcol(v, get); };
  const sel = blockSelectionBoxes;
  blockSelectionBoxes = function (v, get) {
    const def = BLOCKS[v & ID_MASK]; const s = 1 / 16; const m = v >>> META_SHIFT;
    if (def && def.tripwire) return [[0, s, 0, 1, (m & 2 ? 2.5 : 8) * s, 1]];
    if (def && def.tripwireHook) { const f = m & 3; return [[[5 * s, 0, 10 * s, 11 * s, 10 * s, 1], [5 * s, 0, 0, 11 * s, 10 * s, 6 * s], [10 * s, 0, 5 * s, 1, 10 * s, 11 * s], [0, 0, 5 * s, 6 * s, 10 * s, 11 * s]][f]]; }
    return sel(v, get);
  };

  // ---------------- tripwires ----------------
  const T = BlockLogic.Tripwire = {
    busy: 0,
    isHook: (v) => (v & ID_MASK) === BID.tripwire_hook,
    isWire: (v) => (v & ID_MASK) === BID.tripwire,
    // TripWireHookBlock.calculateState
    calc(dim, x, y, z, o = {}) {
      const v = dim.getBlock(x, y, z); if (!this.isHook(v) && !o.removing) return;
      const m = (o.removing ? o.oldV : v) >>> META_SHIFT; const f = m & 3; const D = DIRS[f];
      let j = -1, attached = true, powered = false; const wires = [];
      for (let k = 1; k < 42; k++) {
        const X = x + D[0] * k, Z = z + D[2] * k; let b = dim.getBlock(X, y, Z);
        if (this.isHook(b)) { if (((b >>> META_SHIFT) & 3) === OPP[f]) j = k; break; }
        if (!this.isWire(b) && k !== o.wireIdx) { attached = false; continue; }
        if (k === o.wireIdx && o.wireState !== undefined) b = o.wireState;
        if (!this.isWire(b)) { attached = false; continue; }
        const bm = b >>> META_SHIFT; powered = powered || (!(bm & 4) && !!(bm & 1)); wires.push(k);
      }
      attached = attached && j > 1 && !o.removing; powered = powered && attached;
      const nm = f | (attached ? 4 : 0) | (powered ? 8 : 0);
      this.busy++;
      try {
        const g = BlockLogic.game;
        if (!o.removing && nm !== m) {
          dim.setBlock(x, y, z, mkb(BID.tripwire_hook, nm));
          if (g) { if (!!(m & 4) !== attached) g.sound.at(attached ? 'block.tripwire.attach' : 'block.tripwire.detach', x, y, z, 1, 1); else if (!!(m & 8) !== powered) g.sound.at(powered ? 'block.tripwire.click_on' : 'block.tripwire.click_off', x, y, z, 0.4, powered ? 0.6 : 0.5); }
          if (powered && o.wireIdx) dim.scheduleTick(x, y, z, 10, 'hook');
        }
        if (j > 0) { const X = x + D[0] * j, Z = z + D[2] * j; const ov = dim.getBlock(X, y, Z); const want = OPP[f] | (attached ? 4 : 0) | (powered ? 8 : 0); if ((ov >>> META_SHIFT) !== want) dim.setBlock(X, y, Z, mkb(BID.tripwire_hook, want)); if (powered && o.wireIdx) dim.scheduleTick(X, y, Z, 10, 'hook'); }
        for (const k of wires) { const X = x + D[0] * k, Z = z + D[2] * k; const b = dim.getBlock(X, y, Z); if (!this.isWire(b)) continue; const bm = b >>> META_SHIFT; const want = attached ? bm | 2 : bm & ~2; if (want !== bm) dim.setBlock(X, y, Z, mkb(BID.tripwire, want)); }
      } finally { this.busy--; }
    },
    // TripWireBlock.updateSource: the hooks in line with a string
    updateSource(dim, x, y, z, wireState) {
      for (let d = 0; d < 4; d++) for (let k = 1; k < 42; k++) {
        const X = x + DIRS[d][0] * k, Z = z + DIRS[d][2] * k; const b = dim.getBlock(X, y, Z);
        if (this.isHook(b)) { if (((b >>> META_SHIFT) & 3) === OPP[d]) this.calc(dim, X, y, Z, { wireIdx: k, wireState }); break; }
        if (!this.isWire(b)) break;
      }
    },
    connections(dim, x, y, z) {
      return 0; let bits = 0;
      for (let d = 0; d < 4; d++) { const b = dim.getBlock(x + DIRS[d][0], y, z + DIRS[d][2]); if (this.isWire(b) || (this.isHook(b) && ((b >>> META_SHIFT) & 3) === OPP[d])) bits |= 8 << d; }
      return bits;
    },
    // anything inside the string's box (TripWireBlock.entityInside / checkPressed)
    occupied(g, dim, x, y, z) {
      const top = y + ((dim.getBlock(x, y, z) >>> META_SHIFT) & 2 ? 2.5 / 16 : 0.5);
      const hit = (e) => { if (!e || e.dim !== dim.id || e.removed || e.dead || e.spectator) return false; const w = (e.w || 0.6) / 2, h = e.h || 1.8; return e.x + w > x && e.x - w < x + 1 && e.z + w > z && e.z - w < z + 1 && e.y < top && e.y + h > y; };
      if (hit(g.player)) return true;
      for (const e of g.entities) if ((e.isMob || e.type === 'item' || e.type === 'arrow') && hit(e)) return true;
      return false;
    },
    press(g, dim, x, y, z) {
      const v = dim.getBlock(x, y, z); const m = v >>> META_SHIFT; if (m & 1) return;
      const nv = mkb(BID.tripwire, m | 1); dim.setBlock(x, y, z, nv); this.updateSource(dim, x, y, z, nv); dim.scheduleTick(x, y, z, 10, 'tripwire');
    },
  };
  const ch = BlockLogic.changed;
  BlockLogic.changed = function (dim, x, y, z, old, v) {
    const r = ch.apply(this, arguments);
    if (T.busy) return r;
    const oid = old & ID_MASK, nid = v & ID_MASK;
    if (oid === BID.tripwire && nid !== BID.tripwire) { const om = old >>> META_SHIFT; T.updateSource(dim, x, y, z, om & 4 ? undefined : mkb(BID.tripwire, om | 1)); }
    else if (nid === BID.tripwire && oid !== BID.tripwire) { const bits = T.connections(dim, x, y, z); const m = v >>> META_SHIFT; if ((m & 120) !== bits) { T.busy++; try { dim.setBlock(x, y, z, mkb(BID.tripwire, (m & 7) | bits)); } finally { T.busy--; } } T.updateSource(dim, x, y, z); }
    if (oid === BID.tripwire_hook && nid !== BID.tripwire_hook) { const f = (old >>> META_SHIFT) & 3; const D = DIRS[f]; for (let k = 1; k < 42; k++) { const b = dim.getBlock(x + D[0] * k, y, z + D[2] * k); if (T.isHook(b)) { if (((b >>> META_SHIFT) & 3) === OPP[f]) T.calc(dim, x + D[0] * k, y, z + D[2] * k); break; } if (!T.isWire(b)) break; if ((b >>> META_SHIFT) & 2) { T.busy++; try { dim.setBlock(x + D[0] * k, y, z + D[2] * k, mkb(BID.tripwire, (b >>> META_SHIFT) & ~2)); } finally { T.busy--; } } } }
    else if (nid === BID.tripwire_hook && oid !== BID.tripwire_hook) T.calc(dim, x, y, z);
    return r;
  };
  const nc = BlockLogic.neighborChanged;
  BlockLogic.neighborChanged = function (dim, x, y, z) {
    const r = nc.apply(this, arguments);
    const v = dim.getBlock(x, y, z);
    if (T.isWire(v) && !T.busy) { const bits = T.connections(dim, x, y, z); const m = v >>> META_SHIFT; if ((m & 120) !== bits) { T.busy++; try { dim.setBlock(x, y, z, mkb(BID.tripwire, (m & 7) | bits)); } finally { T.busy--; } } }
    return r;
  };
  const sup = BlockLogic.isSupported;
  BlockLogic.isSupported = function (dim, x, y, z, v, def) {
    if (def.tripwireHook) { const f = (v >>> META_SHIFT) & 3; const D = DIRS[OPP[f]]; return this.supportSolid(dim, x + D[0], y, z + D[2], f); }
    if (def.tripwire) return true;
    return sup.call(this, dim, x, y, z, v, def);
  };
  const st = BlockLogic.scheduledTick;
  BlockLogic.scheduledTick = function (dim, x, y, z, kind) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (kind === 'tripwire') { if (!T.isWire(v) || !((v >>> META_SHIFT) & 1)) return; if (this.game && T.occupied(this.game, dim, x, y, z)) { dim.scheduleTick(x, y, z, 10, 'tripwire'); return; } const nv = mkb(BID.tripwire, (v >>> META_SHIFT) & ~1); dim.setBlock(x, y, z, nv); T.updateSource(dim, x, y, z, nv); return; }
    if (kind === 'hook') { if (T.isHook(v)) T.calc(dim, x, y, z); return; }
    if (kind === 'fall' && def.suspicious) { if (this.canFallInto(dim.getBlock(x, y - 1, z))) { dim.setBlock(x, y, z, 0); const c = dim.chunk(x >> 4, z >> 4); if (c) c.blockEntities.delete(x + ',' + y + ',' + z); } return; }
    return st.apply(this, arguments);
  };
  // redstone: a powered hook gives 15 around it and strong power into the block it hangs on
  const wf = RS.weakFrom, sf = RS.strongFrom;
  RS.weakFrom = function (dim, x, y, z, d) { const v = dim.getBlock(x, y, z); if (T.isHook(v)) return (v >>> META_SHIFT) & 8 ? 15 : 0; return wf.call(this, dim, x, y, z, d); };
  RS.strongFrom = function (dim, x, y, z, d) { const v = dim.getBlock(x, y, z); if (T.isHook(v)) { const m = v >>> META_SHIFT; return (m & 8) && d === OPP[m & 3] ? 15 : 0; } return sf.call(this, dim, x, y, z, d); };
  // placing: hooks only on the side of a block (facing away from it); string becomes tripwire
  const tp = Game.prototype.tryPlace;
  Game.prototype.tryPlace = function (hit, stack, hand) {
    if (stack && stack.id === 'tripwire_hook') {
      if (!hit || hit.face >= 4 || this.player.gamemode === 'adventure') return false;
      const n = DIRS[hit.face]; const tx = hit.x + n[0], ty = hit.y, tz = hit.z + n[2]; const cur = this.dim.getBlock(tx, ty, tz);
      if (cur && !BLOCKS[cur & ID_MASK].replaceable) return false; if (!BlockLogic.supportSolid(this.dim, hit.x, hit.y, hit.z, hit.face)) return false;
      this.setPlaced(tx, ty, tz, mkb(BID.tripwire_hook, hit.face), BLOCKS[BID.tripwire_hook], stack, hand); return true;
    }
    return tp.call(this, hit, stack, hand);
  };
  // shears disarm a string before it breaks
  const bba = Game.prototype.breakBlockAt;
  Game.prototype.breakBlockAt = function (x, y, z, drops) {
    const v = this.dim.getBlock(x, y, z); const it = this.player && this.player.heldStack();
    if (T.isWire(v) && it && it.id === 'shears') { T.busy++; try { this.dim.setBlock(x, y, z, mkb(BID.tripwire, (v >>> META_SHIFT) | 4)); } finally { T.busy--; } }
    return bba.apply(this, arguments);
  };
  // entities walking into strings
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = gt.apply(this, arguments);
    const p = this.player; const dim = this.dim; if (!p || !dim || !this.world) return r;
    const check = (e) => {
      if (!e || e.removed || e.dead || e.spectator || e.dim !== dim.id) return; const w = (e.w || 0.6) / 2; const y = Math.floor(e.y + 0.01);
      for (let x = Math.floor(e.x - w); x <= Math.floor(e.x + w); x++) for (let z = Math.floor(e.z - w); z <= Math.floor(e.z + w); z++) { const v = dim.getBlock(x, y, z); if (T.isWire(v) && !((v >>> META_SHIFT) & 1)) { const top = y + ((v >>> META_SHIFT) & 2 ? 2.5 / 16 : 0.5); if (e.y < top) T.press(this, dim, x, y, z); } }
    };
    check(p); for (const e of this.entities) if ((e.isMob || e.type === 'item' || e.type === 'arrow') && Math.abs(e.x - p.x) < 64 && Math.abs(e.z - p.z) < 64) check(e);
    return r;
  };

  // ---------------- brushing suspicious sand and gravel ----------------
  const Brush = BlockLogic.Brush = {
    be(dim, x, y, z) { let be = dim.getBE(x, y, z); if (!be) { be = { type: 'brushable', x, y, z, table: null }; dim.setBE(x, y, z, be); } return be; },
    stage(n) { return n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : 3; },
    // BrushableBlockEntity.brush
    brush(g, dim, x, y, z, face) {
      const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK]; if (!def.suspicious) return false;
      const be = this.be(dim, x, y, z); const t = g.world.tickCount;
      if (be.cool > t) return false; be.cool = t + 10;
      if (be.item === undefined) { be.item = null; if (be.table && LOOT_TABLES[be.table]) { const out = rollLoot(be.table, RNG((be.bseed >>> 0) || (Math.random() * 4294967296 >>> 0))); be.item = out[0] || null; } }
      if (be.face === undefined) be.face = face;
      be.count = (be.count || 0) + 1; be.resetAt = t + 40; markBE(dim, be);
      const sfx = def.suspicious === 'sand' ? 'item.brush.brushing.sand' : 'item.brush.brushing.gravel';
      if (be.count >= 10) {
        const n = DIRS[be.face === undefined ? 5 : be.face];
        if (be.item) g.spawnItem(dim.id, x + 0.5 + n[0] * 0.7, y + 0.5 + Math.max(0, n[1]) * 0.7, z + 0.5 + n[2] * 0.7, be.item);
        const c = dim.chunk(x >> 4, z >> 4); if (c) c.blockEntities.delete(x + ',' + y + ',' + z);
        dim.setBlock(x, y, z, def.suspicious === 'sand' ? BID.sand : BID.gravel);
        g.sound.at(sfx + '.complete', x, y, z, 1, 1);
        return true;
      }
      g.sound.at(sfx, x, y, z, 1, 1);
      const s = this.stage(be.count); if (s !== ((v >>> META_SHIFT) & 3)) dim.setBlock(x, y, z, mkb(def.id, s));
      return false;
    },
    // BrushableBlockEntity.checkReset: two brushes lost every 4 ticks once 40 ticks pass without brushing
    tick(g, dim, be) {
      if (!be.count || g.world.tickCount < (be.resetAt || 0)) return;
      be.count = Math.max(0, be.count - 2); be.resetAt = g.world.tickCount + 4;
      const v = dim.getBlock(be.x, be.y, be.z); const def = BLOCKS[v & ID_MASK]; if (!def.suspicious) return;
      const s = this.stage(be.count); if (s !== ((v >>> META_SHIFT) & 3)) dim.setBlock(be.x, be.y, be.z, mkb(def.id, s));
    },
  };
  const tu = Game.prototype.tickUse;
  Game.prototype.tickUse = function () {
    const p = this.player; const s = p && p.heldStack();
    if (s && s.id === 'brush' && this.mouse.r && !UI.screen && !p.dead && !p.spectator) {
      const hit = this.raycast(this.reach()); const def = hit && BLOCKS[hit.v & ID_MASK];
      if (hit && def && def.suspicious) {
        const b = this.brushing && this.brushing.x === hit.x && this.brushing.y === hit.y && this.brushing.z === hit.z ? this.brushing : (this.brushing = { x: hit.x, y: hit.y, z: hit.z, t: 0 });
        b.t++;
        if (b.t % 2 === 0) { const n = DIRS[hit.face]; this.particles.colored(this.dim.id, hit.x + 0.5 + n[0] * 0.52, hit.y + 0.5 + n[1] * 0.52, hit.z + 0.5 + n[2] * 0.52, def.suspicious === 'sand' ? 0xdbcf9c : 0x8a8480, 2, 0.6, 0.05, 10); }
        if (b.t % 10 === 5) { this.swingHand(); if (Brush.brush(this, this.dim, hit.x, hit.y, hit.z, hit.face) && p.survivalLike) this.damageHeld(1); }
        return;
      }
      this.brushing = null;
    } else this.brushing = null;
    return tu.apply(this, arguments);
  };
  // brushable block entities tick with the others near the player
  const wt = World.prototype.tick;
  if (wt) World.prototype.tick = function () {
    const r = wt.apply(this, arguments);
    const g = this.game; if (!g || !g.dim || !g.player) return r;
    if (this.tickCount % 2 === 0) for (const c of g.dim.chunks.values()) { if (!c.blockEntities.size || Math.abs(c.cx * 16 - g.player.x) > 96 || Math.abs(c.cz * 16 - g.player.z) > 96) continue; for (const be of c.blockEntities.values()) if (be.type === 'brushable' && be.count) Brush.tick(g, g.dim, be); }
    return r;
  };
  // the item showing through the brushed face
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    const out = re.call(this, fr, partial);
    try {
      const r = this.renderer; if (!this.dim) return out; const cam = fr.cam; const m = M4.create();
      for (const c of this.dim.chunks.values()) {
        if (!c.blockEntities.size || Math.abs(c.cx * 16 + 8 - cam.x) > 40 || Math.abs(c.cz * 16 + 8 - cam.z) > 40) continue;
        for (const be of c.blockEntities.values()) {
          if (be.type !== 'brushable' || !be.item || !be.count || !ITEMS[be.item.id]) continue;
          const v = this.dim.getBlock(be.x, be.y, be.z); const s = (v >>> META_SHIFT) & 3; const f = be.face === undefined ? 5 : be.face; const n = DIRS[f];
          const k = 0.5 - 0.15 + s * 0.12; const im = r.itemMesh(be.item.id); M4.identity(m);
          if (f < 4) M4.ry(m, [Math.PI, 0, -Math.PI / 2, Math.PI / 2][f] + Math.PI); else M4.rx(m, f === 5 ? -Math.PI / 2 : Math.PI / 2);
          const sc = (im.flat ? 0.5 : 0.375) * im.scale * 1.6; M4.s(m, sc, sc, sc);
          const L = this.dim.getLight(be.x + n[0], be.y + n[1], be.z + n[2]); const light = L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15];
          r.drawCached(im, [be.x + 0.5 + n[0] * k - cam.x, be.y + 0.5 + n[1] * k - cam.y, be.z + 0.5 + n[2] * k - cam.z], m, light);
        }
      }
    } catch (e) { if (!this._brErr) { this._brErr = true; console.warn('brushable render', e); } }
    return out;
  };

  // ---------------- the jungle temple's lever puzzle ----------------
  const JunglePuzzle = BlockLogic.JunglePuzzle = {
    find(dim, x, y, z) { for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const c = dim.chunk((x >> 4) + dx, (z >> 4) + dz); if (!c) continue; for (const be of c.blockEntities.values()) if (be.type === 'jungle_puzzle' && be.levers.some(l => l[0] === x && l[1] === y && l[2] === z)) return be; } return null; },
    check(g, dim, be) {
      const states = be.levers.map(([x, y, z]) => (dim.getBlock(x, y, z) & ID_MASK) === BID.lever && ((dim.getBlock(x, y, z) >>> META_SHIFT) & 8) ? 1 : 0);
      const ok = states.every((s, i) => s === be.code[i]);
      if (ok && !be.open) { for (const [x, y, z] of be.door) dim.setBlock(x, y, z, 0); be.open = true; g.sound.at('block.piston.contract', be.door[0][0], be.door[0][1], be.door[0][2], 0.5, 0.7); markBE(dim, be); }
      else if (!ok && be.open) { if (be.door.every(([x, y, z]) => !(dim.getBlock(x, y, z) & ID_MASK))) { for (const [x, y, z] of be.door) dim.setBlock(x, y, z, BID.mossy_cobblestone); g.sound.at('block.piston.extend', be.door[0][0], be.door[0][1], be.door[0][2], 0.5, 0.7); } be.open = false; markBE(dim, be); }
    },
  };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const r = ib.apply(this, arguments);
    try { if (r && hit && (this.dim.getBlock(hit.x, hit.y, hit.z) & ID_MASK) === BID.lever) { const be = JunglePuzzle.find(this.dim, hit.x, hit.y, hit.z); if (be) JunglePuzzle.check(this, this.dim, be); } } catch (e) { console.warn('puzzle', e); }
    return r;
  };

  // ---------------- items: the heart of the sea, pottery sherds, the buried treasure map ----------------
  const add = (id, name, look, p) => { if (ITEMS[id]) return; texReg(id, 'item'); ITEM_LOOK[id] = look; const d = I(id, p || {}); d.name = name; };
  add('heart_of_the_sea', 'Heart of the Sea', ['gem', '#3a7ab8', '#7ac8f0', '#1a3a6a']);
  const SHERDS = ['angler', 'archer', 'arms_up', 'blade', 'brewer', 'burn', 'danger', 'explorer', 'flow', 'friend', 'guster', 'heart', 'heartbreak', 'howl', 'miner', 'mourner', 'plenty', 'prize', 'scrape', 'sheaf', 'shelter', 'skull', 'snort'];
  for (const s of SHERDS) add(s + '_pottery_sherd', 'Pottery Sherd', ['gem', '#a0583a', '#c87a52', '#6a3420']);
  const iname = itemName;
  itemName = function (id, stack) { if (id === 'filled_map' && stack && stack.treasure) return 'Buried Treasure Map'; return iname(id, stack); };

  // ---------------- loot tables (1.21.11) ----------------
  const G = (a, b, t) => ({ ench: [a, b], treasure: !!t }), RB = { randomBook: true };
  Object.assign(LOOT_TABLES, {
    desert_pyramid: [
      { rolls: [2, 4], entries: [['diamond', 5, 1, 3], ['iron_ingot', 15, 1, 5], ['gold_ingot', 15, 2, 7], ['emerald', 15, 1, 3], ['bone', 25, 4, 6], ['spider_eye', 25, 1, 3], ['rotten_flesh', 25, 3, 7], ['saddle', 20], ['iron_horse_armor', 15], ['golden_horse_armor', 10], ['diamond_horse_armor', 5], ['enchanted_book', 20, 1, 1, RB], ['golden_apple', 20], ['enchanted_golden_apple', 2], [null, 15]] },
      { rolls: [4, 4], entries: [['bone', 10, 1, 8], ['gunpowder', 10, 1, 8], ['rotten_flesh', 10, 1, 8], ['string', 10, 1, 8], ['sand', 10, 1, 8]] },
      { rolls: [1, 1], entries: [[null, 6], ['dune_armor_trim_smithing_template', 1]] },
    ],
    desert_pyramid_archaeology: [{ rolls: [1, 1], entries: [['archer_pottery_sherd', 1], ['miner_pottery_sherd', 1], ['prize_pottery_sherd', 1], ['skull_pottery_sherd', 1], ['diamond', 1], ['tnt', 1], ['gunpowder', 1], ['emerald', 1]] }],
    jungle_temple: [
      { rolls: [2, 6], entries: [['diamond', 3, 1, 3], ['iron_ingot', 10, 1, 5], ['gold_ingot', 15, 2, 7], ['emerald', 2, 1, 3], ['bone', 20, 4, 6], ['rotten_flesh', 16, 3, 7], ['saddle', 3], ['iron_horse_armor', 1], ['golden_horse_armor', 1], ['diamond_horse_armor', 1], ['enchanted_book', 1, 1, 1, { book30: true }], ['bamboo', 15, 1, 3]] },
      { rolls: [1, 1], entries: [[null, 2], ['wild_armor_trim_smithing_template', 1]] },
    ],
    igloo_chest: [
      { rolls: [2, 8], entries: [['apple', 15, 1, 3], ['coal', 15, 1, 4], ['gold_nugget', 10, 1, 3], ['stone_axe', 2], ['rotten_flesh', 10], ['emerald', 1], ['wheat', 10, 2, 3]] },
      { rolls: [1, 1], entries: [['golden_apple', 1]] },
    ],
    shipwreck_supply: [
      { rolls: [3, 10], entries: [['paper', 8, 1, 12], ['potato', 7, 2, 6], ['moss_block', 7, 1, 4], ['poisonous_potato', 7, 2, 6], ['carrot', 7, 4, 8], ['wheat', 7, 8, 21], ['suspicious_stew', 10], ['coal', 6, 2, 8], ['rotten_flesh', 5, 5, 24], ['pumpkin', 2, 1, 3], ['bamboo', 2, 1, 3], ['gunpowder', 3, 1, 5], ['tnt', 1, 1, 2], ['leather_helmet', 3, 1, 1, G(5, 15)], ['leather_chestplate', 3, 1, 1, G(5, 15)], ['leather_leggings', 3, 1, 1, G(5, 15)], ['leather_boots', 3, 1, 1, G(5, 15)]] },
      { rolls: [1, 1], entries: [[null, 5], ['coast_armor_trim_smithing_template', 1]] },
    ],
    shipwreck_map: [
      { rolls: [1, 1], entries: [['filled_map', 1, 1, 1, { treasureMap: true }]] },
      { rolls: [3, 3], entries: [['compass', 1], ['map', 1], ['clock', 1], ['paper', 20, 1, 10], ['feather', 10, 1, 5], ['book', 5, 1, 5]] },
      { rolls: [1, 1], entries: [[null, 5], ['coast_armor_trim_smithing_template', 1]] },
    ],
    shipwreck_treasure: [
      { rolls: [3, 6], entries: [['iron_ingot', 90, 1, 5], ['gold_ingot', 10, 1, 5], ['emerald', 40, 1, 5], ['diamond', 5], ['experience_bottle', 5]] },
      { rolls: [2, 5], entries: [['iron_nugget', 50, 1, 10], ['gold_nugget', 10, 1, 10], ['lapis_lazuli', 20, 1, 10]] },
      { rolls: [1, 1], entries: [[null, 5], ['coast_armor_trim_smithing_template', 1]] },
    ],
    buried_treasure: [
      { rolls: [1, 1], entries: [['heart_of_the_sea', 1]] },
      { rolls: [5, 8], entries: [['iron_ingot', 20, 1, 4], ['gold_ingot', 10, 1, 4], ['tnt', 5, 1, 2]] },
      { rolls: [1, 3], entries: [['emerald', 5, 4, 8], ['diamond', 5, 1, 2], ['prismarine_crystals', 5, 1, 5]] },
      { rolls: [0, 1], entries: [['leather_chestplate', 1], ['iron_sword', 1]] },
      { rolls: [2, 2], entries: [['cooked_cod', 1, 2, 4], ['cooked_salmon', 1, 2, 4]] },
      { rolls: [0, 2], entries: [['potion', 1, 1, 1, { potion: 'water_breathing' }]] },
    ],
    trail_ruins_archaeology_common: [{ rolls: [1, 1], entries: [['emerald', 2], ['wheat', 2], ['wooden_hoe', 2], ['clay_ball', 2], ['brick', 2], ['yellow_dye', 2], ['blue_dye', 2], ['light_blue_dye', 2], ['white_dye', 2], ['orange_dye', 2], ['red_candle', 2], ['green_candle', 2], ['purple_candle', 2], ['brown_candle', 2], ['magenta_stained_glass_pane', 1], ['pink_stained_glass_pane', 1], ['blue_stained_glass_pane', 1], ['light_blue_stained_glass_pane', 1], ['red_stained_glass_pane', 1], ['yellow_stained_glass_pane', 1], ['purple_stained_glass_pane', 1], ['spruce_hanging_sign', 1], ['oak_hanging_sign', 1], ['gold_nugget', 1], ['coal', 1], ['wheat_seeds', 1], ['beetroot_seeds', 1], ['dead_bush', 1], ['flower_pot', 1], ['string', 1], ['lead', 1]] }],
    trail_ruins_archaeology_rare: [{ rolls: [1, 1], entries: [['burn_pottery_sherd', 1], ['danger_pottery_sherd', 1], ['friend_pottery_sherd', 1], ['heart_pottery_sherd', 1], ['heartbreak_pottery_sherd', 1], ['howl_pottery_sherd', 1], ['sheaf_pottery_sherd', 1], ['wayfinder_armor_trim_smithing_template', 1], ['raiser_armor_trim_smithing_template', 1], ['shaper_armor_trim_smithing_template', 1], ['host_armor_trim_smithing_template', 1], [null, 1]] }],
  });
  // entries with options: a random enchanted book, a book enchanted at level 30 with treasure, a fixed potion, a treasure map
  const rl = rollLoot;
  rollLoot = function (table, r) {
    const T = LOOT_TABLES[table]; if (!T || !T.some(p => p.entries.some(e => e[4] && (e[4].randomBook || e[4].book30 || e[4].potion || e[4].treasureMap)))) return rl(table, r);
    const out = [];
    for (const pool of T) {
      const n = pool.rolls[0] + Math.floor(r() * (pool.rolls[1] - pool.rolls[0] + 1)); const total = pool.entries.reduce((a, e) => a + e[1], 0);
      for (let i = 0; i < n; i++) {
        let k = r() * total; let e = pool.entries[0]; for (const x of pool.entries) { k -= x[1]; if (k < 0) { e = x; break; } }
        if (!e[0] || !ITEMS[e[0]]) continue;
        const s = makeStack(e[0], e[2] ? e[2] + Math.floor(r() * (e[3] - e[2] + 1)) : 1); const o = e[4] || {};
        if (o.ench) { const lv = o.ench[0] + Math.floor(r() * (o.ench[1] - o.ench[0] + 1)); const list = selectEnchantments(new JavaRandom(Math.floor(r() * 2147483647)), s.id, lv); if (list.length) { s.ench = {}; for (const [en, l] of list) s.ench[en] = l; } }
        if (o.randomBook) { const keys = Object.keys(ENCHANTS).filter(k => !/curse/.test(k)); const en = keys[Math.floor(r() * keys.length)]; s.stored = { [en]: 1 + Math.floor(r() * (ENCHANTS[en][1] || 1)) }; }
        if (o.book30) { const list = selectEnchantments(new JavaRandom(Math.floor(r() * 2147483647)), 'book', 30, true); if (list.length) { s.stored = {}; for (const [en, l] of list) s.stored[en] = l; } }
        if (o.potion) s.potion = o.potion;
        if (o.treasureMap) { const m = TreasureMap.make(r); if (!m) { out.push(makeStack('map', 1)); continue; } Object.assign(s, m); }
        out.push(s);
      }
    }
    return out;
  };
  // ExplorationMapFunction (buried treasure, decoration red X, zoom 1): the explorer preview of land and water
  const TreasureMap = {
    pos: null,
    make() {
      const g = Game.instance; const P = this.pos; if (!g || !g.world || !g.worldGen || !P || typeof BuriedTreasure === 'undefined') return null;
      const t = BuriedTreasure.nearest(g.worldGen, P.x, P.z, 50); if (!t) return null;
      const id = Maps.create(g, t.x, t.z, 1, 0); const d = Maps.get(g, id); d.targets = [{ x: t.x, z: t.z, type: 'red_x' }]; d.explorer = true;
      const wg = g.worldGen; const sc = 2;
      for (let iz = 0; iz < 128; iz++) for (let ix = 0; ix < 128; ix++) {
        const wx = d.cx + (ix - 64) * sc, wz = d.cz + (iz - 64) * sc; const b = wg.biomeAt2 ? wg.biomeAt2(wx, wz).name : 'plains';
        const water = /ocean|river/.test(b); // MapItem.renderBiomePreviewMap: water in orange stripes, land left blank
        if (water && ((ix + iz) & 3) < 2) d.px[iz * 128 + ix] = Maps.rgb565(Maps.shade(0xD87F33, (ix & 1) ? 1 : 2)) || 1;
        else if (!water) d.px[iz * 128 + ix] = Maps.rgb565(Maps.shade(0xC2AF89, 1)) || 1;
      }
      d.dirty = true; Maps.pack(d);
      return { map: id, treasure: true };
    },
  };
  const fl = fillLoot;
  fillLoot = function (be) { TreasureMap.pos = { x: be.x, z: be.z }; try { return fl(be); } finally { TreasureMap.pos = null; } };
  // the red X on the map
  const mc = Maps.canvas;
  Maps.canvas = function (d) {
    const fresh = d.dirty || !d._cv; const cv = mc.call(this, d);
    if (fresh && d.targets) { const x = cv.getContext('2d'); const sc = 1 << d.scale; for (const t of d.targets) { const mx = (t.x - d.cx) / sc + 64, mz = (t.z - d.cz) / sc + 64; if (mx < 0 || mz < 0 || mx >= 128 || mz >= 128) continue; if (Assets.gui.map_red_x) x.drawImage(Assets.gui.map_red_x, mx - 4, mz - 4, 8, 8); else { x.strokeStyle = '#c00'; x.lineWidth = 2; x.beginPath(); x.moveTo(mx - 3, mz - 3); x.lineTo(mx + 3, mz + 3); x.moveTo(mx + 3, mz - 3); x.lineTo(mx - 3, mz + 3); x.stroke(); } } }
    return cv;
  };
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) { const res = await ap.call(this, g, files); try { const f = 'assets/minecraft/textures/map/decorations/red_x.png'; if (files.has(f)) this.gui.map_red_x = await this.decodePNG(files.get(f)); } catch (e) { } return res; };
  // generated entities: the igloo's villager and zombie villager (and any other structure mob)
  GenSpawns.handlers.struct_mob = (g, dim, be) => { if (!MOB_TYPES[be.mob]) return; const m = new Mob(g, dim.id, be.ex, be.ey, be.ez, be.mob); m.persistent = true; g.addEntity(m); };

  // ---------------- /locate structure ----------------
  const LOCATE = ['bastion_remnant', 'buried_treasure', 'desert_pyramid', 'fortress', 'igloo', 'jungle_pyramid', 'shipwreck', 'trail_ruins', 'village'];
  const Locate = BlockLogic.Locate = {
    find(g, kind, x, z) {
      const wg = g.worldGen; if (!wg) return null;
      if (kind === 'buried_treasure') return BuriedTreasure.nearest(wg, x, z, 100);
      let best = null, bd = 1e30; const consider = (px, pz) => { const d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; best = { x: px, z: pz }; } };
      if (kind === 'fortress' || kind === 'bastion_remnant') {
        const rx0 = Math.floor((x >> 4) / 27), rz0 = Math.floor((z >> 4) / 27);
        for (let r = 0; r <= 12 && !best; r++) for (let rx = rx0 - r; rx <= rx0 + r; rx++) for (let rz = rz0 - r; rz <= rz0 + r; rz++) { if (Math.max(Math.abs(rx - rx0), Math.abs(rz - rz0)) !== r) continue; const s = kind === 'fortress' ? Fortress.startIn(wg, rx, rz) : Bastion.startIn(wg, rx, rz); if (s) consider(s[0] * 16 + (kind === 'fortress' ? 2 : 8), s[1] * 16 + (kind === 'fortress' ? 2 : 8)); }
        return best;
      }
      if (kind === 'village') { if (!wg.villageAt) return null; const S = 34 * 16; const rx0 = Math.floor(x / S), rz0 = Math.floor(z / S); for (let r = 0; r <= 12 && !best; r++) for (let rx = rx0 - r; rx <= rx0 + r; rx++) for (let rz = rz0 - r; rz <= rz0 + r; rz++) { if (Math.max(Math.abs(rx - rx0), Math.abs(rz - rz0)) !== r) continue; const v = wg.villageAt(rx, rz); if (v) consider((v.x0 + v.x1) >> 1, (v.z0 + v.z1) >> 1); } return best; }
      const def = OWS.defs.find(d => d.name === kind); if (!def || !wg.biomeAt2) return null; const S = def.spacing * 16; const rx0 = Math.floor(x / S), rz0 = Math.floor(z / S);
      for (let r = 0; r <= 16 && !best; r++) for (let rx = rx0 - r; rx <= rx0 + r; rx++) for (let rz = rz0 - r; rz <= rz0 + r; rz++) { if (Math.max(Math.abs(rx - rx0), Math.abs(rz - rz0)) !== r) continue; const L = OWS.layout(wg, def, rx, rz); if (L) consider((L.bb.x0 + L.bb.x1) >> 1, (L.bb.z0 + L.bb.z1) >> 1); }
      return best;
    },
  };
  const bd = Commands.build;
  Commands.build = function () { const r = bd.apply(this, arguments); this.defs.locate = { usage: '/locate structure <structure>', v: [[{ lit: ['structure'] }, { name: 'structure', type: 'enum', values: LOCATE.concat(LOCATE.map(s => 'minecraft:' + s)) }]] }; return r; };
  Commands.exec.locate = function (g, a) {
    const kind = String(a.structure).replace(/^minecraft:/, ''); const p = g.player;
    const nether = kind === 'fortress' || kind === 'bastion_remnant'; if (nether !== (p.dim === 1)) throw new CmdError('Could not find a structure of type "minecraft:' + kind + '" nearby', 0);
    const t = Locate.find(g, kind, Math.floor(p.x), Math.floor(p.z)); if (!t) throw new CmdError('Could not find a structure of type "minecraft:' + kind + '" nearby', 0);
    const dist = Math.round(Math.hypot(t.x - p.x, t.z - p.z));
    return 'The nearest minecraft:' + kind + ' is at [' + t.x + ', ~, ' + t.z + '] (' + dist + ' blocks away)';
  };
})();
