// ===== Villages, part 1: job-site blocks, the bell, and the foods villagers trade =====
// Composter, barrel, smoker, blast furnace, lectern, cartography table, brewing stand, fletching table, loom, stonecutter,
// grindstone, smithing table, cauldron and bell. With the imported 1.21.11 pack they are drawn from the vanilla blockstate
// and model JSON (the bell's body from entity/bell/bell_body.png, like BellRenderer); without it simple placeholder shapes
// are used. Working parts: barrel storage, smoker and blast furnace smelting, composting, bell ringing. The other job sites
// are placed and used by villagers; their own screens (stonecutter, loom, grindstone, smithing...) are not made yet.

// ---------- items ----------
(function () {
  const add = (id, p, look) => { if (ITEMS[id]) return; texReg(id, 'item'); if (look) ITEM_LOOK[id] = look; I(id, p || {}); };
  add('pumpkin_pie', { food: { hunger: 8, sat: 4.8 } }, ['bread', '#d08a3a', '#f0c070', '#7a4a20']);
  add('cookie', { food: { hunger: 2, sat: 0.4 } }, ['ball', '#b8783a', '#e0a860', '#5a3010']);
  add('golden_carrot', { food: { hunger: 6, sat: 14.4 } }, ['carrot', '#f0c830', '#fff6a0', '#b08010', '#5a9a2a']);
  add('glistering_melon_slice', {}, ['food', '#e04848', '#ffe070', '#a02020']);
  TAGS.wooden_slabs = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak'].map(w => w + '_slab').filter(id => ITEMS[id]);
  TAGS.logs_all = TAGS.logs.slice();
  // recipes (vanilla data/minecraft/recipe/*.json)
  shaped('composter', 1, ['S S', 'S S', 'SSS'], { S: '#wooden_slabs' });
  shaped('barrel', 1, ['PSP', 'P P', 'PSP'], { P: '#planks', S: '#wooden_slabs' });
  shaped('smoker', 1, [' L ', 'LFL', ' L '], { L: '#logs', F: 'furnace' });
  shaped('blast_furnace', 1, ['III', 'IFI', 'SSS'], { I: 'iron_ingot', F: 'furnace', S: 'smooth_stone' });
  shaped('lectern', 1, ['SSS', ' B ', ' S '], { S: '#wooden_slabs', B: 'bookshelf' });
  shaped('cartography_table', 1, ['pp', 'PP', 'PP'], { p: 'paper', P: '#planks' });
  shaped('fletching_table', 1, ['ff', 'PP', 'PP'], { f: 'flint', P: '#planks' });
  shaped('loom', 1, ['ss', 'PP'], { s: 'string', P: '#planks' });
  shaped('stonecutter', 1, [' I ', 'SSS'], { I: 'iron_ingot', S: 'stone' });
  shaped('grindstone', 1, ['|-|', 'P P'], { '|': 'stick', '-': 'stone_slab', P: '#planks' });
  shaped('smithing_table', 1, ['II', 'PP', 'PP'], { I: 'iron_ingot', P: '#planks' });
  shaped('cauldron', 1, ['I I', 'I I', 'III'], { I: 'iron_ingot' });
  if (ITEMS.blaze_rod) shaped('brewing_stand', 1, [' B ', 'CCC'], { B: 'blaze_rod', C: '#stone_tool' });
  shapeless('pumpkin_pie', 1, ['pumpkin', 'sugar', 'egg']);
  shaped('golden_carrot', 1, ['NNN', 'NCN', 'NNN'], { N: 'gold_nugget', C: 'carrot' });
  shaped('glistering_melon_slice', 1, ['NNN', 'NMN', 'NNN'], { N: 'gold_nugget', M: 'melon_slice' });
  for (const id of ['composter', 'barrel', 'lectern', 'cartography_table', 'fletching_table', 'loom', 'smithing_table']) FUEL[id] = 300;
  // smoker: food only, blast furnace: ores, raw metal and metal tools/armour (vanilla smoking / blasting recipes), both twice as fast
  const smokable = (id) => ['beef', 'porkchop', 'chicken', 'mutton', 'potato'].includes(id);
  const blastable = (id) => /(^raw_(iron|gold|copper)$)|(_ore$)/.test(id) && SMELT[id] && !/quartz/.test(id) || /^(iron|golden)_(pickaxe|axe|shovel|hoe|sword|helmet|chestplate|leggings|boots)$/.test(id);
  for (const t of ['iron', 'golden']) for (const k of ['pickaxe', 'axe', 'shovel', 'hoe', 'sword', 'helmet', 'chestplate', 'leggings', 'boots']) if (ITEMS[t + '_' + k] && !SMELT[t + '_' + k]) SMELT[t + '_' + k] = [t === 'iron' ? 'iron_nugget' : 'gold_nugget', 0.1];
  window.FURNACE_KIND = { smoker: { ok: smokable, time: 100 }, blast_furnace: { ok: blastable, time: 100 } };
})();

// ---------- smelting in smokers and blast furnaces ----------
(function () {
  const tick = BlockLogic.tickFurnace;
  BlockLogic.tickFurnace = function (dim, be) {
    const v = dim.getBlock(be.x, be.y, be.z); const def = BLOCKS[v & ID_MASK]; const K = def.furnaceLike && FURNACE_KIND[def.furnaceLike];
    if (!K) return tick.call(this, dim, be);
    // same logic as the furnace with the kind's recipe filter, half cook time and half fuel time (vanilla AbstractFurnaceBlockEntity)
    const items = be.items; const input = items[0], fuel = items[1], out = items[2];
    const recipe = input && K.ok(input.id) && SMELT[input.id];
    const canSmelt = recipe && (!out || (out.id === recipe[0] && out.count < itemMaxStack(out.id)));
    const wasLit = be.burn > 0;
    if (be.burn > 0) be.burn--;
    if (be.burn <= 0 && canSmelt && fuel && FUEL[fuel.id]) {
      be.burn = be.burnTotal = Math.floor(FUEL[fuel.id] / 2);
      if (fuel.id === 'lava_bucket') items[1] = makeStack('bucket', 1); else { fuel.count--; if (fuel.count <= 0) items[1] = null; }
    }
    if (be.burn > 0 && canSmelt) {
      be.cook = (be.cook || 0) + 1;
      if (be.cook >= K.time) { be.cook = 0; if (out) out.count++; else items[2] = makeStack(recipe[0], 1); input.count--; if (input.count <= 0) items[0] = null; be.xp = (be.xp || 0) + recipe[1]; }
    } else if (be.cook > 0) be.cook = Math.max(0, be.cook - 2);
    be.cookTotal = K.time;
    const lit = be.burn > 0;
    if (lit !== wasLit) dim.setBlock(be.x, be.y, be.z, mkb(def.id, ((v >>> META_SHIFT) & 3) | (lit ? 4 : 0)), 4);
    const c = dim.chunk(be.x >> 4, be.z >> 4); if (c) c.modified = true;
  };
})();

// ---------- placement (state from where and how the block is placed) ----------
(function () {
  const BB = BLOCK_BY_NAME;
  // BarrelBlock: faces away from where the player looks (like a dispenser)
  BB.barrel.placeMeta = (face, pf, p) => p.pitch < -0.8 ? 5 : p.pitch > 0.8 ? 4 : OPP[pf];
  // GrindstoneBlock (FaceAttachedHorizontalDirectionalBlock): floor/ceiling take the player's direction, walls the clicked face
  BB.grindstone.placeMeta = (face, pf) => face === 5 ? pf : face === 4 ? pf | 8 : face | 4;
  // BellBlock: floor, ceiling or wall (double wall when there is a full block on both sides)
  BB.bell.placeMeta = (face, pf, p, fy, tx, ty, tz, dim) => {
    if (face === 5) return OPP[pf];
    if (face === 4) return OPP[pf] | 4;
    const back = DIRS[OPP[face]], front = DIRS[face];
    const both = B_FULL[dim.getBlock(tx + front[0], ty, tz + front[2]) & ID_MASK];
    return face | (both ? 12 : 8);
  };
  const tp = Game.prototype.tryPlace;
  Game.prototype.tryPlace = function (hit, stack, hand) {
    const it = ITEMS[stack.id]; const def = it && BLOCK_BY_NAME[it.block];
    if (!def || !def.placeMeta) return tp.call(this, hit, stack, hand);
    // the generic code computes the position; the state comes from the block's own rule
    const p = this.player; const dim = this.dim; const hdef = BLOCKS[hit.v & ID_MASK]; const n = DIRS[hit.face];
    let tx = hit.x, ty = hit.y, tz = hit.z;
    if (!(hdef.replaceable && hdef.id !== BID.water && hdef.id !== BID.lava)) { tx += n[0]; ty += n[1]; tz += n[2]; }
    if (ty < WORLD_MIN_Y || ty > WORLD_MAX_Y || p.gamemode === 'adventure') return false;
    const cur = dim.getBlock(tx, ty, tz); if (cur && !BLOCKS[cur & ID_MASK].replaceable) return false;
    const meta = def.placeMeta(hit.face, this.playerFacing(), p, hit.p[1] - Math.floor(hit.p[1]), tx, ty, tz, dim);
    const v = mkb(def.id, meta);
    const coll = blockCollision(v, (a, b, c) => dim.getBlock(tx + a, ty + b, tz + c));
    if (coll && !this.entityFree(tx, ty, tz, coll)) return false;
    this.setPlaced(tx, ty, tz, v, def, stack, hand);
    return true;
  };
})();

// ---------- using the blocks ----------
// composter chances (vanilla ComposterBlock.COMPOSTABLES) for the items this game has
const COMPOST_CHANCE = {};
(function () {
  const set = (c, ids) => { for (const id of ids) if (ITEMS[id]) COMPOST_CHANCE[id] = c; };
  set(0.3, ['wheat_seeds', 'short_grass', 'oak_leaves', 'spruce_leaves', 'birch_leaves', 'jungle_leaves', 'acacia_leaves', 'dark_oak_leaves', 'oak_sapling', 'spruce_sapling', 'birch_sapling', 'jungle_sapling', 'acacia_sapling', 'dark_oak_sapling', 'melon_seeds', 'pumpkin_seeds', 'beetroot_seeds', 'sweet_berries', 'grass']);
  set(0.5, ['cactus', 'melon_slice', 'sugar_cane', 'tall_grass', 'vine', 'dried_kelp_block']);
  set(0.65, ['apple', 'carrot', 'potato', 'wheat', 'pumpkin', 'carved_pumpkin', 'melon', 'fern', 'large_fern', 'dandelion', 'poppy', 'blue_orchid', 'allium', 'azure_bluet', 'red_tulip', 'orange_tulip', 'white_tulip', 'pink_tulip', 'oxeye_daisy', 'cornflower', 'lily_of_the_valley', 'brown_mushroom', 'red_mushroom', 'lily_pad', 'beetroot', 'cocoa_beans']);
  set(0.85, ['baked_potato', 'bread', 'cookie', 'hay_block']);
  set(1, ['cake', 'pumpkin_pie']);
})();
const BellRing = { last: -1e9, pos: null };
(function () {
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const p = this.player; const dim = this.dim; const v = hit.v; const def = BLOCKS[v & ID_MASK]; const meta = v >>> META_SHIFT;
    switch (def.interact) {
      case 'barrel': {
        const be = containerAt(dim, hit.x, hit.y, hit.z); if (!be) return false;
        UI.open('chest', { be, title: 'Barrel' }); this.sound.at('block.barrel.open', hit.x, hit.y, hit.z, 0.5, Math.random() * 0.1 + 0.9);
        dim.setBlock(hit.x, hit.y, hit.z, mkb(def.id, (meta & 7) | 8), 4); UI._barrel = [hit.x, hit.y, hit.z, dim];
        return true;
      }
      case 'furnace': {
        if (!def.furnaceLike) break;
        const be = containerAt(dim, hit.x, hit.y, hit.z); UI.open('furnace', { be, kind: def.furnaceLike, title: def.furnaceLike === 'smoker' ? 'Smoker' : 'Blast Furnace' }); return true;
      }
      case 'composter': {
        const lvl = meta & 15; const st = p.heldStack();
        if (lvl >= 8) { // ready: bone meal pops out (ComposterBlock.extractProduce)
          this.spawnItem(dim.id, hit.x + 0.5, hit.y + 1.01, hit.z + 0.5, makeStack('bone_meal', 1));
          dim.setBlock(hit.x, hit.y, hit.z, mkb(def.id, 0)); this.sound.at('block.composter.empty', hit.x, hit.y, hit.z, 1, 1); return true;
        }
        if (lvl < 7 && st && COMPOST_CHANCE[st.id]) {
          const rise = lvl === 0 || Math.random() < COMPOST_CHANCE[st.id];
          if (rise) { const nl = lvl + 1; dim.setBlock(hit.x, hit.y, hit.z, mkb(def.id, nl)); if (nl === 7) dim.scheduleTick(hit.x, hit.y, hit.z, 20, 'composter'); }
          this.sound.at(rise ? 'block.composter.fill_success' : 'block.composter.fill', hit.x, hit.y, hit.z, 1, 1);
          this.particles.colored(dim.id, hit.x + 0.5, hit.y + 0.9, hit.z + 0.5, 0x7ab040, 6, 0.6, 0.02, 15);
          if (!p.creative) this.consumeHeld(1);
          return true;
        }
        return false;
      }
      case 'bell': {
        this.sound.at('block.bell.use', hit.x, hit.y, hit.z, 2, 1);
        BellRing.last = this.world.tickCount; BellRing.pos = [hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, dim.id];
        if (typeof Villagers !== 'undefined') Villagers.bellRung(this, dim.id, hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
        return true;
      }
    }
    return ib.call(this, hit);
  };
  // composter: level 7 turns to "ready" (8) after 20 ticks
  const st = BlockLogic.scheduledTick;
  BlockLogic.scheduledTick = function (dim, x, y, z, kind) {
    if (kind === 'composter') { const v = dim.getBlock(x, y, z); if ((v & ID_MASK) === BID.composter && ((v >>> META_SHIFT) & 15) === 7) { dim.setBlock(x, y, z, mkb(BID.composter, 8)); this.game.sound.at('block.composter.ready', x, y, z, 1, 1); } return; }
    return st.apply(this, arguments);
  };
  // barrel closes when its screen does
  const close = UI.close;
  UI.close = function () {
    const b = this._barrel; this._barrel = null;
    if (b) { const [x, y, z, dim] = b; const v = dim.getBlock(x, y, z); if ((v & ID_MASK) === BID.barrel) { dim.setBlock(x, y, z, mkb(BID.barrel, (v >>> META_SHIFT) & 7), 4); const g = this.game(); if (g && g.sound) g.sound.at('block.barrel.close', x, y, z, 0.5, Math.random() * 0.1 + 0.9); } if (this.data && this.data.be) this.data = Object.assign({}, this.data, { be: null }); }
    return close.apply(this, arguments);
  };
  // containers opened with a title (barrel) and furnace kinds (smoker, blast furnace) keep their own names and backgrounds
  const sc = UI.scr_chest;
  UI.scr_chest = function (d) { const r = sc.call(this, d); if (d && d.title && d.title !== 'Chest') for (const t of document.querySelectorAll('#ui .vlabel, #ui .ctitle')) if (/^(Chest|container\.chest)$/.test(t.textContent) || t.textContent === Tr('container.chest')) { t.textContent = d.title === 'Barrel' ? (Tr('container.barrel') !== 'container.barrel' ? Tr('container.barrel') : 'Barrel') : d.title; break; } return r; };
  const sf = UI.scr_furnace;
  UI.scr_furnace = function (d) {
    const kind = d && d.kind; const bgKey = kind ? 'c_' + kind : null;
    const saved = Assets.gui.c_furnace; if (bgKey && Assets.gui[bgKey]) { Assets.gui.c_furnace = Assets.gui[bgKey]; delete VGUI.urls.furnace; }
    let r; try { r = sf.call(this, d); } finally { if (bgKey && Assets.gui[bgKey]) { Assets.gui.c_furnace = saved; delete VGUI.urls.furnace; } }
    if (kind) for (const t of document.querySelectorAll('#ui .vlabel, #ui .ctitle')) if (/Furnace/.test(t.textContent) || t.textContent === Tr('container.furnace')) { const k = 'container.' + kind; t.textContent = Tr(k) !== k ? Tr(k) : d.title; break; }
    return r;
  };
})();

// ---------- placeholder shapes (used when no vanilla pack is imported) and collision ----------
(function () {
  const s = 1 / 16;
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    const id = def.id; const meta = v >>> META_SHIFT;
    if (!def.jobSite && id !== BID.bell) return bb(def, v, get);
    const out = []; const box = (from, to, faces, extra) => { const b = Object.assign({ from: from.slice(), to: to.slice(), faces }, extra || {}); out.push(b); return b; };
    const T = (k) => TL(texOf(def, k));
    const F = (top, side, bottom) => [{ layer: side }, { layer: side }, { layer: side }, { layer: side }, { layer: bottom === undefined ? top : bottom }, { layer: top }];
    if (id === BID.composter) {
      const S = T('side'), Tp = T('top'), Bt = T('bottom'); const lvl = meta & 15;
      box([0, 0, 0], [16, 2, 16], F(Bt, S, Bt), { cullOuter: true });
      box([0, 2, 0], [2, 16, 16], F(Tp, S)); box([14, 2, 0], [16, 16, 16], F(Tp, S)); box([2, 2, 0], [14, 16, 2], F(Tp, S)); box([2, 2, 14], [14, 16, 16], F(Tp, S));
      if (lvl > 0) { const h = lvl >= 8 ? 15 : 1 + lvl * 2; const c = TL(lvl >= 8 ? 'composter_ready' : 'composter_compost'); box([2, 2, 2], [14, h, 14], [null, null, null, null, null, { layer: c }]); }
    } else if (id === BID.cauldron) {
      const S = T('side'), Tp = T('top'), Bt = T('bottom'), In = T('inner');
      box([0, 3, 0], [16, 4, 16], [null, null, null, null, { layer: Bt }, { layer: In }]);
      box([0, 0, 0], [2, 16, 16], F(Tp, S, Bt)); box([14, 0, 0], [16, 16, 16], F(Tp, S, Bt)); box([2, 0, 0], [14, 16, 2], F(Tp, S, Bt)); box([2, 0, 14], [14, 16, 16], F(Tp, S, Bt));
    } else if (id === BID.lectern) {
      const base = T('base'), side = T('side'), top = T('top'), front = T('front');
      const q = [box([0, 0, 0], [16, 2, 16], F(base, base), { cullOuter: true }), box([4, 2, 4], [12, 13, 12], [{ layer: front }, { layer: front }, { layer: side }, { layer: side }, null, null]), box([0, 13, 0], [16, 16, 16], F(top, side))];
      for (const b of q) orient(b, meta & 3);
    } else if (id === BID.brewing_stand) {
      const base = T('base'), rod = T('side');
      box([7, 0, 7], [9, 14, 9], allFaces(rod)); for (const [x, z] of [[1, 6], [9, 2], [9, 10]]) box([x, 0, z], [x + 6, 2, z + 6], allFaces(base));
    } else if (id === BID.stonecutter) {
      const b = box([0, 0, 0], [16, 9, 16], F(T('top'), T('side'), T('bottom')), { cullOuter: true }); orient(b, meta & 3);
      const saw = box([1, 9, 8], [15, 16, 8], [{ layer: T('saw') }, { layer: T('saw') }, null, null, null, null]); orient(saw, meta & 3);
    } else if (id === BID.grindstone) {
      const side = T('side'), round = T('round'), pivot = T('pivot'), leg = T('leg');
      const parts = [box([4, 4, 2], [12, 16, 14], [{ layer: round }, { layer: round }, { layer: side }, { layer: side }, { layer: round }, { layer: round }]), box([2, 7, 6], [4, 13, 10], allFaces(pivot)), box([12, 7, 6], [14, 13, 10], allFaces(pivot)), box([2, 0, 7], [4, 7, 9], allFaces(leg)), box([12, 0, 7], [14, 7, 9], allFaces(leg))];
      for (const b of parts) orient(b, meta & 3);
    } else if (id === BID.bell) {
      const body = T('side'), top = T('top'), bot = T('bottom'), bar = T('bar'), post = T('post'); const att = (meta >> 2) & 3; const f = meta & 3;
      box([5, 6, 5], [11, 13, 11], F(top, body, bot)); box([4, 4, 4], [12, 6, 12], F(bot, body, bot));
      if (att === 0) { const parts = [box([2, 13, 7], [14, 15, 9], allFaces(bar)), box([0, 0, 6], [2, 16, 10], allFaces(post)), box([14, 0, 6], [16, 16, 10], allFaces(post))]; for (const b of parts) orient(b, f); }
      else if (att === 1) box([7, 13, 7], [9, 16, 9], allFaces(bar));
      else { const b = box([7, 13, att === 3 ? 0 : 3], [9, 15, 16], allFaces(bar)); orient(b, f); }
    } else return bb(def, v, get);
    return out;
  };
  const bc = blockCollision;
  blockCollision = function (v, get) {
    const id = v & ID_MASK; const def = BLOCKS[id];
    if (!def || (!def.jobSite && id !== BID.bell) || def.model !== 'boxes') return bc(v, get);
    const meta = v >>> META_SHIFT;
    if (id === BID.composter) return [[0, 0, 0, 1, 2 * s, 1], [0, 0, 0, 2 * s, 1, 1], [14 * s, 0, 0, 1, 1, 1], [0, 0, 0, 1, 1, 2 * s], [0, 0, 14 * s, 1, 1, 1]];
    if (id === BID.cauldron) return [[0, 0, 0, 1, 4 * s, 1], [0, 0, 0, 2 * s, 1, 1], [14 * s, 0, 0, 1, 1, 1], [0, 0, 0, 1, 1, 2 * s], [0, 0, 14 * s, 1, 1, 1]];
    if (id === BID.lectern) return [[0, 0, 0, 1, 2 * s, 1], [4 * s, 2 * s, 4 * s, 12 * s, 14 * s, 12 * s]];
    if (id === BID.brewing_stand) return [[s, 0, s, 15 * s, 2 * s, 15 * s], [7 * s, 0, 7 * s, 9 * s, 14 * s, 9 * s]];
    if (id === BID.stonecutter) return [[0, 0, 0, 1, 9 * s, 1]];
    if (id === BID.grindstone) { const ns = (meta & 3) < 2; return [ns ? [2 * s, 0, 2 * s, 14 * s, 1, 14 * s] : [2 * s, 0, 2 * s, 14 * s, 1, 14 * s]]; }
    if (id === BID.bell) { const att = (meta >> 2) & 3; if (att === 0) return [(meta & 3) < 2 ? [0, 0, 4 * s, 1, 1, 12 * s] : [4 * s, 0, 0, 12 * s, 1, 1]]; return [[4 * s, 4 * s, 4 * s, 12 * s, 1, 12 * s]]; }
    return bc(v, get);
  };
})();

// ---------- vanilla block states for the new blocks ----------
(function () {
  const vs = vanillaState;
  const F = () => FACING_NAMES;
  vanillaState = function (def, v, get) {
    const id = def.id; const m = v >>> META_SHIFT;
    if (!def.jobSite && id !== BID.bell) return vs(def, v, get);
    const p = {}; let name = def.name;
    if (id === BID.composter) p.level = Math.min(8, m & 15);
    else if (id === BID.barrel) { p.facing = F()[m & 7]; p.open = (m & 8) ? 'true' : 'false'; }
    else if (def.furnaceLike) { p.facing = F()[m & 3]; p.lit = (m & 4) ? 'true' : 'false'; }
    else if (id === BID.lectern) { p.facing = F()[m & 3]; p.has_book = 'false'; p.powered = 'false'; }
    else if (id === BID.grindstone) { const face = (m >> 2) & 3; p.face = face === 0 ? 'floor' : face === 1 ? 'wall' : 'ceiling'; p.facing = F()[m & 3]; }
    else if (id === BID.bell) { const att = (m >> 2) & 3; p.attachment = ['floor', 'ceiling', 'single_wall', 'double_wall'][att]; p.facing = F()[m & 3]; p.powered = 'false'; }
    else if (id === BID.brewing_stand) { p.has_bottle_0 = p.has_bottle_1 = p.has_bottle_2 = 'false'; }
    else if (def.facingBlock) p.facing = F()[m & 3];
    return { name, props: p };
  };
  // barrel and grindstone use the dispenser-style six-way facing in the placeholder mesher; the bell keeps its body in the
  // vanilla path (BellRenderer draws it from entity/bell/bell_body.png)
  const entry = VM.entry;
  VM.entry = function (v, get) {
    const id = v & ID_MASK;
    if (id !== BID.bell) return entry.call(this, v, get);
    let e = this.byV[v]; if (e !== undefined) return e;
    const base = entry.call(this, v, get);
    if (!VP.bellTiles) return base;
    const att = ((v >>> META_SHIFT) >> 2) & 3;
    const parts = [{ off: [8, 12, 8], cubes: [{ uv: [0, 0], o: [-3, -6, -3], s: [6, 7, 6] }] }, { off: [0, 0, 0], cubes: [{ uv: [0, 13], o: [4, 4, 4], s: [8, 2, 8] }] }];
    const q = tileSplitQuads(bakeModelParts(parts, (pt) => pt), 32, 32, 'entity/bell/bell_body');
    for (const qq of q) qq.layer = VTex.layerOf(qq.tex);
    const slots = (base ? base.slots.slice() : []); slots.push({ total: 1, opts: [{ w: 1, q, faces: [null, null, null, null, null, null] }] });
    e = { slots, ao: base ? base.ao : true }; this.byV[v] = e; return e;
  };
})();

// ---------- pack: the bell body, the trading and smoker/blast furnace screens ----------
(function () {
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    const T = 'assets/minecraft/textures/';
    try {
      const png = async (p) => this.decodePNG(files.get(p));
      VP.bellTiles = false;
      if (files.has(T + 'entity/bell/bell_body.png')) { VSpecial.registerTiles('entity/bell/bell_body', await png(T + 'entity/bell/bell_body.png'), 32); VP.bellTiles = true; }
      for (const k of ['smoker', 'blast_furnace', 'villager']) { const p = T + 'gui/container/' + k + '.png'; if (files.has(p)) this.gui['c_' + k] = await png(p); }
      for (const k of ['trade_arrow', 'trade_arrow_out_of_stock', 'out_of_stock', 'discount_strikethrough', 'experience_bar_background', 'experience_bar_current', 'experience_bar_result', 'scroller', 'scroller_disabled']) {
        const p = T + 'gui/sprites/container/villager/' + k + '.png'; if (files.has(p)) this.gui['v_' + k] = await png(p);
      }
      if (typeof VillagerTex !== 'undefined') await VillagerTex.load(this, files, png);
    } catch (e) { console.warn('village pack textures', e); }
    return res;
  };
})();

// ---------- placeholder textures for the new blocks ----------
(function () {
  const pb = paintBlock;
  const wood = (name, col) => planksTex(name, col);
  const frame = (p, c) => { for (let i = 0; i < 16; i++) { p.set(i, 0, c); p.set(0, i, c); p.set(15, i, c); p.set(i, 15, c); } return p; };
  paintBlock = function (name) {
    const P = (h) => PAL(h);
    switch (name) {
      case 'composter_side': case 'composter_bottom': case 'composter_top': { const p = wood(name, '#8a6a3a'); return name === 'composter_top' ? frame(p, P('#5a4020')) : p; }
      case 'composter_compost': return noisy(name, '#5a4020', 30, 8, '#7ab040');
      case 'composter_ready': return noisy(name, '#c8c8b8', 20, 10, '#7ab040');
      case 'barrel_side': { const p = wood(name, '#7a5a35'); for (const y of [2, 13]) for (let x = 0; x < 16; x++) p.set(x, y, P('#4a4a4a')); return p; }
      case 'barrel_top': case 'barrel_bottom': case 'barrel_top_open': { const p = frame(wood(name, '#8a6a40'), P('#4a4a4a')); if (name === 'barrel_top_open') p.rect(3, 3, 10, 10, P('#2a1a0a')); return p; }
      case 'smoker_side': case 'smoker_bottom': case 'smoker_top': return name === 'smoker_top' ? frame(noisy(name, '#5a5a5a', 14), P('#3a2a1a')) : noisy(name, '#6a6a6a', 16, 4, '#4a3a2a');
      case 'smoker_front': case 'smoker_front_on': { const p = noisy(name, '#6a6a6a', 16); p.rect(4, 8, 8, 6, name.endsWith('_on') ? P('#ff9a30') : P('#1a1a1a')); frame(p, P('#5a4020')); return p; }
      case 'blast_furnace_side': case 'blast_furnace_top': return frame(noisy(name, '#8a8a8a', 10), P('#5a5a5a'));
      case 'blast_furnace_front': case 'blast_furnace_front_on': { const p = noisy(name, '#8a8a8a', 10); p.rect(4, 7, 8, 7, name.endsWith('_on') ? P('#ffa040') : P('#1a1a1a')); for (let x = 4; x < 12; x += 2) p.set(x, 5, P('#3a3a3a')); return p; }
      case 'lectern_base': case 'lectern_sides': case 'lectern_front': case 'lectern_top': { const p = wood(name, '#b8945f'); if (name === 'lectern_top') p.rect(2, 2, 12, 12, P('#a8844a'), 6); return p; }
      case 'cartography_table_top': { const p = wood(name, '#4f3218'); p.rect(2, 2, 12, 12, P('#e8e0c8'), 6); p.rect(5, 6, 4, 3, P('#5a8a3a')); return p; }
      case 'cartography_table_side1': case 'cartography_table_side2': case 'cartography_table_side3': { const p = wood(name, '#4f3218'); p.rect(3, 3, 10, 6, P('#e8e0c8'), 6); return p; }
      case 'brewing_stand': { const p = new Px(name).clear(); for (let y = 2; y < 16; y++) p.set(7, y, P('#c8a040')), p.set(8, y, P('#a08030')); return p; }
      case 'brewing_stand_base': return noisy(name, '#6a6a6a', 14);
      case 'fletching_table_top': { const p = wood(name, '#d7c785'); p.rect(3, 6, 10, 2, P('#8a6a3a')); return p; }
      case 'fletching_table_front': case 'fletching_table_side': { const p = wood(name, '#d7c785'); p.rect(4, 4, 8, 3, P('#e8e8e8')); return p; }
      case 'loom_top': case 'loom_bottom': case 'loom_side': case 'loom_front': { const p = wood(name, '#b8945f'); if (name === 'loom_front') p.rect(3, 3, 10, 10, P('#e0e0e0'), 10); return p; }
      case 'stonecutter_top': case 'stonecutter_bottom': case 'stonecutter_side': return noisy(name, '#7f7f7f', 12);
      case 'stonecutter_saw': { const p = new Px(name).clear(); for (let x = 1; x < 15; x++) for (let y = 9; y < 16; y++) if ((y - 9) < 2 + ((x + y) % 2)) p.set(x, y, P('#c8c8c8')); return p; }
      case 'grindstone_side': case 'grindstone_round': return noisy(name, '#8a8a8a', 10);
      case 'grindstone_pivot': return noisy(name, '#5a4020', 10);
      case 'smithing_table_top': { const p = noisy(name, '#3a3a3a', 10); frame(p, P('#5a5a5a')); return p; }
      case 'smithing_table_bottom': case 'smithing_table_front': case 'smithing_table_side': { const p = wood(name, '#4f3218'); p.rect(0, 0, 16, 3, P('#3a3a3a'), 8); return p; }
      case 'cauldron_top': case 'cauldron_side': case 'cauldron_bottom': case 'cauldron_inner': return metalTex(name, name === 'cauldron_inner' ? '#2a2a2a' : '#3a3a3a');
      case 'bell_top': case 'bell_side': case 'bell_bottom': case 'bell_body': return metalTex(name, '#e8b830');
    }
    return pb(name);
  };
})();
