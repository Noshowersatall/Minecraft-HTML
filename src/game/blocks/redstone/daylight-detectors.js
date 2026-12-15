// ===== Daylight detectors =====
// DaylightDetectorBlock: every 20 ticks, power from the sky light and the sun's angle; right-click switches to inverted
// (night) mode.
(function () {
  const G = () => BlockLogic.game || Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const K = (d, x, y, z) => d + ':' + x + ',' + y + ',' + z;
  const notify = (dim, x, y, z) => { const v = dim.getBlock(x, y, z); BlockLogic.changed(dim, x, y, z, v, v); };
  const onServer = () => !(typeof Net !== 'undefined' && Net.isClient);
  const Daylight = window.Daylight = {
    update(g, dim, x, y, z) {
      const v = dim.getBlock(x, y, z); if ((v & ID_MASK) !== BID.daylight_detector || dim.id !== 0) return;
      const m = M(v); const inv = !!(m & 16); const w = g.world;
      let i = (dim.getLight(x, y, z) >> 4) - Math.floor(w.skyDarken());
      let f = w.celestialAngle() * Math.PI * 2;
      if (inv) i = 15 - i; else if (i > 0) { const f1 = f < Math.PI ? 0 : Math.PI * 2; f += (f1 - f) * 0.2; i = Math.round(i * Math.cos(f)); }
      i = Math.max(0, Math.min(15, i));
      if (i !== (m & 15)) dim.setBlock(x, y, z, mkb(BID.daylight_detector, (m & 16) | i));
    },
  };
  // a block entity marks it so it is updated every 20 ticks
  const chg = BlockLogic.changed;
  BlockLogic.changed = function (dim, x, y, z, old, v) {
    const id = v & ID_MASK;
    if (id === BID.daylight_detector && !dim.getBE(x, y, z)) dim.setBE(x, y, z, { type: 'daylight_detector', x, y, z });
    return chg.apply(this, arguments);
  };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const dim = this.dim; const def = BLOCKS[hit.v & ID_MASK]; const p = this.player; const held = p.heldStack();
    if (def.interact !== 'daylight' || p.gamemode === 'spectator' || p.gamemode === 'adventure') return ib.call(this, hit);
    { const m = M(hit.v); dim.setBlock(hit.x, hit.y, hit.z, mkb(def.id, (m & 15) ^ (m & 16) ^ 16)); Daylight.update(this, dim, hit.x, hit.y, hit.z); this.swingHand(); return true; }
    return ib.call(this, hit);
  };
  const wf = RS.weakFrom;
  RS.weakFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'daylight') return M(v) & 15;
    return wf.apply(this, arguments);
  };
  const sf = RS.strongFrom;
  RS.strongFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'daylight') return 0;
    return sf.apply(this, arguments);
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = M(v); const n = def.name;
    if (def.daylight) return { name: n, props: { inverted: !!(m & 16), power: m & 15 } };
    return vs.apply(this, arguments);
  };
  const s = 1 / 16;
  const bc = blockCollision; blockCollision = function (v, get) { const d = BLOCKS[v & ID_MASK]; if (d.daylight) return [[0, 0, 0, 1, 6 * s, 1]]; return bc.apply(this, arguments); };
  const bs = blockSelectionBoxes; blockSelectionBoxes = function (v, get) { const d = BLOCKS[v & ID_MASK]; if (d.daylight) return [[0, 0, 0, 1, 6 * s, 1]]; return bs.apply(this, arguments); };
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    if (def.daylight) return [{ from: [0, 0, 0], to: [16, 6, 16], faces: { up: TL(M(v) & 16 ? 'daylight_detector_inverted_top' : 'daylight_detector_top'), down: TL('daylight_detector_side'), north: TL('daylight_detector_side'), south: TL('daylight_detector_side'), west: TL('daylight_detector_side'), east: TL('daylight_detector_side') } }];
    return bb.apply(this, arguments);
  };
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    const p = this.player, w = this.world; if (!p || !w || !this.dim) return r;
    try {
      if (onServer() && w.tickCount % 20 === 0) {
        const pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4;
        for (const c of this.dim.chunks.values()) {
          if (!c.blockEntities || !c.blockEntities.size || Math.abs(c.cx - pcx) > 10 || Math.abs(c.cz - pcz) > 10) continue;
          for (const be of c.blockEntities.values()) if (be.type === 'daylight_detector') Daylight.update(this, this.dim, be.x, be.y, be.z);
        }
      }
    } catch (e) { console.warn('redstone blocks', e); }
    return r;
  };
  // recipe, fuel
  shaped('daylight_detector', 1, ['GGG', 'QQQ', 'SSS'], { G: 'glass', Q: 'quartz', S: '#wooden_slabs' });
  FUEL.daylight_detector = 300;
})();
