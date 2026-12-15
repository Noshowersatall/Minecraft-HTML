// Batch 15: armor stands, spectral arrows, enchanted golden apples, sponges, powder snow, nether gold ore, weathering
// lightning rods, the trident, the carrot on a stick, the furnace minecart, icebergs.
const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 1000) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, mode: 'creative', diff: 2, seed: '4242' });
  await page.waitForTimeout(4000);
  await page.evaluate(() => {
    const g = Game.instance; g.world.rules.spawn_mobs = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); };
    const p = g.player; const d = g.dim; const x0 = Math.floor(p.x), z0 = Math.floor(p.z), y = 150;
    for (let dx = -16; dx <= 16; dx++) for (let dz = -16; dz <= 16; dz++) { d.setBlock(x0 + dx, y - 1, z0 + dz, BID.stone); for (let k = 0; k < 12; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0); }
    p.flying = true; p.x = x0 + 0.5; p.y = y + 5; p.z = z0 + 0.5;
    window.BASE = [x0, y, z0]; window.HIT = (x, y, z, face) => ({ x, y, z, v: d.getBlock(x, y, z), face, t: 1 });
    window.SOUNDS = []; const sa = g.sound.at.bind(g.sound); g.sound.at = function (n) { SOUNDS.push(n); return sa.apply(null, arguments); }; const sp = g.sound.play.bind(g.sound); g.sound.play = function (n) { SOUNDS.push(n); return sp.apply(null, arguments); };
    window.GRID = (rows) => { const g9 = Array(9).fill(null); rows.forEach((r, i) => r.forEach((v, j) => g9[i * 3 + j] = v)); const m = matchRecipe(g9, 3); return m ? m.out + 'x' + m.n : null; };
    window.MOB = (type, x, y, z) => { const m = new Mob(g, 0, x, y, z, type); g.addEntity(m); return m; };
  });
  // ---- sponges ----
  let r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const out = {};
    const X = x0 - 10, Z = z0 - 10;
    for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) d.setBlock(X + dx, y, Z + dz, mkb(BID.water, 0));
    T(2); d.setBlock(X, y + 1, Z, BID.sponge); T(1); // above the pool: a diamond of radius 5 (61 blocks)
    let left = 0; for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) if ((d.getBlock(X + dx, y, Z + dz) & ID_MASK) === BID.water) left++;
    out.above = 17 * 17 - left;
    for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) d.setBlock(X + dx, y, Z + dz, mkb(BID.water, 0)); d.setBlock(X, y + 1, Z, 0);
    T(2); d.setBlock(X, y, Z, BID.sponge); T(1); left = 0; for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) if ((d.getBlock(X + dx, y, Z + dz) & ID_MASK) === BID.water) left++;
    out.sponge = BLOCKS[d.getBlock(X, y, Z) & ID_MASK].name; out.removed = 17 * 17 - 1 - left; out.snd = SOUNDS.includes('block.sponge.absorb');
    out.smelt = SMELT.wet_sponge && SMELT.wet_sponge[0];
    for (let dx = -11; dx <= 11; dx++) for (let dz = -11; dz <= 11; dz++) { d.setBlock(X + dx, y, Z + dz, 0); d.setBlock(X + dx, y + 1, Z + dz, 0); }
    out.wb = (Game.instance.dim.getBlock(BASE[0], BASE[1], BASE[2]) & ID_MASK) === BID.water; return out;
  });
  check('sponge soaks up 64 water blocks and turns wet', r.sponge === 'wet_sponge' && r.removed === 64 && r.above === 61 && r.snd && r.smelt === 'sponge', r);
  // ---- powder snow ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    const X = x0 + 8, Z = z0 - 8;
    for (let k = 0; k < 3; k++) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) d.setBlock(X + dx, y + k, Z + dz, BID.powder_snow);
    p.gamemode = 'survival'; p.flying = false; p.creative = false; p.armor = [null, null, null, null]; p.health = 20; p.effects = {}; p.frozen = 0;
    p.x = X + 0.5; p.y = y + 3.05; p.z = Z + 0.5; p.vx = p.vy = p.vz = 0; p.fallDistance = 0;
    T(40); out.sunk = +(y + 3 - p.y).toFixed(2); out.inPowder = !!p.inPowder;
    T(150); out.frozen = p.frozen; T(81); out.hp = p.health;
    // leather boots: stand on top
    p.armor[3] = makeStack('leather_boots', 1); p.x = X + 0.5; p.y = y + 3.05; p.z = Z + 0.5; p.vy = 0; p.fallDistance = 0; T(30);
    out.onTop = +(p.y - (y + 3)).toFixed(2); out.frozenAfter = p.frozen;
    // the bucket
    p.armor[3] = null; p.y = y + 6; p.flying = true; p.inv[0] = makeStack('bucket', 1); p.selected = 0;
    g.useItem(p.inv[0], HIT(X, y + 2, Z, 5), 'main'); out.bucket = p.inv[0] && p.inv[0].id; out.gone = d.getBlock(X, y + 2, Z) & ID_MASK;
    g.useItem(p.inv[0], HIT(X + 3, y - 1, Z, 5), 'main'); out.placed = BLOCKS[d.getBlock(X + 3, y, Z) & ID_MASK].name; out.back = p.inv[0] && p.inv[0].id;
    out.sounds = ['item.bucket.fill_powder_snow', 'item.bucket.empty_powder_snow'].every(s => SOUNDS.includes(s));
    out.drops = getBlockDrops(BID.powder_snow, null, false).length;
    p.gamemode = 'creative'; p.creative = true; p.health = 20; p.frozen = 0;
    out.wb = (Game.instance.dim.getBlock(BASE[0], BASE[1], BASE[2]) & ID_MASK) === BID.water; return out;
  });
  check('powder snow: sink in, freeze after 140 ticks, take damage', r.sunk > 1 && r.inPowder && r.frozen === 140 && r.hp < 20, r);
  check('powder snow: leather boots walk on top and stop freezing', Math.abs(r.onTop) < 0.05 && r.frozenAfter < 140, r);
  check('powder snow bucket picks up and places', r.bucket === 'powder_snow_bucket' && r.gone === 0 && r.placed === 'powder_snow' && r.back === 'bucket' && r.sounds && r.drops === 0, r);
  // ---- enchanted golden apple, spectral arrows ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    const f = ITEMS.enchanted_golden_apple.food; out.food = [f.hunger, f.sat, f.effects.map(e => e.id + ':' + e.amp + ':' + e.dur).join()];
    out.loot = ['simple_dungeon', 'abandoned_mineshaft', 'desert_pyramid', 'ruined_portal'].map(t => LOOT_TABLES[t].some(P => P.entries.some(e => e[0] === 'enchanted_golden_apple')));
    out.recipe = GRID([[null, 'glowstone_dust', null], ['glowstone_dust', 'arrow', 'glowstone_dust'], [null, 'glowstone_dust', null]]);
    const m = MOB('pig', x0 + 0.5, y, z0 + 6.5); m.noAI = true;
    const a = new Arrow(g, 0, x0 + 0.5, y + 0.5, z0 + 3, 0, 0, 1.5, p, 2); a.spectral = true; a.pickup = true; g.addEntity(a); T(4);
    out.glow = m.effects && m.effects.glowing && m.effects.glowing.dur;
    p.gamemode = 'survival'; p.creative = false; p.inv[0] = makeStack('bow', 1); p.inv[1] = makeStack('spectral_arrow', 3); p.selected = 0;
    out.canDraw = g.useItem(p.inv[0], null, 'main'); g.drawing = { hand: 'main', t: 25 }; const n0 = g.entities.length; g.releaseUse();
    const sh = g.entities.slice(n0).find(e => e.type === 'arrow'); out.shot = !!(sh && sh.spectral); out.left = p.inv[1] && p.inv[1].count;
    p.gamemode = 'creative'; p.creative = true;
    window.GLOWPIG = m; m.x = x0 + 0.5; m.z = z0 - 3.5;
    out.wb = (Game.instance.dim.getBlock(BASE[0], BASE[1], BASE[2]) & ID_MASK) === BID.water; return out;
  });
  check('enchanted golden apple: food, effects, chest loot', r.food[0] === 4 && r.food[1] === 9.6 && r.food[2] === 'regeneration:1:400,absorption:3:2400,resistance:0:6000,fire_resistance:0:6000' && r.loot.every(Boolean), r);
  check('spectral arrows: recipe, Glowing 200 ticks, shot from a bow', r.recipe === 'spectral_arrowx2' && r.glow >= 190 && r.canDraw && r.shot && r.left === 2, r);
  // ---- trident ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    out.compat = [compatible('riptide', 'loyalty'), compatible('riptide', 'channeling'), compatible('loyalty', 'channeling'), compatible('impaling', 'loyalty')];
    out.fits = itemFits('trident', 'trident') && enchantability('trident') === 1;
    p.gamemode = 'survival'; p.creative = false; p.flying = false; p.x = x0 + 0.5; p.y = y; p.z = z0 + 0.5; p.yaw = Math.PI; p.pitch = 0; p.vx = p.vy = p.vz = 0;
    const z = MOB('zombie', x0 + 0.5, y, z0 + 6.5); z.noAI = true; z.health = 20;
    p.inv[0] = makeStack('trident', 1); p.selected = 0;
    out.use = g.useItem(p.inv[0], null, 'main'); g.mouse.r = true; for (let i = 0; i < 12; i++) g.tickUse(); g.mouse.r = false; const n0 = g.entities.length; g.tickUse();
    const t = g.entities.slice(n0).find(e => e.type === 'trident'); out.thrown = !!t; out.handEmpty = p.inv[0] === null; out.speed = t && +Math.hypot(t.vx, t.vy, t.vz).toFixed(2);
    T(6); out.zhp = z.health; out.dealt = t && t.dealt;
    T(40); out.stuck = t && t.stuck; p.x = t.x; p.z = t.z; p.y = Math.floor(t.y); T(3); out.picked = p.inv.some(s => s && s.id === 'trident'); out.wear = (p.inv.find(s => s && s.id === 'trident') || {}).damage;
    // Loyalty: comes back
    const s2 = makeStack('trident', 1); s2.ench = { loyalty: 3 }; p.inv.fill(null); p.inv[0] = s2; p.x = x0 + 0.5; p.y = y; p.z = z0 + 0.5; p.pitch = -0.3; p.yaw = Math.PI; for (const e of g.entities) if (e.type === 'trident') e.removed = true; z.removed = true; out.weather = JSON.stringify(g.world.weather);
    g.useItem(p.inv[0], null, 'main'); g.mouse.r = true; for (let i = 0; i < 12; i++) g.tickUse(); g.mouse.r = false; const n1 = g.entities.length; g.tickUse(); out.loyThrown = g.entities.slice(n1).some(e => e.type === 'trident') && !p.inv.some(s => s && s.id === 'trident');
    const lt = g.entities.slice(n1).find(e => e.type === 'trident'); const TR = []; let back = -1; for (let i = 0; i < 300; i++) { T(1); if (i < 4) TR.push([lt.x, lt.y, lt.z, lt.stuck, lt.dealt, lt.returning, lt.removed, p.x, p.y, p.z, p.inWater].map(v => typeof v === 'number' ? +v.toFixed(2) : v).join()); if (p.inv.some(s => s && s.id === 'trident')) { back = i; break; } } out.loyal = back; out.TR = TR;
    // Riptide only in water or rain, launches the player
    const s3 = makeStack('trident', 1); s3.ench = { riptide: 3 }; p.inv[0] = s3; p.inv[1] = null; out.dry = g.useItem(p.inv[0], null, 'main'); out.dryInfo = [BLOCKS[g.dim.getBlock(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) & ID_MASK].name, Math.floor(p.x) - x0, Math.floor(p.y) - y, Math.floor(p.z) - z0, p.inWater, BlockLogic.rainingAt(p.dimObj, Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))]; g.tridentUse = null;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let k = 0; k < 2; k++) d.setBlock(x0 + dx - 10, y + k, z0 + dz + 10, mkb(BID.water, 0));
    p.x = x0 - 9.5; p.y = y; p.z = z0 + 10.5; p.vx = p.vy = p.vz = 0; p.pitch = 1.2; T(2);
    out.wet = g.useItem(p.inv[0], null, 'main'); g.mouse.r = true; for (let i = 0; i < 12; i++) g.tickUse(); g.mouse.r = false; g.tickUse(); out.vy = +p.vy.toFixed(2); out.rip = SOUNDS.includes('item.trident.riptide_3');
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let k = 0; k < 2; k++) d.setBlock(x0 + dx - 10, y + k, z0 + dz + 10, 0);
    p.riptide = 0; p.gamemode = 'creative'; p.creative = true; p.flying = true; z.removed = true;
    out.drowned = (() => { const m = new Mob(g, 0, x0, y, z0, 'drowned'); m.heldId = 'trident'; const s = m.serialize(); return s.x2 && s.x2.tri; })();
    out.wb = (Game.instance.dim.getBlock(BASE[0], BASE[1], BASE[2]) & ID_MASK) === BID.water; return out;
  });
  check('trident enchantments: riptide excludes loyalty and channeling', JSON.stringify(r.compat) === '[false,false,true,true]' && r.fits, r);
  check('trident: thrown after 10 ticks, 8 damage, picked back up', r.use && r.thrown && r.handEmpty && r.speed >= 2.3 && r.zhp < 13 && r.picked && r.wear === 1, r);
  check('trident: loyalty returns it, riptide launches in water only', r.loyThrown && r.loyal > 5 && r.dry === false && r.wet && r.vy > 1 && r.rip && r.drowned === 1, r);
  // ---- pigs and the carrot on a stick ----
  r = await page.evaluate(() => {
    const g = Game.instance; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    const pig = MOB('pig', x0 + 0.5, y, z0 - 8.5); p.flying = false; p.gamemode = 'survival'; p.creative = false; p.x = x0 + 0.5; p.y = y; p.z = z0 - 6.5;
    p.inv[0] = makeStack('saddle', 1); p.selected = 0; out.saddle = g.interactEntity(pig, p.inv[0]) && pig.saddled; out.used = p.inv[0] === null;
    out.mount = g.interactEntity(pig, null) && p.vehicle === pig;
    p.inv[0] = makeStack('carrot_on_a_stick', 1); p.yaw = 0; const z1 = pig.z; T(20); out.moved = +(z1 - pig.z).toFixed(2);
    out.boost = g.useItem(p.inv[0], null, 'main'); out.dmg = p.inv[0] && p.inv[0].damage; out.again = g.useItem(p.inv[0], null, 'main');
    const z2 = pig.z; T(20); out.boosted = +(z2 - pig.z).toFixed(2);
    p.inv[0].damage = 20; pig.boost = 0; g.useItem(p.inv[0], null, 'main'); out.rod = p.inv[0] && p.inv[0].id;
    p.dismount && p.dismount(); const s = pig.serialize(); out.saved = s.x2 && s.x2.sa;
    out.recipe = GRID([['fishing_rod', null], [null, 'carrot']]);
    pig.die(p, 'player'); out.dropSaddle = g.entities.some(e => e.type === 'item' && e.stack.id === 'saddle');
    p.gamemode = 'creative'; p.creative = true; p.flying = true;
    out.wb = (Game.instance.dim.getBlock(BASE[0], BASE[1], BASE[2]) & ID_MASK) === BID.water; return out;
  });
  check('pigs: saddle, ride, steer with a carrot on a stick, boost', r.saddle && r.used && r.mount && r.moved > 1.5 && r.boost && r.dmg === 7 && r.again === false && r.boosted > r.moved, r);
  check('carrot on a stick wears into a fishing rod; saddle saved and dropped', r.rod === 'fishing_rod' && r.saved === 1 && r.recipe === 'carrot_on_a_stickx1' && r.dropSaddle, r);
  // ---- furnace minecart ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    for (let i = 0; i < 26; i++) d.setBlock(x0 - 13 + i, y, z0 + 14, BID.rail);
    T(2); p.inv[0] = makeStack('furnace_minecart', 1); p.selected = 0; p.gamemode = 'survival'; p.creative = false;
    g.useItem(p.inv[0], HIT(x0 - 12, y, z0 + 14, 5), 'main');
    const c = g.entities.find(e => e.type === 'minecart' && e.kind === 'furnace'); out.cart = !!c;
    p.x = x0 - 14; p.y = y; p.z = z0 + 14.5; p.inv[0] = makeStack('coal', 2);
    g.interactEntity(c, p.inv[0]); out.fuel = c.fuel; out.coal = p.inv[0] && p.inv[0].count;
    const x1 = c.x; T(40); out.went = +(c.x - x1).toFixed(2); out.speed = +Math.hypot(c.vx, c.vz).toFixed(3);
    const s = g.serializeEntity(c); out.saved = s.k + ':' + s.fl;
    out.recipe = GRID([['furnace', 'minecart']]);
    c.removed = true; p.gamemode = 'creative'; p.creative = true;
    out.wb = (Game.instance.dim.getBlock(BASE[0], BASE[1], BASE[2]) & ID_MASK) === BID.water; return out;
  });
  check('furnace minecart: coal gives 3600 ticks and pushes it along', r.cart && r.fuel === 3600 && r.coal === 1 && r.went > 5 && r.speed <= 0.2 && r.saved === 'furnace:3560' && r.recipe === 'furnace_minecartx1', r);
  // ---- armor stands ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player; const out = {};
    p.gamemode = 'survival'; p.creative = false; p.flying = false; p.x = x0 + 4.5; p.y = y; p.z = z0 + 0.5; p.yaw = Math.PI / 2; p.pitch = 0.3;
    p.inv[0] = makeStack('armor_stand', 2); p.selected = 0;
    out.place = g.useItem(p.inv[0], HIT(x0 + 1, y - 1, z0, 4 === 4 ? 5 : 5), 'main');
    const st = g.entities.find(e => e.isMob && e.mobType === 'armor_stand'); out.st = !!st; out.left = p.inv[0].count;
    out.yaw = st && +((st.yaw % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)).toFixed(2);
    p.inv[0] = makeStack('iron_helmet', 1); out.eq = g.interactEntity(st, p.inv[0]) && st.armor[0] && st.armor[0].id; out.handAfter = p.inv[0];
    p.inv[1] = makeStack('diamond_chestplate', 1); p.selected = 1; g.interactEntity(st, p.inv[1]); out.chest = st.armor[1] && st.armor[1].id;
    out.save = JSON.stringify(st.serialize().x2.ar.map(s => s && s.id));
    out.recipe = GRID([['stick', 'stick', 'stick'], [null, 'stick', null], ['stick', 'smooth_stone_slab', 'stick']]);
    window.STAND = st; p.gamemode = 'creative'; p.creative = true; p.flying = true;
    out.wb = (Game.instance.dim.getBlock(BASE[0], BASE[1], BASE[2]) & ID_MASK) === BID.water; return out;
  });
  check('armor stands: placed facing you, armour put on and saved', r.place && r.st && r.left === 1 && r.eq === 'iron_helmet' && r.handAfter === null && r.chest === 'diamond_chestplate' && r.save === '["iron_helmet","diamond_chestplate",null,null]' && r.recipe === 'armor_standx1', r);
  // ---- nether gold ore, icebergs, powder snow patches, lightning rods ----
  r = await page.evaluate(() => {
    const g = Game.instance; const out = {}; const wg = makeWorldGen(g.world.genKey);
    let gold = 0; for (let cx = 0; cx < 4; cx++) for (let cz = 0; cz < 4; cz++) { const c = wg.generate(1, cx, cz); for (const s of c.sections) if (s) for (let i = 0; i < 4096; i++) if ((s[i] & ID_MASK) === BID.nether_gold_ore) gold++; }
    out.gold = gold; out.goldDrops = getBlockDrops(BID.nether_gold_ore, makeStack('wooden_pickaxe', 1), false).map(s => s.id + 'x' + s.count).join();
    // look for frozen oceans and snowy slopes
    const find = (re, max) => { const hits = []; for (let r = 0; r < 120 && hits.length < max; r++) for (let k = 0; k < 8 * (r + 1) && hits.length < max; k++) { const a = k / (8 * (r + 1)) * Math.PI * 2; const x = Math.round(Math.cos(a) * r * 160), z = Math.round(Math.sin(a) * r * 160); if (re.test(wg.biomeAt2(x, z).name)) hits.push([x >> 4, z >> 4]); } return hits; };
    let ice = 0, blue = 0, chunks = 0;
    for (const [cx, cz] of find(/^(deep_)?frozen_ocean$/, 6)) for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) { chunks++; const c = wg.generate(0, cx + dx, cz + dz); c.sections.forEach((s, si) => { if (!s) return; const y0 = WORLD_MIN_Y + si * 16; for (let i = 0; i < 4096; i++) { const id = s[i] & ID_MASK; const yy = y0 + (i >> 8); if (id === BID.packed_ice && yy >= SEA_LEVEL) ice++; if (id === BID.blue_ice) blue++; } }); }
    out.ice = ice; out.blue = blue; out.chunks = chunks;
    let ps = 0; for (const [cx, cz] of find(/^(snowy_slopes|grove)$/, 4)) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const c = wg.generate(0, cx + dx, cz + dz); for (const s of c.sections) if (s) for (let i = 0; i < 4096; i++) if ((s[i] & ID_MASK) === BID.powder_snow) ps++; }
    out.powder = ps;
    out.rods = ['exposed_lightning_rod', 'weathered_lightning_rod', 'oxidized_lightning_rod'].every(n => BID[n] !== undefined && BLOCKS[BID[n]].rod && B_RANDOM[BID[n]] !== undefined) && B_RANDOM[BID.lightning_rod] === 1 && B_RANDOM[BID.oxidized_lightning_rod] !== 1;
    out.rodState = JSON.stringify(vanillaState(BLOCKS[BID.weathered_lightning_rod], mkb(BID.weathered_lightning_rod, 5 | 8)));
    out.wb = (Game.instance.dim.getBlock(BASE[0], BASE[1], BASE[2]) & ID_MASK) === BID.water; return out;
  });
  check('nether gold ore generates and drops 2-6 nuggets', r.gold > 50 && /^gold_nuggetx[2-6]$/.test(r.goldDrops), r);
  check('icebergs of packed ice (and blue ice) in frozen oceans', r.ice > 30, r);
  check('powder snow patches on snowy slopes and groves', r.powder > 0, r);
  check('lightning rods weather through three stages', r.rods && /weathered_lightning_rod.*"powered":true/.test(r.rodState), r);
  // ---- pictures: glowing pig behind a wall, armor stand, trident, rods, sponge, powder snow ----
  await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const p = g.player;
    for (let k = 0; k < 3; k++) for (let dx = -1; dx <= 1; dx++) d.setBlock(x0 + dx, y + k, z0 - 2, BID.stone);
    const pig2 = MOB('pig', x0 + 2.5, y, z0 - 3.5); pig2.noAI = true; MobFx.add(pig2, 'glowing', 2000, 0); MobFx.add(GLOWPIG, 'glowing', 2000, 0); GLOWPIG.noAI = true;
    d.setBlock(x0 - 3, y, z0 - 3, BID.sponge); d.setBlock(x0 - 4, y, z0 - 3, BID.wet_sponge); d.setBlock(x0 - 5, y, z0 - 3, BID.powder_snow); d.setBlock(x0 - 6, y, z0 - 3, BID.nether_gold_ore);
    ['lightning_rod', 'exposed_lightning_rod', 'weathered_lightning_rod', 'oxidized_lightning_rod'].forEach((n, i) => d.setBlock(x0 - 3 - i, y + 1, z0 - 3, mkb(BID[n], 5)));
    STAND.x = x0 + 3.5; STAND.z = z0 + 0.5; STAND.y = y; STAND.yaw = STAND.bodyYaw = STAND.pyaw = 0;
    const t = new Trident(g, 0, x0 - 1.5, y + 0.6, z0 + 0.5, 0, 0, 0, null, makeStack('trident', 1)); t.stuck = true; t.yaw = 0.5; t.pitch = -0.8; g.addEntity(t);
    p.flying = true; p.x = x0 + 0.5; p.y = y + 1.2; p.z = z0 + 4.5; p.yaw = 0; p.pitch = 0.15; UI.close();
  });
  await page.waitForTimeout(3000); await page.evaluate(() => UI.close());
  await H.shot(page, 'b15_scene');
  check('no page errors', errs.length === 0, errs.slice(0, 3));
  console.log(`${R.filter(x => x).length}/${R.length} passed`);
  await ctx.close(); process.exit(0);
})();
