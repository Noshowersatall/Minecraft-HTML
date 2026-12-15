// ===== Vibrations and the calibrated sculk sensor =====
// Vibes: game events with their frequencies (steps, blocks placed and broken, doors, containers, eating, damage,
// explosions, projectiles...) travel to the sculk sensors in range, one tick a block, stopped by wool in between; wool
// and carpets underfoot dampen steps. The calibrated sculk sensor (16 block range) only listens to the frequency its
// amethyst side receives as a redstone signal. This replaces Sculk.scan / Sculk.vibrate (game/world/overworld/cherry-mangrove-sculk.js).
(function () {
  const G = () => BlockLogic.game || Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const K = (d, x, y, z) => d + ':' + x + ',' + y + ',' + z;
  const notify = (dim, x, y, z) => { const v = dim.getBlock(x, y, z); BlockLogic.changed(dim, x, y, z, v, v); };
  const onServer = () => !(typeof Net !== 'undefined' && Net.isClient);
  const WOOL = new Uint8Array(1024), DAMP = new Uint8Array(1024);
  for (const b of BLOCKS) { if (/_wool$/.test(b.name)) WOOL[b.id] = DAMP[b.id] = 1; if (/_carpet$/.test(b.name) && b.name !== 'moss_carpet' && b.name !== 'pale_moss_carpet') DAMP[b.id] = 1; }
  const Vibes = window.Vibes = {
    pending: [], lastFreq: new Map(), sensorState: new Map(),
    occluded(dim, x0, y0, z0, x1, y1, z1) {
      const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0); const n = Math.ceil(L / 0.25); const sb = [Math.floor(x0), Math.floor(y0), Math.floor(z0)], eb = [Math.floor(x1), Math.floor(y1), Math.floor(z1)];
      for (let i = 1; i < n; i++) { const t = i / n; const bx = Math.floor(x0 + (x1 - x0) * t), by = Math.floor(y0 + (y1 - y0) * t), bz = Math.floor(z0 + (z1 - z0) * t); if ((bx === sb[0] && by === sb[1] && bz === sb[2]) || (bx === eb[0] && by === eb[1] && bz === eb[2])) continue; if (WOOL[dim.getBlock(bx, by, bz) & ID_MASK]) return true; }
      return false;
    },
    inputOf(dim, x, y, z, f) { // the calibration signal on the amethyst side
      const nx = x + DIRS[f][0], nz = z + DIRS[f][2]; const nv = dim.getBlock(nx, y, nz);
      let p = RS.weakFrom(dim, nx, y, nz, OPP[f]); if (RS.isSolid(nv)) p = Math.max(p, RS.weakLevel(dim, nx, y, nz));
      if ((nv & ID_MASK) === BID.redstone_wire) p = Math.max(p, M(nv) & 15);
      return p;
    },
    emit(g, dim, x, y, z, freq, byPlayer) {
      if (!g || !dim || !g.world || typeof Sculk === 'undefined' || g.dim !== dim) return false;
      let heard = false; const now = g.world.tickCount;
      for (const [sx, sy, sz] of Sculk.sensors) {
        const v = dim.getBlock(sx, sy, sz); const id = v & ID_MASK; const cal = id === BID.calibrated_sculk_sensor; if (id !== BID.sculk_sensor && !cal) continue;
        if (M(v) & 3) continue; // active or cooling down
        const range = cal ? 16 : 8; const dist = Math.hypot(sx + 0.5 - x, sy + 0.5 - y, sz + 0.5 - z); if (dist > range) continue;
        if (cal) { const want = this.inputOf(dim, sx, sy, sz, (M(v) >> 2) & 3); if (want > 0 && want !== freq) continue; }
        if (this.occluded(dim, x, y, z, sx + 0.5, sy + 0.5, sz + 0.5)) continue;
        const power = Math.max(1, 15 - Math.floor(15 * dist / range));
        const k = K(dim.id, sx, sy, sz); const at = now + Math.floor(dist);
        const old = this.pending.find(q => q.k === k);
        if (old) { if (dist < old.dist) Object.assign(old, { at, power, freq, dist, byPlayer }); } else this.pending.push({ k, x: sx, y: sy, z: sz, at, power, freq, dist, byPlayer, cal });
        heard = true;
      }
      return heard;
    },
    tick(g) {
      if (!this.pending.length) return; const dim = g.dim; const now = g.world.tickCount;
      for (let i = this.pending.length - 1; i >= 0; i--) {
        const q = this.pending[i]; if (q.at > now) continue; this.pending.splice(i, 1);
        const v = dim.getBlock(q.x, q.y, q.z); const id = v & ID_MASK; if (M(v) & 3) continue;
        this.lastFreq.set(q.k, q.freq);
        if (id === BID.sculk_sensor) { dim.setBlock(q.x, q.y, q.z, mkb(id, 1 | (q.power << 2))); dim.scheduleTick(q.x, q.y, q.z, 30, 'sensor'); }
        else if (id === BID.calibrated_sculk_sensor) { this.sensorState.set(q.k, q.power); dim.setBlock(q.x, q.y, q.z, mkb(id, (M(v) & ~3) | 1)); dim.scheduleTick(q.x, q.y, q.z, 10, 'csensor'); }
        else continue;
        g.sound.at('block.sculk_sensor.clicking', q.x + 0.5, q.y + 0.5, q.z + 0.5, 1, 0.8 + Math.random() * 0.2, 'block');
        if (g.particles) g.particles.colored(dim.id, q.x + 0.5, q.y + 0.6, q.z + 0.5, 0x2ad0e0, 6, 0.6, 0.04, 14);
        if (q.byPlayer) for (const [hx, hy, hz] of Sculk.shriekers || []) if (Math.hypot(hx - q.x, hy - q.y, hz - q.z) <= 8) Sculk.shriek(g, hx, hy, hz);
      }
    },
    // the vibration a block change makes (GameEvent frequencies), or 0
    blockFreq(old, v) {
      const oid = old & ID_MASK, nid = v & ID_MASK; const od = BLOCKS[oid], nd = BLOCKS[nid];
      if (od.fluid || nd.fluid || od.fire || nd.fire) return 0;
      if (oid === nid) {
        const om = M(old), nm = M(v);
        if (nd.door || nd.trapdoor || nd.gate) return ((om ^ nm) & 4) ? ((nm & 4) ? 10 : 9) : 0;
        if (nd.redstone === 'button' || nid === BID.lever) return ((om ^ nm) & 8) ? ((nm & 8) ? 10 : 9) : 0;
        if (nd.redstone === 'plate' && !nd.weight) return ((om ^ nm) & 1) ? ((nm & 1) ? 10 : 9) : 0;
        return 0;
      }
      if (nd.sculkSensor || od.sculkSensor || nd.calibrated || od.calibrated || nid === BID.sculk_shrieker || oid === BID.sculk_shrieker) return 0;
      if (!oid) return 13; if (!nid) return 12; return 11;
    },
  };
  // Sculk (98_biomes): scan both kinds of sensor, a little further; vibrations go through Vibes
  if (typeof Sculk !== 'undefined') {
    Sculk.scan = function (g) {
      const p = g.player, d = g.dim; const out = [], sh = []; const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z);
      const A = BID.sculk_sensor, C = BID.calibrated_sculk_sensor, S1 = BID.shrieker, S2 = BID.sculk_shrieker;
      for (let dx = -18; dx <= 18; dx++) for (let dz = -18; dz <= 18; dz++) for (let dy = -12; dy <= 12; dy++) { const id = d.getBlock(bx + dx, by + dy, bz + dz) & ID_MASK; if (id === A || id === C) out.push([bx + dx, by + dy, bz + dz]); else if (id === S1 || id === S2) sh.push([bx + dx, by + dy, bz + dz]); }
      this.sensors = out; this.shriekers = sh;
    };
    Sculk.vibrate = function (g, x, y, z, byPlayer, freq) {
      if (freq === undefined) { freq = 1; // a step: nothing from sneaking (handled by the caller) or from wool and carpets underfoot
        const d = g.dim; if (DAMP[d.getBlock(Math.floor(x), Math.floor(y - 0.2), Math.floor(z)) & ID_MASK] || DAMP[d.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)) & ID_MASK]) return false; }
      return Vibes.emit(g, g.dim, x, y, z, freq, byPlayer);
    };
  }
  const wf = RS.weakFrom;
  RS.weakFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'csensor') { const m = M(v); if ((m & 3) !== 1 || d === ((m >> 2) & 3)) return 0; return Vibes.sensorState.get(K(dim.id, x, y, z)) || 0; }
    return wf.apply(this, arguments);
  };
  const sf = RS.strongFrom;
  RS.strongFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'csensor') { const m = M(v); if ((m & 3) !== 1 || d !== 4) return 0; return Vibes.sensorState.get(K(dim.id, x, y, z)) || 0; }
    return sf.apply(this, arguments);
  };
  const bst = BlockLogic.scheduledTick;
  BlockLogic.scheduledTick = function (dim, x, y, z, kind) {
    const v = dim.getBlock(x, y, z); const id = v & ID_MASK; const m = M(v);
    if (kind === 'csensor') { if (id !== BID.calibrated_sculk_sensor) return; if ((m & 3) === 1) { dim.setBlock(x, y, z, mkb(id, (m & ~3) | 2)); dim.scheduleTick(x, y, z, 10, 'csensor'); const g = G(); if (g) g.sound.at('block.sculk_sensor.clicking_stop', x + 0.5, y + 0.5, z + 0.5, 1, 1, 'block'); } else if ((m & 3) === 2) dim.setBlock(x, y, z, mkb(id, m & ~3)); return; }
    return bst.apply(this, arguments);
  };
  // a block entity marks a calibrated sensor; block changes make vibrations
  const chg = BlockLogic.changed;
  BlockLogic.changed = function (dim, x, y, z, old, v) {
    const id = v & ID_MASK;
    if (id === BID.calibrated_sculk_sensor && !dim.getBE(x, y, z)) dim.setBE(x, y, z, { type: 'calibrated_sculk_sensor', x, y, z });
    const r = chg.apply(this, arguments);
    const g = BlockLogic.game; if (g && g.dim === dim && old !== v && typeof Sculk !== 'undefined' && Sculk.sensors.length) { const f = Vibes.blockFreq(old, v); if (f) Vibes.emit(g, dim, x + 0.5, y + 0.5, z + 0.5, f, true); }
    return r;
  };
  // placing: the calibrated sensor's amethyst side faces away from you
  const sp = Game.prototype.setPlaced;
  Game.prototype.setPlaced = function (tx, ty, tz, v, def, stack, hand) {
    if (def && def.calibrated) { const f = OPP[this.playerFacing()]; return sp.call(this, tx, ty, tz, mkb(def.id, (M(v) & 32) | (f << 2)), def, stack, hand); }
    return sp.apply(this, arguments);
  };
  // containers make vibrations when opened and closed
  const uo = UI.open;
  UI.open = function (name, data) {
    const r = uo.apply(this, arguments);
    try { const g = G(); const be = data && data.be; if (g && g.dim && be && !be.ender && CONTAINER_SCREENS.includes(name)) { data._dim = g.dim; Vibes.emit(g, g.dim, be.x + 0.5, be.y + 0.5, be.z + 0.5, 10, true); } } catch (e) { }
    return r;
  };
  const uc = UI.close;
  UI.close = function () {
    const d = this.data; const r = uc.apply(this, arguments);
    try { const g = G(); if (d && d.be && !d.be.ender && d._dim && g) Vibes.emit(g, d._dim, d.be.x + 0.5, d.be.y + 0.5, d.be.z + 0.5, 9, true); } catch (e) { }
    return r;
  };
  const gd = getBlockDrops;
  getBlockDrops = function (v, tool, silk, fortune) {
    const id = v & ID_MASK; const d = BLOCKS[id];
    if (id === BID.calibrated_sculk_sensor) return silk ? [makeStack('calibrated_sculk_sensor', 1)] : [];
    return gd.apply(this, arguments);
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = M(v); const n = def.name;
    if (def.calibrated) return { name: n, props: { facing: FACING_NAMES[(m >> 2) & 3], sculk_sensor_phase: ['inactive', 'active', 'cooldown'][m & 3] || 'inactive', power: 0, waterlogged: !!(m & 32) } };
    return vs.apply(this, arguments);
  };
  const s = 1 / 16;
  const bc = blockCollision; blockCollision = function (v, get) { const d = BLOCKS[v & ID_MASK]; if (d.calibrated) return [[0, 0, 0, 1, 8 * s, 1]]; return bc.apply(this, arguments); };
  const bs = blockSelectionBoxes; blockSelectionBoxes = function (v, get) { const d = BLOCKS[v & ID_MASK]; if (d.calibrated) return [[0, 0, 0, 1, 8 * s, 1]]; return bs.apply(this, arguments); };
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    if (def.calibrated) return [{ from: [0, 0, 0], to: [16, 8, 16], faces: allFaces(TL('sculk_sensor_side')) }];
    return bb.apply(this, arguments);
  };
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const eating = this.eating;
    const r = tk.apply(this, arguments);
    const p = this.player, w = this.world; if (!p || !w || !this.dim) return r;
    try {
      if (eating && !this.eating && eating.t >= (eating.total || 32) - 2) Vibes.emit(this, this.dim, p.x, p.y + 1, p.z, 8, true);
      Vibes.tick(this);
    } catch (e) { console.warn('redstone blocks', e); }
    return r;
  };
  // damage, deaths and explosions are vibrations too
  const mh = Mob.prototype.hurt; Mob.prototype.hurt = function () { const r = mh.apply(this, arguments); if (r && this.game && this.game.dim && this.dim === this.game.dim.id) Vibes.emit(this.game, this.game.dim, this.x, this.y + this.h / 2, this.z, this.dead ? 15 : 7, false); return r; };
  const ph = Player.prototype.hurt; Player.prototype.hurt = function () { const r = ph.apply(this, arguments); const g = this.game || Game.instance; if (r && g && g.dim && this === g.player) Vibes.emit(g, g.dim, this.x, this.y + 0.9, this.z, this.dead ? 15 : 7, true); return r; };
  const ex = Game.prototype.explode; Game.prototype.explode = function (dimId, x, y, z) { const r = ex.apply(this, arguments); if (this.dim && this.dim.id === dimId) Vibes.emit(this, this.dim, x, y, z, 15, false); return r; };
  // recipe, sounds
  shaped('calibrated_sculk_sensor', 1, [' A ', 'ASA'], { A: 'amethyst_shard', S: 'sculk_sensor' });
  FeatureKit.sounds(['block.sculk_sensor.clicking', 'block.sculk_sensor.clicking_stop']);
})();
