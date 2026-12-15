// ===== Shelves =====
// 1.21.9 ShelfBlock: three slots that swap with your hand; when powered, up to three side-by-side shelves of the same wood
// join (side_chain) and swap with the rightmost 3, 6 or 9 hotbar slots; a comparator reads 1 / 2 / 4 per filled slot;
// breaking drops what they hold; the items show on the shelf. 6 from 6 stripped logs.
(function () {
  const G = () => Game.instance;
  const M = (v) => v >>> META_SHIFT;
  const S16 = 1 / 16; const BX = (a) => a.map(q => q * S16);
  const LEFT = [3, 2, 0, 1]; // the viewer's left, for a shelf facing north, south, west, east
  const SHELF_IDS = new Uint8Array(1024); for (const b of BLOCKS) if (b.shelf) { SHELF_IDS[b.id] = 1; b.redstone = 'shelf'; }
  const Shelves = window.Shelves = {
    get(dim, x, y, z) { let be = dim.getBE(x, y, z); if (!be || be.type !== 'shelf') { be = { type: 'shelf', x, y, z, items: [null, null, null] }; dim.setBE(x, y, z, be); } return be; },
    // the powered shelves joined to this one, left to right (groups of up to 3 from the left end of the row)
    chain(getV, x, y, z) {
      const v = getV(x, y, z); const id = v & ID_MASK; const m = M(v); if (!SHELF_IDS[id] || !(m & 4)) return null;
      const f = m & 3; const L = DIRS[LEFT[f]]; const same = (q) => (q & ID_MASK) === id && (M(q) & 3) === f && (M(q) & 4);
      let k = 0; while (k < 64 && same(getV(x + L[0] * (k + 1), y, z + L[2] * (k + 1)))) k++;
      let n = 1 + k; while (n < 128 && same(getV(x - L[0] * (n - k), y, z - L[2] * (n - k)))) n++;
      const gi = Math.floor(k / 3); const size = Math.min(3, n - gi * 3); const pos = k % 3;
      const start = gi * 3; const members = []; for (let i = 0; i < size; i++) { const d = start + i - k; members.push([x - L[0] * d, y, z - L[2] * d]); }
      return { size, pos, members };
    },
    sideChain(getV, x, y, z) { const c = this.chain(getV, x, y, z); if (!c || c.size === 1) return 'unconnected'; if (c.size === 2) return c.pos === 0 ? 'left' : 'right'; return ['left', 'center', 'right'][c.pos]; },
    slotAt(f, hit) { if (hit.face !== f) return -1; const lx = hit.p[0] - hit.x, lz = hit.p[2] - hit.z; const u = f === 0 ? 1 - lx : f === 1 ? lx : f === 2 ? lz : 1 - lz; return Math.max(0, Math.min(2, Math.floor(u * 3))); },
  };
  // placing: it faces you
  const sp = Game.prototype.setPlaced;
  Game.prototype.setPlaced = function (tx, ty, tz, v, def, stack, hand) {
    if (def && def.shelf) { const f = OPP[this.playerFacing()]; const r = sp.call(this, tx, ty, tz, mkb(def.id, (M(v) & 32) | f), def, stack, hand); RS.update(this.dim, tx, ty, tz); return r; }
    return sp.apply(this, arguments);
  };
  // using: swap with the hand; powered, the joined shelves swap with the hotbar's rightmost slots
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const dim = this.dim; const def = BLOCKS[hit.v & ID_MASK]; const p = this.player; const held = p.heldStack(); const m = M(hit.v);
    if (p.gamemode === 'spectator') return ib.call(this, hit);
    if (def.shelf && p.gamemode !== 'adventure') {
      const f = m & 3; const slot = Shelves.slotAt(f, hit); if (slot < 0) return false;
      if (m & 4) { // powered: the joined shelves swap with the hotbar's rightmost slots
        const ch = Shelves.chain((x, y, z) => dim.getBlock(x, y, z), hit.x, hit.y, hit.z); const sh = ch.members.map(([x, y, z]) => Shelves.get(dim, x, y, z));
        const first = 9 - 3 * ch.size;
        sh.forEach((be, si) => { for (let i = 0; i < 3; i++) { const hi = first + si * 3 + i; const t = p.inv[hi]; p.inv[hi] = be.items[i] || null; be.items[i] = t || null; } markBE(dim, be); });
        this.sound.at('block.shelf.multi_swap', hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 1, 1, 'block'); for (const [x, y, z] of ch.members) { const v = dim.getBlock(x, y, z); BlockLogic.changed(dim, x, y, z, v, v); }
        if (typeof Net !== 'undefined' && Net.isClient) for (const be of sh) NetClient.sendBE(p.dim, be.x, be.y, be.z, be);
        this.swingHand(); return true;
      }
      const be = Shelves.get(dim, hit.x, hit.y, hit.z); const has = be.items[slot];
      if (!held && !has) return false;
      const take = has; be.items[slot] = held ? Object.assign({}, held) : null; p.inv[p.selected] = take || null;
      this.sound.at(held && has ? 'block.shelf.single_swap' : held ? 'block.shelf.place_item' : 'block.shelf.take_item', hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, 1, 1, 'block');
      markBE(dim, be); BlockLogic.changed(dim, hit.x, hit.y, hit.z, hit.v, hit.v);
      if (typeof Net !== 'undefined' && Net.isClient) NetClient.sendBE(p.dim, be.x, be.y, be.z, be);
      this.swingHand(); return true;
    }
    return ib.call(this, hit);
  };
  // shelves: powered by redstone
  const up = RS.update;
  RS.update = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK];
    if (d.shelf) { const m = M(v); const pw = this.inputLevel(dim, x, y, z) > 0; if (pw !== !!(m & 4)) { dim.setBlock(x, y, z, mkb(d.id, (m & ~4) | (pw ? 4 : 0))); const g = G(); if (g) g.sound.at(pw ? 'block.shelf.activate' : 'block.shelf.deactivate', x + 0.5, y + 0.5, z + 0.5, 1, 1, 'block'); } return; }
    return up.apply(this, arguments);
  };
  window.ANALOG_HOOK = (function (prev) { return function (dim, x, y, z, v, def) { if (def.shelf) { const be = dim.getBE(x, y, z); if (!be || !be.items) return 0; return (be.items[0] ? 1 : 0) | (be.items[1] ? 2 : 0) | (be.items[2] ? 4 : 0); } return prev ? prev.apply(this, arguments) : undefined; }; })(window.ANALOG_HOOK);
  // breaking: shelves drop what they hold
  const bba = Game.prototype.breakBlockAt;
  Game.prototype.breakBlockAt = function (x, y, z, drops) {
    const dim = this.dim; const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK]; let held = null;
    if (d.shelf) { const be = dim.getBE(x, y, z); if (be && be.items) { held = be.items.filter(Boolean); be.items = [null, null, null]; } }
    const r = bba.apply(this, arguments);
    if (held && !SHELF_IDS[dim.getBlock(x, y, z) & ID_MASK]) for (const s of held) this.spawnItem(dim.id, x + 0.5, y + 0.5, z + 0.5, s);
    return r;
  };
  // states and shapes
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const m = M(v);
    if (def.shelf) { const side = get && (m & 4) ? Shelves.sideChain((x, y, z) => get(x, y, z), 0, 0, 0) : 'unconnected'; return { name: def.name, props: { facing: FACING_NAMES[m & 3], powered: !!(m & 4), side_chain: side, waterlogged: !!(m & 32) } }; }
    return vs.apply(this, arguments);
  };
  for (const b of BLOCKS) if (b.shelf) VDYNAMIC[b.id] = 1;
  const rot = (box, f) => { const [a, b, c, d, e, g] = box; if (f === 0) return box; if (f === 1) return [16 - d, b, 16 - g, 16 - a, e, 16 - c]; if (f === 2) return [c, b, 16 - d, g, e, 16 - a]; return [16 - g, b, a, 16 - c, e, d]; };
  const SHELF_BOX = [[0, 0, 13, 16, 16, 16], [0, 0, 11, 16, 4, 13], [0, 12, 11, 16, 16, 13]];
  const shape = (d, m) => {
    if (d.shelf) return SHELF_BOX.map(b => BX(rot(b, m & 3)));
    return null;
  };
  const bc = blockCollision; blockCollision = function (v, get) { const d = BLOCKS[v & ID_MASK]; const s = shape(d, M(v)); if (s) return s; return bc.apply(this, arguments); };
  const bs = blockSelectionBoxes; blockSelectionBoxes = function (v, get) { const d = BLOCKS[v & ID_MASK]; const s = shape(d, M(v)); if (s) return s; return bs.apply(this, arguments); };
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    const m = M(v);
    if (def.shelf) return SHELF_BOX.map(b => { const r = rot(b, m & 3); return { from: r.slice(0, 3), to: r.slice(3), faces: allFaces(TL(def.tex)) }; });
    return bb.apply(this, arguments);
  };
  // the items on shelves
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    re.call(this, fr, partial);
    try {
      const p = this.player; const d = this.dim; const r = this.renderer; const cam = fr.cam;
      const pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4;
      for (const c of d.chunks.values()) {
        if (!c.blockEntities || !c.blockEntities.size || Math.abs(c.cx - pcx) > 3 || Math.abs(c.cz - pcz) > 3) continue;
        for (const be of c.blockEntities.values()) {
          if (be.type !== 'shelf' || !be.items || !be.items.some(Boolean)) continue;
          const v = d.getBlock(be.x, be.y, be.z); if (!BLOCKS[v & ID_MASK].shelf) continue; const f = M(v) & 3;
          const L = DynLight.light(d, be.x, be.y, be.z); const light = L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15];
          const back = DIRS[OPP[f]]; const left = DIRS[LEFT[f]];
          for (let i = 0; i < 3; i++) {
            const s = be.items[i]; if (!s || !ITEMS[s.id]) continue;
            const im = r.itemMesh(s.id); const m = M4.create(); M4.ry(m, [Math.PI, 0, -Math.PI / 2, Math.PI / 2][f] + Math.PI);
            const sc = (im.flat ? 0.22 : 0.17) * im.scale * 2; M4.s(m, sc, sc, sc);
            const u = (i + 0.5) / 3 - 0.5; // from the centre, toward the viewer's right
            const px = be.x + 0.5 - left[0] * u + back[0] * 0.25, pz = be.z + 0.5 - left[2] * u + back[2] * 0.25;
            r.drawCached(im, [px - cam.x, be.y + 0.5 - cam.y, pz - cam.z], m, light);
          }
        }
      }
    } catch (err) { if (!this._shelfErr) { this._shelfErr = true; console.warn('shelf render', err); } }
  };
  // recipes, fuel
  const STRIP = { bamboo: 'stripped_bamboo_block', crimson: 'stripped_crimson_stem', warped: 'stripped_warped_stem' };
  for (const b of BLOCKS) if (b.shelf) { const s = STRIP[b.shelf] || 'stripped_' + b.shelf + '_log'; if (ITEMS[s]) shaped(b.name, 6, ['###', '   ', '###'], { '#': s }); }
  for (const b of BLOCKS) if (b.shelf && b.shelf !== 'crimson' && b.shelf !== 'warped') FUEL[b.name] = 300;
  FeatureKit.sounds(['block.shelf.activate', 'block.shelf.deactivate', 'block.shelf.multi_swap', 'block.shelf.place_item', 'block.shelf.single_swap', 'block.shelf.take_item']);
})();
