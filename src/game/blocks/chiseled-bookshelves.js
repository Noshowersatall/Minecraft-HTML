// ===== Chiseled bookshelves =====
// Six book slots picked by where you click; a comparator reads the last slot used; hoppers put books in and take them out;
// breaking drops the books.
(function () {
  const G = () => BlockLogic.game || Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const K = (d, x, y, z) => d + ':' + x + ',' + y + ',' + z;
  const notify = (dim, x, y, z) => { const v = dim.getBlock(x, y, z); BlockLogic.changed(dim, x, y, z, v, v); };
  const onServer = () => !(typeof Net !== 'undefined' && Net.isClient);
  const beAt = (dim, x, y, z, type, make) => { let be = dim.getBE(x, y, z); if (!be || be.type !== type) { if (!make) return null; be = Object.assign({ type, x, y, z }, make()); dim.setBE(x, y, z, be); } return be; };
  CONTAINER_SLOTS.chiseled_bookshelf = 6;
  const BOOKS = new Set(['book', 'writable_book', 'written_book', 'enchanted_book', 'knowledge_book']);
  // hoppers put books in and take them out
  const is_ = insertSlots;
  insertSlots = function (be, dir, id) { if (be.type === 'chiseled_bookshelf') { if (!BOOKS.has(id)) return []; const i = be.items.findIndex(s => !s); return i < 0 ? [] : [i]; } return is_.apply(this, arguments); };
  const es_ = extractSlots;
  extractSlots = function (be) { if (be.type === 'chiseled_bookshelf') return [0, 1, 2, 3, 4, 5].filter(i => be.items[i]); return es_.apply(this, arguments); };
  const mb_ = markBE;
  markBE = function (dim, be) { const r = mb_.apply(this, arguments); if (be && !be.double && dim && be.type === 'chiseled_bookshelf') Shelf.sync(dim, be); return r; };
  const CB = []; for (const b of BLOCKS) if (b.cbook !== undefined) CB[b.cbook] = b.id;
  const Shelf = window.ChiseledShelf = {
    get(dim, x, y, z) { return beAt(dim, x, y, z, 'chiseled_bookshelf', () => ({ items: new Array(6).fill(null), last: -1 })); },
    sync(dim, be) {
      const v = dim.getBlock(be.x, be.y, be.z); const def = BLOCKS[v & ID_MASK]; if (def.cbook === undefined) return;
      let m = 0; for (let i = 0; i < 6; i++) if (be.items[i]) m |= 1 << i;
      const old = M(v) & 63; if (old !== m) { for (let i = 0; i < 6; i++) if (((old ^ m) >> i) & 1) be.last = i; dim.setBlock(be.x, be.y, be.z, mkb(def.id, m)); } else notify(dim, be.x, be.y, be.z);
      const ch = dim.chunk(be.x >> 4, be.z >> 4); if (ch) ch.modified = true;
    },
    slotAt(def, hit) {
      const f = def.cbook; if (hit.face !== f) return -1;
      const lx = hit.p[0] - hit.x, ly = hit.p[1] - hit.y, lz = hit.p[2] - hit.z;
      const u = f === 0 ? 1 - lx : f === 1 ? lx : f === 2 ? lz : 1 - lz;
      const col = u < 0.375 ? 0 : u < 0.6875 ? 1 : 2; return col + (ly >= 0.5 ? 0 : 3);
    },
  };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const dim = this.dim; const def = BLOCKS[hit.v & ID_MASK]; const p = this.player; const held = p.heldStack();
    if (def.interact !== 'chiseled_bookshelf' || p.gamemode === 'spectator' || p.gamemode === 'adventure') return ib.call(this, hit);
      const slot = Shelf.slotAt(def, hit); if (slot < 0) return false; const be = Shelf.get(dim, hit.x, hit.y, hit.z);
      if (held && BOOKS.has(held.id) && !be.items[slot]) {
        be.items[slot] = Object.assign({}, held, { count: 1 }); if (!p.creative) this.consumeHeld(1); be.last = slot;
        this.sound.at('block.chiseled_bookshelf.insert' + (held.id === 'enchanted_book' ? '.enchanted' : ''), hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 1, 1, 'block');
      } else if (be.items[slot]) {
        const s = be.items[slot]; be.items[slot] = null; be.last = slot;
        if (p.give(s) > 0) this.spawnItem(p.dim, p.x, p.y + 1, p.z, s);
        this.sound.at('block.chiseled_bookshelf.pickup' + (s.id === 'enchanted_book' ? '.enchanted' : ''), hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 1, 1, 'block');
      } else return false;
      Shelf.sync(dim, be); if (typeof Net !== 'undefined' && Net.isClient) NetClient.sendBE(p.dim, be.x, be.y, be.z, be);
      Vibes.emit(this, dim, hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 11, true); this.swingHand(); return true;
    return ib.call(this, hit);
  };
  // placing: it faces the player (one block id per facing)
  const sp = Game.prototype.setPlaced;
  Game.prototype.setPlaced = function (tx, ty, tz, v, def, stack, hand) {
    if (def && def.cbook !== undefined) { const f = OPP[this.playerFacing()]; const id = CB[f]; return sp.call(this, tx, ty, tz, id, BLOCKS[id], stack, hand); }
    return sp.apply(this, arguments);
  };
  const gd = getBlockDrops;
  getBlockDrops = function (v, tool, silk, fortune) {
    const id = v & ID_MASK; const d = BLOCKS[id];
    if (d.cbook !== undefined) return [makeStack('chiseled_bookshelf', 1)];
    return gd.apply(this, arguments);
  };
  // breaking: the books drop
  const bba = Game.prototype.breakBlockAt;
  Game.prototype.breakBlockAt = function (x, y, z, drops) {
    const dim = this.dim; const v = dim.getBlock(x, y, z); const id = v & ID_MASK; const d = BLOCKS[id];
    let held = null; if (d.cbook !== undefined) { const be = dim.getBE(x, y, z); if (be && be.items) { held = be.items.filter(Boolean); be.items = be.items.map(() => null); } }
    const r = bba.apply(this, arguments);
    if (held && (dim.getBlock(x, y, z) & ID_MASK) !== id) for (const s of held) this.spawnItem(dim.id, x + 0.5, y + 0.5, z + 0.5, s);
    else if (held) { const be = dim.getBE(x, y, z); if (be) held.forEach((s, i) => be.items[i] = s); }
    return r;
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = M(v); const n = def.name;
    if (def.cbook !== undefined) { const p = { facing: FACING_NAMES[def.cbook] }; for (let i = 0; i < 6; i++) p['slot_' + i + '_occupied'] = !!(m & (1 << i)); return { name: 'chiseled_bookshelf', props: p }; }
    return vs.apply(this, arguments);
  };
  // recipe, fuel, sounds
  shaped('chiseled_bookshelf', 1, ['PPP', 'SSS', 'PPP'], { P: '#planks', S: '#wooden_slabs' });
  FUEL.chiseled_bookshelf = 300;
  FeatureKit.sounds(['block.chiseled_bookshelf.insert', 'block.chiseled_bookshelf.insert.enchanted', 'block.chiseled_bookshelf.pickup', 'block.chiseled_bookshelf.pickup.enchanted']);
})();
