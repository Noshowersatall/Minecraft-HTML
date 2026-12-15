// ===== Decorated pots =====
// DecoratedPotBlock / DecoratedPotBlockEntity / DecoratedPotRenderer: crafted from four bricks or pottery sherds in a
// diamond (DecoratedPotRecipe: slot 1 = back, 3 = left, 5 = right, 7 = front), each side shows its sherd's picture
// (entity/decorated_pot/<name>_pottery_pattern.png, plain sides decorated_pot_side.png, neck/top/bottom from
// decorated_pot_base.png). The pot holds one stack of one item: use an item on it to put one in (it wobbles; the insert
// sound rises in pitch as it fills), anything else makes it shake no. Broken with a tool from #breaks_decorated_pots
// (swords, axes, pickaxes, shovels, hoes, trident, mace) without Silk Touch it shatters into its bricks and sherds;
// otherwise it drops itself, decorations kept. What it holds always spills out.
const PotTex = {
  ready: false, sides: {},
  async load(A, files) {
    const T = 'assets/minecraft/textures/entity/decorated_pot/'; this.ready = false; this.sides = {};
    if (!files.has(T + 'decorated_pot_base.png') || !files.has(T + 'decorated_pot_side.png')) return;
    VSpecial.registerTiles('entity/decorated_pot/decorated_pot_base', await A.decodePNG(files.get(T + 'decorated_pot_base.png')), 32);
    VSpecial.registerTiles('entity/decorated_pot/decorated_pot_side', await A.decodePNG(files.get(T + 'decorated_pot_side.png')), 16);
    for (const f of files.keys()) {
      const m = f.startsWith(T) && /([a-z_]+)_pottery_pattern\.png$/.exec(f); if (!m) continue;
      VSpecial.registerTiles('entity/decorated_pot/' + m[1] + '_pottery_pattern', await A.decodePNG(files.get(f)), 16); this.sides[m[1]] = true;
    }
    this.ready = true;
  },
  sideTex(id) { const m = /^([a-z_]+)_pottery_sherd$/.exec(id || ''); return m && this.sides[m[1]] ? 'entity/decorated_pot/' + m[1] + '_pottery_pattern' : 'entity/decorated_pot/decorated_pot_side'; },
};
const DecoratedPots = {
  BASE: [ // DecoratedPotRenderer.createBaseLayer (32x32)
    { off: [0, 37, 16], rot: [Math.PI, 0, 0], cubes: [{ uv: [0, 0], o: [4, 17, 4], s: [8, 3, 8] }, { uv: [0, 5], o: [5, 20, 5], s: [6, 1, 6] }] },
    { off: [1, 16, 1], cubes: [{ uv: [-14, 13], o: [0, 0, 0], s: [14, 0, 14] }] },
    { off: [1, 0, 1], cubes: [{ uv: [-14, 13], o: [0, 0, 0], s: [14, 0, 14] }] },
  ],
  SIDES: { // createSidesLayer (16x16): back, left, right, front
    back: { off: [15, 16, 1], rot: [0, 0, Math.PI] }, left: { off: [1, 16, 1], rot: [0, -Math.PI / 2, Math.PI] },
    right: { off: [15, 16, 15], rot: [0, Math.PI / 2, Math.PI] }, front: { off: [1, 16, 15], rot: [Math.PI, 0, 0] },
  },
  BREAKS: /(_sword|_axe|_pickaxe|_shovel|_hoe)$|^(trident|mace)$/,
  sherds(s) { const a = s && Array.isArray(s.sherds) ? s.sherds : null; return a && a.length === 4 ? a : ['brick', 'brick', 'brick', 'brick']; },
  sig(a) { return a.map(x => x === 'brick' ? '' : x.replace('_pottery_sherd', '')).join(','); },
  fromSig(sig) { return sig.split(',').map(x => x ? x + '_pottery_sherd' : 'brick'); },
  quads(facing, sherds) {
    const yr = YROT_OF[facing & 3] * Math.PI / 180; const xf = (p) => rotPoint([p[0], p[1], p[2]], 'y', -yr, [0.5, 0.5, 0.5], false);
    let q = tileSplitQuads(bakeModelParts(this.BASE, xf), 32, 32, 'entity/decorated_pot/decorated_pot_base');
    ['back', 'left', 'right', 'front'].forEach((k, i) => {
      const S = this.SIDES[k]; const raw = bakeModelParts([{ off: S.off, rot: S.rot, cubes: [{ uv: [1, 0], o: [0, 0, 0], s: [14, 16, 0] }] }], xf).filter(f => f.uv.every(u => u[0] <= 16.0001));
      q = q.concat(tileSplitQuads(raw, 16, 16, PotTex.sideTex(sherds[i])));
    });
    for (const x of q) { x.layer = VTex.layerOf(x.tex); x.color = 0xFFFFFF; }
    return q;
  },
  wobble: new Map(), // 'x,y,z' -> { t0, style }
  wobbleAt(g, x, y, z, style) { this.wobble.set(x + ',' + y + ',' + z, { t0: g.world.tickCount, style }); },
  ber(g, x, y, z, v, fr, partial, light) {
    if (!PotTex.ready) return;
    const be = g.dim.getBE(x, y, z); const f = (v >>> META_SHIFT) & 3; const sh = this.sherds(be);
    const r = g.renderer; const mesh = r.itemMesh('decorated_pot', null, 'pot:' + f + ':' + this.sig(sh)); if (!mesh) return;
    const M = M4.create(); const k = x + ',' + y + ',' + z; const w = this.wobble.get(k);
    if (w) {
      const dur = w.style === 'pos' ? 7 : 10; const t = (g.world.tickCount - w.t0 + partial) / dur;
      if (t >= 1) this.wobble.delete(k);
      else {
        M4.t(M, 0, -0.5, 0);
        if (w.style === 'pos') { const h = t * Math.PI * 2; M4.rx(M, -1.5 * (Math.cos(h) + 0.5) * Math.sin(h / 2) * 0.015625 * 8); M4.rz(M, Math.sin(h) * 0.015625 * 8); }
        else M4.ry(M, Math.sin(-t * 3 * Math.PI) * 0.125 * (1 - t));
        M4.t(M, 0, 0.5, 0);
      }
    }
    M4.s(M, mesh.scale, mesh.scale, mesh.scale); const cam = fr.cam; r.setChunkUniforms(fr); r.gl.uniform1f(r.chunkProg.u.u_alphaMode, 0); r.drawCached(mesh, [x + 0.5 - cam.x, y + 0.5 - cam.y, z + 0.5 - cam.z], M, light);
  },
};
(function () {
  const it = ITEMS.decorated_pot; if (it) { it.maxStack = 1; it.name = 'Decorated Pot'; }
  B_BER[BID.decorated_pot] = 1; BER.draw[BID.decorated_pot] = (...a) => DecoratedPots.ber(...a); VDYNAMIC[BID.decorated_pot] = 0;
  const lp = TradeItemsRender.loadPack;
  TradeItemsRender.loadPack = async function (A, files) { await lp.call(this, A, files); try { await PotTex.load(A, files); } catch (e) { console.warn('decorated pot textures', e); } };
  // the block itself is drawn by the renderer above; the chunk mesh leaves it out (a plain box without the pack)
  const entry = VM.entry;
  VM.entry = function (v, get) {
    if ((v & ID_MASK) !== BID.decorated_pot || !PotTex.ready) return entry.call(this, v, get);
    let e = this.byV[v]; if (e !== undefined) return e;
    e = this.byV[v] = { slots: [{ total: 1, opts: [{ w: 1, q: [], faces: [null, null, null, null, null, null] }] }], ao: false }; return e;
  };
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) { if (def.id === BID.decorated_pot) return [{ from: [1, 0, 1], to: [15, 16, 15], faces: allFaces(TL('terracotta')) }]; return bb(def, v, get); };
  const SHAPE = [[1 / 16, 0, 1 / 16, 15 / 16, 1, 15 / 16]];
  const bc = blockCollision;
  blockCollision = function (v, get) { if ((v & ID_MASK) === BID.decorated_pot) return SHAPE; return bc(v, get); };
  const bs = blockSelectionBoxes;
  blockSelectionBoxes = function (v, get) { if ((v & ID_MASK) === BID.decorated_pot) return SHAPE; return bs(v, get); };

  // item model: the pot facing the viewer like DecoratedPotSpecialRenderer, with the stack's sherds
  const vmg = VItemModels.get;
  VItemModels.get = function (id, ctx, key) {
    if (id !== 'decorated_pot' || !PotTex.ready) return vmg.call(this, id, ctx, key);
    const m = /^pot:(\d):(.*)$/.exec(key || '') || [null, '1', ',,,'];
    const ck = 'decorated_pot|' + m[1] + '|' + m[2]; if (this.cache.has(ck)) return this.cache.get(ck);
    let disp = {}, light = 'front';
    try { const d = VItems.get('decorated_pot'); const mm = d && VModel.resolve(d.model); if (mm) { disp = mm.display || {}; light = mm.gui_light || 'front'; } } catch (e) { /* keep defaults */ }
    const r = { quads: DecoratedPots.quads(+m[1], DecoratedPots.fromSig(m[2])), display: disp, guiLight: light, generated: false, layers: [], tint: () => 0xFFFFFF, model: 'item/decorated_pot' };
    this.cache.set(ck, r); return r;
  };
  const smk = stackMeshKey;
  stackMeshKey = function (s) { if (s && s.id === 'decorated_pot' && s.sherds) return 'pot:1:' + DecoratedPots.sig(DecoratedPots.sherds(s)); return smk(s); };
  const fs = Icons.forStack;
  Icons.forStack = function (s) {
    if (s && s.id === 'decorated_pot' && s.sherds && VM.enabled && PotTex.ready) {
      const k = stackMeshKey(s); const ck = 'decorated_pot|' + k; let c = this.cache.get(ck);
      if (!c) { const im = VItemModels.get('decorated_pot', null, k); c = im && VIcons.render(im, im.display.gui); if (c) this.cache.set(ck, c); }
      if (c) return c;
    }
    return fs.call(this, s);
  };
  const itl = itemTooltipLines;
  itemTooltipLines = function (s) {
    const L = itl(s);
    if (s && s.id === 'decorated_pot' && s.sherds && s.sherds.some(x => x !== 'brick')) { L.splice(1, 0, { text: '', color: '#AAAAAA' }); let i = 2; for (const x of s.sherds) L.splice(i++, 0, { text: itemName(x), color: '#AAAAAA' }); }
    return L;
  };

  // DecoratedPotRecipe
  const sm = SpecialRecipes.match;
  SpecialRecipes.match = function (grid) {
    if (grid && grid.length === 9) {
      const ok = (s) => s && (s.id === 'brick' || /_pottery_sherd$/.test(s.id));
      if ([1, 3, 5, 7].every(i => ok(grid[i])) && [0, 2, 4, 6, 8].every(i => !grid[i])) {
        const sh = [grid[1].id, grid[3].id, grid[5].id, grid[7].id]; const r = { id: 'decorated_pot', count: 1 };
        if (sh.some(x => x !== 'brick')) r.sherds = sh; return r;
      }
    }
    return sm.call(this, grid);
  };

  const G = Game.prototype;
  // placing keeps the item's decorations
  const sp = G.setPlaced;
  G.setPlaced = function (x, y, z, v, def, stack, hand) {
    const r = sp.apply(this, arguments);
    if (def && def.id === BID.decorated_pot) { const be = { type: 'decorated_pot', x, y, z, item: null }; if (stack && stack.sherds) be.sherds = stack.sherds.slice(); this.dim.setBE(x, y, z, be); }
    return r;
  };
  // DecoratedPotBlock.useItemOn / useWithoutItem
  const ib = G.interactBlock;
  G.interactBlock = function (hit) {
    if ((hit.v & ID_MASK) !== BID.decorated_pot) return ib.call(this, hit);
    const dim = this.dim, p = this.player, x = hit.x, y = hit.y, z = hit.z;
    let be = dim.getBE(x, y, z); if (!be) { be = { type: 'decorated_pot', x, y, z, item: null }; dim.setBE(x, y, z, be); }
    const st = p.heldStack(); const cur = be.item;
    const same = st && cur && cur.id === st.id && JSON.stringify(Object.assign({}, cur, { count: 0 })) === JSON.stringify(Object.assign({}, st, { count: 0 }));
    const max = st && ITEMS[st.id] ? (ITEMS[st.id].maxStack || 64) : 64;
    if (st && (!cur || (same && cur.count < max))) {
      if (cur) cur.count++; else be.item = Object.assign(JSON.parse(JSON.stringify(st)), { count: 1 });
      if (!p.creative) this.consumeHeld(1);
      const fill = be.item.count / max;
      this.sound.at('block.decorated_pot.insert', x, y, z, 1, 0.7 + 0.5 * fill);
      if (this.particles && this.particles.burst) this.particles.burst(dim.id, x + 0.5, y + 1.2, z + 0.5, 'dust', 7, 0xffffff);
      DecoratedPots.wobbleAt(this, x, y, z, 'pos');
    } else { this.sound.at('block.decorated_pot.insert_fail', x, y, z, 1, 1); DecoratedPots.wobbleAt(this, x, y, z, 'neg'); }
    const ch = dim.chunk(x >> 4, z >> 4); if (ch) ch.modified = true;
    return true;
  };
  // breaking: shatter into sherds with a tool, otherwise drop the pot itself; the contents always spill
  const bba = G.breakBlockAt;
  G.breakBlockAt = function (x, y, z, drops) {
    const dim = this.dim; const v = dim.getBlock(x, y, z);
    if ((v & ID_MASK) !== BID.decorated_pot) return bba.apply(this, arguments);
    const be = dim.getBE(x, y, z); const sh = DecoratedPots.sherds(be); const item = be && be.item ? Object.assign({}, be.item) : null; const plain = !(be && be.sherds);
    const tool = this.player.heldStack(); const shatter = tool && DecoratedPots.BREAKS.test(tool.id) && !enchLevel(tool, 'silk_touch');
    const r = bba.apply(this, arguments);
    if ((dim.getBlock(x, y, z) & ID_MASK) === BID.decorated_pot) return r;
    const out = this.world.rules.block_drops !== false;
    if (item && out) this.spawnItem(dim.id, x + 0.5, y + 0.5, z + 0.5, item);
    if (shatter) this.sound.at('block.decorated_pot.shatter', x, y, z, 1, 1);
    if (!this.player.creative && out) {
      if (shatter) for (const s of sh) this.spawnItem(dim.id, x + 0.5, y + 0.5, z + 0.5, makeStack(s, 1));
      else { const s = makeStack('decorated_pot', 1); if (!plain) s.sherds = sh.slice(); this.spawnItem(dim.id, x + 0.5, y + 0.5, z + 0.5, s); }
    }
    return r;
  };
})();
