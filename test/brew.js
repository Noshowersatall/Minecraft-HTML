const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 400) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, flat: true, mode: 'survival', diff: 2 });
  await page.evaluate(() => {
    const g = Game.instance; g.world.rules.spawn_mobs = false; for (const e of g.entities) if (e.isMob) e.removed = true;
    window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); };
    window.spawn = (t, dx, dz) => { const p = g.player; const x = p.x + dx, z = p.z + dz; const m = new Mob(g, p.dim, x, g.dim.heightAt(Math.floor(x), Math.floor(z)) + 1, z, t); m.persistent = true; g.addEntity(m); return m; };
    window.give = (id, n = 1, extra) => { const p = g.player; p.inv[p.selected] = makeStack(id, n, extra); return p.inv[p.selected]; };
  });
  // --- brewing stand: water -> awkward -> swiftness -> long, with blaze powder fuel ---
  let r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const dim = g.dim; const x = Math.floor(p.x) + 2, y = Math.floor(p.y), z = Math.floor(p.z);
    dim.setBlock(x, y, z, mkb(BID.brewing_stand, 0));
    const be = BrewingStands.get(dim, x, y, z);
    be.items[0] = Potion.stack('potion', 'water'); be.items[1] = Potion.stack('potion', 'water'); be.items[2] = Potion.stack('splash_potion', 'water');
    be.items[4] = makeStack('blaze_powder', 2); be.items[3] = makeStack('nether_wart', 1);
    T(5); const fuel = be.fuel, bt = be.brewTime, meta = dim.getBlock(x, y, z) >>> META_SHIFT;
    T(400); const after = be.items.slice(0, 3).map(s => s && s.id + ':' + s.potion);
    be.items[3] = makeStack('sugar', 1); T(402); const sw = be.items.slice(0, 3).map(s => s && s.potion);
    be.items[3] = makeStack('redstone', 1); T(402); const lng = be.items[0].potion;
    be.items[3] = makeStack('gunpowder', 1); T(402); const spl = be.items[0].id;
    be.items[3] = makeStack('dragon_breath', 1); T(402); const lin = [be.items[0].id, be.items[3] && be.items[3].id];
    return { fuel, bt, meta, after, sw, lng, spl, lin, fuelLeft: be.fuel, powder: be.items[4] && be.items[4].count };
  });
  check('brewing stand brews water->awkward->swiftness->long, splash and lingering', r.after[0] === 'potion:awkward' && r.sw[0] === 'swiftness' && r.lng === 'long_swiftness' && r.spl === 'splash_potion' && r.lin[0] === 'lingering_potion' && r.lin[1] === 'glass_bottle' && r.meta === 7 && r.fuel === 19, r);
  // --- the screen opens and renders ---
  r = await page.evaluate(() => { const g = Game.instance; const p = g.player; const x = Math.floor(p.x) + 2, y = Math.floor(p.y), z = Math.floor(p.z); g.interactBlock({ x, y, z, v: g.dim.getBlock(x, y, z), face: 1 }); const scr = UI.screen; const slots = document.querySelectorAll('.vslot').length; return { scr, slots, vanilla: !!(UI.brewEls) }; });
  check('brewing screen opens with the vanilla layout', r.scr === 'brewing' && r.slots >= 41 && r.vanilla, r);
  await page.evaluate(() => { const be = UI.data.be; be.items[3] = makeStack('glowstone_dust', 1); be.items[0] = Potion.stack('potion', 'swiftness'); T(100); });
  await H.shot(page, 'brew_screen');
  await page.evaluate(() => UI.close());
  // --- drinking ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; give('potion', 1, { potion: 'swiftness' }); g.mouse.r = true; g.useItem(p.heldStack(), null, 'main');
    for (let i = 0; i < 40; i++) g.tickUse(); g.mouse.r = false;
    return { speed: p.effects.speed, held: p.heldStack() && p.heldStack().id };
  });
  check('drinking a potion gives the effect and the bottle back', r.speed && r.speed.dur > 3500 && r.held === 'glass_bottle', r);
  // --- splash potion of harming on a cow, healing on a zombie hurts it ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const c = spawn('cow', 0, 3); c.noAI = true; const zz = spawn('zombie', 0.5, 3); zz.noAI = true;
    const t = new Thrown(g, p.dim, c.x, c.y + 1, c.z, 'potion_throw', p); t.potion = 'strong_healing'; t.impact(c);
    const t2 = new Thrown(g, p.dim, c.x, c.y + 1, c.z, 'potion_throw', p); t2.potion = 'poison'; t2.impact(c);
    T(60); return { cow: c.health, cowfx: c.effects && Object.keys(c.effects), zombie: zz.health, zfx: zz.effects && Object.keys(zz.effects) };
  });
  check('splash potions affect mobs (healing harms undead, poison skips undead)', r.zombie < 20 && r.cow < 10 && r.cowfx.includes('poison') && !(r.zfx || []).includes('poison'), r);
  // --- lingering cloud ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const c = spawn('pig', 6, 0); c.noAI = true;
    const t = new Thrown(g, p.dim, c.x, c.y + 0.2, c.z, 'potion_throw', p); t.potion = 'slowness'; t.lingering = true; t.impact(null);
    const cl = g.entities.find(e => e.type === 'potion_cloud'); T(40); return { cloud: !!cl, r: cl && cl.radius, fx: c.effects && c.effects.slowness };
  });
  check('lingering potion leaves a cloud that applies a quarter duration', r.cloud && r.fx && r.fx.dur <= 450 && r.fx.dur > 300, r);
  // --- tipped arrows: crafting and shooting ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const grid = []; for (let i = 0; i < 9; i++) grid.push(i === 4 ? Potion.stack('lingering_potion', 'poison') : makeStack('arrow', 1));
    const out = SpecialRecipes.match(grid);
    p.inv.fill(null); p.inv[0] = makeStack('bow', 1); p.inv[5] = Potion.stack('tipped_arrow', 'poison', 3); p.selected = 0;
    const s = spawn('sheep', 0, 0); s.noAI = true; s.health = 100; s.x = p.x; s.z = p.z - 4; s.y = p.y;
    p.yaw = 0; p.pitch = 0; g.mouse.r = true; g.useItem(p.heldStack(), null, 'main'); const drawing = !!g.drawing; g.drawing.t = 30; g.mouse.r = false; g.releaseUse();
    T(30); return { out: out && [out.id, out.count, out.potion], drawing, left: p.inv[5] && p.inv[5].count, fx: s.effects && s.effects.poison, hp: s.health };
  });
  check('tipped arrows craft from a lingering potion and poison what they hit', r.out && r.out[0] === 'tipped_arrow' && r.out[1] === 8 && r.drawing && r.left === 2 && r.fx && r.fx.dur <= 113, r);
  // --- cauldrons ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const dim = g.dim; const x = Math.floor(p.x) - 2, y = Math.floor(p.y), z = Math.floor(p.z);
    dim.setBlock(x, y, z, mkb(BID.cauldron, 0)); const hit = () => ({ x, y, z, v: dim.getBlock(x, y, z), face: 1 });
    p.inv[p.selected] = makeStack('water_bucket', 1); g.interactBlock(hit()); const a = [BLOCKS[dim.getBlock(x, y, z) & ID_MASK].name, Cauldrons.level(dim.getBlock(x, y, z)), p.heldStack().id];
    p.inv[p.selected] = makeStack('glass_bottle', 2); g.interactBlock(hit()); const b = [Cauldrons.level(dim.getBlock(x, y, z)), p.inv.some(s => s && s.id === 'potion' && s.potion === 'water')];
    p.inv[p.selected] = makeStack('red_shulker_box', 1); g.interactBlock(hit()); const c = [p.heldStack().id, Cauldrons.level(dim.getBlock(x, y, z))];
    p.inv[p.selected] = makeStack('glass_bottle', 1); g.interactBlock(hit()); const d = BLOCKS[dim.getBlock(x, y, z) & ID_MASK].name;
    p.inv[p.selected] = makeStack('lava_bucket', 1); g.interactBlock(hit()); const e = BLOCKS[dim.getBlock(x, y, z) & ID_MASK].name;
    const st = vanillaState(BLOCKS[BID.water_cauldron], mkb(BID.water_cauldron, 2));
    return { a, b, c, d, e, st };
  });
  check('cauldrons fill from buckets, give water bottles, wash shulker boxes and hold lava', r.a[0] === 'water_cauldron' && r.a[1] === 3 && r.a[2] === 'bucket' && r.b[0] === 2 && r.b[1] && r.c[0] === 'shulker_box' && r.c[1] === 1 && r.d === 'cauldron' && r.e === 'lava_cauldron' && r.st.props.level === '2', r);
  // --- the new effects ---
  r = await page.evaluate(() => {
    const g = Game.instance; const s = spawn('cow', 3, -3); s.noAI = true; MobFx.add(s, 'oozing', 600, 0); MobFx.add(s, 'weaving', 600, 0);
    s.hurt(100, g.player, 'generic'); const slimes = g.entities.filter(e => e.mobType === 'slime' && !e.dead).length;
    let webs = 0; const dim = g.dim; for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) if ((dim.getBlock(Math.floor(s.x) + x, Math.floor(s.y) + y, Math.floor(s.z) + z) & ID_MASK) === BID.cobweb) webs++;
    return { slimes, webs };
  });
  check('oozing and weaving act on death', r.slimes === 2 && r.webs >= 1, r);
  // --- names, tooltips and the creative tab ---
  r = await page.evaluate(() => ({ n1: itemName('potion', Potion.stack('potion', 'strong_swiftness')), n2: itemName('lingering_potion', Potion.stack('lingering_potion', 'water')), n3: itemName('tipped_arrow', Potion.stack('tipped_arrow', 'poison')), tip: itemTooltipLines(Potion.stack('potion', 'strong_swiftness')).map(l => l.text), food: creativeItems('food').filter(id => id.startsWith('potion|')).length, combat: creativeItems('combat').filter(id => id.startsWith('tipped_arrow|')).length, icon: !!Icons.forStack(Potion.stack('potion', 'poison')) }));
  check('potion names, tooltips and creative entries', /Swiftness/.test(r.n1) && /Lingering Water/.test(r.n2) && /Poison/.test(r.n3) && r.tip.some(t => /Speed II \(1:30\)/.test(t)) && r.food >= 40 && r.combat >= 40 && r.icon, r);
  // icons for a few potions in the hotbar for a look
  await page.evaluate(() => { const g = Game.instance; const p = g.player; const L = ['healing', 'swiftness', 'poison', 'fire_resistance', 'night_vision', 'weaving']; p.inv.fill(null); L.forEach((k, i) => p.inv[i] = Potion.stack(i < 3 ? 'potion' : i < 5 ? 'splash_potion' : 'lingering_potion', k)); p.inv[6] = Potion.stack('tipped_arrow', 'poison', 8); p.inv[7] = makeStack('fermented_spider_eye', 3); p.inv[8] = makeStack('turtle_helmet', 1); p.selected = 1; });
  await H.shot(page, 'brew_hotbar');
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
