// ===== Waterlogging =====
// SimpleWaterloggedBlock: stairs, slabs, fences, walls, panes and bars, trapdoors, ladders, lanterns, chains, lightning
// rods, scaffolding, amethyst buds, pointed dripstone, dripleaves, copper grates, decorated pots, hanging roots, mangrove
// roots, shriekers and more hold water when placed into a water source or filled with a water bucket (an empty bucket
// takes it back); a waterlogged block keeps its water when broken; double slabs cannot be waterlogged. The water bit is
// meta bit 32; everything that reads a block's shape sees it without the water. Water flowing out of them:
// game/blocks/waterlogged-water-flow.js.
(function () {
  const WL = 32 << META_SHIFT;
  const strip = (v) => { const d = BLOCKS[v & ID_MASK]; return d.waterloggable ? v & ~WL : v; };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = v >>> META_SHIFT; const n = def.name;
    if (def.waterloggable) { const r = vs(def, v & ~WL, get); if (!r) return r; const p = Object.assign({}, r.props); if ('waterlogged' in p || def.waterloggable) p.waterlogged = !!(m & 32) && !(def.slab && p.type === 'double'); return { name: r.name, props: p }; }
    return vs(def, v, get);
  };
  // everything else that reads a block's state sees it without the water bit
  const bc = blockCollision; blockCollision = function (v, get) { return bc(strip(v), get); };
  const bs = blockSelectionBoxes; blockSelectionBoxes = function (v, get) { return bs(strip(v), get); };
  const bb = blockBoxes; blockBoxes = function (def, v, get) { return bb(def, strip(v), get); };
  const sup = BlockLogic.isSupported; BlockLogic.isSupported = function (dim, x, y, z, v, def) { return sup.call(this, dim, x, y, z, strip(v), def); };
  const vb = Mesher.vBlock;
  Mesher.vBlock = function (def, v, x, y, z) { if (!def.waterloggable || !(v & WL)) return vb.apply(this, arguments); const r = vb.call(this, def, v & ~WL, x, y, z); this.liquid(BLOCKS[BID.water], BID.water, x, y, z, this.cellLight(x, y, z)); return r; };
  const bm = Mesher.blockModel;
  Mesher.blockModel = function (def, v, x, y, z, sy) { if (!def.waterloggable || !(v & WL)) return bm.apply(this, arguments); const r = bm.call(this, def, v & ~WL, x, y, z, sy); this.liquid(BLOCKS[BID.water], BID.water, x, y, z, this.cellLight(x, y, z)); return r; };
  const isSource = (v) => (v & ID_MASK) === BID.water && ((v >>> META_SHIFT) & 15) === 0;
  // placed into a water source: waterlogged
  const sp = Game.prototype.setPlaced;
  Game.prototype.setPlaced = function (x, y, z, v, def, stack, hand) {
    const old = this.dim.getBlock(x, y, z);
    const r = sp.apply(this, arguments);
    if (def && def.waterloggable && isSource(old)) { const now = this.dim.getBlock(x, y, z); if ((now & ID_MASK) === def.id && !(def.slab && ((now >>> META_SHIFT) & 3) === 2)) this.dim.setBlock(x, y, z, now | WL); }
    return r;
  };
  // double slabs lose their water
  const ch = BlockLogic.changed;
  BlockLogic.changed = function (dim, x, y, z, old, v) {
    const d = BLOCKS[v & ID_MASK]; if (d.slab && d.waterloggable && (v & WL) && ((v >>> META_SHIFT) & 3) === 2) { dim.setBlock(x, y, z, v & ~WL); return; }
    return ch.apply(this, arguments);
  };
  // buckets
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    if (stack && hit && (stack.id === 'water_bucket' || stack.id === 'bucket')) {
      const d = BLOCKS[hit.v & ID_MASK]; const p = this.player;
      if (d.waterloggable && !(d.slab && ((hit.v >>> META_SHIFT) & 3) === 2)) {
        const give = (id) => { if (p.creative) return; if (hand === 'off') p.offhand = makeStack(id, 1); else if (stack.count > 1) { stack.count--; if (!p.give(makeStack(id, 1))) this.spawnItem(p.dim, p.x, p.y + 1, p.z, makeStack(id, 1)); } else p.inv[p.selected] = makeStack(id, 1); };
        if (stack.id === 'water_bucket' && !(hit.v & WL)) { this.dim.setBlock(hit.x, hit.y, hit.z, hit.v | WL); this.sound.at('item.bucket.empty', hit.x, hit.y, hit.z, 1, 1, 'block'); give('bucket'); this.swingHand(); return true; }
        if (stack.id === 'bucket' && (hit.v & WL)) { this.dim.setBlock(hit.x, hit.y, hit.z, hit.v & ~WL); this.sound.at('item.bucket.fill', hit.x, hit.y, hit.z, 1, 1, 'block'); give('water_bucket'); this.swingHand(); return true; }
      }
    }
    return ui.apply(this, arguments);
  };
})();
