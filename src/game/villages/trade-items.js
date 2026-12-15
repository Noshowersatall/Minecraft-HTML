// ===== Villages, part 5: the items villagers trade =====
// Everything in the Java 1.21 trade pools now exists, so villagers offer their real trades. Foods are edible with their
// vanilla hunger/saturation (stews give the bowl back, suspicious stew its effect, pufferfish poisons), beds come in all 16
// colours, banners and cakes can be placed, glazed terracotta, quartz, dripstone and dried kelp blocks are building
// blocks, bottles o' enchanting burst into XP, name tags name mobs (and keep them from despawning). Shields, crossbows,
// fishing rods, maps, compasses, clocks, item frames, paintings, saddles, horse armour, banner patterns, books and quills
// and tipped arrows exist as items with their vanilla names, stack sizes and durability, but their own uses are not made yet.
const DYE_RGB = { white: 0xF9FFFE, orange: 0xF9801D, magenta: 0xC74EBD, light_blue: 0x3AB3DA, yellow: 0xFED83D, lime: 0x80C71F, pink: 0xF38BAA, gray: 0x474F52, light_gray: 0x9D9D97, cyan: 0x169C9C, purple: 0x8932B8, blue: 0x3C44AA, brown: 0x835432, green: 0x5E7C16, red: 0xB02E26, black: 0x1D1D21 };
const hexOf = (n) => '#' + n.toString(16).padStart(6, '0');
(function () {
  const add = (id, p, look, name) => { if (ITEMS[id]) { if (name) ITEMS[id].name = name; return; } texReg(id, 'item'); if (look) ITEM_LOOK[id] = look; const d = I(id, p || {}); if (name) d.name = name; };
  const food = (h, s, extra) => Object.assign({ food: Object.assign({ hunger: h, sat: s }, extra || {}) });
  // foods (vanilla Foods: nutrition, saturation amount)
  add('rabbit', food(3, 1.8), ['meat', '#d8a090', '#f0c8b8', '#a06a5a'], 'Raw Rabbit');
  add('cooked_rabbit', food(5, 6), ['meat', '#a8703a', '#d09a5a', '#6a4020'], 'Cooked Rabbit');
  add('bowl', {}, ['bucket', '#8a6a3a', '#a8844a', '#5a4020']);
  add('rabbit_stew', Object.assign({ maxStack: 1, remainder: 'bowl' }, food(10, 12)), ['bucket', '#8a6a3a', '#c88a4a', '#5a4020'], 'Rabbit Stew');
  add('suspicious_stew', Object.assign({ maxStack: 1, remainder: 'bowl' }, food(6, 7.2, { always: true })), ['bucket', '#8a6a3a', '#b8a060', '#5a4020'], 'Suspicious Stew');
  add('cod', food(2, 0.4), ['meat', '#a8a080', '#d0c8a8', '#6a6050'], 'Raw Cod');
  add('cooked_cod', food(5, 6), ['meat', '#d8c8a0', '#f0e8c8', '#8a7a5a'], 'Cooked Cod');
  add('salmon', food(2, 0.4), ['meat', '#c85a4a', '#e88a7a', '#7a2a2a'], 'Raw Salmon');
  add('cooked_salmon', food(6, 9.6), ['meat', '#d88a5a', '#f0b08a', '#8a4a2a'], 'Cooked Salmon');
  add('tropical_fish', food(1, 0.2), ['meat', '#f08030', '#ffffff', '#a04010'], 'Tropical Fish');
  add('pufferfish', food(1, 0.2, { effects: [{ id: 'hunger', dur: 300, amp: 2, chance: 1 }, { id: 'nausea', dur: 300, amp: 0, chance: 1 }, { id: 'poison', dur: 1200, amp: 1, chance: 1 }] }), ['ball', '#e0c040', '#fff080', '#8a7010'], 'Pufferfish');
  add('sweet_berries', food(2, 0.4), ['ball', '#c02030', '#f05060', '#600a10']);
  add('beetroot', food(1, 1.2), ['carrot', '#a02040', '#d04060', '#600a20', '#3a7a2a']);
  add('dried_kelp', food(1, 0.6), ['stick', '#3a4a2a', '#5a6a3a', '#202a18', '#3a4a2a']);
  // materials and other trade items
  add('rabbit_foot', {}, ['bone', '#c8a888', '#e8d0b8', '#8a6a52']); add('rabbit_hide', {}, ['lump', '#c89a6a', '#e8c8a0', '#8a6040']);
  add('turtle_scute', {}, ['gem', '#4a9a3a', '#7ac85a', '#2a5a20'], 'Turtle Scute'); add('nether_wart', {}, ['ball', '#8a1a1a', '#c03030', '#4a0a0a']); add('ink_sac', {}, ['ball', '#2a2a3a', '#4a4a5a', '#101018']);
  add('experience_bottle', { throwable: 'experience_bottle' }, ['egg', '#a8f060', '#e0ffb0', '#4a8a20'], "Bottle o' Enchanting");
  add('name_tag', {}, ['plate', '#d8c8a0', '#f0e8c8', '#8a7a5a'], 'Name Tag');
  add('saddle', { maxStack: 1 }, ['plate', '#8a5a2a', '#b07a40', '#4a2a10']); add('leather_horse_armor', { maxStack: 1 }, ['chestplate', '#a0653a', '#c8885a', '#5a3a20'], 'Leather Horse Armor');
  add('writable_book', { maxStack: 1 }, ['book', '#7a5a3a', '#a07a4a', '#3a2a1a'], 'Book and Quill');
  add('map', {}, ['plate', '#e8e0c8', '#ffffff', '#a8a088'], 'Empty Map');
  for (const [id, n] of [['ocean_explorer_map', 'Ocean Explorer Map'], ['woodland_explorer_map', 'Woodland Explorer Map'], ['trial_explorer_map', 'Trial Explorer Map']]) add(id, { maxStack: 1, modelId: 'filled_map' }, ['plate', '#d8d0a8', '#f0e8c8', '#8a8058'], n);
  add('cod_bucket', { maxStack: 1 }, ['bucket', '#c8c8c8', '#ffffff', '#6a6a6a'], 'Bucket of Cod');
  add('compass', { maxStack: 64 }, ['ball', '#8a8a8a', '#d8d8d8', '#c03030']); add('clock', {}, ['ball', '#f0c830', '#fff6a0', '#b08010']);
  add('tripwire_hook', {}, ['stick', '#8a8a8a', '#c8c8c8', '#5a4020', '#8a6a3a'], 'Tripwire Hook');
  add('tipped_arrow', {}, ['arrow', '#8a6a3a', '#d8d8d8', '#5a4020', '#8a6a3a', '#c040c0'], 'Tipped Arrow');
  add('crossbow', { maxStack: 1, durability: 465 }, ['bow', '#8a6a3a', '#a8844a', '#5a4020']);
  add('fishing_rod', { maxStack: 1, durability: 64 }, ['stick', '#8a6a3a', '#a8844a', '#5a4020', '#8a6a3a'], 'Fishing Rod');
  add('shield', { maxStack: 1, durability: 336 }, ['chestplate', '#8a6a3a', '#a8a8a8', '#4a3a2a']);
  add('item_frame', {}, ['plate', '#8a6a3a', '#a8844a', '#5a4020'], 'Item Frame'); add('painting', {}, ['plate', '#8a6a3a', '#5a8ac8', '#5a4020']);
  add('globe_banner_pattern', { maxStack: 1 }, ['plate', '#e8e0c8', '#3a8ac8', '#a8a088'], 'Banner Pattern');
  // block items
  for (const c of COLORS) {
    const bed = ITEMS[c + '_bed']; if (bed && c !== 'red') { bed.tex = c + '_bed'; texReg(c + '_bed', 'item'); ITEM_LOOK[c + '_bed'] = ['bed', hexOf(DYE_RGB[c]), '#d8d8d8', hexOf(DYE_RGB[c]), '#7a5a2a', '#f0f0f0']; }
    const ban = ITEMS[c + '_banner']; if (ban) { ban.maxStack = 16; ban.blockTex = false; ban.flat = true; ban.tex = c + '_banner'; texReg(c + '_banner', 'item'); ITEM_LOOK[c + '_banner'] = ['door', hexOf(DYE_RGB[c]), hexOf(DYE_RGB[c]), hexOf(DYE_RGB[c]), '#7a5a2a', '#ffffff']; }
  }
  if (ITEMS.cake) { ITEMS.cake.maxStack = 1; ITEMS.cake.blockTex = false; ITEMS.cake.flat = true; ITEMS.cake.tex = 'cake'; texReg('cake', 'item'); ITEM_LOOK.cake = ['bread', '#f0e8e0', '#ffffff', '#c03030']; }
  if (ITEMS.quartz_block) ITEMS.quartz_block.name = 'Block of Quartz';
  // recipes (vanilla)
  shaped('bowl', 4, ['P P', ' P '], { P: '#planks' });
  shapeless('leather', 1, ['rabbit_hide', 'rabbit_hide', 'rabbit_hide', 'rabbit_hide']);
  shaped('dried_kelp_block', 1, ['KKK', 'KKK', 'KKK'], { K: 'dried_kelp' }); shapeless('dried_kelp', 9, ['dried_kelp_block']);
  shaped('compass', 1, [' I ', 'IRI', ' I '], { I: 'iron_ingot', R: 'redstone' }); shaped('clock', 1, [' G ', 'GRG', ' G '], { G: 'gold_ingot', R: 'redstone' });
  shaped('map', 1, ['PPP', 'PCP', 'PPP'], { P: 'paper', C: 'compass' });
  shapeless('writable_book', 1, ['book', 'ink_sac', 'feather']);
  shaped('fishing_rod', 1, ['  S', ' St', 'S t'], { S: 'stick', t: 'string' });
  shaped('tripwire_hook', 2, ['I', 'S', 'P'], { I: 'iron_ingot', S: 'stick', P: '#planks' });
  shaped('crossbow', 1, ['SIS', 'tTt', ' S '], { S: 'stick', I: 'iron_ingot', t: 'string', T: 'tripwire_hook' });
  shaped('shield', 1, ['PIP', 'PPP', ' P '], { P: '#planks', I: 'iron_ingot' });
  shaped('item_frame', 1, ['SSS', 'SLS', 'SSS'], { S: 'stick', L: 'leather' });
  shaped('painting', 1, ['SSS', 'SWS', 'SSS'], { S: 'stick', W: '#wool' });
  shaped('cake', 1, ['MMM', 'SES', 'WWW'], { M: 'milk_bucket', S: 'sugar', E: 'egg', W: 'wheat' });
  shaped('quartz_block', 1, ['QQ', 'QQ'], { Q: 'quartz' }); shaped('quartz_pillar', 2, ['Q', 'Q'], { Q: 'quartz_block' });
  // beds: one recipe per colour (red no longer accepts any wool)
  for (let i = RECIPES.length - 1; i >= 0; i--) if (RECIPES[i].out === 'red_bed') RECIPES.splice(i, 1);
  for (const c of COLORS) if (ITEMS[c + '_bed']) shaped(c + '_bed', 1, ['WWW', 'PPP'], { W: c + '_wool', P: '#planks' });
  for (const c of COLORS) if (ITEMS[c + '_banner']) shaped(c + '_banner', 1, ['WWW', 'WWW', ' S '], { W: c + '_wool', S: 'stick' });
  Object.assign(SMELT, { cod: ['cooked_cod', 0.35], salmon: ['cooked_salmon', 0.35], rabbit: ['cooked_rabbit', 0.35] });
  for (const c of COLORS) if (ITEMS[c + '_terracotta'] && ITEMS[c + '_glazed_terracotta']) SMELT[c + '_terracotta'] = [c + '_glazed_terracotta', 0.1];
  FUEL.dried_kelp_block = 4001; FUEL.bowl = 100; FUEL.crossbow = 300; FUEL.fishing_rod = 300; FUEL.shield = 300; for (const c of COLORS) { FUEL[c + '_banner'] = 300; }
  if (window.FURNACE_KIND) { const sm = FURNACE_KIND.smoker.ok; FURNACE_KIND.smoker.ok = (id) => sm(id) || id === 'cod' || id === 'salmon' || id === 'rabbit'; }
})();

// ---------- using them ----------
(function () {
  // bottle o' enchanting: 3 + random(5) + random(5) XP where it lands (ThrownExperienceBottle)
  const imp = Thrown.prototype.impact;
  Thrown.prototype.impact = function (e) {
    if (this.kind !== 'experience_bottle') return imp.call(this, e);
    const g = this.game; this.removed = true;
    g.sound.play('entity.splash_potion.break', [this.x, this.y, this.z], 1, Math.random() * 0.1 + 0.9, 'neutral');
    g.particles.colored(this.dim, this.x, this.y, this.z, 0x60b0ff, 24, 1, 0.1, 20);
    g.spawnXP(this.dim, this.x, this.y, this.z, 3 + Math.floor(Math.random() * 5) + Math.floor(Math.random() * 5));
  };
  // stews give back the bowl; suspicious stew gives its effect
  const tu = Game.prototype.tickUse;
  Game.prototype.tickUse = function () {
    const e = this.eating; const p = this.player;
    const st = e && e.t + 1 >= e.total ? (e.hand === 'main' ? p.heldStack() : p.offhand) : null; const pre = st && { id: st.id, stew: st.stew, hand: e.hand };
    const r = tu.apply(this, arguments);
    if (pre && !this.eating) {
      const def = ITEMS[pre.id];
      if (pre.stew && EFFECTS[pre.stew.id]) this.addEffect(p, pre.stew.id, pre.stew.dur, 0);
      if (def && def.remainder && !p.creative) { const b = makeStack(def.remainder, 1); const cur = pre.hand === 'main' ? p.heldStack() : p.offhand; if (!cur) { if (pre.hand === 'main') p.inv[p.selected] = b; else p.offhand = b; } else if (p.give(b) > 0) this.throwItem(b); }
    }
    return r;
  };
  // name tags: a renamed tag names the mob it is used on (and the mob no longer despawns)
  const ie = Game.prototype.interactEntity;
  Game.prototype.interactEntity = function (e, stack) {
    if (stack && stack.id === 'name_tag' && e.isMob && !e.dead) { if (!stack.name) return false; e.customName = stack.name; e.persistent = true; this.consumeHeld(1); return true; }
    return ie.call(this, e, stack);
  };
  const ser = Mob.prototype.serialize; Mob.prototype.serialize = function () { const s = ser.call(this); if (this.customName) s.cn = this.customName; return s; };
  const sse = Game.prototype.spawnSavedEntities; Game.prototype.spawnSavedEntities = function (d, list) { const n0 = this.entities.length; sse.call(this, d, list); const named = list.filter(s => s && s.cn); if (named.length) for (const e of this.entities.slice(n0)) { const s = named.find(q => q.t === e.mobType && Math.abs(q.x - e.x) < 1e-6 && Math.abs(q.z - e.z) < 1e-6); if (s) { e.customName = s.cn; e.persistent = true; } } };
  // cake: eat a slice (2 hunger, 0.4 saturation) when hungry; seven slices
  BLOCK_BY_NAME.cake.placeMeta = (face, pf, p, fy, tx, ty, tz, dim) => B_FULL[dim.getBlock(tx, ty - 1, tz) & ID_MASK] ? 0 : -1;
  // banners: standing (BannerBlock: 16 rotations from the player's yaw, front towards the player) or on a wall
  for (const c of COLORS) { const d = BLOCK_BY_NAME[c + '_banner']; if (d) d.placeMeta = (face, pf, p) => face === 4 ? -1 : face < 4 ? 16 | face : (Math.floor((360 - p.yaw * 180 / Math.PI) * 16 / 360 + 0.5) & 15); }
  const tp = Game.prototype.tryPlace;
  Game.prototype.tryPlace = function (hit, stack, hand) {
    const it = ITEMS[stack.id]; const def = it && BLOCK_BY_NAME[it.block];
    if (def && def.placeMeta && (def.banner || def.id === BID.cake)) {
      const dim = this.dim; const hdef = BLOCKS[hit.v & ID_MASK]; const n = DIRS[hit.face]; let tx = hit.x, ty = hit.y, tz = hit.z;
      if (!(hdef.replaceable && hdef.id !== BID.water && hdef.id !== BID.lava)) { tx += n[0]; ty += n[1]; tz += n[2]; }
      const m = def.placeMeta(hit.face, this.playerFacing(), this.player, 0, tx, ty, tz, dim); if (m < 0) return false;
    }
    return tp.call(this, hit, stack, hand);
  };
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const def = BLOCKS[hit.v & ID_MASK];
    if (def.interact === 'cake') {
      const p = this.player; if (!(p.food < 20 || p.creative)) return false;
      const bites = (hit.v >>> META_SHIFT) & 7; p.food = Math.min(20, p.food + 2); p.saturation = Math.min(p.food, p.saturation + 0.4);
      this.sound.play('entity.generic.eat', [hit.x + 0.5, hit.y + 0.5, hit.z + 0.5], 1, 1, 'player');
      this.dim.setBlock(hit.x, hit.y, hit.z, bites >= 6 ? 0 : mkb(def.id, bites + 1)); return true;
    }
    return ib.call(this, hit);
  };
})();

// ---------- rendering ----------
(function () {
  const s = 1 / 16;
  // placeholder shapes: coloured beds use their own textures; banners and the cake
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    if (!def.banner && def.id !== BID.cake) return bb(def, v, get);
    const meta = v >>> META_SHIFT; const out = []; const box = (from, to, faces, extra) => { const b = Object.assign({ from: from.slice(), to: to.slice(), faces }, extra || {}); out.push(b); return b; };
    if (def.id === BID.cake) {
      const bites = meta & 7; const x0 = 1 + bites * 2; const T = (k) => TL(texOf(def, k));
      box([x0, 0, 1], [15, 8, 15], [{ layer: T('side') }, { layer: T('side') }, { layer: bites ? T('inner') : T('side') }, { layer: T('side') }, { layer: T('bottom') }, { layer: T('top') }]);
      return out;
    }
    const flag = TL(texOf(def, 'flag')), pole = TL(texOf(def, 'pole'));
    if (meta & 16) { const parts = [box([1, 15, 14], [15, 16, 16], allFaces(pole)), box([1, -12, 15], [15, 15, 16], allFaces(flag))]; for (const q of parts) orient(q, meta & 3); }
    else { const f = [0, 3, 1, 2][((meta & 15) + 2) >> 2 & 3]; const parts = [box([7, 0, 7], [9, 28, 9], allFaces(pole)), box([1, 27, 7], [15, 29, 9], allFaces(pole)), box([1, 6, 9], [15, 27, 10], allFaces(flag))]; for (const q of parts) orient(q, f); }
    return out;
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) { if (def.id === BID.cake) return { name: 'cake', props: { bites: String(Math.min(6, (v >>> META_SHIFT) & 7)) } }; return vs(def, v, get); };
  // pack: bed and banner textures (BedRenderer / BannerRenderer) as block quads
  const entry = VM.entry;
  VM.entry = function (v, get) {
    const id = v & ID_MASK; const def = BLOCKS[id];
    if ((def.bed && id !== BID.red_bed) || def.banner) {
      let e = this.byV[v]; if (e !== undefined) return e;
      e = this.byV[v] = TradeItemsRender.entry(def, v); return e;
    }
    return entry.call(this, v, get);
  };
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    try { await TradeItemsRender.loadPack(this, files); } catch (e) { console.warn('bed/banner textures', e); }
    return res;
  };
  // item models of the explorer maps are the filled map's
  const vg = VItems.get;
  VItems.get = function (id, ctx, key) { const d = ITEMS[id]; return vg.call(this, d && d.modelId ? d.modelId : id, ctx, key); };
  // placeholder textures
  const pb = paintBlock;
  paintBlock = function (name) {
    let m;
    if ((m = name.match(/^bed_(top|side|end)_(\w+)$/)) && DYE_RGB[m[2]]) {
      const col = [(DYE_RGB[m[2]] >> 16) & 255, (DYE_RGB[m[2]] >> 8) & 255, DYE_RGB[m[2]] & 255];
      if (m[1] === 'top') { const p = noisy(name, hexOf(DYE_RGB[m[2]]), 14); p.rect(0, 0, 16, 6, [230, 230, 230], 8); return p; }
      const p = new Px(name).clear(); p.rect(0, 7, 16, 3, col, 14); p.rect(0, 10, 16, 3, [140, 100, 60], 10); p.rect(0, 13, 3, 3, [110, 80, 40]); p.rect(13, 13, 3, 3, [110, 80, 40]); return p;
    }
    if ((m = name.match(/^(\w+?)_glazed_terracotta$/)) && WOOL_COL[m[1]]) { const p = noisy(name, WOOL_COL[m[1]], 10); for (let i = 0; i < 16; i++) { p.set(i, i, [240, 240, 240]); p.set(15 - i, i, shade(PAL(WOOL_COL[m[1]]), -50)); } return p; }
    switch (name) {
      case 'quartz_block_top': case 'quartz_block_bottom': case 'quartz_block_side': return noisy(name, '#ece6df', 6);
      case 'quartz_pillar': { const p = noisy(name, '#ece6df', 5); for (let y = 0; y < 16; y++) { p.set(3, y, [210, 204, 196]); p.set(12, y, [210, 204, 196]); } return p; }
      case 'quartz_pillar_top': { const p = noisy(name, '#ece6df', 5); p.rect(3, 3, 10, 10, [220, 214, 206]); return p; }
      case 'dripstone_block': return noisy(name, '#866b5c', 18, 6, '#a88b7a');
      case 'dried_kelp_top': case 'dried_kelp_bottom': case 'dried_kelp_side': return noisy(name, '#3a4a2a', 18, 6, '#28321e');
      case 'cake_top': { const p = noisy(name, '#f8f4f0', 6); for (const [x, y] of [[3, 4], [8, 6], [12, 3], [5, 11], [11, 12]]) p.set(x, y, [200, 30, 30]); return p; }
      case 'cake_side': { const p = noisy(name, '#e8b070', 8); p.rect(0, 0, 16, 4, [248, 244, 240], 4); return p; }
      case 'cake_inner': { const p = noisy(name, '#c88a50', 10); p.rect(0, 0, 16, 4, [248, 244, 240], 4); return p; }
      case 'cake_bottom': return noisy(name, '#a8703a', 10);
    }
    return pb(name);
  };
})();
// fallback bed boxes take the bed's own textures (the red bed keeps the shared names)
(function () {
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    const out = bb(def, v, get);
    if (out && def.bed && def.id !== BID.red_bed) { const map = {}; for (const k of ['top', 'side', 'end']) map[TL('bed_' + k)] = TL(texOf(def, k)); for (const b of out) if (b.faces) b.faces = b.faces.map(f => f && map[f.layer] !== undefined ? Object.assign({}, f, { layer: map[f.layer] }) : f); }
    return out;
  };
})();
const TradeItemsRender = {
  bannerTiles: false, bedTiles: {},
  async loadPack(A, files) {
    const T = 'assets/minecraft/textures/entity/'; const png = async (p) => A.decodePNG(files.get(p));
    this.bedTiles = {};
    for (const c of COLORS) { const p = T + 'bed/' + c + '.png'; if (files.has(p)) { VSpecial.registerTiles('entity/bed/' + c, await png(p)); this.bedTiles[c] = true; } }
    this.bannerTiles = false;
    if (files.has(T + 'banner_base.png') && files.has(T + 'banner/base.png')) {
      const baseImg = await png(T + 'banner_base.png'), flagImg = await png(T + 'banner/base.png');
      for (const c of COLORS) {
        const k = baseImg.width / 64; const cv = document.createElement('canvas'); cv.width = cv.height = 64 * k; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
        x.drawImage(baseImg, 0, 0);
        // the base colour layer: entity/banner/base.png tinted with the dye colour (BannerRenderer.renderPatterns)
        const t = document.createElement('canvas'); t.width = t.height = 64 * k; const tx = t.getContext('2d'); tx.drawImage(flagImg, 0, 0, 64 * k, 64 * k);
        const id = tx.getImageData(0, 0, t.width, t.height); const col = DYE_RGB[c];
        for (let i = 0; i < id.data.length; i += 4) { id.data[i] = id.data[i] * ((col >> 16) & 255) / 255; id.data[i + 1] = id.data[i + 1] * ((col >> 8) & 255) / 255; id.data[i + 2] = id.data[i + 2] * (col & 255) / 255; }
        tx.putImageData(id, 0, 0); x.drawImage(t, 0, 0);
        VSpecial.registerTiles('entity/banner/' + c, cv);
      }
      this.bannerTiles = true;
    }
  },
  entry(def, v) {
    const m = v >>> META_SHIFT; let q = null;
    if (def.bed) {
      const c = def.name.replace(/_bed$/, ''); if (!this.bedTiles[c]) return null;
      const yr = (180 + YROT_OF[m & 3]) * Math.PI / 180;
      const xf = (p) => { let r = rotPoint([p[0], p[1], p[2]], 'z', yr, [0.5, 0.5, 0.5], false); r = rotPoint(r, 'x', Math.PI / 2, [0, 0, 0], false); return [r[0], r[1] + 0.5625, r[2]]; };
      q = tileSplitQuads(bakeModelParts((m & 4) ? VSpecial.bedHead : VSpecial.bedFoot, xf), 64, 64, 'entity/bed/' + c);
    } else if (def.banner) {
      if (!this.bannerTiles) return null;
      const wall = !!(m & 16); const S = 2 / 3;
      // BannerRenderer: standing = T(0.5,0,0.5) Ry(-rot*22.5) S(2/3,-2/3,-2/3); wall = T(0.5,-1/6,0.5) Ry(-facing) T(0,-0.3125,-0.4375) S
      const ang = wall ? -YROT_OF[m & 3] * Math.PI / 180 : -(m & 15) * 22.5 * Math.PI / 180;
      const xf = (p) => {
        let x = p[0] * S, y = -p[1] * S, z = -p[2] * S;
        if (wall) { y -= 0.3125; z -= 0.4375; }
        const c = Math.cos(ang), sn = Math.sin(ang); const rx = x * c + z * sn, rz = -x * sn + z * c;
        return [rx + 0.5, y + (wall ? -1 / 6 : 0), rz + 0.5];
      };
      const parts = [{ off: [0, -44, 0], cubes: [{ uv: [0, 0], o: [-10, 0, -2], s: [20, 40, 1] }] }, { off: [0, 0, 0], cubes: [{ uv: [0, 42], o: [-10, -44, -1], s: [20, 2, 2] }] }];
      if (!wall) parts.push({ off: [0, 0, 0], cubes: [{ uv: [44, 0], o: [-1, -42, -1], s: [2, 42, 2] }] });
      q = tileSplitQuads(bakeModelParts(parts, xf), 64, 64, 'entity/banner/' + def.banner);
    }
    if (!q) return null;
    for (const qq of q) qq.layer = VTex.layerOf(qq.tex);
    return { slots: [{ total: 1, opts: [{ w: 1, q, faces: [null, null, null, null, null, null] }] }], ao: true };
  },
};
// item models with special renderers: beds of every colour (BedSpecialRenderer), banners (BannerSpecialRenderer, a plain
// banner of the item's colour) and the shield (ShieldSpecialRenderer, shield_base_nopattern)
(function () {
  const get = VItemModels.get;
  VItemModels.get = function (id, ctx, key) {
    const ck = key ? id + '|' + key : id; if (this.cache.has(ck)) return this.cache.get(ck);
    const d = VItems.get(id, ctx, key);
    let quads = null;
    if (d && d.special === 'bed' && id !== 'red_bed') {
      const c = id.replace(/_bed$/, ''); if (!TradeItemsRender.bedTiles[c]) return get.call(this, id, ctx, key);
      const mk = (head, zOff) => { const yr = (180 + YROT_OF[1]) * Math.PI / 180; const xf = (p) => { let r = rotPoint([p[0], p[1], p[2]], 'z', yr, [0.5, 0.5, 0.5], false); r = rotPoint(r, 'x', Math.PI / 2, [0, 0, 0], false); return [r[0], r[1] + 0.5625, r[2] + zOff]; }; return tileSplitQuads(bakeModelParts(head ? VSpecial.bedHead : VSpecial.bedFoot, xf), 64, 64, 'entity/bed/' + c); };
      quads = mk(true, 0).concat(mk(false, -1));
    } else if (d && d.special === 'banner') {
      const c = id.replace(/_banner$/, ''); if (!TradeItemsRender.bannerTiles || !DYE_RGB[c]) return get.call(this, id, ctx, key);
      const S = 2 / 3; const xf = (p) => [p[0] * S, -p[1] * S, -p[2] * S];
      quads = tileSplitQuads(bakeModelParts([{ off: [0, -44, 0], cubes: [{ uv: [0, 0], o: [-10, 0, -2], s: [20, 40, 1] }] }, { off: [0, 0, 0], cubes: [{ uv: [0, 42], o: [-10, -44, -1], s: [20, 2, 2] }] }, { off: [0, 0, 0], cubes: [{ uv: [44, 0], o: [-1, -42, -1], s: [2, 42, 2] }] }], xf), 64, 64, 'entity/banner/' + c);
    } else if (d && d.special === 'shield') {
      if (!TradeItemsRender.shieldTiles) return get.call(this, id, ctx, key);
      const xf = (p) => [p[0], -p[1], -p[2]];
      quads = tileSplitQuads(bakeModelParts([{ off: [0, 0, 0], cubes: [{ uv: [0, 0], o: [-6, -11, -2], s: [12, 22, 1] }] }, { off: [0, 0, 0], cubes: [{ uv: [26, 0], o: [-1, -3, -1], s: [2, 6, 6] }] }], xf), 64, 64, 'entity/shield_base_nopattern');
    } else return get.call(this, id, ctx, key);
    const m = VModel.resolve(d.model);
    for (const q of quads) { q.layer = VTex.layerOf(q.tex); q.color = 0xFFFFFF; }
    const r = quads.length ? { quads, display: m.display || {}, guiLight: m.gui_light || 'side', generated: false, layers: [], tint: () => 0xFFFFFF, model: d.model } : null;
    this.cache.set(ck, r); return r;
  };
  const lp = TradeItemsRender.loadPack;
  TradeItemsRender.loadPack = async function (A, files) {
    await lp.call(this, A, files);
    const p = 'assets/minecraft/textures/entity/shield_base_nopattern.png'; this.shieldTiles = false;
    if (files.has(p)) { VSpecial.registerTiles('entity/shield_base_nopattern', await A.decodePNG(files.get(p))); this.shieldTiles = true; }
  };
})();
