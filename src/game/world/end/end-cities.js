// ===== End cities: purpur, end rods, shulkers and their bullets, shulker boxes, item frames, elytra and firework rockets =====
// Shulker: ShulkerModel (base, lid, head; entity/shulker/shulker.png), the peek animation (lid at 16 + sin((0.5 + peek) * PI)
// * 8, a twist past peek 0.3), the attach face and its render rotation, 30 health, 20 armor while closed, arrows bouncing
// off a closed shell, ShulkerAttackGoal (a bullet every 20 + 10 * rand(10) ticks within 20 blocks), ShulkerPeekGoal,
// ShulkerNearestAttackGoal's search box, teleportSomewhere (5 tries within 8, any face a shulker can stay on), the bullet
// duplication rule, the 50% shell drop and the box-shaped collision. ShulkerBullet: the axis-stepping homing of
// selectNextMoveDirection, 4 damage and 10 s of Levitation, end rod sparks. Elytra: LivingEntity.updateFallFlyingMovement,
// the 0.6-block gliding box, a point of durability every 20 ticks, flying into walls, the glide pose and ElytraModel wings.
// Firework rockets: crafted with 1-3 gunpowder (flight 1-3), launched from blocks or boosting a gliding player (velocity
// += look * 0.1 + (look * 1.5 - velocity) * 0.5 for 10 * (1 + flight) + rand(6) + rand(7) ticks).

// ---------- items, recipes, loot ----------
(function () {
  const add = (id, p, look, name) => { if (ITEMS[id]) { Object.assign(ITEMS[id], p || {}); if (name) ITEMS[id].name = name; if (look) ITEM_LOOK[id] = look; return ITEMS[id]; } texReg(id, 'item'); if (look) ITEM_LOOK[id] = look; const d = I(id, p || {}); if (name) d.name = name; return d; };
  add('shulker_shell', {}, ['ball', '#8a5a9a', '#b484c0', '#4a2a5a'], 'Shulker Shell');
  add('elytra', { maxStack: 1, durability: 432, armor: { slot: 1, points: 0, toughness: 0 }, elytra: true, noHurtDamage: true }, ['plate', '#6a6a80', '#9a9ab4', '#3a3a4a'], 'Elytra');
  ITEMS.elytra.rarity = 'epic';
  add('firework_rocket', { maxStack: 64 }, ['stick', '#c83030', '#f0f0f0', '#682020', '#c83030'], 'Firework Rocket');
  if (!ITEMS.shulker_spawn_egg) I('shulker_spawn_egg', { spawnEgg: 'shulker', tex: 'spawn_egg' });
  for (const [id, n] of [['purpur_block', 'Purpur Block'], ['purpur_pillar', 'Purpur Pillar'], ['purpur_stairs', 'Purpur Stairs'], ['purpur_slab', 'Purpur Slab'], ['end_rod', 'End Rod'], ['shulker_box', 'Shulker Box']]) if (ITEMS[id]) ITEMS[id].name = n;
  if (ITEMS.shulker_box) ITEMS.shulker_box.maxStack = 1;
  shaped('purpur_block', 4, ['PP', 'PP'], { P: 'popped_chorus_fruit' });
  shaped('purpur_pillar', 1, ['S', 'S'], { S: 'purpur_slab' });
  shaped('purpur_stairs', 4, ['P  ', 'PP ', 'PPP'], { P: 'purpur_block' });
  shaped('purpur_slab', 6, ['PPP'], { P: 'purpur_block' });
  shaped('end_rod', 4, ['B', 'P'], { B: 'blaze_rod', P: 'popped_chorus_fruit' });
  shaped('shulker_box', 1, ['S', 'C', 'S'], { S: 'shulker_shell', C: 'chest' });
  for (let n = 1; n <= 3; n++) { shapeless('firework_rocket', 3, ['paper'].concat(new Array(n).fill('gunpowder'))); RECIPES[RECIPES.length - 1].extra = { flight: n }; }
  // end_city_treasure (1.21.11): 2-6 rolls of 89 weight, the enchanted gear at levels 20-39 with treasure enchantments
  const G = { ench: [20, 39] };
  LOOT_TABLES.end_city_treasure = [
    { rolls: [2, 6], entries: [['diamond', 5, 2, 7], ['iron_ingot', 10, 4, 8], ['gold_ingot', 15, 2, 7], ['emerald', 2, 2, 6], ['beetroot_seeds', 5, 1, 10], ['saddle', 3],
      ['copper_horse_armor', 1], ['iron_horse_armor', 1], ['golden_horse_armor', 1], ['diamond_horse_armor', 1],
      ...['sword', 'boots', 'chestplate', 'leggings', 'helmet', 'pickaxe', 'shovel', 'spear'].map(t => ['diamond_' + t, 3, 1, 1, G]),
      ...['sword', 'boots', 'chestplate', 'leggings', 'helmet', 'pickaxe', 'shovel'].map(t => ['iron_' + t, 3, 1, 1, G])] },
    { rolls: [1, 1], entries: [[null, 14], ['spire_armor_trim_smithing_template', 1]] },
  ];
  const rl = rollLoot;
  rollLoot = function (table, r) {
    const T = LOOT_TABLES[table]; if (!T || !T.some(p => p.entries.some(e => e[4]))) return rl(table, r);
    const out = [];
    for (const pool of T) {
      const n = pool.rolls[0] + Math.floor(r() * (pool.rolls[1] - pool.rolls[0] + 1)); const total = pool.entries.reduce((a, e) => a + e[1], 0);
      for (let i = 0; i < n; i++) {
        let k = r() * total; let e = pool.entries[0]; for (const x of pool.entries) { k -= x[1]; if (k < 0) { e = x; break; } }
        if (!e[0] || !ITEMS[e[0]]) continue;
        const s = makeStack(e[0], e[2] ? e[2] + Math.floor(r() * (e[3] - e[2] + 1)) : 1);
        if (e[4] && e[4].ench) { const lv = e[4].ench[0] + Math.floor(r() * (e[4].ench[1] - e[4].ench[0] + 1)); const list = selectEnchantments(new JavaRandom(Math.floor(r() * 2147483647)), s.id, lv); if (list.length) { s.ench = {}; for (const [en, l] of list) s.ench[en] = l; } }
        out.push(s);
      }
    }
    return out;
  };
})();

// ---------- purpur, end rods and shulker boxes as blocks ----------
for (const d of BLOCKS) if (d && d.shulkerBox !== undefined) VDYNAMIC[d.id] = 0;
(function () {
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    const id = def.id; const meta = v >>> META_SHIFT;
    if (id === BID.end_rod) {
      const L = TL('end_rod'); const out = [];
      out.push(orient({ from: [6, 6, 15], to: [10, 10, 16], faces: allFaces(L, { uv: [2, 2, 6, 6] }) }, meta & 7));
      out.push(orient({ from: [7, 7, 0], to: [9, 9, 15], faces: allFaces(L, { uv: [0, 0, 2, 15] }) }, meta & 7));
      return out;
    }
    if (isShulkerBox(id)) {
      const s = TL('shulker_box_side'), t = TL('shulker_box_top'); const f = meta & 7;
      return [{ from: [0, 0, 0], to: [16, 16, 16], faces: DIRS.map((_, d) => d === f || d === OPP[f] ? { layer: t } : { layer: s }) }];
    }
    return bb(def, v, get);
  };
  const bc = blockCollision;
  blockCollision = function (v, get) {
    const id = v & ID_MASK;
    if (id === BID.end_rod) { const ax = ((v >>> META_SHIFT) & 7) >> 1; const a = 6 / 16, b = 10 / 16; return ax === 2 ? [[a, 0, a, b, 1, b]] : ax === 1 ? [[0, a, a, 1, b, b]] : [[a, a, 0, b, b, 1]]; }
    if (isShulkerBox(id)) return [[0, 0, 0, 1, 1, 1]];
    return bc(v, get);
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    if (def.id === BID.end_rod || isShulkerBox(def.id)) return { name: def.name, props: { facing: FACING_NAMES[(v >>> META_SHIFT) & 7] || 'up' } };
    return vs(def, v, get);
  };
  texReg('shulker_box_side'); texReg('shulker_box_top');
  const pb = paintBlock;
  paintBlock = function (name) {
    const P = (h) => PAL(h);
    switch (name) {
      case 'purpur_block': { const p = noisy(name, '#a77ba7', 10); for (let i = 0; i < 16; i += 8) for (let j = 0; j < 16; j++) { p.set(i, j, P('#8a608a')); p.set(j, i, P('#8a608a')); } return p; }
      case 'purpur_pillar': { const p = noisy(name, '#ab81ab', 8); for (let y = 0; y < 16; y++) { p.set(3, y, P('#8a608a')); p.set(12, y, P('#8a608a')); } return p; }
      case 'purpur_pillar_top': { const p = noisy(name, '#ab81ab', 8); p.rect(3, 3, 10, 10, P('#956b95')); p.rect(6, 6, 4, 4, P('#b48cb4')); return p; }
      case 'end_rod': { const p = new Px(name).clear(); for (let y = 0; y < 15; y++) { p.set(0, y, P('#f8f4ec')); p.set(1, y, P('#e8e0d8')); } p.rect(2, 2, 4, 4, P('#c8b8c8')); p.rect(2, 6, 4, 1, P('#a898a8')); p.rect(2, 0, 2, 2, P('#ffffff')); return p; }
      case 'shulker_box_side': { const p = noisy(name, '#8d5e8d', 10); for (let x = 0; x < 16; x++) p.set(x, 8, P('#6a426a')); return p; }
      case 'shulker_box_top': { const p = noisy(name, '#946494', 10); p.rect(2, 2, 12, 12, P('#a070a0')); return p; }
      case 'item_frame': { const p = noisy(name, '#7a5a3a', 14); p.rect(2, 2, 12, 12, P('#a88a5a')); return p; }
    }
    return pb(name);
  };
  texReg('item_frame');
})();
// shulker boxes keep their contents: the item carries them (BlockItemStateProperties / container component)
(function () {
  const dc = BlockLogic.dropContainer;
  BlockLogic.dropContainer = function (dim, x, y, z) {
    if (isShulkerBox(dim.getBlock(x, y, z) & ID_MASK)) return;
    return dc.apply(this, arguments);
  };
  const g = Game.prototype;
  // ShulkerBoxBlock.playerWillDestroy: the box drops itself with its contents (in creative only when not empty)
  const bba = g.breakBlockAt;
  g.breakBlockAt = function (x, y, z, drops) {
    const dim = this.dim; const v = dim.getBlock(x, y, z);
    if (!isShulkerBox(v & ID_MASK)) return bba.apply(this, arguments);
    const be = dim.getBE(x, y, z); const items = be && be.items ? be.items.map(s => s ? Object.assign({}, s) : null) : null; const any = items && items.some(Boolean);
    const r = bba.apply(this, arguments);
    if ((dim.getBlock(x, y, z) & ID_MASK) !== (v & ID_MASK) && (!this.player.creative || any) && this.world.rules.block_drops !== false) {
      const s = makeStack(BLOCKS[v & ID_MASK].name, 1); if (any) s.items = items; this.spawnItem(dim.id, x + 0.5, y + 0.5, z + 0.5, s);
    }
    return r;
  };
  const sp = g.setPlaced;
  g.setPlaced = function (x, y, z, v, def, stack, hand) {
    const items = def && isShulkerBox(def.id) && stack && stack.items ? stack.items.map(s => s ? Object.assign({}, s) : null) : null;
    const r = sp.apply(this, arguments);
    if (items) { const be = { type: 'chest', x, y, z, items: items.concat(new Array(Math.max(0, 27 - items.length)).fill(null)).slice(0, 27) }; this.dim.setBE(x, y, z, be); }
    if (def && isShulkerBox(def.id)) this.sound.at('block.shulker_box.close', x, y, z, 0.5, 1);
    return r;
  };
  const ib = g.interactBlock;
  g.interactBlock = function (hit) {
    const def = BLOCKS[hit.v & ID_MASK];
    if (def.interact === 'shulker_box') {
      // ShulkerBoxBlock.canOpen: the lid needs the block in front of it free
      const f = (hit.v >>> META_SHIFT) & 7; const d = DIRS[f]; const n = this.dim.getBlock(hit.x + d[0], hit.y + d[1], hit.z + d[2]);
      if (B_SOLID[n & ID_MASK] && BLOCKS[n & ID_MASK].model === 'cube') return true;
      const be = containerAt(this.dim, hit.x, hit.y, hit.z); be.shulker = true;
      UI.open('chest', { be, title: 'Shulker Box' }); this.sound.at('block.shulker_box.open', hit.x, hit.y, hit.z, 0.5, Math.random() * 0.1 + 0.9);
      return true;
    }
    return ib.call(this, hit);
  };
  // ShulkerBoxSlot.mayPlace: no shulker boxes inside shulker boxes
  const acc = UI.accepts;
  UI.accepts = function (ref, s) { if (s && BID[s.id] && isShulkerBox(BID[s.id]) && ref && ref.c === 'be' && this.data && this.data.be && this.data.be.shulker) return false; return acc.call(this, ref, s); };
  const aes = armorEquipSound; armorEquipSound = function (id) { return id === 'elytra' ? 'item.armor.equip_elytra' : aes(id); };
  // the firework rocket recipes carry their flight duration
  const cr = UI.craftResult;
  UI.craftResult = function () { if (!this.craftGrid) return null; const m = matchRecipe(this.craftGrid.map(s => s ? s.id : null), this.craftSize); const ex = m && m.recipe && m.recipe.extra; return m ? makeStack(m.out, m.n, ex ? JSON.parse(JSON.stringify(ex)) : undefined) : cr.call(this); };
  // rockets of different flight durations and filled shulker boxes do not stack
  const si = sameItem; sameItem = function (a, b) { return si(a, b) && (a.flight || 0) === (b.flight || 0) && !a.items && !b.items; };
})();
// tooltips: a rocket's flight duration, a shulker box's first five stacks
if (typeof itemTooltipLines === 'function') {
  const itl = itemTooltipLines;
  itemTooltipLines = function (s) {
    const L = itl(s);
    if (s && BID[s.id] && isShulkerBox(BID[s.id]) && s.items) {
      const list = s.items.filter(Boolean); const add = list.slice(0, 5).map(q => ({ text: itemName(q.id, q) + ' x' + q.count, color: '#ffffff' }));
      if (list.length > 5) add.push({ text: 'and ' + (list.length - 5) + ' more...', color: '#ffffff', italic: true });
      L.splice(1, 0, ...add);
    }
    return L;
  };
}
// pack: shulker box block and item quads from entity/shulker/shulker.png (ShulkerBoxRenderer: lid + base, rotated to the facing)
const ShulkerBoxRender = {
  tiles: false,
  parts: [{ off: [0, 24, 0], cubes: [{ uv: [0, 28], o: [-8, -8, -8], s: [16, 8, 16] }] }, { off: [0, 24, 0], cubes: [{ uv: [0, 0], o: [-8, -16, -8], s: [16, 12, 16] }] }],
  rotFor(f) { return f === 5 ? null : f === 4 ? ['x', Math.PI] : f === 0 ? ['x', -Math.PI / 2] : f === 1 ? ['x', Math.PI / 2] : f === 2 ? ['z', Math.PI / 2] : ['z', -Math.PI / 2]; },
  quads(f) {
    const R = this.rotFor(f); const c = [0.5, 0.5, 0.5];
    return tileSplitQuads(bakeModelParts(this.parts, (p) => { let q = [p[0] + 0.5, 1.5 - p[1], 0.5 - p[2]]; if (R) q = rotPoint(q, R[0], R[1], c, false); return q; }), 64, 64, 'entity/shulker/shulker');
  },
};
(function () {
  const entry = VM.entry;
  VM.entry = function (v, get) {
    if ((v & ID_MASK) !== BID.shulker_box || !ShulkerBoxRender.tiles) return entry.call(this, v, get);
    let e = this.byV[v]; if (e !== undefined) return e;
    const q = ShulkerBoxRender.quads((v >>> META_SHIFT) & 7); for (const qq of q) qq.layer = VTex.layerOf(qq.tex);
    e = this.byV[v] = { slots: [{ total: 1, opts: [{ w: 1, q, faces: [null, null, null, null, null, null] }] }], ao: true }; return e;
  };
  const get = VItemModels.get;
  VItemModels.get = function (id, ctx, key) {
    if (id !== 'shulker_box' || !ShulkerBoxRender.tiles) return get.call(this, id, ctx, key);
    const ck = key ? id + '|' + key : id; if (this.cache.has(ck)) return this.cache.get(ck);
    const d = VItems.get(id, ctx, key); if (!d) return get.call(this, id, ctx, key);
    const m = VModel.resolve(d.model); const quads = ShulkerBoxRender.quads(5);
    for (const q of quads) { q.layer = VTex.layerOf(q.tex); q.color = 0xFFFFFF; }
    const r = { quads, display: m.display || {}, guiLight: m.gui_light || 'side', generated: false, layers: [], tint: () => 0xFFFFFF, model: d.model };
    this.cache.set(ck, r); return r;
  };
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    const T = 'assets/minecraft/textures/';
    try {
      ShulkerBoxRender.tiles = false; VSKIP[BID.shulker_box] = 1;
      if (files.has(T + 'entity/shulker/shulker.png')) { VSpecial.registerTiles('entity/shulker/shulker', await this.decodePNG(files.get(T + 'entity/shulker/shulker.png'))); ShulkerBoxRender.tiles = true; VSKIP[BID.shulker_box] = 0; }
    } catch (e) { console.warn('end city textures', e); }
    return res;
  };
  VSKIP[BID.shulker_box] = 1;
})();

// ---------- the shulker ----------
MODELS.shulker = { tex: [64, 64], parts: {
  base: { p: [0, 24, 0], c: [{ o: [-8, -8, -8], s: [16, 8, 16], uv: [0, 28] }] },
  lid: { p: [0, 24, 0], c: [{ o: [-8, -16, -8], s: [16, 12, 16], uv: [0, 0] }] },
  head: { p: [0, 12, 0], c: [{ o: [-3, 0, -3], s: [6, 6, 6], uv: [0, 52] }] },
} };
MODELS.shulker_bullet = { tex: [64, 32], yOffset: 0, parts: { main: { p: [0, 0, 0], c: [{ o: [-4, -4, -1], s: [8, 8, 2], uv: [0, 0] }, { o: [-1, -4, -4], s: [2, 8, 8], uv: [0, 10] }, { o: [-4, -1, -4], s: [8, 2, 8], uv: [20, 0] }] } } };
MODELS.elytra = { tex: [64, 32], parts: {
  left_wing: { p: [5, 0, 2], c: [{ o: [-10, 0, 0], s: [10, 20, 2], uv: [22, 0], g: 1 }] },
  right_wing: { p: [-5, 0, 2], c: [{ o: [0, 0, 0], s: [10, 20, 2], uv: [22, 0], g: 1, m: true }] },
} };
SKIN_PAINTERS.shulker = () => paintModelSkin('shulker', (name) => name === 'head' ? ['#e8d070', 1, 24] : ['#9a6a9a', 1, 22]);
SKIN_PAINTERS.shulker_bullet = () => paintModelSkin('shulker_bullet', () => ['#f4f0d8', 1, 20]);
SKIN_PAINTERS.elytra = () => paintModelSkin('elytra', () => ['#8a8aa0', 1, 26]);
Object.assign(ENTITY_TEX_PATHS, { shulker: ['entity/shulker/shulker.png'], shulker_bullet: ['entity/shulker/spark.png'], elytra: ['entity/equipment/wings/elytra.png', 'entity/elytra.png'] });
const physPeek = (f) => 0.5 - Math.sin((0.5 + f) * Math.PI) * 0.5;
const Shulkers = {
  // Shulker.canStayAt: the cell is free, the face it holds on to is sturdy and the fully open box fits
  solidFace(dim, x, y, z) { const v = dim.getBlock(x, y, z); const d = BLOCKS[v & ID_MASK]; return B_SOLID[v & ID_MASK] && (d.model === 'cube' || d.fullCube || (d.slab && (v >>> META_SHIFT) === 2)); },
  canStayAt(m, x, y, z, att) {
    const dim = m.dimObj; const v = dim.getBlock(x, y, z); if (B_SOLID[v & ID_MASK]) return false;
    const a = DIRS[att]; if (!this.solidFace(dim, x + a[0], y + a[1], z + a[2])) return false;
    const o = DIRS[OPP[att]]; const ov = dim.getBlock(x + o[0], y + o[1], z + o[2]); if (B_SOLID[ov & ID_MASK]) return false;
    for (const e of m.game.entities) if (e !== m && e.mobType === 'shulker' && !e.dead && !e.removed && e.dim === m.dim && e.bx === x && e.by === y && e.bz === z) return false;
    return true;
  },
  findAttach(m, x, y, z) { for (const d of [4, 5, 0, 1, 2, 3]) if (this.canStayAt(m, x, y, z, d)) return d; return -1; },
  setPeek(m, v) {
    if (m.peek === v) return; m.peek = v;
    if (!m.game) return; m.game.sound.play(v > 0 ? 'entity.shulker.open' : 'entity.shulker.close', [m.x, m.y + 0.5, m.z], 1, 1, 'hostile');
  },
  teleport(m) {
    if (m.dead) return false;
    for (let i = 0; i < 5; i++) {
      const x = m.bx + Math.floor(Math.random() * 17) - 8, y = m.by + Math.floor(Math.random() * 17) - 8, z = m.bz + Math.floor(Math.random() * 17) - 8;
      if (y <= WORLD_MIN_Y || (m.dimObj.getBlock(x, y, z) & ID_MASK) || !m.dimObj.isLoaded(x, z)) continue;
      const d = this.findAttach(m, x, y, z); if (d < 0) continue;
      m.game.sound.play('entity.shulker.teleport', [m.x, m.y, m.z], 1, 1, 'hostile');
      m.bx = x; m.by = y; m.bz = z; m.attach = d; m.x = m.px = x + 0.5; m.y = m.py = y; m.z = m.pz = z + 0.5;
      m.peek = 0; m.peekCur = m.peekPrev = 0; m.target = null; m.attacking = false;
      m.game.sound.play('entity.shulker.teleport', [m.x, m.y, m.z], 1, 1, 'hostile');
      return true;
    }
    return false;
  },
  inSearchBox(m, t) {
    const dx = Math.abs(t.x - m.x), dy = Math.abs(t.y - m.y), dz = Math.abs(t.z - m.z); const ax = m.attach >> 1; // 0 z-axis, 1 x-axis, 2 y-axis
    return ax === 1 ? dx <= 4.5 && dy <= 16.5 && dz <= 16.5 : ax === 0 ? dx <= 16.5 && dy <= 16.5 && dz <= 4.5 : dx <= 16.5 && dy <= 4.5 && dz <= 16.5;
  },
};
MOB_TYPES.shulker = {
  hp: 30, speed: 0, w: 1, h: 1, hostile: true, sounds: 'shulker', xp: [5, 5], noDrown: true, fireImmune: false,
  drops: (m) => [Math.random() < 0.5 ? ['shulker_shell', 1, 1] : null].filter(Boolean),
  init(m) {
    m.persistent = true; m.peek = 0; m.peekCur = 0; m.peekPrev = 0; m.attack2 = 0; m.peekTime = 0; m.attacking = false; m.bodyYaw = m.yaw = m.pyaw = 0; m.headYawRel = 0;
    m.bx = Math.floor(m.x); m.by = Math.floor(m.y + 0.01); m.bz = Math.floor(m.z); m.attach = 4; m.attachChecked = false;
    m.aabb = function (x = this.x, y = this.y, z = this.z) {
      const b = [x - 0.5, y, z - 0.5, x + 0.5, y + 1, z + 0.5]; const k = physPeek(this.peekCur || 0);
      if (k > 0) { const D = DIRS[OPP[this.attach]]; for (let i = 0; i < 3; i++) { if (D[i] > 0) b[i + 3] += k; else if (D[i] < 0) b[i] -= k; } }
      return b;
    };
  },
  save(m) { return { a: m.attach, pk: m.peek, b: [m.bx, m.by, m.bz] }; },
  load(m, x) { if (x) { m.attach = x.a ?? 4; m.peek = x.pk || 0; m.peekCur = m.peekPrev = m.peek / 100; if (x.b) { m.bx = x.b[0]; m.by = x.b[1]; m.bz = x.b[2]; } m.attachChecked = true; } },
  customAI(m, p, w) {
    const valid = (t) => t && !t.dead && t.dim === m.dim && t.survivalLike !== false && !(t.effects && t.effects.invisibility);
    if (m.target && (!valid(m.target) || (m.target.x - m.x) ** 2 + (m.target.y - m.y) ** 2 + (m.target.z - m.z) ** 2 >= 400)) m.target = null;
    // ShulkerNearestAttackGoal (random interval 10, line of sight)
    if (!m.target && Math.random() < 0.1 && valid(p) && p.survivalLike && Shulkers.inSearchBox(m, p) && m.canSee(p)) m.target = p;
    const t = m.target; const look = t || (valid(p) && m.distTo(p) < 8 ? p : null);
    if (look) { const ey = look.y + (look.eyeHeight ? look.eyeHeight() : look.h * 0.85); m.headYawRel = Math.atan2(-(look.x - m.x), -(look.z - m.z)); m.headPitch = -Math.atan2(ey - (m.y + 0.5), Math.hypot(look.x - m.x, look.z - m.z)); }
    if (t) {
      // ShulkerAttackGoal
      if (!m.attacking) { m.attacking = true; m.attack2 = 20; Shulkers.setPeek(m, 100); }
      if (--m.attack2 <= 0) {
        m.attack2 = 20 + Math.floor(Math.random() * 10) * 10;
        m.game.addEntity(new ShulkerBullet(m.game, m.dim, m, t, m.attach >> 1));
        m.game.sound.play('entity.shulker.shoot', [m.x, m.y + 0.5, m.z], 2, (Math.random() - Math.random()) * 0.2 + 1, 'hostile');
      }
      m.peekTime = 0;
    } else {
      if (m.attacking) { m.attacking = false; Shulkers.setPeek(m, 0); }
      // ShulkerPeekGoal
      if (m.peekTime > 0) { if (--m.peekTime <= 0) Shulkers.setPeek(m, 0); }
      else if (Math.random() < 1 / 20) { m.peekTime = 20 * (1 + Math.floor(Math.random() * 3)); Shulkers.setPeek(m, 30); }
    }
  },
  pose(m, sw, sw2, hp, ls, la, partial) { // ShulkerModel.setupAnim
    const pk = lerp(m.peekPrev || 0, m.peekCur || 0, partial || 0); const t = (m.age || 0) + (partial || 0);
    const f = (0.5 + pk) * Math.PI; const f1 = -1 + Math.sin(f); const f2 = f > Math.PI ? Math.sin(t * 0.1) * 0.7 : 0;
    return { lid: { dy: 16 + Math.sin(f) * 8 + f2 - 24, ry: pk > 0.3 ? f1 * f1 * f1 * f1 * Math.PI * 0.125 : 0 }, head: { rx: m.headPitch || 0, ry: (m.headYawRel || 0) + Math.PI }, base: {} };
  },
  xform(m, M, partial) { // ShulkerRenderer.setupRotations: turn about the middle so the lid points away from the attach face
    const d = OPP[m.attach ?? 4]; if (d === 5) return;
    M4.t(M, 0, 0.5, 0);
    if (d === 4) M4.rx(M, Math.PI); else if (d === 0) M4.rx(M, -Math.PI / 2); else if (d === 1) M4.rx(M, Math.PI / 2); else if (d === 2) M4.rz(M, Math.PI / 2); else M4.rz(M, -Math.PI / 2);
    M4.t(M, 0, -0.5, 0);
  },
};
(function () {
  const mt = Mob.prototype.tick;
  Mob.prototype.tick = function () {
    if (this.levitation > 0) { this.levitation--; this.vy += (0.05 - this.vy) * 0.2 + 0.08; this.fallDistance = 0; }
    if (this.mobType !== 'shulker' || this.dead || this.netProxy) return mt.apply(this, arguments);
    this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.bodyYaw; this.age++;
    const dim = this.dimObj; if (!dim.isLoaded(this.bx, this.bz)) return;
    if (this.invuln > 0) this.invuln--; if (this.hurtTime > 0) this.hurtTime--; if (this.lastAttackerPlayer > 0) this.lastAttackerPlayer--;
    // Shulker.tick: find a face to hold on to, or teleport away
    const A = DIRS[this.attach]; const nl = dim.isLoaded(this.bx + A[0], this.bz + A[2]) && dim.isLoaded(this.bx - A[0], this.bz - A[2]);
    if (nl && !Shulkers.canStayAt(this, this.bx, this.by, this.bz, this.attach)) {
      const d = Shulkers.findAttach(this, this.bx, this.by, this.bz);
      if (d >= 0) this.attach = d; else if (!this.attachChecked) { this.attach = 4; } else Shulkers.teleport(this);
    }
    this.attachChecked = true;
    this.ai();
    if (this.removed) return;
    this.peekPrev = this.peekCur; const tg = this.peek / 100;
    if (this.peekCur < tg) this.peekCur = Math.min(tg, this.peekCur + 0.05); else if (this.peekCur > tg) this.peekCur = Math.max(tg, this.peekCur - 0.05);
    this.x = this.bx + 0.5; this.y = this.by; this.z = this.bz + 0.5; this.vx = this.vy = this.vz = 0; this.onGround = true; this.fallDistance = 0; this.bodyYaw = 0;
    this.updateFluids();
    if (this.inLava) { this.hurt(4, null, 'lava'); this.fireTicks = 300; }
    if (this.fireTicks > 0) { this.fireTicks--; if (this.fireTicks % 20 === 0) this.hurt(1, null, 'fire'); if (this.inWater) this.fireTicks = 0; }
    if (this.dim === 2 && this.y < -64) this.hurt(4, null, 'void');
  };
  const mh = Mob.prototype.hurt;
  Mob.prototype.hurt = function (amount, attacker, kind) {
    if (this.mobType !== 'shulker' || this.dead) return mh.apply(this, arguments);
    const closed = this.peek === 0;
    if (closed && (kind === 'arrow')) return false; // arrows bounce off the closed shell
    // 20 armor while closed (CombatRules.getDamageAfterAbsorb)
    if (closed && kind !== 'magic' && kind !== 'void' && kind !== 'starve') amount *= 1 - clamp(20 - amount / 2, 4, 20) / 25;
    const r = mh.call(this, amount, attacker, kind);
    if (r && !this.dead) {
      if (this.health < this.T.hp * 0.5 && Math.random() < 0.25) Shulkers.teleport(this);
      else if (kind === 'shulker_bullet') { // hitByShulkerBullet: teleport, and maybe leave a new shulker behind
        const ox = this.x, oy = this.y, oz = this.z;
        if (!closed && Shulkers.teleport(this)) {
          let n = 0; for (const e of this.game.entities) if (e.mobType === 'shulker' && !e.dead && e.dim === this.dim && Math.abs(e.x - ox) <= 8.5 && Math.abs(e.y - oy) <= 8.5 && Math.abs(e.z - oz) <= 8.5) n++;
          if (!(Math.random() < (n - 1) / 5)) { const s = new Mob(this.game, this.dim, ox, oy, oz, 'shulker'); this.game.addEntity(s); }
        }
      }
    }
    return r;
  };
  // the shulker's box is solid to other entities (Shulker.canBeCollidedWith)
  const cb = Entity.prototype.collectBoxes;
  Entity.prototype.collectBoxes = function (bb, out) {
    const r = cb.call(this, bb, out); const g = this.game; const list = g && g._shulkers;
    if (list && list.length && this.mobType !== 'shulker' && this.type !== 'shulker_bullet') {
      for (const s of list) {
        if (s.dim !== this.dim || s.dead || s.removed) continue; const b = s.aabb();
        if (b[3] < bb[0] || b[0] > bb[3] || b[4] < bb[1] - 1 || b[1] > bb[4] || b[5] < bb[2] || b[2] > bb[5]) continue;
        out.push(b);
      }
    }
    return r;
  };
})();

// ---------- the shulker bullet ----------
class ShulkerBullet extends Entity {
  constructor(game, dim, owner, target, axis) {
    super(game, dim, owner ? Math.floor(owner.x) + 0.5 : 0, owner ? Math.floor(owner.y) + 0.5 : 0, owner ? Math.floor(owner.z) + 0.5 : 0);
    this.type = 'shulker_bullet'; this.w = this.h = 0.3125; this.gravity = 0; this.stepHeight = 0; this.owner = owner; this.target = target;
    this.dir = 5; this.tdx = this.tdy = this.tdz = 0; this.steps = 0;
    if (owner) this.selectNext(axis);
  }
  empty(x, y, z) { return !(this.dimObj.getBlock(x, y, z) & ID_MASK); }
  // ShulkerBullet.selectNextMoveDirection (axis: 0 z, 1 x, 2 y, as DIRS index >> 1)
  selectNext(axis) {
    const t = this.target; let d0 = 0.5, bx, by, bz;
    if (!t) { bx = Math.floor(this.x); by = Math.floor(this.y) - 1; bz = Math.floor(this.z); }
    else { d0 = t.h * 0.5; bx = Math.floor(t.x); by = Math.floor(t.y + d0); bz = Math.floor(t.z); }
    let tx = bx + 0.5, ty = by + d0, tz = bz + 0.5; let dir = null;
    if ((bx + 0.5 - this.x) ** 2 + (by + 0.5 - this.y) ** 2 + (bz + 0.5 - this.z) ** 2 >= 4) {
      const cx = Math.floor(this.x), cy = Math.floor(this.y), cz = Math.floor(this.z); const list = [];
      if (axis !== 1) { if (cx < bx && this.empty(cx + 1, cy, cz)) list.push(3); else if (cx > bx && this.empty(cx - 1, cy, cz)) list.push(2); }
      if (axis !== 2) { if (cy < by && this.empty(cx, cy + 1, cz)) list.push(5); else if (cy > by && this.empty(cx, cy - 1, cz)) list.push(4); }
      if (axis !== 0) { if (cz < bz && this.empty(cx, cy, cz + 1)) list.push(1); else if (cz > bz && this.empty(cx, cy, cz - 1)) list.push(0); }
      dir = Math.floor(Math.random() * 6);
      if (!list.length) { for (let i = 5; !this.empty(cx + DIRS[dir][0], cy + DIRS[dir][1], cz + DIRS[dir][2]) && i > 0; i--) dir = Math.floor(Math.random() * 6); }
      else dir = list[Math.floor(Math.random() * list.length)];
      tx = this.x + DIRS[dir][0]; ty = this.y + DIRS[dir][1]; tz = this.z + DIRS[dir][2];
    }
    this.dir = dir;
    const dx = tx - this.x, dy = ty - this.y, dz = tz - this.z, d = Math.hypot(dx, dy, dz);
    if (d === 0) this.tdx = this.tdy = this.tdz = 0; else { this.tdx = dx / d * 0.15; this.tdy = dy / d * 0.15; this.tdz = dz / d * 0.15; }
    this.steps = 10 + Math.floor(Math.random() * 5) * 10;
  }
  aabb(x = this.x, y = this.y, z = this.z) { const h = this.w / 2; return [x - h, y - h, z - h, x + h, y + h, z + h]; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    const g = this.game; if (g.world.difficulty === 0) { this.removed = true; return; }
    const t = this.target; const alive = t && !t.dead && !t.removed && t.dim === this.dim && !(t.isPlayer && t.spectator);
    if (!alive) this.vy -= 0.04;
    else {
      this.tdx = clamp(this.tdx * 1.025, -1, 1); this.tdy = clamp(this.tdy * 1.025, -1, 1); this.tdz = clamp(this.tdz * 1.025, -1, 1);
      this.vx += (this.tdx - this.vx) * 0.2; this.vy += (this.tdy - this.vy) * 0.2; this.vz += (this.tdz - this.vz) * 0.2;
    }
    const nx = this.x + this.vx, ny = this.y + this.vy, nz = this.z + this.vz;
    // ProjectileUtil.getHitResultOnMoveVector: entities first, then blocks
    for (const e of g.livingEntitiesNear(this.dim, nx, ny, nz, 1.5)) {
      if (e === this.owner || e.isDragonPart) continue; const b = e.aabb(); const r = 0.16;
      if (nx + r > b[0] && nx - r < b[3] && ny + r > b[1] && ny - r < b[4] && nz + r > b[2] && nz - r < b[5]) { this.hitEntity(e); return; }
    }
    if (B_SOLID[this.dimObj.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz)) & ID_MASK]) { this.hitBlock(); return; }
    this.x = nx; this.y = ny; this.z = nz;
    g.particles.colored(this.dim, this.x - this.vx, this.y - this.vy + 0.15, this.z - this.vz, 0xfff8e8, 1, 0.02, 0.01, 30, 0);
    if (alive) {
      if (this.steps > 0 && --this.steps === 0) this.selectNext(this.dir === null ? null : this.dir >> 1);
      if (this.dir !== null) {
        const cx = Math.floor(this.x), cy = Math.floor(this.y), cz = Math.floor(this.z); const ax = this.dir >> 1; const D = DIRS[this.dir];
        if (B_SOLID[this.dimObj.getBlock(cx + D[0], cy + D[1], cz + D[2]) & ID_MASK]) this.selectNext(ax);
        else if ((ax === 1 && cx === Math.floor(t.x)) || (ax === 0 && cz === Math.floor(t.z)) || (ax === 2 && cy === Math.floor(t.y))) this.selectNext(ax);
      }
    }
    if (this.age > 600 && !alive) this.removed = true;
  }
  hitEntity(e) {
    const g = this.game; this.removed = true;
    const hit = e.isPlayer ? e.hurt(4, 'arrow', false, this.owner) : e.hurt(4, this.owner, 'shulker_bullet');
    if (hit) { if (e.isPlayer) g.addEffect(e, 'levitation', 200, 0); else if (e.isMob && e.mobType !== 'shulker') e.levitation = 200; }
    g.particles.colored(this.dim, this.x, this.y, this.z, 0xffffff, 6, 0.4, 0.05, 12);
    g.sound.play('entity.shulker_bullet.hit', [this.x, this.y, this.z], 1, 1, 'hostile');
  }
  hitBlock() {
    this.removed = true; this.game.particles.colored(this.dim, this.x, this.y, this.z, 0xdddddd, 8, 0.5, 0.08, 12);
    this.game.sound.play('entity.shulker_bullet.hit', [this.x, this.y, this.z], 1, 1, 'hostile');
  }
  hurt() { // a hit from a player breaks it
    if (this.removed) return false; this.removed = true;
    this.game.sound.play('entity.shulker_bullet.hurt', [this.x, this.y, this.z], 1, 1, 'hostile');
    this.game.particles.colored(this.dim, this.x, this.y, this.z, 0xffffff, 10, 0.4, 0.15, 10);
    return true;
  }
}

// ---------- item frames ----------
class ItemFrame extends Entity {
  constructor(game, dim, bx, by, bz, facing) {
    super(game, dim, bx + 0.5, by, bz + 0.5);
    this.type = 'item_frame'; this.bx = bx; this.by = by; this.bz = bz; this.facing = facing; this.item = null; this.rot = 0; this.gravity = 0; this.stepHeight = 0; this.w = 0.75; this.h = 0.75;
    const D = DIRS[facing]; const k = 0.5 - 1 / 32; this.x = this.px = bx + 0.5 - D[0] * k; this.y = this.py = by + 0.5 - D[1] * k - 0.375 * 0; this.z = this.pz = bz + 0.5 - D[2] * k;
  }
  aabb() { // HangingEntity.calculateBoundingBox: 12x12 pixels, 1 deep, against the wall
    const D = DIRS[this.facing]; const c = [this.bx + 0.5 - D[0] * (0.5 - 1 / 32), this.by + 0.5 - D[1] * (0.5 - 1 / 32), this.bz + 0.5 - D[2] * (0.5 - 1 / 32)];
    const e = D.map(a => a ? 1 / 32 : 0.375); return [c[0] - e[0], c[1] - e[1], c[2] - e[2], c[0] + e[0], c[1] + e[1], c[2] + e[2]];
  }
  survives() { const D = DIRS[this.facing]; const v = this.dimObj.getBlock(this.bx - D[0], this.by - D[1], this.bz - D[2]); return B_SOLID[v & ID_MASK] || (v & ID_MASK) === BID.end_rod; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    if (this.age % 20 === 0 && this.dimObj.isLoaded(this.bx, this.bz) && !this.survives()) this.dropAll(true);
  }
  dropAll(withFrame) {
    const g = this.game; this.removed = true; g.sound.play('entity.item_frame.break', [this.x, this.y, this.z], 1, 1, 'block');
    if (g.player.creative && g.player.dim === this.dim && g.player.distTo(this) < 8) return;
    if (this.item) g.spawnItem(this.dim, this.x, this.y, this.z, this.item);
    if (withFrame) g.spawnItem(this.dim, this.x, this.y, this.z, makeStack('item_frame', 1));
  }
  hurt(amount, attacker) { // ItemFrame.hurtServer: the first hit takes the item out, the next one breaks the frame
    if (this.removed) return false; const g = this.game;
    if (this.item) { if (!(attacker && attacker.isPlayer && attacker.creative)) g.spawnItem(this.dim, this.x, this.y, this.z, this.item); this.item = null; this.rot = 0; g.sound.play('entity.item_frame.remove_item', [this.x, this.y, this.z], 1, 1, 'block'); return true; }
    this.dropAll(!(attacker && attacker.isPlayer && attacker.creative)); return true;
  }
  interact(p, stack) {
    const g = this.game;
    if (!this.item) { if (!stack) return false; this.item = Object.assign({}, stack, { count: 1 }); if (stack.items) this.item.items = stack.items; g.consumeHeld(1); g.sound.play('entity.item_frame.add_item', [this.x, this.y, this.z], 1, 1, 'block'); return true; }
    this.rot = (this.rot + 1) & 7; g.sound.play('entity.item_frame.rotate_item', [this.x, this.y, this.z], 1, 1, 'block'); return true;
  }
}

// ---------- firework rockets ----------
class FireworkRocket extends Entity {
  constructor(game, dim, x, y, z, flight, rider, explosions) {
    super(game, dim, x, y, z); this.explosions = explosions && explosions.length ? explosions : null;
    this.type = 'thrown'; this.kind = 'firework'; this.itemId = 'firework_rocket'; this.w = this.h = 0.25; this.gravity = 0; this.stepHeight = 0;
    this.rider = rider || null; this.life = 0; this.lifetime = 10 * (1 + (flight || 1)) + Math.floor(Math.random() * 6) + Math.floor(Math.random() * 7);
    if (!rider) { this.vx = (Math.random() - 0.5) * 0.0023; this.vz = (Math.random() - 0.5) * 0.0023; this.vy = 0.05; }
    game.sound.play('entity.firework_rocket.launch', [x, y, z], 3, 1, 'ambient');
  }
  get tint() { return null; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    const p = this.rider;
    if (p) {
      if (p.dead || !p.fallFlying || p.dim !== this.dim) { this.rider = null; this.life = this.lifetime; }
      else {
        const [lx, ly, lz] = Glide.look(p);
        p.vx += lx * 0.1 + (lx * 1.5 - p.vx) * 0.5; p.vy += ly * 0.1 + (ly * 1.5 - p.vy) * 0.5; p.vz += lz * 0.1 + (lz * 1.5 - p.vz) * 0.5;
        this.x = p.x; this.y = p.y + 0.3; this.z = p.z; this.vx = p.vx; this.vy = p.vy; this.vz = p.vz;
      }
    } else {
      this.vx *= 1.15; this.vz *= 1.15; this.vy += 0.04;
      const nx = this.x + this.vx, ny = this.y + this.vy, nz = this.z + this.vz;
      // onHitBlock: a rocket with stars explodes where it hits, one without just stops
      if (B_SOLID[this.dimObj.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz)) & ID_MASK]) { if (this.explosions) this.life = this.lifetime; else { this.vx = this.vy = this.vz = 0; } } else { this.x = nx; this.y = ny; this.z = nz; }
    }
    if (++this.life >= this.lifetime) { // FireworkRocketEntity.explode: the stars, their damage, or with no stars a few poofs
      this.removed = true;
      if (this.explosions && typeof FireworkFX !== 'undefined') { FireworkFX.explode(this.game, this); FireworkFX.damage(this.game, this); }
      else this.game.particles.colored(this.dim, this.x, this.y, this.z, 0xdddddd, 2 + Math.floor(Math.random() * 3), 0.3, 0.05, 15);
    }
  }
}

// ---------- elytra ----------
const Glide = {
  look(p) { const c = Math.cos(p.pitch); return [-Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c]; },
  usable(p) { const a = p.armor[1]; return !!(a && a.id === 'elytra' && (a.damage || 0) < ITEMS.elytra.durability - 1); },
  canStart(p) { return !p.onGround && !p.fallFlying && !p.inWater && !p.inLava && !p.effects.levitation && !p.vehicle && !p.flying && !p.spectator && !p.onClimbable && this.usable(p); },
  start(p) { p.fallFlying = true; p.fallFlyTicks = 0; },
  stop(p) { p.fallFlying = false; p.fallFlyTicks = 0; },
  // LivingEntity.updateFallFlyingMovement
  travel(p) {
    const [lx, ly, lz] = this.look(p); const f = -p.pitch; // xRot
    const d0 = Math.hypot(lx, lz), d1 = Math.hypot(p.vx, p.vz);
    const grav = p.effects.slow_falling && p.vy <= 0 ? 0.01 : 0.08; const d3 = Math.cos(f) ** 2;
    p.vy += grav * (-1 + d3 * 0.75);
    if (p.vy < 0 && d0 > 0) { const d4 = p.vy * -0.1 * d3; p.vx += lx * d4 / d0; p.vy += d4; p.vz += lz * d4 / d0; }
    if (f < 0 && d0 > 0) { const d5 = d1 * -Math.sin(f) * 0.04; p.vx += -lx * d5 / d0; p.vy += d5 * 3.2; p.vz += -lz * d5 / d0; }
    if (d0 > 0) { p.vx += (lx / d0 * d1 - p.vx) * 0.1; p.vz += (lz / d0 * d1 - p.vz) * 0.1; }
    p.vx *= 0.99; p.vy *= 0.98; p.vz *= 0.99;
    const old = Math.hypot(p.vx, p.vz);
    p.sneakEdge = false;
    p.move(p.vx, p.vy, p.vz);
    if (p.vy > -0.5) p.fallDistance = Math.min(p.fallDistance, 1);
    // handleFallFlyingCollisions
    if (p.hCollide) { const k = (old - Math.hypot(p.vx, p.vz)) * 10 - 3; if (k > 0 && p.survivalLike) { p.game.sound.play(k > 4 ? 'entity.player.big_fall' : 'entity.player.small_fall', [p.x, p.y, p.z], 1, 1, 'player'); p.hurt(k, 'fly_into_wall', true); } }
  },
};
(function () {
  const P = Player.prototype;
  const pt = P.tick;
  P.tick = function () {
    const inp = this.input; const jumpEdge = inp.jump && !this._jumpPrev; this._jumpPrev = inp.jump;
    if (jumpEdge && !this.dead && Glide.canStart(this)) Glide.start(this);
    return pt.apply(this, arguments);
  };
  const tr = P.travel;
  P.travel = function () {
    if (this.fallFlying && (this.onGround || this.vehicle || this.effects.levitation || this.inWater || this.inLava || this.flying || this.spectator || !Glide.usable(this) || this.onClimbable)) Glide.stop(this);
    if (!this.fallFlying) return tr.apply(this, arguments);
    this.h = 0.6; this.sneaking = false; this.sprinting = false;
    Glide.travel(this);
    // LivingEntity.updateFallFlying: a point of durability every 20 ticks
    const i = ++this.fallFlyTicks;
    if (i % 20 === 0 && !this.creative) { const a = this.armor[1]; const ub = enchLevel(a, 'unbreaking'); if (a && !(ub > 0 && Math.floor(Math.random() * (ub + 1)) > 0)) a.damage = Math.min(ITEMS.elytra.durability - 1, (a.damage || 0) + 1); }
  };
  const eh = P.eyeHeight;
  P.eyeHeight = function () { return this.fallFlying ? 0.4 : eh.call(this); };
  const dm = Game.prototype.deathMessage;
  Game.prototype.deathMessage = function (source, attacker) {
    const n = typeof Net !== 'undefined' && Net.active ? Net.name : 'Player';
    if (source === 'fly_into_wall') return n + ' experienced kinetic energy';
    return dm.call(this, source, attacker);
  };
})();

// ---------- using items: rockets, frames; entity picking ----------
(function () {
  const G = Game.prototype;
  const ui = G.useItem;
  G.useItem = function (stack, hit, hand) {
    const p = this.player;
    if (stack.id === 'firework_rocket') {
      const fl = stack.flight || 1;
      if (p.fallFlying) { this.addEntity(new FireworkRocket(this, p.dim, p.x, p.y + 0.3, p.z, fl, p, stack.explosions)); this.consumeHeld(1, hand); this.swingHand(); return true; }
      if (hit) { const n = DIRS[hit.face]; const x = hit.p[0] + n[0] * 0.15, y = hit.p[1] + n[1] * 0.15, z = hit.p[2] + n[2] * 0.15; this.addEntity(new FireworkRocket(this, p.dim, x, y, z, fl, null, stack.explosions)); this.consumeHeld(1, hand); this.swingHand(); return true; }
      return false;
    }
    if (stack.id === 'item_frame' && hit) {
      const n = DIRS[hit.face]; const x = hit.x + n[0], y = hit.y + n[1], z = hit.z + n[2];
      if (B_SOLID[this.dim.getBlock(x, y, z) & ID_MASK] || !B_SOLID[hit.v & ID_MASK]) return false;
      for (const e of this.entities) if (e.type === 'item_frame' && !e.removed && e.dim === p.dim && e.bx === x && e.by === y && e.bz === z && e.facing === hit.face) return false;
      const f = new ItemFrame(this, p.dim, x, y, z, hit.face); this.addEntity(f); this.sound.play('entity.item_frame.place', [f.x, f.y, f.z], 1, 1, 'block');
      this.consumeHeld(1, hand); this.swingHand(); return true;
    }
    return ui.call(this, stack, hit, hand);
  };
  const ie = G.interactEntity;
  G.interactEntity = function (e, stack) { if (e.type === 'item_frame') return e.interact(this.player, stack); return ie.call(this, e, stack); };
  const at = G.attack;
  G.attack = function (e) { if (e.type === 'item_frame' || e.type === 'shulker_bullet') { e.hurt(1, this.player, 'player'); this.player.attackTicker = 0; return; } return at.call(this, e); };
  const re = G.raycastEntity;
  G.raycastEntity = function (maxD) {
    let best = re.call(this, maxD);
    const [ox, oy, oz] = this.eyePos(); const [dx, dy, dz] = this.lookDir();
    for (const e of this.entities) {
      if (e.removed || e.dim !== this.player.dim || (e.type !== 'item_frame' && e.type !== 'shulker_bullet')) continue;
      if (Math.abs(e.x - ox) > maxD + 2 || Math.abs(e.z - oz) > maxD + 2) continue;
      const h = this.rayBox(ox, oy, oz, dx, dy, dz, e.aabb()); if (h && h.t <= maxD && (!best || h.t < best.t)) best = { e, t: h.t };
    }
    return best;
  };
  // saving
  const ser = G.serializeEntity;
  G.serializeEntity = function (e) {
    if (e.type === 'item_frame') return { t: 'item_frame', b: [e.bx, e.by, e.bz], f: e.facing, s: e.item || undefined, r: e.rot || undefined };
    return ser.call(this, e);
  };
  const sse = G.spawnSavedEntities;
  G.spawnSavedEntities = function (d, list) {
    const rest = [];
    for (const s of list) {
      if (s && s.t === 'item_frame' && s.b) { const f = new ItemFrame(this, d.id, s.b[0], s.b[1], s.b[2], s.f | 0); f.item = s.s ? this.validStack(s.s) : null; f.rot = s.r || 0; this.addEntity(f); }
      else rest.push(s);
    }
    return sse.call(this, d, rest);
  };
  const nr = netRebuild;
  netRebuild = function (game, cls, f) {
    const C = { ShulkerBullet, ItemFrame, FireworkRocket }[cls]; if (!C) return nr(game, cls, f);
    const e = Object.create(C.prototype); Object.assign(e, f); e.game = game; e.eid = NEXT_EID++; e.px = e.x; e.py = e.y; e.pz = e.z; e.removed = false; if (C === FireworkRocket) e.rider = null; if (C === ShulkerBullet) { e.owner = null; e.target = null; } return e;
  };
  // generated markers: sentries and the ship's elytra
  GenSpawns.handlers.shulker = (g, dim, be) => { const s = new Mob(g, dim.id, be.ex, be.ey, be.ez, 'shulker'); s.persistent = true; g.addEntity(s); };
  GenSpawns.handlers.item_frame = (g, dim, be) => { const f = new ItemFrame(g, dim.id, be.x, be.y, be.z, be.facing | 0); if (be.item && ITEMS[be.item]) f.item = makeStack(be.item, 1); g.addEntity(f); };
})();

// ---------- per-tick upkeep: the shulker list, end rod sparks, the elytra wind ----------
(function () {
  const gt = Game.prototype.tick;
  Game.prototype.tick = function () {
    const r = gt.apply(this, arguments);
    const list = this._shulkers || (this._shulkers = []); list.length = 0;
    for (const e of this.entities) if (e.mobType === 'shulker' && !e.removed) list.push(e);
    const p = this.player; const dim = this.dim;
    if (p && dim && !p.dead && this.particles) {
      // EndRodBlock.animateTick (1 in 5), sampled around the player
      const px = Math.floor(p.x), py = Math.floor(p.y), pz = Math.floor(p.z);
      for (let j = 0; j < 400; j++) {
        const x = px + Math.floor(Math.random() * 33) - 16, y = py + Math.floor(Math.random() * 33) - 16, z = pz + Math.floor(Math.random() * 33) - 16;
        const v = dim.getBlock(x, y, z); if ((v & ID_MASK) !== BID.end_rod || Math.random() >= 0.2) continue;
        const D = DIRS[(v >>> META_SHIFT) & 7] || DIRS[5]; const d3 = 0.4 - (Math.random() + Math.random()) * 0.4;
        this.particles.colored(dim.id, x + 0.55 - Math.random() * 0.1 + D[0] * d3, y + 0.55 - Math.random() * 0.1 + D[1] * d3, z + 0.55 - Math.random() * 0.1 + D[2] * d3, 0xfffbe8, 1, 0, 0.01, 60, 0);
      }
    }
    // ElytraOnPlayerSoundInstance
    if (p && this.sound && this.sound.loop) {
      if (p.fallFlying && p.fallFlyTicks >= 20) {
        const s = p.vx * p.vx + p.vy * p.vy + p.vz * p.vz; let vol = s >= 1e-7 ? clamp(s / 4, 0, 1) : 0; if (p.fallFlyTicks < 40) vol *= (p.fallFlyTicks - 20) / 20;
        this.sound.loop('elytra', 'item.elytra.flying', vol, vol > 0.8 ? 1 + (vol - 0.8) : 1, 'player'); this._elytraLoop = true;
      } else if (this._elytraLoop) { this.sound.stopLoop('elytra'); this._elytraLoop = false; }
    }
    return r;
  };
})();

// ---------- rendering: bullets, frames, wings, the glide pose ----------
const EndCityRender = {
  bullet(g, e, x, y, z, fr, partial) {
    const r = g.renderer; const cam = fr.cam; const gl = r.gl;
    const t = e.age + partial; const m = M4.create();
    M4.t(m, 0, 0.15, 0); M4.ry(m, Math.sin(t * 0.1) * Math.PI); M4.rx(m, Math.cos(t * 0.1) * Math.PI); M4.rz(m, Math.sin(t * 0.15) * Math.PI * 2); M4.s(m, 0.5, 0.5, 0.5);
    const geom = buildModelGeometry(MODELS.shulker_bullet, {}); const tex = r.entityTexture('shulker_bullet' + (Assets.entityVersion || 0), entitySkin('shulker_bullet'));
    const pos = [x - cam.x, y - cam.y, z - cam.z];
    r.drawModel(geom, tex, m, pos, [1, 1], fr, [1, 1, 1, 1], 0);
    M4.s(m, 1.5, 1.5, 1.5); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    r.drawModel(geom, tex, m, pos, [1, 1], fr, [1, 1, 1, 0.15], 0); gl.depthMask(true); gl.disable(gl.BLEND);
  },
  frame(g, e, fr, light) {
    const r = g.renderer; const cam = fr.cam; const gl = r.gl;
    const lay = (n) => VM.enabled ? VTex.layerOf('block/' + n) : TL(n);
    const back = lay('item_frame'), wood = lay('birch_planks');
    const buf = this._buf || (this._buf = new MeshBuf(64, 256)); buf.reset();
    const W = (a, b, uv) => allFaces(wood, uv ? { uv } : undefined);
    const boxes = [
      { from: [3, 3, 15.5], to: [13, 13, 16], faces: allFaces(back, { uv: [3, 3, 13, 13] }) },
      { from: [2, 2, 15], to: [14, 3, 16], faces: W() }, { from: [2, 13, 15], to: [14, 14, 16], faces: W() },
      { from: [2, 3, 15], to: [3, 13, 16], faces: W() }, { from: [13, 3, 15], to: [14, 13, 16], faces: W() },
    ];
    for (const b of boxes) { orient(b, e.facing); Mesher.box(buf, 0, 0, 0, b.from, b.to, b.faces, 0xFF); }
    r.setChunkUniforms(fr); gl.uniform1f(r.chunkProg.u.u_alphaMode, 0);
    r.drawDynamic(buf, [e.bx - cam.x, e.by - cam.y, e.bz - cam.z], r.ident, { light });
    if (!e.item || !ITEMS[e.item.id]) return;
    // ItemFrameRenderer: the item half size, just off the frame, turned in 45 degree steps
    const im = r.itemMesh(e.item.id); const D = DIRS[e.facing]; const k = 0.5 - 1.5 / 16;
    const m = M4.create();
    if (e.facing < 4) M4.ry(m, [Math.PI, 0, -Math.PI / 2, Math.PI / 2][e.facing] + Math.PI); else M4.rx(m, e.facing === 5 ? -Math.PI / 2 : Math.PI / 2);
    M4.rz(m, -e.rot * Math.PI / 4);
    const s = (im.flat ? 0.5 : 0.375) * im.scale * 2; M4.s(m, s, s, s);
    r.drawCached(im, [e.bx + 0.5 - D[0] * k - cam.x, e.by + 0.5 - D[1] * k - cam.y, e.bz + 0.5 - D[2] * k - cam.z], m, light);
  },
  // ElytraModel.setupAnim + WingsLayer (translate 0.125 back)
  wings(g, e, M, pos, light, fr) {
    let a = 0.2617994, b = -0.2617994, y = 0, c = 0;
    if (e.fallFlying) { let f4 = 1; const v = e.vel || [0, 0, 0]; if (v[1] < 0) { const l = Math.hypot(...v) || 1; f4 = 1 - Math.pow(-v[1] / l, 1.5); } a = lerp(0.2617994, 0.34906584, f4); b = lerp(-0.2617994, -Math.PI / 2, f4); }
    else if (e.sneaking) { a = 0.6981317; b = -Math.PI / 4; y = 3; c = 0.08726646; }
    const pose = { left_wing: { dy: y, rx: a - 0.2617994, ry: c, rz: b + 0.2617994 }, right_wing: { dy: y, rx: a - 0.2617994, ry: -c, rz: -b - 0.2617994 } };
    const geom = buildModelGeometry(MODELS.elytra, pose); const r = g.renderer;
    r.drawModel(geom, r.entityTexture('elytra' + (Assets.entityVersion || 0), entitySkin('elytra')), M, pos, light, fr, [1, 1, 1, 1], e.hurtTime > 0 ? 1 : 0);
  },
};
// the inventory doll shows worn elytra
if (typeof VDoll !== 'undefined') VDoll.layers.push((R, m, pose, fr) => { const p = Game.instance.player; if (p && p.armor[1] && p.armor[1].id === 'elytra') EndCityRender.wings(Game.instance, { fallFlying: false, sneaking: false, hurtTime: 0 }, m.slice(), [0, 0, 0], [1, 1], fr); });
// MODELS.elytra's parts carry the rest rotation, so poses are offsets from it
MODELS.elytra.parts.left_wing.r = [0.2617994, 0, -0.2617994]; MODELS.elytra.parts.right_wing.r = [0.2617994, 0, 0.2617994];
(function () {
  const re = Game.prototype.renderEntities;
  Game.prototype.renderEntities = function (fr, partial) {
    re.call(this, fr, partial);
    const p = this.player;
    for (const e of this.entities) {
      if (e.removed || e.dim !== p.dim) continue;
      if (e.type !== 'shulker_bullet' && e.type !== 'item_frame') continue;
      try {
        if (e.type === 'shulker_bullet') { const [x, y, z] = this.entityInterp(e, partial); EndCityRender.bullet(this, e, x, y, z, fr, partial); }
        else { const L = DynLight.light(this.dim, e.bx, e.by, e.bz); EndCityRender.frame(this, e, fr, L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15]); }
      } catch (err) { if (!this._ecRenderErr) { this._ecRenderErr = true; console.warn('end city render', err); } }
    }
  };
  // the player: glide rotation (PlayerRenderer.setupRotations) and the wings layer
  const rm = Game.prototype.renderMob;
  Game.prototype.renderMob = function (e, x, y, z, fr, partial, light) {
    if (e.mobType !== 'player' || (!e.elytra && !e.fallFlying)) return rm.call(this, e, x, y, z, fr, partial, light);
    if (e.fallFlying && e.glide) e.xform = (M, pt) => { const f1 = e.glide.ticks + pt; const f2 = clamp(f1 * f1 / 100, 0, 1); M4.rx(M, -f2 * (Math.PI / 2 - e.glide.pitch)); };
    rm.call(this, e, x, y, z, fr, partial, light);
    if (!e.elytra) return;
    const M = M4.create(); let yaw = e.pyaw !== undefined ? lerp(e.pyaw, e.bodyYaw, partial) : e.bodyYaw; M4.ry(M, yaw);
    if (e.xform) e.xform(M, partial);
    if (e.sneaking) M4.t(M, 0, -0.15, 0);
    EndCityRender.wings(this, e, M, [x - fr.cam.x, y - fr.cam.y, z - fr.cam.z], light, fr);
  };
})();

// ---------- sounds ----------
Object.assign(MOB_SOUNDS, { shulker: { ambient: 'entity.shulker.ambient', hurt: 'entity.shulker.hurt', death: 'entity.shulker.death', step: null } });
(function () {
  const se = soundEventIds;
  soundEventIds = function () {
    const s = se();
    for (const id of ['entity.shulker.open', 'entity.shulker.close', 'entity.shulker.shoot', 'entity.shulker.teleport', 'entity.shulker.hurt_closed', 'entity.shulker.ambient', 'entity.shulker.hurt', 'entity.shulker.death',
      'entity.shulker_bullet.hit', 'entity.shulker_bullet.hurt', 'block.shulker_box.open', 'block.shulker_box.close', 'item.elytra.flying', 'item.armor.equip_elytra',
      'entity.firework_rocket.launch', 'entity.item_frame.place', 'entity.item_frame.break', 'entity.item_frame.add_item', 'entity.item_frame.remove_item', 'entity.item_frame.rotate_item']) s.add(id);
    return s;
  };
})();
