// ===== Dragon heads, dyed shulker boxes and firework stars =====
// Dragon head: SkullBlock / WallSkullBlock (rotation in 16 steps, wall facing, POWERED from any neighbour signal),
// DragonHeadModel (the dragon's own head and jaw from entity/enderdragon/dragon.png, translated -0.374375 and scaled
// 0.75), SkullBlockRenderer.renderSkull (floor at 0.5, 0, 0.5; wall 0.25 off the wall), the mouth that works while
// powered (jaw xRot = (sin(ticks * PI * 0.2) + 1) * 0.2) and stays where it stopped, the 8x8x8 shapes, worn in the
// helmet slot (CustomHeadLayer, 1.1875 scale), and the dragon head on the end ship's bow.
// Shulker boxes: the 16 dye colours with their own entity/shulker/shulker_<colour>.png, ShulkerBoxColoring (any box +
// a dye, contents kept), ShulkerBoxBlockEntity's lid (0.1 per tick, rising half a block and turning 270 degrees).
// Firework stars: FireworkStarRecipe (gunpowder, dyes, one shape item, diamond = trail, glowstone dust = twinkle),
// FireworkStarFadeRecipe, FireworkRocketRecipe (paper, 1-3 gunpowder, up to 7 stars), the "firework" item tint, the
// tooltips from the language file, FireworkParticles.Starter (small ball, large ball, star, creeper and burst shapes,
// trail sparks, twinkle, fade colours, the flash, blast / large blast / twinkle sounds near and far), SparkParticle
// (48-59 ticks, friction 0.91, sprites spark_7..0, fading after half its life) and the explosion damage
// (5 + 2 per star within 5 blocks with line of sight, scaled by sqrt((5 - d) / 5)).
const FW_COLORS = { white: 0xF0F0F0, orange: 0xEB8844, magenta: 0xC354CD, light_blue: 0x6689D3, yellow: 0xDECF2A, lime: 0x41CD34, pink: 0xD88198, gray: 0x434343, light_gray: 0xABABAB, cyan: 0x287697, purple: 0x7B2FBE, blue: 0x253192, brown: 0x51301A, green: 0x3B511A, red: 0xB3312C, black: 0x1E1B1B };
const FW_SHAPES = ['small_ball', 'large_ball', 'star', 'creeper', 'burst'];

// ---------- stacks keep their components through saving, splitting and the network ----------
(function () {
  const vs = Game.prototype.validStack;
  Game.prototype.validStack = function (s) {
    const o = vs.call(this, s); if (!o) return o;
    const exp = (e) => e && typeof e === 'object' && FW_SHAPES.includes(e.shape) ? { shape: e.shape, colors: (Array.isArray(e.colors) ? e.colors : []).slice(0, 16).map(c => c | 0), fade: (Array.isArray(e.fade) ? e.fade : []).slice(0, 16).map(c => c | 0), trail: !!e.trail, twinkle: !!e.twinkle } : null;
    if (s.flight !== undefined) o.flight = clamp(s.flight | 0, 0, 3);
    if (Array.isArray(s.explosions)) { const l = s.explosions.map(exp).filter(Boolean).slice(0, 256); if (l.length) o.explosions = l; }
    if (s.explosion) { const e = exp(s.explosion); if (e) o.explosion = e; }
    if (Array.isArray(s.items) && BID[s.id] && isShulkerBox(BID[s.id])) { const l = s.items.slice(0, 27).map(x => x ? this.validStack(x) : null); if (l.some(Boolean)) o.items = l.concat(new Array(27 - l.length).fill(null)); }
    return o;
  };
  const si = sameItem;
  sameItem = function (a, b) { return si(a, b) && JSON.stringify(a.explosion || null) === JSON.stringify(b.explosion || null) && JSON.stringify(a.explosions || null) === JSON.stringify(b.explosions || null); };
})();

// ---------- items, names, recipes ----------
(function () {
  if (!ITEMS.firework_star) { texReg('firework_star', 'item'); I('firework_star', {}); ITEM_LOOK.firework_star = ['ball', '#8a8a8a', '#c0c0c0', '#505050']; }
  ITEMS.firework_star.name = 'Firework Star';
  ITEMS.dragon_head.name = 'Dragon Head'; ITEMS.dragon_head.rarity = 'epic'; ITEMS.dragon_head.armor = { slot: 0, points: 0, toughness: 0 }; ITEMS.dragon_head.flat = false; ITEMS.dragon_head.blockTex = false;
  for (const c of COLORS) { const it = ITEMS[c + '_shulker_box']; if (it) { it.maxStack = 1; it.name = c.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join(' ') + ' Shulker Box'; } }
  // the shulker_box recipe stays; the rest are special recipes (CustomRecipe) matched on the stacks in the grid
  RECIPES.splice(0, RECIPES.length, ...RECIPES.filter(r => !(r.out === 'firework_rocket' && r.extra)));
})();
const SpecialRecipes = {
  dyeOf(id) { const m = /^(.+)_dye$/.exec(id || ''); return m && FW_COLORS[m[1]] !== undefined ? m[1] : null; },
  shapeOf(id) { if (id === 'fire_charge') return 'large_ball'; if (id === 'feather') return 'burst'; if (id === 'gold_nugget') return 'star'; if (/(_head|_skull)$/.test(id || '')) return 'creeper'; return null; },
  match(grid) {
    const st = grid.filter(Boolean); if (!st.length) return null;
    const n = (id) => st.filter(s => s.id === id).length;
    // ShulkerBoxColoring
    { const boxes = st.filter(s => BID[s.id] && isShulkerBox(BID[s.id])); const dyes = st.filter(s => this.dyeOf(s.id));
      if (boxes.length === 1 && dyes.length === 1 && st.length === 2) { const r = Object.assign({}, boxes[0], { id: this.dyeOf(dyes[0].id) + '_shulker_box', count: 1 }); if (boxes[0].items) r.items = boxes[0].items.map(x => x ? Object.assign({}, x) : null); return r; } }
    // FireworkRocketRecipe
    if (n('paper') === 1 && n('gunpowder') >= 1 && n('gunpowder') <= 3 && st.every(s => s.id === 'paper' || s.id === 'gunpowder' || s.id === 'firework_star')) {
      const r = { id: 'firework_rocket', count: 3, flight: n('gunpowder') }; const ex = grid.filter(s => s && s.id === 'firework_star' && s.explosion).map(s => JSON.parse(JSON.stringify(s.explosion)));
      if (ex.length) r.explosions = ex; return r;
    }
    // FireworkStarFadeRecipe
    if (n('firework_star') === 1 && st.length >= 2 && st.every(s => s.id === 'firework_star' || this.dyeOf(s.id))) {
      const star = st.find(s => s.id === 'firework_star'); if (!star.explosion) return null;
      const r = { id: 'firework_star', count: 1, explosion: Object.assign(JSON.parse(JSON.stringify(star.explosion)), { fade: grid.filter(s => s && this.dyeOf(s.id)).map(s => FW_COLORS[this.dyeOf(s.id)]) }) }; return r;
    }
    // FireworkStarRecipe
    if (n('gunpowder') === 1) {
      let shape = null, trail = false, twinkle = false; const colors = [];
      for (const s of grid) {
        if (!s) continue; const d = this.dyeOf(s.id), sh = this.shapeOf(s.id);
        if (s.id === 'gunpowder') continue;
        if (d) colors.push(FW_COLORS[d]);
        else if (sh) { if (shape) return null; shape = sh; }
        else if (s.id === 'diamond') { if (trail) return null; trail = true; }
        else if (s.id === 'glowstone_dust') { if (twinkle) return null; twinkle = true; }
        else return null;
      }
      if (!colors.length) return null;
      return { id: 'firework_star', count: 1, explosion: { shape: shape || 'small_ball', colors, fade: [], trail, twinkle } };
    }
    return null;
  },
};
(function () {
  const cr = UI.craftResult;
  UI.craftResult = function () { if (this.craftGrid) { const r = SpecialRecipes.match(this.craftGrid); if (r) return r; } return cr.call(this); };
})();
// tooltips: FireworkExplosion.addToTooltip and Fireworks.addToTooltip, in the pack's words
const FWTip = {
  colorName(c) { for (const k in FW_COLORS) if (FW_COLORS[k] === c) return Tr('item.minecraft.firework_star.' + k) || k; return Tr('item.minecraft.firework_star.custom_color'); },
  shapeName(s) { return Tr('item.minecraft.firework_star.shape.' + s); },
  extra(e, pre) {
    const L = []; const g = '#aaaaaa';
    if (e.colors.length) L.push({ text: pre + e.colors.map(c => this.colorName(c)).join(', '), color: g });
    if (e.fade.length) L.push({ text: pre + Tr('item.minecraft.firework_star.fade_to') + ' ' + e.fade.map(c => this.colorName(c)).join(', '), color: g });
    if (e.trail) L.push({ text: pre + Tr('item.minecraft.firework_star.trail'), color: g });
    if (e.twinkle) L.push({ text: pre + Tr('item.minecraft.firework_star.flicker'), color: g });
    return L;
  },
  star(e) { return [{ text: this.shapeName(e.shape), color: '#aaaaaa' }].concat(this.extra(e, '')); },
  rocket(s) {
    const L = []; const g = '#aaaaaa';
    if ((s.flight || 0) > 0) L.push({ text: Tr('item.minecraft.firework_rocket.flight') + ' ' + s.flight, color: g });
    const ex = s.explosions || []; let last = null, n = 0;
    const flush = () => { if (!last) return; L.push({ text: n === 1 ? Tr('item.minecraft.firework_rocket.single_star', this.shapeName(last.shape)) : Tr('item.minecraft.firework_rocket.multiple_stars', n, this.shapeName(last.shape)), color: g }); for (const l of this.extra(last, '  ')) L.push(l); };
    for (const e of ex) { if (last && JSON.stringify(last) === JSON.stringify(e)) n++; else { flush(); last = e; n = 1; } }
    flush(); return L;
  },
};
Object.assign(LANG_FALLBACK, { 'item.minecraft.firework_rocket.flight': 'Flight Duration:', 'item.minecraft.firework_rocket.single_star': '%s', 'item.minecraft.firework_rocket.multiple_stars': '%s x %s', 'item.minecraft.firework_star.fade_to': 'Fade to', 'item.minecraft.firework_star.trail': 'Trail', 'item.minecraft.firework_star.flicker': 'Twinkle', 'item.minecraft.firework_star.custom_color': 'Custom' });
for (const s of FW_SHAPES) LANG_FALLBACK['item.minecraft.firework_star.shape.' + s] = { small_ball: 'Small Ball', large_ball: 'Large Ball', star: 'Star-shaped', creeper: 'Creeper-shaped', burst: 'Burst' }[s];
for (const c in FW_COLORS) LANG_FALLBACK['item.minecraft.firework_star.' + c] = c.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
(function () {
  const itl = itemTooltipLines;
  itemTooltipLines = function (s) {
    const L = itl(s);
    if (s && s.id === 'firework_star' && s.explosion) L.splice(1, 0, ...FWTip.star(s.explosion));
    if (s && s.id === 'firework_rocket') L.splice(1, 0, ...FWTip.rocket(s));
    return L;
  };
})();
// the "firework" tint: the average of the star's colours (FireworkColor), on icons, held and dropped items
function fireworkTint(s) {
  const c = s && s.explosion && s.explosion.colors; if (!c || !c.length) return null;
  let r = 0, g = 0, b = 0; for (const x of c) { r += (x >> 16) & 255; g += (x >> 8) & 255; b += x & 255; }
  return (Math.floor(r / c.length) << 16) | (Math.floor(g / c.length) << 8) | Math.floor(b / c.length);
}
function stackMeshKey(s) { const t = s && s.id === 'firework_star' ? fireworkTint(s) : null; return t === null ? undefined : 'fw' + t; }
(function () {
  const vg = VItemModels.get;
  VItemModels.get = function (id, ctx, key) {
    if (id !== 'firework_star' || !key || !/^fw\d+$/.test(key)) return vg.call(this, id, ctx, key);
    const ck = id + '|' + key; if (this.cache.has(ck)) return this.cache.get(ck);
    const base = vg.call(this, id); if (!base) return base;
    const col = parseInt(key.slice(2)); const tint = (i) => i === 1 ? col : base.tint(i);
    const quads = this.extrude(VModel.resolve(base.model), tint); for (const q of quads) { q.layer = VTex.layerOf(q.tex); if (q.color === undefined) q.color = q.tint >= 0 ? tint(q.tint) : 0xFFFFFF; }
    const r = Object.assign({}, base, { quads, tint }); this.cache.set(ck, r); return r;
  };
  // Icons.get takes ids; a stack with a tint gets its own icon
  Icons.forStack = function (s) {
    const k = stackMeshKey(s); if (!k) return Icons.get(s.id);
    const ck = s.id + '|' + k; let c = this.cache.get(ck); if (c) return c;
    const im = VM.enabled ? VItemModels.get(s.id, null, k) : null;
    if (im && im.generated) c = VIcons.sprite(im);
    else { c = document.createElement('canvas'); c.width = c.height = this.S || 32; const x = c.getContext('2d'); x.drawImage(Icons.get(s.id), 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.45; x.fillStyle = '#' + fireworkTint(s).toString(16).padStart(6, '0'); x.fillRect(0, 0, c.width, c.height); }
    this.cache.set(ck, c); return c;
  };
})();

// ---------- block-entity renderers drawn every frame (Mesher collects their positions per section) ----------
const BER = {
  draw: {}, // block id -> fn(game, x, y, z, v, fr, partial, light)
  pass(g, fr, partial) {
    const p = g.player; const dim = g.dim; if (!dim) return;
    for (const c of dim.chunks.values()) {
      if (!c.bers) continue;
      if (Math.abs(c.cx * 16 + 8 - p.x) > 120 || Math.abs(c.cz * 16 + 8 - p.z) > 120) continue;
      for (const L of c.bers) if (L) for (let i = 0; i < L.length; i += 3) {
        const x = L[i], y = L[i + 1], z = L[i + 2]; const v = dim.getBlock(x, y, z); const f = this.draw[v & ID_MASK]; if (!f) continue;
        const Lt = DynLight.light(dim, x, y, z); const light = Lt < 0 ? [1, 0] : [(Lt >> 4) / 15, (Lt & 15) / 15];
        try { f(g, x, y, z, v, fr, partial, light); } catch (e) { if (!this._err) { this._err = true; console.warn('block entity render', e); } }
      }
    }
  },
};
(function () {
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) { re.call(this, fr, partial); if (VM.enabled) BER.pass(this, fr, partial); if (typeof FireworkFX !== 'undefined') FireworkFX.render(this, fr, partial); };
})();

// ---------- shulker boxes in colour, with the lid that opens ----------
for (const c of COLORS) { MODELS['shulker_' + c] = MODELS.shulker; ENTITY_TEX_PATHS['shulker_' + c] = ['entity/shulker/shulker_' + c + '.png']; SKIN_PAINTERS['shulker_' + c] = () => paintModelSkin('shulker', (n) => n === 'head' ? ['#e8d070', 1, 24] : [('#' + FW_COLORS[c].toString(16).padStart(6, '0')), 1, 22]); }
MODELS.shulker_box_ber = { tex: [64, 64], yOffset: 0, parts: { base: MODELS.shulker.parts.base, lid: MODELS.shulker.parts.lid } };
const ShulkerBoxes = {
  tex(def) { return 'entity/shulker/shulker' + (def.shulkerBox ? '_' + def.shulkerBox : ''); },
  skinKey(def) { return def.shulkerBox ? 'shulker_' + def.shulkerBox : 'shulker'; },
  // Direction.getRotation, applied after translate(0.5) and before scale(1, -1, -1) / translate(0, -1, 0)
  rots(f) { return f === 5 ? [] : f === 4 ? [['x', Math.PI]] : f === 0 ? [['z', Math.PI], ['x', Math.PI / 2]] : f === 1 ? [['x', Math.PI / 2]] : f === 2 ? [['z', Math.PI / 2], ['x', Math.PI / 2]] : [['z', -Math.PI / 2], ['x', Math.PI / 2]]; },
  quads(def, f) {
    const R = this.rots(f); const c = [0.5, 0.5, 0.5];
    return tileSplitQuads(bakeModelParts(ShulkerBoxRender.parts, (p) => { let q = [p[0] + 0.5, 1.5 - p[1], 0.5 - p[2]]; for (const [ax, a] of R) q = rotPoint(q, ax, a, c, false); return q; }), 64, 64, this.tex(def));
  },
  ready: {},
  // ShulkerBoxBlockEntity.updateAnimation
  tick(g) {
    const S = this.anim || (this.anim = new Map());
    for (const [k, s] of S) {
      s.prev = s.progress;
      if (s.open) s.progress = Math.min(1, s.progress + 0.1); else s.progress = Math.max(0, s.progress - 0.1);
      if (!s.open && s.progress <= 0 && s.prev <= 0) { S.delete(k); const [x, y, z] = k.split(',').map(Number); const v = s.dim.getBlock(x, y, z); if (isShulkerBox(v & ID_MASK) && ((v >>> META_SHIFT) & 8)) s.dim.setBlock(x, y, z, mkb(v & ID_MASK, (v >>> META_SHIFT) & 7), 1); }
    }
  },
  setOpen(dim, x, y, z, open) {
    const S = this.anim || (this.anim = new Map()); const k = x + ',' + y + ',' + z; let s = S.get(k);
    if (!s) { if (!open) return; s = { dim, progress: 0, prev: 0, open: true }; S.set(k, s); }
    s.open = open;
    const v = dim.getBlock(x, y, z); if (open && isShulkerBox(v & ID_MASK) && !((v >>> META_SHIFT) & 8)) dim.setBlock(x, y, z, mkb(v & ID_MASK, ((v >>> META_SHIFT) & 7) | 8), 1);
  },
  ber(g, x, y, z, v, fr, partial, light) {
    const def = BLOCKS[v & ID_MASK]; const f = (v >>> META_SHIFT) & 7; const s = this.anim && this.anim.get(x + ',' + y + ',' + z);
    const pr = s ? lerp(s.prev, s.progress, partial) : 0;
    if (!((v >>> META_SHIFT) & 8)) return;
    const r = g.renderer; const cam = fr.cam; const M = M4.create();
    M4.t(M, 0.5, 0.5, 0.5); M4.s(M, 0.9995, 0.9995, 0.9995);
    for (const [ax, a] of this.rots(f).slice().reverse()) { if (ax === 'x') M4.rx(M, a); else M4.rz(M, a); }
    M4.s(M, 1, -1, -1); M4.t(M, 0, -1, 0); M4.s(M, -1, -1, 1);
    // ShulkerBoxRenderer: lid.setPos(0, 24 - progress * 0.5 * 16, 0), lid.yRot = 270 degrees * progress
    const geom = buildModelGeometry(MODELS.shulker_box_ber, { lid: { dy: -pr * 8, ry: pr * 1.5 * Math.PI } });
    const key = this.skinKey(def); const tex = r.entityTexture(key + (Assets.entityVersion || 0), entitySkin(key));
    r.drawModel(geom, tex, M, [x - cam.x, y - cam.y, z - cam.z], light, fr, [1, 1, 1, 1], 0);
  },
};
(function () {
  for (const d of BLOCKS) if (d && d.shulkerBox !== undefined) { VDYNAMIC[d.id] = 0; B_BER[d.id] = 1; BER.draw[d.id] = (...a) => ShulkerBoxes.ber(...a); }
  // static boxes come from the chunk mesh; an opening one (meta bit 8) is drawn by the renderer above
  const entry = VM.entry;
  VM.entry = function (v, get) {
    const id = v & ID_MASK; const def = BLOCKS[id];
    if (!def || def.shulkerBox === undefined || !ShulkerBoxes.ready[id]) return entry.call(this, v, get);
    let e = this.byV[v]; if (e !== undefined) return e;
    const m = v >>> META_SHIFT; let q = [];
    if (!(m & 8)) { q = ShulkerBoxes.quads(def, m & 7); for (const qq of q) qq.layer = VTex.layerOf(qq.tex); }
    e = this.byV[v] = { slots: [{ total: 1, opts: [{ w: 1, q, faces: [null, null, null, null, null, null] }] }], ao: true }; return e;
  };
  const vg = VItemModels.get;
  VItemModels.get = function (id, ctx, key) {
    const def = BLOCK_BY_NAME[id]; if (!def || def.shulkerBox === undefined || !ShulkerBoxes.ready[def.id]) return vg.call(this, id, ctx, key);
    const ck = key ? id + '|' + key : id; if (this.cache.has(ck)) return this.cache.get(ck);
    const d = VItems.get(id, ctx, key); if (!d) return vg.call(this, id, ctx, key);
    const m = VModel.resolve(d.model); const quads = ShulkerBoxes.quads(def, 5);
    for (const q of quads) { q.layer = VTex.layerOf(q.tex); q.color = 0xFFFFFF; }
    const r = { quads, display: m.display || {}, guiLight: m.gui_light || 'side', generated: false, layers: [], tint: () => 0xFFFFFF, model: d.model };
    this.cache.set(ck, r); return r;
  };
  // opening and closing (ShulkerBoxBlockEntity.startOpen / stopOpen)
  const op = UI.open;
  UI.open = function (name, data) {
    const prev = this.screen === 'chest' && this.data && this.data.be && this.data.be.shulker ? this.data.be : null;
    const r = op.apply(this, arguments);
    if (name === 'chest' && data && data.be && data.be.shulker) ShulkerBoxes.setOpen(Game.instance.dim, data.be.x, data.be.y, data.be.z, true);
    if (prev && !(name === 'chest' && data && data.be === prev)) ShulkerBoxes.close(prev);
    return r;
  };
  const cl = UI.close;
  UI.close = function () { const b = this.screen === 'chest' && this.data && this.data.be && this.data.be.shulker ? this.data.be : null; const r = cl.apply(this, arguments); if (b) ShulkerBoxes.close(b); return r; };
  ShulkerBoxes.close = function (be) { const g = Game.instance; ShulkerBoxes.setOpen(g.dim, be.x, be.y, be.z, false); g.sound.at('block.shulker_box.close', be.x, be.y, be.z, 0.5, Math.random() * 0.1 + 0.9); };
  // the chest close sound is not the box's
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () { const r = gt.apply(this, arguments); ShulkerBoxes.tick(this); DragonHeads.tick(this); return r; };
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    const T = 'assets/minecraft/textures/';
    try {
      ShulkerBoxes.ready = {}; ShulkerBoxRender.tiles = false;
      for (const d of BLOCKS) if (d && d.shulkerBox !== undefined) {
        const path = T + ShulkerBoxes.tex(d) + '.png'; VSKIP[d.id] = 1; if (!files.has(path)) continue;
        // only the 16-pixel tiles the lid and base use become texture layers
        const img = await this.decodePNG(files.get(path)); const need = new Set(ShulkerBoxes.quads(d, 5).map(q => q.tex));
        TileReg.register(ShulkerBoxes.tex(d), img, 64, need); ShulkerBoxes.ready[d.id] = true; VSKIP[d.id] = 0;
      }
      ShulkerBoxRender.tiles = !!ShulkerBoxes.ready[BID.shulker_box];
    } catch (e) { console.warn('shulker box textures', e); }
    return res;
  };
  for (const d of BLOCKS) if (d && d.shulkerBox !== undefined) VSKIP[d.id] = 1;
})();
// VSpecial.registerTiles for a chosen set of tiles only (the texture array is shared by every block and item)
const TileReg = {
  register(path, canvas, sheet, need) {
    const n = sheet / 16; const k = canvas.width / sheet; const S = Math.round(16 * k); const x = canvas.getContext('2d', { willReadFrequently: true });
    for (let tu = 0; tu < n; tu++) for (let tv = 0; tv < n; tv++) { const name = path + '@' + tu + ',' + tv; if (need && !need.has(name)) continue; texReg(name, 'block'); TEX.src[name] = { frames: [x.getImageData(tu * S, tv * S, S, S)], frametime: 1 }; }
  },
};

// ---------- dragon heads ----------
MODELS.dragon_head = { tex: [256, 256], yOffset: 0, parts: {
  head: { p: [0, 0, 0], c: MODELS.ender_dragon.parts.head.c },
  jaw: { parent: 'head', p: [0, 4, -8], c: MODELS.ender_dragon.parts.jaw.c },
} };
const DragonHeads = {
  ready: false, counts: new Map(),
  jaw(t) { return (Math.sin(t * Math.PI * 0.2) + 1) * 0.2; },
  // the skull's yRot in degrees: 22.5 per rotation step on the floor, the opposite of the facing on a wall
  yRot(v) { const id = v & ID_MASK, m = v >>> META_SHIFT; if (id === BID.dragon_wall_head) return this.wallYaw(m & 3); return (m & 15) * 22.5; },
  wallYaw(f) { return [0, 180, 270, 90][f]; }, // RotationSegment of facing.getOpposite(): north -> south (0)
  base(v) { if ((v & ID_MASK) === BID.dragon_wall_head) { const D = DIRS[(v >>> META_SHIFT) & 3]; return [0.5 - D[0] * 0.25, 0.25, 0.5 - D[2] * 0.25]; } return [0.5, 0, 0.5]; },
  // block-space quads for the chunk mesh / item: renderSkull's transform applied to the baked parts
  quads(yRotDeg, jawRot, base) {
    const th = yRotDeg * DEG; const R = mpRot('y', th);
    const parts = [
      { off: [0, 0, 0], rot: [0, 0, 0], cubes: MODELS.dragon_head.parts.head.c },
      { off: [0, 4, -8], rot: [jawRot, 0, 0], cubes: MODELS.dragon_head.parts.jaw.c },
    ];
    return tileSplitQuads(bakeModelParts(parts, (p) => { const q = mpApply(R, p).map(a => a * 0.75); q[1] -= 0.374375; return [base[0] - q[0], base[1] - q[1], base[2] + q[2]]; }), 256, 256, 'entity/enderdragon/dragon');
  },
  animTicks(dim, x, y, z) { const s = this.counts.get(dim.id + ':' + x + ',' + y + ',' + z); return s ? s.n : 0; },
  // SkullBlockEntity.animation: counting while powered, frozen when not
  tick(g) {
    const dim = g.dim; if (!dim) return;
    for (const c of dim.chunks.values()) if (c.bers) for (const L of c.bers) if (L) for (let i = 0; i < L.length; i += 3) {
      const x = L[i], y = L[i + 1], z = L[i + 2]; const v = dim.getBlock(x, y, z); const id = v & ID_MASK; if (id !== BID.dragon_head && id !== BID.dragon_wall_head) continue;
      const k = dim.id + ':' + x + ',' + y + ',' + z; let s = this.counts.get(k);
      if ((v >>> META_SHIFT) & 16) { if (!s) { s = { n: 0, p: 0 }; this.counts.set(k, s); } s.p = s.n; s.n++; s.anim = true; } else if (s) { s.p = s.n; s.anim = false; }
    }
  },
  ber(g, x, y, z, v, fr, partial, light) {
    const dim = g.dim; const s = this.counts.get(dim.id + ':' + x + ',' + y + ',' + z); if (!s && !((v >>> META_SHIFT) & 16)) return;
    const t = s ? (s.anim ? s.n + partial : s.n) : 0;
    const r = g.renderer; const cam = fr.cam; const b = this.base(v); const M = M4.create();
    M4.t(M, b[0], b[1] + 0.374375, b[2]); M4.s(M, 0.75, 0.75, 0.75);
    const geom = buildModelGeometry(MODELS.dragon_head, { head: { ry: this.yRot(v) * DEG }, jaw: { rx: this.jaw(t) } });
    const tex = DragonTex.get(r, 'dragon');
    r.drawModel(geom, tex, M, [x - cam.x, y - cam.y, z - cam.z], light, fr, [1, 1, 1, 1], 0);
  },
};
(function () {
  for (const id of [BID.dragon_head, BID.dragon_wall_head]) { B_BER[id] = 1; BER.draw[id] = (...a) => DragonHeads.ber(...a); VDYNAMIC[id] = 0; }
  // shapes: SkullBlock SHAPE (4,0,4)-(12,8,12); WallSkullBlock by facing
  const WALL = { 0: [4, 4, 8, 12, 12, 16], 1: [4, 4, 0, 12, 12, 8], 3: [0, 4, 4, 8, 12, 12], 2: [8, 4, 4, 16, 12, 12] };
  const shape = (v) => { const id = v & ID_MASK; if (id === BID.dragon_wall_head) return WALL[(v >>> META_SHIFT) & 3].map(a => a / 16); return [4 / 16, 0, 4 / 16, 12 / 16, 8 / 16, 12 / 16]; };
  const bc = blockCollision;
  blockCollision = function (v, get) { const id = v & ID_MASK; if (id === BID.dragon_head || id === BID.dragon_wall_head) return [shape(v)]; return bc(v, get); };
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    if (def.id === BID.dragon_head || def.id === BID.dragon_wall_head) { const s = shape(v).map(a => a * 16); return [{ from: [s[0], s[1], s[2]], to: [s[3], s[4], s[5]], faces: allFaces(TL('dragon_head')) }]; }
    return bb(def, v, get);
  };
  texReg('dragon_head');
  const pb = paintBlock;
  paintBlock = function (name) { if (name === 'dragon_head') { const p = noisy(name, '#1a1a1e', 12); p.rect(2, 4, 3, 2, PAL('#c070d0')); p.rect(11, 4, 3, 2, PAL('#c070d0')); return p; } return pb(name); };
  const entry = VM.entry;
  VM.entry = function (v, get) {
    const id = v & ID_MASK; if ((id !== BID.dragon_head && id !== BID.dragon_wall_head) || !DragonHeads.ready) return entry.call(this, v, get);
    let e = this.byV[v]; if (e !== undefined) return e;
    // unpowered heads that never moved are part of the chunk mesh; the rest are drawn every frame
    let q = [];
    if (!((v >>> META_SHIFT) & 16)) { q = DragonHeads.quads(DragonHeads.yRot(v), DragonHeads.jaw(0), DragonHeads.base(v)); for (const qq of q) qq.layer = VTex.layerOf(qq.tex); }
    e = this.byV[v] = { slots: [{ total: 1, opts: [{ w: 1, q, faces: [null, null, null, null, null, null] }] }], ao: false }; return e;
  };
  const vg = VItemModels.get;
  VItemModels.get = function (id, ctx, key) {
    if (id !== 'dragon_head' || !DragonHeads.ready) return vg.call(this, id, ctx, key);
    if (this.cache.has(id)) return this.cache.get(id);
    const d = VItems.get(id, ctx, key); if (!d) return vg.call(this, id, ctx, key);
    const m = VModel.resolve(d.model); // SkullSpecialRenderer: renderSkull(null, 180, 0)
    const quads = DragonHeads.quads(180, DragonHeads.jaw(0), [0.5, 0, 0.5]); for (const q of quads) { q.layer = VTex.layerOf(q.tex); q.color = 0xFFFFFF; }
    const r = { quads, display: m.display || {}, guiLight: m.gui_light || 'side', generated: false, layers: [], tint: () => 0xFFFFFF, model: d.model };
    this.cache.set(id, r); return r;
  };
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    const p = 'assets/minecraft/textures/entity/enderdragon/dragon.png';
    DragonHeads.ready = false; VSKIP[BID.dragon_head] = VSKIP[BID.dragon_wall_head] = 1;
    try {
      if (files.has(p)) {
        const img = await this.decodePNG(files.get(p)); const need = new Set();
        for (const yr of [0, 22.5, 45, 67.5, 90]) for (const q of DragonHeads.quads(yr, 0.2, [0.5, 0, 0.5])) need.add(q.tex);
        TileReg.register('entity/enderdragon/dragon', img, 256, need); DragonHeads.ready = true; VSKIP[BID.dragon_head] = VSKIP[BID.dragon_wall_head] = 0;
      }
    } catch (e) { console.warn('dragon head texture', e); }
    return res;
  };
  VSKIP[BID.dragon_head] = VSKIP[BID.dragon_wall_head] = 1;
  // SkullBlock.neighborChanged: POWERED follows the neighbour signal
  const up = RS.update;
  RS.update = function (dim, x, y, z) {
    const v = dim.getBlock(x, y, z); const id = v & ID_MASK;
    if (id === BID.dragon_head || id === BID.dragon_wall_head) {
      const m = v >>> META_SHIFT; const p = this.inputLevel(dim, x, y, z) > 0;
      if (p !== !!(m & 16)) dim.setBlock(x, y, z, mkb(id, p ? m | 16 : m & ~16), 1);
      return;
    }
    return up.apply(this, arguments);
  };
  // placing: StandingAndWallBlockItem, trying the nearest looking directions
  const tp = Game.prototype.tryPlace;
  Game.prototype.tryPlace = function (hit, stack, hand) {
    if (stack.id !== 'dragon_head') return tp.call(this, hit, stack, hand);
    const p = this.player; const dim = this.dim; if (p.gamemode === 'adventure') return false;
    const hv = hit.v; const hdef = BLOCKS[hv & ID_MASK]; let x = hit.x, y = hit.y, z = hit.z; const n = DIRS[hit.face];
    if (!hdef.replaceable) { x += n[0]; y += n[1]; z += n[2]; }
    if (y < WORLD_MIN_Y || y > WORLD_MAX_Y) return false;
    const cur = dim.getBlock(x, y, z); if (cur && !BLOCKS[cur & ID_MASK].replaceable) return false;
    const [lx, ly, lz] = this.lookDir();
    const dirs = [0, 1, 2, 3, 4, 5].sort((a, b) => (DIRS[b][0] * lx + DIRS[b][1] * ly + DIRS[b][2] * lz) - (DIRS[a][0] * lx + DIRS[a][1] * ly + DIRS[a][2] * lz));
    let v = null;
    for (const d of dirs) {
      if (d === 5) continue; // the opposite of the standing head's attachment
      if (d === 4) { const mcYaw = (p.yaw * 180 / Math.PI) + 180; v = mkb(BID.dragon_head, Math.floor(mcYaw / 22.5 + 0.5) & 15); break; }
      v = mkb(BID.dragon_wall_head, OPP[d]); break;
    }
    if (!v || !this.entityFree(x, y, z, [shapeOf(v)])) return false;
    this.setPlaced(x, y, z, v, BLOCKS[v & ID_MASK], stack, hand); this.swingHand();
    return true;
  };
  function shapeOf(v) { return shape(v); }
  // CustomHeadLayer: a head in the helmet slot, on the player
  const rm = Game.prototype.renderMob;
  Game.prototype.renderMob = function (e, x, y, z, fr, partial, light) {
    const r = rm.apply(this, arguments);
    const helm = e.mobType === 'player' && e.helmet;
    if (helm === 'dragon_head') {
      const M = M4.create(); const yaw = e.pyaw !== undefined ? lerp(e.pyaw, e.bodyYaw, partial) : e.bodyYaw; M4.ry(M, yaw);
      if (e.xform) e.xform(M, partial); if (e.sneaking) M4.t(M, 0, -0.15, 0);
      DragonHeads.worn(this.renderer, M, e.pose(partial), [x - fr.cam.x, y - fr.cam.y, z - fr.cam.z], light, fr, e.hurtTime > 0 ? 1 : 0);
    }
    return r;
  };
  // the inventory doll wears it too
  VDoll.layers.push((R, m, pose, fr) => { const p = Game.instance.player; if (p && p.armor[0] && p.armor[0].id === 'dragon_head') DragonHeads.worn(R, m.slice(), pose, [0, 0, 0], [1, 1], fr, 0); });
})();
// CustomHeadLayer: model space (y down) -> the head part -> scale 1.1875 -> the skull (translate -0.374375, scale 0.75)
DragonHeads.worn = function (R, M, pose, pos, light, fr, hurt) {
  const h = (pose && pose.head) || {}; const P = playerModel().parts.head;
  M4.t(M, 0, 1.501, 0); M4.s(M, -1, -1, 1);
  M4.t(M, (P.p[0] + (h.dx || 0)) / 16, (P.p[1] + (h.dy || 0)) / 16, (P.p[2] + (h.dz || 0)) / 16);
  if (h.rz) M4.rz(M, h.rz); if (h.ry) M4.ry(M, h.ry); if (h.rx) M4.rx(M, h.rx);
  M4.s(M, 1.1875, 1.1875, 1.1875); M4.t(M, 0, -0.374375, 0); M4.s(M, 0.75, 0.75, 0.75); M4.s(M, -1, -1, 1);
  const geom = buildModelGeometry(MODELS.dragon_head, { jaw: { rx: DragonHeads.jaw(0) } });
  R.drawModel(geom, DragonTex.get(R, 'dragon'), M, pos, light, fr, [1, 1, 1, 1], hurt);
};

// ---------- firework explosions ----------
const FireworkFX = {
  sparks: [], flashes: [], starters: [], buf: null, model: null,
  STAR: [[0.0, 1.0], [0.3455, 0.309], [0.9511, 0.309], [0.3795918367346939, -0.12653061224489795], [0.6122448979591837, -0.8040816326530612], [0.0, -0.35918367346938773]],
  CREEPER: [[0.0, 0.2], [0.2, 0.2], [0.2, 0.6], [0.6, 0.6], [0.6, 0.2], [0.2, 0.2], [0.2, 0.0], [0.4, 0.0], [0.4, -0.6], [0.2, -0.6], [0.2, -0.4], [0.0, -0.4]],
  gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
  // SparkParticle
  spark(dim, x, y, z, vx, vy, vz, color) {
    if (this.sparks.length > 6000) return null;
    const life = 48 + Math.floor(Math.random() * 12);
    const s = { dim, x, y, z, px: x, py: y, pz: z, vx, vy, vz, age: 0, life, col: color === undefined ? 0xFFFFFF : color, fade: null, trail: false, flicker: false, alpha: 1, size: 0.1 * (Math.random() * 0.5 + 0.5) * 2 * 0.75 };
    this.sparks.push(s); return s;
  },
  create(st, x, y, z, vx, vy, vz, colors, fade, trail, twinkle) {
    const s = this.spark(st.dim, x, y, z, vx, vy, vz, colors[Math.floor(Math.random() * colors.length)]); if (!s) return;
    s.trail = trail; s.flicker = twinkle; s.alpha = 0.99; if (fade.length) s.fade = fade[Math.floor(Math.random() * fade.length)];
  },
  ball(st, speed, size, c, f, tr, tw) {
    for (let i = -size; i <= size; ++i) for (let j = -size; j <= size; ++j) for (let k = -size; k <= size; ++k) {
      const d3 = j + (Math.random() - Math.random()) * 0.5, d4 = i + (Math.random() - Math.random()) * 0.5, d5 = k + (Math.random() - Math.random()) * 0.5;
      const d6 = Math.sqrt(d3 * d3 + d4 * d4 + d5 * d5) / speed + this.gauss() * 0.05;
      this.create(st, st.x, st.y, st.z, d3 / d6, d4 / d6, d5 / d6, c, f, tr, tw);
      if (i !== -size && i !== size && j !== -size && j !== size) k += size * 2 - 1;
    }
  },
  shape(st, speed, coords, c, f, tr, tw, creeper) {
    const d0 = coords[0][0], d1 = coords[0][1];
    this.create(st, st.x, st.y, st.z, d0 * speed, d1 * speed, 0, c, f, tr, tw);
    const r = Math.random() * Math.PI; const d2 = creeper ? 0.034 : 0.34;
    for (let i = 0; i < 3; ++i) {
      const d3 = r + i * Math.PI * d2; let d4 = d0, d5 = d1;
      for (let j = 1; j < coords.length; ++j) {
        const d6 = coords[j][0], d7 = coords[j][1];
        for (let d8 = 0.25; d8 <= 1.0; d8 += 0.25) {
          let d9 = lerp(d4, d6, d8) * speed; const d10 = lerp(d5, d7, d8) * speed; const d11 = d9 * Math.sin(d3); d9 *= Math.cos(d3);
          for (let d12 = -1; d12 <= 1; d12 += 2) this.create(st, st.x, st.y, st.z, d9 * d12, d10, d11 * d12, c, f, tr, tw);
        }
        d4 = d6; d5 = d7;
      }
    }
  },
  burst(st, c, f, tr, tw) {
    const d0 = this.gauss() * 0.05, d1 = this.gauss() * 0.05;
    for (let i = 0; i < 70; ++i) this.create(st, st.x, st.y, st.z, st.vx * 0.5 + this.gauss() * 0.15 + d0, st.vy * 0.5 + Math.random() * 0.5, st.vz * 0.5 + this.gauss() * 0.15 + d1, c, f, tr, tw);
  },
  explode(g, e) { this.starters.push({ g, dim: e.dim, x: e.x, y: e.y, z: e.z, vx: e.vx, vy: e.vy, vz: e.vz, ex: e.explosions, life: 0 }); },
  far(g, st) { const p = g.player; return p.dim !== st.dim || (p.x - st.x) ** 2 + (p.y - st.y) ** 2 + (p.z - st.z) ** 2 >= 256; },
  // FireworkParticles.Starter.tick
  tickStarter(st) {
    const g = st.g; const ex = st.ex;
    if (st.life === 0) {
      const far = this.far(g, st); const large = ex.length >= 3 || ex.some(e => e.shape === 'large_ball');
      g.sound.play('entity.firework_rocket.' + (large ? 'large_blast' : 'blast') + (far ? '_far' : ''), [st.x, st.y, st.z], 20, 0.95 + Math.random() * 0.1, 'ambient');
    }
    if (st.life % 2 === 0 && st.life / 2 < ex.length) {
      const e = ex[st.life / 2]; const c = e.colors.length ? e.colors : [FW_COLORS.black]; const f = e.fade || [];
      switch (e.shape) {
        case 'small_ball': this.ball(st, 0.25, 2, c, f, e.trail, e.twinkle); break;
        case 'large_ball': this.ball(st, 0.5, 4, c, f, e.trail, e.twinkle); break;
        case 'star': this.shape(st, 0.5, this.STAR, c, f, e.trail, e.twinkle, false); break;
        case 'creeper': this.shape(st, 0.5, this.CREEPER, c, f, e.trail, e.twinkle, true); break;
        case 'burst': this.burst(st, c, f, e.trail, e.twinkle); break;
      }
      this.flashes.push({ dim: st.dim, x: st.x, y: st.y, z: st.z, age: 0, col: c[0] });
    }
    st.life++;
    if (st.life > ex.length * 2 + 15) {
      if (ex.some(e => e.twinkle)) g.sound.play('entity.firework_rocket.twinkle' + (this.far(g, st) ? '_far' : ''), [st.x, st.y, st.z], 20, 0.9 + Math.random() * 0.15, 'ambient');
      st.done = true;
    }
  },
  tick(g) {
    for (const st of this.starters) this.tickStarter(st);
    this.starters = this.starters.filter(s => !s.done);
    const add = [];
    for (const s of this.sparks) {
      s.px = s.x; s.py = s.y; s.pz = s.z;
      if (s.age++ >= s.life) { s.dead = true; continue; }
      // Particle.tick with gravity 0.1, friction 0.91, block collision
      s.vy -= 0.004;
      const d = g.world && g.world.dims[s.dim];
      const nx = s.x + s.vx, ny = s.y + s.vy, nz = s.z + s.vz;
      if (d && B_SOLID[d.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz)) & ID_MASK]) { s.vx *= 0.7; s.vz *= 0.7; s.vy = 0; } else { s.x = nx; s.y = ny; s.z = nz; }
      s.vx *= 0.91; s.vy *= 0.91; s.vz *= 0.91;
      // SimpleAnimatedParticle: fade out and toward the fade colour after half its life
      if (s.age > s.life / 2) {
        s.alpha = 1 - (s.age - s.life / 2) / s.life;
        if (s.fade !== null) { const a = s.col, b = s.fade; const ch = (sh) => { const x = (a >> sh) & 255, y = (b >> sh) & 255; return Math.round(x + (y - x) * 0.2) & 255; }; s.col = (ch(16) << 16) | (ch(8) << 8) | ch(0); }
      }
      if (s.trail && s.age < s.life / 2 && (s.age + s.life) % 2 === 0) add.push(s);
    }
    for (const s of add) { const t = this.spark(s.dim, s.x, s.y, s.z, 0, 0, 0, s.col); if (!t) break; t.alpha = 0.99; t.age = Math.floor(t.life / 2); t.fade = s.fade; t.flicker = s.flicker; }
    this.sparks = this.sparks.filter(s => !s.dead);
    for (const f of this.flashes) f.age++;
    this.flashes = this.flashes.filter(f => f.age < 4);
  },
  layer(name) { const i = TEX.index[name]; return i === undefined ? -1 : i; },
  render(g, fr, partial) {
    if (!this.sparks.length && !this.flashes.length) return;
    const r = g.renderer, gl = r.gl; const cam = fr.cam; const dim = g.player.dim;
    if (!this.buf) { this.buf = []; for (let i = 0; i < 9; i++) this.buf.push(new MeshBuf(1024, 256)); this.model = M4.create(); }
    for (const b of this.buf) b.reset();
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const right = [cy, 0, -sy], up = [sy * sp, cp, cy * sp];
    const sparkL = []; for (let i = 0; i < 8; i++) sparkL.push(this.layer('particle/spark_' + i));
    const quad = (buf, x, y, z, s, layer, col) => {
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (right[0] * a + up[0] * b) * s, y + (right[1] * a + up[1] * b) * s, z + (right[2] * a + up[2] * b) * s]);
      Mesher.quad(buf, pts, [[0, 1], [1, 1], [1, 0], [0, 0]], layer, 0xFF, 255, col);
    };
    for (const s of this.sparks) {
      if (s.dim !== dim) continue;
      // SparkParticle.render: a twinkling spark shows only every other third of a tick count
      if (s.flicker && s.age >= s.life / 3 && Math.floor((s.age + s.life) / 3) % 2 !== 0) continue;
      const si = clamp(Math.floor(s.age * 7 / s.life), 0, 7); const L = sparkL[7 - si] >= 0 ? sparkL[7 - si] : TEX.index.white_wool;
      const bucket = clamp(Math.floor(s.alpha * 8), 0, 7);
      quad(this.buf[bucket], lerp(s.px, s.x, partial) - cam.x, lerp(s.py, s.y, partial) - cam.y, lerp(s.pz, s.z, partial) - cam.z, s.size, L, s.col);
    }
    const flashL = this.layer('particle/flash');
    r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    for (let i = 0; i < 8; i++) if (this.buf[i].n) r.drawDynamic(this.buf[i], [0, 0, 0], this.model, { light: [1, 1], color: [1, 1, 1, (i + 0.5) / 8] });
    // OverlayParticle (the flash): 7.1 * sin((age + t - 1) * 0.25 * PI) in size, alpha 0.6 - (age + t - 1) * 0.125
    if (flashL >= 0) for (const f of this.flashes) {
      if (f.dim !== dim) continue; const t = f.age + partial - 1; const a = 0.6 - t * 0.25 * 0.5; if (a <= 0) continue;
      const b = this.buf[8]; b.reset(); quad(b, f.x - cam.x, f.y - cam.y, f.z - cam.z, 7.1 * Math.sin(t * 0.25 * Math.PI), flashL, f.col);
      if (b.n) r.drawDynamic(b, [0, 0, 0], this.model, { light: [1, 1], color: [1, 1, 1, a] });
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0);
  },
  // FireworkRocketEntity.dealExplosionDamage
  damage(g, e) {
    const n = e.explosions ? e.explosions.length : 0; if (!n) return; const f = 5 + n * 2;
    if (e.rider && !e.rider.dead) e.rider.hurt(f, 'fireworks', false);
    const d = g.world.dims[e.dim];
    const clear = (ax, ay, az, bx, by, bz) => { const L = Math.hypot(bx - ax, by - ay, bz - az); const n2 = Math.ceil(L * 4); for (let i = 1; i < n2; i++) { const t = i / n2; const v = d.getBlock(Math.floor(ax + (bx - ax) * t), Math.floor(ay + (by - ay) * t), Math.floor(az + (bz - az) * t)); if (B_SOLID[v & ID_MASK] && BLOCKS[v & ID_MASK].model === 'cube') return false; } return true; };
    const targets = g.livingEntitiesNear(e.dim, e.x, e.y, e.z, 6).concat(g.player && g.player.dim === e.dim ? [g.player] : []);
    for (const t of new Set(targets)) {
      if (t === e.rider || t.dead || t.isDragonPart) continue;
      const dist = Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z); if (dist > 5) continue;
      let seen = false; for (let i = 0; i < 2 && !seen; i++) seen = clear(e.x, e.y, e.z, t.x, t.y + t.h * 0.5 * i, t.z);
      if (!seen) continue; const a = f * Math.sqrt((5 - dist) / 5);
      if (t.isPlayer) t.hurt(a, 'fireworks', false); else t.hurt(a, null, 'fireworks');
    }
  },
};
(function () {
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () { const r = gt.apply(this, arguments); FireworkFX.tick(this); return r; };
  // the rocket's own trail: sparks thrown back against its motion (FireworkRocketEntity.tick, client side)
  const ft = FireworkRocket.prototype.tick;
  FireworkRocket.prototype.tick = function () {
    const r = ft.apply(this, arguments);
    if (!this.removed && (this.life % 2) < 2) FireworkFX.spark(this.dim, this.x, this.y, this.z, FireworkFX.gauss() * 0.05, -this.vy * 0.5, FireworkFX.gauss() * 0.05);
    return r;
  };
  const dm = Game.prototype.deathMessage;
  Game.prototype.deathMessage = function (source, attacker) { if (source === 'fireworks') return Tr('death.attack.fireworks', typeof Net !== 'undefined' && Net.active ? Net.name : 'Player'); return dm.call(this, source, attacker); };
  LANG_FALLBACK['death.attack.fireworks'] = '%1$s went off with a bang';
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    try { for (const n of ['spark_0', 'spark_1', 'spark_2', 'spark_3', 'spark_4', 'spark_5', 'spark_6', 'spark_7', 'flash']) { const p = 'assets/minecraft/textures/particle/' + n + '.png'; if (!files.has(p)) continue; const c = await this.decodePNG(files.get(p)); const x = c.getContext('2d', { willReadFrequently: true }); texReg('particle/' + n, 'block'); TEX.src['particle/' + n] = { frames: [x.getImageData(0, 0, c.width, c.height)], frametime: 1 }; } } catch (e) { console.warn('firework particles', e); }
    return res;
  };
  const se = soundEventIds;
  soundEventIds = function () { const s = se(); for (const id of ['blast', 'blast_far', 'large_blast', 'large_blast_far', 'twinkle', 'twinkle_far', 'launch']) s.add('entity.firework_rocket.' + id); return s; };
})();
