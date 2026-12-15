// ===== Candles and candle cakes =====
// CandleBlock: 17 colours, 1-4 per block (another candle of the same colour on it), 3 light per lit candle; lit by flint
// and steel, fire charges and burning arrows (not when waterlogged), put out by an empty hand or by water; wick flames and
// smoke. CandleCakeBlock: a candle on an uneaten cake; eating a slice drops the candle. Candles are not craftable in
// survival (no honeycomb), only dyed.
(function () {
  const G = () => Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const S16 = 1 / 16; const BX = (a) => a.map(q => q * S16);
  const CANDLE_BOX = [[7, 0, 7, 9, 6, 9], [5, 0, 6, 11, 6, 9], [5, 0, 6, 10, 6, 11], [5, 0, 5, 11, 6, 10]];
  const WICKS = [[[8, 8, 8]], [[6, 7, 8], [10, 8, 7]], [[8, 5, 10], [6, 7, 8], [9, 8, 7]], [[7, 5, 9], [10, 7, 9], [6, 7, 6], [9, 8, 6]]];
  const CANDLE_PARTS = [[[7, 0, 7, 9, 6, 9]], [[5, 0, 7, 7, 6, 9], [9, 0, 6, 11, 5, 8]], [[7, 0, 9, 9, 3, 11], [5, 0, 7, 7, 5, 9], [8, 0, 6, 10, 6, 8]], [[6, 0, 8, 8, 3, 10], [9, 0, 8, 11, 5, 10], [5, 0, 5, 7, 5, 7], [8, 0, 5, 10, 6, 7]]];
  const candleOf = {}; for (const b of BLOCKS) if (b.candleCake) candleOf[b.id] = BID[b.candleCake];
  const cakeOf = {}; for (const b of BLOCKS) if (b.candleCake) cakeOf[BID[b.candleCake]] = b.id;
  const Candles = window.Candles = {
    light(g, dim, x, y, z, v) { const d = BLOCKS[v & ID_MASK]; const m = M(v); if (d.candle) { if ((m & 4) || (m & 32)) return false; dim.setBlock(x, y, z, mkb(d.id, m | 4)); return true; } if (d.candleCake) { if (m & 1) return false; dim.setBlock(x, y, z, mkb(d.id, 1)); return true; } return false; },
    out(g, dim, x, y, z, v) { const d = BLOCKS[v & ID_MASK]; const m = M(v); if (d.candle && (m & 4)) { dim.setBlock(x, y, z, mkb(d.id, m & ~4)); } else if (d.candleCake && (m & 1)) dim.setBlock(x, y, z, d.id); else return false; g.sound.at('block.candle.extinguish', x + 0.5, y + 0.5, z + 0.5, 1, 1, 'block'); for (const w of this.wicks(v)) g.particles && g.particles.colored(dim.id, x + w[0] / 16, y + w[1] / 16, z + w[2] / 16, 0x606060, 2, 0.15, 0.01, 12); return true; },
    wicks(v) { const d = BLOCKS[v & ID_MASK]; if (d.candleCake) return [[8, 16, 8]]; return WICKS[M(v) & 3]; },
  };
  // flint and steel, fire charges: candles and candle cakes light (not when waterlogged)
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    const id = stack && stack.id; const dim = this.dim; const p = this.player;
    if ((id === 'flint_and_steel' || id === 'fire_charge') && hit) {
      const d = BLOCKS[hit.v & ID_MASK];
      if ((d.candle || d.candleCake) && Candles.light(this, dim, hit.x, hit.y, hit.z, hit.v)) {
        if (id === 'flint_and_steel') { this.sound.at('item.flintandsteel.use', hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 1, 0.8 + Math.random() * 0.4); if (p.survivalLike) this.damageHeld(1); }
        else { this.sound.at('item.firecharge.use', hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 1, 0.8 + Math.random() * 0.4); if (!p.creative) this.consumeHeld(1, hand); }
        this.swingHand(); return true;
      }
    }
    return ui.apply(this, arguments);
  };
  // placing: another candle on a candle, a candle on a cake
  const tp = Game.prototype.tryPlace;
  Game.prototype.tryPlace = function (hit, stack, hand) {
    const id = stack && stack.id; const dim = this.dim; const p = this.player; const bid = BID[id];
    if (bid !== undefined && BLOCKS[bid].candle && p.gamemode !== 'adventure') {
      const hv = hit.v; const hd = BLOCKS[hv & ID_MASK];
      // another candle of the same colour on a candle (up to 4)
      if ((hv & ID_MASK) === bid && (M(hv) & 3) < 3) { dim.setBlock(hit.x, hit.y, hit.z, mkb(bid, M(hv) + 1)); if (!p.creative) this.consumeHeld(1, hand); this.sound.at('block.candle.place', hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 1, 1, 'block'); this.swingHand(); return true; }
      // a candle on an uneaten cake
      if ((hv & ID_MASK) === BID.cake && (M(hv) & 7) === 0) { dim.setBlock(hit.x, hit.y, hit.z, cakeOf[bid]); if (!p.creative) this.consumeHeld(1, hand); this.sound.at('block.cake.add_candle', hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 1, 1, 'block'); this.swingHand(); return true; }
    }
    return tp.apply(this, arguments);
  };
  // using: an empty hand puts a candle out; a candle cake is eaten (the candle drops) or put out
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const dim = this.dim; const def = BLOCKS[hit.v & ID_MASK]; const p = this.player; const held = p.heldStack(); const m = M(hit.v);
    if (p.gamemode === 'spectator') return ib.call(this, hit);
    if (def.candle) { if ((m & 4) && !held) { Candles.out(this, dim, hit.x, hit.y, hit.z, hit.v); this.swingHand(); return true; } return ib.call(this, hit); }
    if (def.candleCake) {
      if (held && (held.id === 'flint_and_steel' || held.id === 'fire_charge')) return false; // the item lights it
      const ly = hit.p[1] - hit.y, lx = hit.p[0] - hit.x, lz = hit.p[2] - hit.z;
      if ((m & 1) && !held && ly > 0.5 && Math.abs(lx - 0.5) < 0.1 && Math.abs(lz - 0.5) < 0.1) { Candles.out(this, dim, hit.x, hit.y, hit.z, hit.v); this.swingHand(); return true; } // CandleCakeBlock.candleHit
      if (!(p.food < 20 || p.creative)) return false;
      // CakeBlock.eat: the candle drops, a slice is eaten
      this.spawnItem(dim.id, hit.x + 0.5, hit.y + 0.6, hit.z + 0.5, makeStack(BLOCKS[candleOf[def.id]].name, 1));
      p.food = Math.min(20, p.food + 2); p.saturation = Math.min(p.food, p.saturation + 0.4);
      this.sound.play('entity.generic.eat', [hit.x + 0.5, hit.y + 0.5, hit.z + 0.5], 1, 1, 'player');
      dim.setBlock(hit.x, hit.y, hit.z, mkb(BID.cake, 1)); return true;
    }
    return ib.call(this, hit);
  };
  // support, water, drops, burning arrows
  const sup = BlockLogic.isSupported;
  BlockLogic.isSupported = function (dim, x, y, z, v, def) {
    if (def.candle) { const b = dim.getBlock(x, y - 1, z); return B_SOLID[b & ID_MASK] && !BLOCKS[b & ID_MASK].leaves || (b & ID_MASK) === BID.cake; }
    if (def.candleCake) return (dim.getBlock(x, y - 1, z) & ID_MASK) !== 0;
    return sup.apply(this, arguments);
  };
  const chg = BlockLogic.changed;
  BlockLogic.changed = function (dim, x, y, z, old, v) {
    const r = chg.apply(this, arguments);
    const d = BLOCKS[v & ID_MASK]; if (d.candle && (M(v) & 36) === 36) dim.setBlock(x, y, z, mkb(d.id, M(v) & ~4)); // water puts a candle out
    return r;
  };
  const gd = getBlockDrops;
  getBlockDrops = function (v, tool, silk, fortune) {
    const d = BLOCKS[v & ID_MASK];
    if (d.candle) return [makeStack(d.name, (M(v) & 3) + 1)];
    if (d.candleCake) return [makeStack(d.candleCake, 1)];
    return gd.apply(this, arguments);
  };
  // a burning arrow lights a candle
  if (typeof Arrow !== 'undefined') {
    const at = Arrow.prototype.tick;
    Arrow.prototype.tick = function () {
      const was = this.stuck; const vx = this.vx, vy = this.vy, vz = this.vz; const r = at.apply(this, arguments);
      if (!was && this.stuck && this.flame && this.dimObj && window.projectileHit) { const h = projectileHit(this.dimObj, this.x, this.y, this.z, vx, vy, vz); if (h) { const d = BLOCKS[h.v & ID_MASK]; if (d.candle || d.candleCake) Candles.light(this.game, this.dimObj, h.x, h.y, h.z, h.v); } }
      return r;
    };
  }
  // states and shapes
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = M(v);
    if (def.candle) return { name: def.name, props: { candles: (m & 3) + 1, lit: !!(m & 4), waterlogged: !!(m & 32) } };
    if (def.candleCake) return { name: def.name, props: { lit: !!(m & 1) } };
    return vs.apply(this, arguments);
  };
  const shape = (d, m) => {
    if (d.candle) return [BX(CANDLE_BOX[m & 3])];
    if (d.candleCake) return [BX([1, 0, 1, 15, 8, 15]), BX([7, 8, 7, 9, 14, 9])];
    return null;
  };
  const bc = blockCollision; blockCollision = function (v, get) { const d = BLOCKS[v & ID_MASK]; const s = shape(d, M(v)); if (s) return s; return bc.apply(this, arguments); };
  const bs = blockSelectionBoxes; blockSelectionBoxes = function (v, get) { const d = BLOCKS[v & ID_MASK]; const s = shape(d, M(v)); if (s) return s; return bs.apply(this, arguments); };
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    const m = M(v);
    if (def.candle) return CANDLE_PARTS[m & 3].map(b => ({ from: b.slice(0, 3), to: b.slice(3), faces: allFaces(TL(def.tex)) }));
    if (def.candleCake) return [{ from: [1, 0, 1], to: [15, 8, 15], faces: { up: TL('cake_top'), down: TL('cake_bottom'), north: TL('cake_side'), south: TL('cake_side'), west: TL('cake_side'), east: TL('cake_side') } }, { from: [7, 8, 7], to: [9, 14, 9], faces: allFaces(TL(BLOCKS[candleOf[def.id]].tex)) }];
    return bb.apply(this, arguments);
  };
  // wick flames and smoke
  // a small still particle (wick flames, smoke): the shared particle list, with its own size
  const dot = (dim, x, y, z, tint, size, life, vy) => { const P = G().particles; if (P.list.length > 2000) return; P.list.push({ dim, x, y, z, vx: 0, vy, vz: 0, life, layer: TEX.index.white_wool, u: 0.2, v: 0.2, size, g: 0, tint }); };
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    try {
      const p = this.player, w = this.world, d = this.dim; if (!p || !w || !d || !this.particles) return r;
      if (w.tickCount % 40 === 0) { const L = []; const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z); for (let dx = -12; dx <= 12; dx++) for (let dz = -12; dz <= 12; dz++) for (let dy = -6; dy <= 6; dy++) { const v = d.getBlock(bx + dx, by + dy, bz + dz); const bd = BLOCKS[v & ID_MASK]; if ((bd.candle && (M(v) & 4)) || (bd.candleCake && (M(v) & 1))) L.push([bx + dx, by + dy, bz + dz]); } this._candles = L; }
      if (w.tickCount % 3 === 0) for (const [x, y, z] of this._candles || []) {
        const v = d.getBlock(x, y, z); const bd = BLOCKS[v & ID_MASK]; if (!((bd.candle && (M(v) & 4)) || (bd.candleCake && (M(v) & 1)))) continue;
        for (const wk of Candles.wicks(v)) { const f = Math.random(); const X = x + wk[0] / 16, Y = y + wk[1] / 16, Z = z + wk[2] / 16; dot(d.id, X, Y + 0.03, Z, f < 0.5 ? 0xffd060 : 0xffa030, 0.045, 4, 0.002); if (f < 0.1) dot(d.id, X, Y + 0.1, Z, 0x404040, 0.05, 14, 0.015); if (f < 0.006) this.sound.at('block.candle.ambient', X, Y, Z, 1 + Math.random(), 0.7 + Math.random() * 0.3, 'block'); }
      }
    } catch (e) { }
    return r;
  };
  // dyed candles
  for (const c of COLORS) { const cd = c + '_candle'; if (ITEMS[cd]) shapeless(cd, 1, ['candle', c + '_dye']); }
  FeatureKit.sounds(['block.cake.add_candle', 'block.candle.ambient', 'block.candle.extinguish', 'block.candle.place', 'item.flintandsteel.use', 'item.firecharge.use']);
})();
