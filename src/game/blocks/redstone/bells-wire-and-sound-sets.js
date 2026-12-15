// ===== Bells on redstone, wire connections, material sound sets =====
// Bells ring on a rising redstone edge; redstone dust turns toward the newer signal sources (jukeboxes, daylight
// detectors, targets, weighted plates, trapped chests, sculk sensors, lecterns, lightning rods, tripwire hooks); the
// button, pressure plate, door, trapdoor and fence gate sounds of each material are kept.
(function () {
  const G = () => BlockLogic.game || Game.instance;
  const M = (v) => v >>> META_SHIFT;
  // bells ring on a rising redstone edge (BellBlock.neighborChanged); the powered state is meta bit 16
  const nc = BlockLogic.neighborChanged;
  BlockLogic.neighborChanged = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const id = v & ID_MASK;
    if (id === BID.bell) {
      const m = M(v); const p = RS.inputLevel(dim, x, y, z) > 0; const was = !!(m & 16);
      if (p !== was) { dim.setBlock(x, y, z, mkb(id, (m & 15) | (p ? 16 : 0)), 1); if (p) { const g = G(); g.sound.at('block.bell.use', x + 0.5, y + 0.5, z + 0.5, 2, 1, 'block'); if (typeof BellRing !== 'undefined') { BellRing.last = g.world.tickCount; BellRing.pos = [x + 0.5, y + 0.5, z + 0.5, dim.id]; } if (typeof Villagers !== 'undefined') Villagers.bellRung(g, dim.id, x + 0.5, y + 0.5, z + 0.5); Vibes.emit(g, dim, x + 0.5, y + 0.5, z + 0.5, 10, false); } }
    }
    return nc.apply(this, arguments);
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = M(v); const n = def.name;
    if (def.id === BID.bell) { const r = vs.apply(this, arguments); if (r && r.props) r.props.powered = !!(m & 16); return r; }
    return vs.apply(this, arguments);
  };
  // redstone dust turns toward the newer signal sources
  if (typeof connectsToWire === 'function') {
    const SRC = new Uint8Array(1024); for (const n of ['jukebox', 'daylight_detector', 'target', 'light_weighted_pressure_plate', 'heavy_weighted_pressure_plate', 'trapped_chest', 'calibrated_sculk_sensor', 'sculk_sensor', 'lectern', 'lightning_rod', 'exposed_lightning_rod', 'weathered_lightning_rod', 'oxidized_lightning_rod', 'tripwire_hook']) if (BID[n] !== undefined) SRC[BID[n]] = 1;
    const cw = connectsToWire; connectsToWire = function (nid, nv, d) { if (SRC[nid]) return true; return cw.apply(this, arguments); };
  }
  // the material sound sets of buttons, pressure plates, doors, trapdoors and fence gates (blockSetSound)
  FeatureKit.sounds(['block.bell.use']);
  const se = soundEventIds;
  soundEventIds = function () {
    const S = se();
    for (const set of ['stone', 'wooden', 'cherry_wood', 'bamboo_wood', 'nether_wood']) for (const w of ['click_on', 'click_off']) { S.add('block.' + set + '_button.' + w); S.add('block.' + set + '_pressure_plate.' + w); }
    for (const set of ['wooden', 'iron', 'copper', 'cherry_wood', 'bamboo_wood', 'nether_wood']) for (const w of ['open', 'close']) { S.add('block.' + set + '_door.' + w); S.add('block.' + set + '_trapdoor.' + w); }
    for (const set of ['', 'cherry_wood_', 'bamboo_wood_', 'nether_wood_']) for (const w of ['open', 'close']) S.add('block.' + set + 'fence_gate.' + w);
    return S;
  };
})();
