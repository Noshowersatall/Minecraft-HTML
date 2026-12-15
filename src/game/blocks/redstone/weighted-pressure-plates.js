// ===== Light and heavy weighted pressure plates =====
// Power from how many entities stand on them (gold: 15 per 15, iron: 15 per 150), checked every 10 ticks. Also here:
// Game.checkPlates, which presses every kind of pressure plate under the player and entities.
(function () {
  const G = () => BlockLogic.game || Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const K = (d, x, y, z) => d + ':' + x + ',' + y + ',' + z;
  const notify = (dim, x, y, z) => { const v = dim.getBlock(x, y, z); BlockLogic.changed(dim, x, y, z, v, v); };
  const onServer = () => !(typeof Net !== 'undefined' && Net.isClient);
  const plateCount = (g, dim, x, y, z) => {
    const bb = [x + 1 / 16, y, z + 1 / 16, x + 15 / 16, y + 0.25, z + 15 / 16]; let n = 0;
    const hit = (e) => { const b = e.aabb ? e.aabb() : null; return b && b[0] < bb[3] && b[3] > bb[0] && b[1] < bb[4] && b[4] > bb[1] && b[2] < bb[5] && b[5] > bb[2]; };
    const p = g.player; if (p && p.dim === dim.id && !p.spectator && !p.dead && hit(p)) n++;
    for (const q of g.extraPlayers ? g.extraPlayers(dim.id) : []) if (!q.spectator && !q.dead && hit(q)) n++;
    for (const e of g.entities) if (!e.removed && !e.dead && e.dim === dim.id && e.type !== 'item_frame' && e.type !== 'leash_knot' && hit(e)) n++;
    return n;
  };
  const Plates = window.WeightedPlates = {
    power(def, n) { return Math.min(15, Math.ceil(Math.min(def.weight, n) / def.weight * 15)); },
    check(g, dim, x, y, z) {
      const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK]; if (!def.weight) return;
      const was = M(v) & 15; const now = this.power(def, plateCount(g, dim, x, y, z));
      if (now !== was) { dim.setBlock(x, y, z, mkb(def.id, now)); if (!was && now) g.sound.at('block.metal_pressure_plate.click_on', x + 0.5, y + 0.1, z + 0.5, 0.3, 0.90); else if (was && !now) g.sound.at('block.metal_pressure_plate.click_off', x + 0.5, y + 0.1, z + 0.5, 0.3, 0.75); }
      if (now) dim.scheduleTick(x, y, z, 10, 'wplate');
    },
  };
  // pressure plates under entities (Game.checkPlates, now with the weighted plates)
  Game.prototype.checkPlates = function () {
    const check = (e) => {
      const x = Math.floor(e.x), y = Math.floor(e.y + 0.01), z = Math.floor(e.z);
      const v = this.dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK];
      if (d.redstone !== 'plate') return;
      if (d.weight) { if (!(M(v) & 15)) Plates.check(this, this.dim, x, y, z); return; }
      if ((d.plateAll || e.type !== 'item') && !(M(v) & 1)) { this.dim.setBlock(x, y, z, mkb(d.id, 1)); this.dim.scheduleTick(x, y, z, 20, 'plate'); this.sound.at(blockSetSound(d, 'pressure_plate', 'click_on'), x, y, z); }
    };
    if (!this.player.spectator) check(this.player);
    for (const e of this.entities) {
      if (e.removed || e.dim !== this.player.dim) continue;
      if ((e.isMob && !e.dead) || e.type === 'item') { check(e); continue; }
      if (e.type === 'item_frame' || e.type === 'leash_knot') continue; // any other entity (arrows, orbs, minecarts...) weighs on a weighted plate
      const v = this.dim.getBlock(Math.floor(e.x), Math.floor(e.y + 0.01), Math.floor(e.z)); if (BLOCKS[v & ID_MASK].weight) check(e);
    }
  };
  const wf = RS.weakFrom;
  RS.weakFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'plate' && def.weight) return M(v) & 15;
    return wf.apply(this, arguments);
  };
  const sf = RS.strongFrom;
  RS.strongFrom = function (dim, x, y, z, d) {
    const v = dim.getBlock(x, y, z); const def = BLOCKS[v & ID_MASK];
    if (def.redstone === 'plate' && def.weight) return d === 4 ? M(v) & 15 : 0;
    return sf.apply(this, arguments);
  };
  const bst = BlockLogic.scheduledTick;
  BlockLogic.scheduledTick = function (dim, x, y, z, kind) {
    const v = dim.getBlock(x, y, z); const id = v & ID_MASK; const m = M(v);
    if (kind === 'wplate') { if (BLOCKS[id].weight) Plates.check(G(), dim, x, y, z); return; }
    return bst.apply(this, arguments);
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = M(v); const n = def.name;
    if (def.weight) return { name: n, props: { power: m & 15 } };
    return vs.apply(this, arguments);
  };
  const s = 1 / 16;
  const bc = blockCollision; blockCollision = function (v, get) { const d = BLOCKS[v & ID_MASK]; if (d.weight) return null; return bc.apply(this, arguments); };
  const bs = blockSelectionBoxes; blockSelectionBoxes = function (v, get) { const d = BLOCKS[v & ID_MASK]; if (d.weight) return [[s, 0, s, 15 * s, (M(v) & 15 ? 0.5 : 1) * s, 15 * s]]; return bs.apply(this, arguments); };
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    if (def.weight) { const h = M(v) & 15 ? 0.5 : 1; return [{ from: [1, 0, 1], to: [15, h, 15], faces: allFaces(TL(def.tex)) }]; }
    return bb.apply(this, arguments);
  };
  // recipes, sounds
  shaped('light_weighted_pressure_plate', 1, ['GG'], { G: 'gold_ingot' });
  shaped('heavy_weighted_pressure_plate', 1, ['II'], { I: 'iron_ingot' });
  FeatureKit.sounds(['block.metal_pressure_plate.click_on', 'block.metal_pressure_plate.click_off']);
})();
