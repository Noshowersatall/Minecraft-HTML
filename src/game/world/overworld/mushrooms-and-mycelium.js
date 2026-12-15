// ===== Mushrooms and mycelium =====
// Mycelium spreads over dirt like grass; mushrooms spread in the dark (anywhere on mycelium or podzol) and grow into huge
// mushrooms with bone meal (40 %); huge mushroom blocks drop up to two mushrooms; mushroom stew; spores over mycelium; no
// hostile mobs spawn in mushroom fields.
(function () {
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = v >>> META_SHIFT; const n = def.name;
    if (def.hugeMushroom) { const F6 = ['north', 'south', 'west', 'east', 'down', 'up']; const p = {}; for (let d = 0; d < 6; d++) p[F6[d]] = !!(m & (1 << d)); return { name: n, props: p }; }
    if (def.mycelium) return { name: n, props: { snowy: false } };
    return vs(def, v, get);
  };
  for (const id of [BID.mycelium, BID.red_mushroom, BID.brown_mushroom]) B_RANDOM[id] = 1;
  const light = (dim, x, y, z) => { try { return Math.max(dim.getBlockLight ? dim.getBlockLight(x, y, z) : 0, dim.getSkyLight ? dim.getSkyLight(x, y, z) : 15); } catch (e) { return 15; } };
  const rt = BlockLogic.randomTick;
  BlockLogic.randomTick = function (dim, x, y, z, v, def) {
    if (def.mycelium) { // SpreadingSnowyDirtBlock
      const above = dim.getBlock(x, y + 1, z) & ID_MASK; if (B_OPAQUE[above]) { dim.setBlock(x, y, z, BID.dirt); return; }
      if (light(dim, x, y + 1, z) < 9) return;
      for (let i = 0; i < 4; i++) { const X = x + Math.floor(Math.random() * 3) - 1, Y = y + Math.floor(Math.random() * 5) - 3, Z = z + Math.floor(Math.random() * 3) - 1; if ((dim.getBlock(X, Y, Z) & ID_MASK) === BID.dirt && !B_OPAQUE[dim.getBlock(X, Y + 1, Z) & ID_MASK]) dim.setBlock(X, Y, Z, BID.mycelium); }
      return;
    }
    if (def.mushroom) { // MushroomBlock.randomTick: spread if fewer than 5 nearby
      if (Math.random() >= 1 / 25) return; let n = 5;
      for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) for (let dy = -1; dy <= 1; dy++) if ((dim.getBlock(x + dx, y + dy, z + dz) & ID_MASK) === def.id && --n <= 0) return;
      const X = x + Math.floor(Math.random() * 3) - 1, Y = y + Math.floor(Math.random() * 2) - Math.floor(Math.random() * 2), Z = z + Math.floor(Math.random() * 3) - 1;
      if (!(dim.getBlock(X, Y, Z) & ID_MASK) && BlockLogic.isSupported(dim, X, Y, Z, def.id, def)) dim.setBlock(X, Y, Z, def.id);
      return;
    }
    return rt.apply(this, arguments);
  };
  const sup2 = BlockLogic.isSupported;
  BlockLogic.isSupported = function (dim, x, y, z, v, def) {
    if (def.mushroom) { const b = dim.getBlock(x, y - 1, z) & ID_MASK; if (b === BID.mycelium || b === BID.podzol) return true; return B_OPAQUE[b] && light(dim, x, y, z) <= 12; }
    return sup2.apply(this, arguments);
  };
  const abm = Game.prototype.applyBoneMeal;
  Game.prototype.applyBoneMeal = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK];
    if (d.mushroom) {
      this.particles.colored(dim.id, x + 0.5, y + 0.5, z + 0.5, 0x60e060, 10, 0.8, 0.02, 20);
      if (Math.random() < 0.4) { dim.setBlock(x, y, z, 0); const c = { inside: () => true, get: (a, b, cc) => dim.getBlock(a, b, cc), set: (a, b, cc, w) => dim.setBlock(a, b, cc, w) }; HugeMushroom(c, x, y, z, RNG((Math.random() * 4294967296) >>> 0), d.mushroom === 'red'); if (!(dim.getBlock(x, y, z) & ID_MASK)) dim.setBlock(x, y, z, d.id); }
      return true;
    }
    return abm.apply(this, arguments);
  };
  const gd = getBlockDrops;
  getBlockDrops = function (v, tool, silk, fortune = 0) {
    const d = BLOCKS[v & ID_MASK];
    if (d.hugeMushroom) { if (silk) return [makeStack(d.name, 1)]; if (d.hugeMushroom === 'stem') return []; const n = Math.max(0, Math.floor(Math.random() * 9) - 6); return n ? [makeStack(d.hugeMushroom + '_mushroom', n)] : []; }
    if (d.mycelium) return [makeStack(silk ? 'mycelium' : 'dirt', 1)];
    return gd(v, tool, silk, fortune);
  };
  for (const n of ['red_mushroom', 'brown_mushroom']) if (ITEMS[n]) ITEMS[n].flat = true;
  if (!ITEMS.mushroom_stew) { texReg('mushroom_stew', 'item'); ITEM_LOOK.mushroom_stew = ['food', '#8a5a3a', '#c89a6a', '#5a3a1a']; const it = I('mushroom_stew', { maxStack: 1, food: { hunger: 6, sat: 0.6 }, remainder: 'bowl' }); it.name = 'Mushroom Stew'; }
  shapeless('mushroom_stew', 1, ['bowl', 'red_mushroom', 'brown_mushroom']);
  shaped('red_mushroom_block', 1, ['MM', 'MM'], { M: 'red_mushroom' }); shaped('brown_mushroom_block', 1, ['MM', 'MM'], { M: 'brown_mushroom' });
  if (ITEMS.fermented_spider_eye && ITEMS.spider_eye) shapeless('fermented_spider_eye', 1, ['spider_eye', 'brown_mushroom', 'sugar']);
  // no hostile mobs in mushroom fields
  const pm = pickMonster;
  pickMonster = function (game, dim, x, y, z, dark) { if (dim.id === 0) { const b = dim.biomeAt(x, z); if (b && b.noHostile && y > SEA_LEVEL - 8) return null; } return pm.apply(this, arguments); };
  // spores over mycelium
  const tk = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = tk.apply(this, arguments);
    // (the bowl comes back through the item's remainder)
    const p = this.player, w = this.world; if (!p || !w || !this.particles || w.tickCount % 4) return r;
    const d = this.dim; for (let i = 0; i < 10; i++) { const x = Math.floor(p.x) + Math.floor(Math.random() * 21) - 10, y = Math.floor(p.y) + Math.floor(Math.random() * 9) - 4, z = Math.floor(p.z) + Math.floor(Math.random() * 21) - 10; if ((d.getBlock(x, y, z) & ID_MASK) === BID.mycelium && !(d.getBlock(x, y + 1, z) & ID_MASK) && Math.random() < 0.3) this.particles.colored(d.id, x + Math.random(), y + 1.1, z + Math.random(), 0x9a8aa0, 1, 0.1, 0.01, 40); }
    return r;
  };
})();
