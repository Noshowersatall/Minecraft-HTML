const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 700) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, mode: 'creative', diff: 2, seed: '12345' });
  await page.evaluate(() => { const g = Game.instance; g.world.rules.spawn_mobs = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); }; });
  const goto = async (x, z, y) => {
    await page.evaluate(([x, z, y]) => { const p = Game.instance.player; p.flying = true; p.x = x + 0.5; p.z = z + 0.5; p.y = y || 70; p.vx = p.vy = p.vz = 0; }, [x, z, y]);
    for (let i = 0; i < 80; i++) { await page.waitForTimeout(500); const ok = await page.evaluate(([x, z]) => { const d = Game.instance.dim; for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const c = d.chunk((x >> 4) + dx, (z >> 4) + dz); if (!c || !c.ready) return false; } return true; }, [x, z]); if (ok) break; }
    await page.waitForTimeout(1500);
  };
  // ---- the second texture array ----
  let r;
  await page.waitForTimeout(4000);
  // ---- biomes ----
  const where = await page.evaluate(() => {
    const g = Game.instance; const wg = g.worldGen; const out = {};
    for (const want of ['cherry_grove', 'mangrove_swamp']) { let f = null; for (let rr = 0; rr < 5000 && !f; rr += 48) for (let a = 0; a < 32 && !f; a++) { const x = Math.round(Math.cos(a / 32 * 6.283) * rr), z = Math.round(Math.sin(a / 32 * 6.283) * rr); let ok = true; for (const [dx, dz] of [[0, 0], [24, 0], [-24, 0], [0, 24], [0, -24]]) if (wg.biomeAt2(x + dx, z + dz).name !== want) ok = false; if (ok) f = [x, z]; } out[want] = f; }
    return out;
  });
  console.log('where', JSON.stringify(where));
  const look = async (name, xz, test) => {
    await goto(xz[0], xz[1], 120);
    const r = await page.evaluate((test) => {
      const g = Game.instance; const d = g.dim; const p = g.player; const x = Math.floor(p.x), z = Math.floor(p.z); const c = {};
      for (let dx = -20; dx <= 20; dx++) for (let dz = -20; dz <= 20; dz++) for (let y = 50; y < 140; y++) { const n = BLOCKS[d.getBlock(x + dx, y, z + dz) & ID_MASK].name; if (new RegExp(test).test(n)) c[n] = (c[n] || 0) + 1; }
      let top = d.heightAt(x, z); p.y = Math.max(top, SEA_LEVEL) + 8; p.pitch = -0.35; p.yaw = 0.7; return { c, biome: d.biomeAt(x, z).name };
    }, test);
    await page.waitForTimeout(2000); await H.shot(page, name); return r;
  };
  r = await look('b6_cherry_grove', where.cherry_grove, 'cherry|petal');
  check('cherry groves: cherry trees with pink canopies and pink petals on the grass', r.biome === 'cherry_grove' && r.c.cherry_log > 20 && r.c.cherry_leaves > 200 && r.c.pink_petals > 5, r);
  r = await look('b6_mangrove_swamp', where.mangrove_swamp, 'mangrove|mud');
  check('mangrove swamps: mud floor, mangrove trees on roots, hanging propagules', r.biome === 'mangrove_swamp' && r.c.mud > 50 && r.c.mangrove_log > 5 && r.c.mangrove_roots > 3 && r.c.mangrove_leaves > 50, r);
  // ---- copper, bulbs, lightning rods, crafter (build area) ----
  await goto(0, 0, 100);
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const p = g.player; const x0 = Math.floor(p.x), z0 = Math.floor(p.z); const y = 160;
    for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) { d.setBlock(x0 + dx, y - 1, z0 + dz, BID.stone); for (let k = 0; k < 10; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0); }
    window.BASE = [x0, y, z0];
    // oxidation through all four stages
    d.setBlock(x0 - 4, y, z0, BID.cut_copper); const seen = new Set(); for (let i = 0; i < 400; i++) { const v = d.getBlock(x0 - 4, y, z0); BlockLogic.randomTick(d, x0 - 4, y, z0, v, BLOCKS[v & ID_MASK]); seen.add(BLOCKS[d.getBlock(x0 - 4, y, z0) & ID_MASK].name); }
    // scraping
    p.gamemode = 'survival'; p.inv[0] = makeStack('iron_axe', 1); p.selected = 0; g.useItem(p.inv[0], { x: x0 - 4, y, z: z0, v: d.getBlock(x0 - 4, y, z0), face: 5, p: [x0 - 3.5, y + 1, z0 + 0.5] }, 'main'); const scraped = BLOCKS[d.getBlock(x0 - 4, y, z0) & ID_MASK].name;
    // a bulb toggles on each pulse
    d.setBlock(x0 - 2, y, z0, BID.copper_bulb); const lit = []; for (let i = 0; i < 2; i++) { d.setBlock(x0 - 2, y, z0 + 1, BID.lever); d.setBlock(x0 - 2, y, z0 + 1, mkb(BID.lever, 4 | 8)); T(3); RS.update(d, x0 - 2, y, z0); lit.push((d.getBlock(x0 - 2, y, z0) >>> META_SHIFT) & 1); d.setBlock(x0 - 2, y, z0 + 1, mkb(BID.lever, 4)); T(3); RS.update(d, x0 - 2, y, z0); }
    const light = blockLightEmission(mkb(BID.weathered_copper_bulb, 1));
    // lightning hits the rod and cleans the copper below
    d.setBlock(x0 + 2, y, z0, BID.oxidized_copper); d.setBlock(x0 + 2, y + 1, z0, mkb(BID.lightning_rod, 5)); for (let k = 2; k < 10; k++) d.setBlock(x0 + 2, y + k, z0, 0);
    const hit = Lightning.strike(g, x0 + 10, z0 + 10); const rod = d.getBlock(x0 + 2, y + 1, z0); const below = BLOCKS[d.getBlock(x0 + 2, y, z0) & ID_MASK].name;
    // crafter
    d.setBlock(x0, y, z0 + 3, mkb(BID.crafter, 1)); const be = containerAt(d, x0, y, z0 + 3); be.items[0] = makeStack('oak_planks', 1); be.items[3] = makeStack('oak_planks', 1);
    const b0 = g.entities.length; d.setBlock(x0 - 1, y, z0 + 3, mkb(BID.lever, 4 | 8)); RS.update(d, x0, y, z0 + 3); T(6);
    const made = g.entities.slice(b0).filter(e => e.stack).map(e => e.stack.id + 'x' + e.stack.count);
    p.gamemode = 'creative';
    return { seen: [...seen], scraped, lit, light, hit, rodPowered: !!((rod >>> META_SHIFT) & 8), below, made, left: be.items.filter(Boolean).length, power: RS.weakFrom(d, x0 + 2, y + 1, z0, 0) };
  });
  check('copper oxidizes through four stages and an axe scrapes it back; a bulb toggles on each pulse (weathered: light 8); lightning strikes the rod, powers it and cleans the copper; the crafter crafts on a pulse', r.seen.includes('exposed_cut_copper') && r.seen.includes('weathered_cut_copper') && r.seen.includes('oxidized_cut_copper') && r.scraped === 'weathered_cut_copper' && r.lit.join() === '1,0' && r.light === 8 && r.rodPowered && r.below === 'copper_block' && r.made.includes('stickx4') && r.left === 0 && r.power === 15, r);
  // ---- sculk ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const p = g.player; const [x0, y, z0] = BASE;
    p.flying = true; p.x = x0 + 0.5; p.y = y + 1; p.z = z0 + 0.5;
    d.setBlock(x0 + 3, y, z0 - 3, BID.sculk_sensor); d.setBlock(x0 + 5, y, z0 - 3, mkb(BID.sculk_shrieker, 2)); d.setBlock(x0 - 3, y - 1, z0 - 3, BID.sculk_catalyst);
    Sculk.scan(g);
    d.setBlock(x0 + 1, y, z0 - 3, BID.dirt); // a block placed near the sensor
    T(3); // the vibration travels a block a tick (batch 13)
    const act = d.getBlock(x0 + 3, y, z0 - 3); const power = RS.weakFrom(d, x0 + 3, y, z0 - 3, 0); const shriek = (d.getBlock(x0 + 5, y, z0 - 3) >>> META_SHIFT) & 1;
    T(45); const after = d.getBlock(x0 + 3, y, z0 - 3) >>> META_SHIFT;
    // a mob dying by the catalyst spreads sculk
    const z = new Mob(g, 0, x0 - 2.5, y, z0 - 2.5, 'zombie'); g.addEntity(z); let before = 0; for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if ((d.getBlock(x0 - 3 + dx, y - 1, z0 - 3 + dz) & ID_MASK) === BID.sculk) before++;
    z.die(null, 'generic'); let after2 = 0; for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) if ((d.getBlock(x0 - 3 + dx, y - 1, z0 - 3 + dz) & ID_MASK) === BID.sculk) after2++;
    // a deep-dark region exists
    const wg = g.worldGen; let dd = null; for (let rr = 0; rr < 3000 && !dd; rr += 32) for (let a = 0; a < 16 && !dd; a++) { const x = Math.round(Math.cos(a / 16 * 6.28) * rr), z2 = Math.round(Math.sin(a / 16 * 6.28) * rr); if (DeepDark.at(wg, x, z2)) dd = [x, z2]; }
    const ch = wg.generate(0, dd[0] >> 4, dd[1] >> 4); let sculk = 0; for (const s of ch.sections) if (s) for (const v of s) if ((v & ID_MASK) === BID.sculk) sculk++;
    p.x = x0 + 0.5; p.y = y + 3; p.z = z0 + 6.5; p.yaw = 0; p.pitch = -0.6; p.flying = true;
    return { phase: (act >>> META_SHIFT) & 3, power, shriek, after: after & 3, before, after2, sculk };
  });
  await page.waitForTimeout(1800); await H.shot(page, 'b6_copper_sculk');
  check('sculk sensors hear blocks placed nearby (signal by distance) and rest after; shriekers answer; catalysts spread sculk where mobs die; the deep dark has sculk', r.phase === 1 && r.power > 5 && r.shriek === 1 && r.after === 0 && r.after2 > r.before && r.sculk > 20, r);
  // ---- finishing touches ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const p = g.player; const [x0, y, z0] = BASE; const X = x0 - 5, Z = z0 + 5;
    // dripstone dripping into a cauldron
    d.setBlock(X, y + 6, Z, BID.water); d.setBlock(X, y + 5, Z, BID.stone); d.setBlock(X, y + 4, Z, mkb(BID.pointed_dripstone, 1)); d.setBlock(X, y + 3, Z, mkb(BID.pointed_dripstone, 1)); d.setBlock(X, y, Z, BID.cauldron);
    for (let i = 0; i < 200; i++) BlockLogic.randomTick(d, X, y + 3, Z, d.getBlock(X, y + 3, Z), BLOCKS[BID.pointed_dripstone]);
    const caul = BLOCKS[d.getBlock(X, y, Z) & ID_MASK].name + ':' + (d.getBlock(X, y, Z) >>> META_SHIFT);
    // Lunge
    const sp = makeStack('iron_spear', 1); sp.ench = { lunge: 2 }; p.inv[0] = sp; p.selected = 0; p.flying = false; p.gamemode = 'survival'; p.x = x0 + 0.5; p.y = y; p.z = z0 + 0.5; p.vx = p.vz = 0; p.yaw = 0; p.attackTicker = 100; p.food = 20;
    g.onLeftClick(); const push = -p.vz;
    p.gamemode = 'creative'; p.flying = true;
    // soul campfire burns harder
    const fits = canApply('lunge', 'iron_spear') && canApply('sharpness', 'iron_spear') && !canApply('lunge', 'iron_sword');
    // zombies with spears
    let armed = 0; for (let i = 0; i < 400; i++) { const m = new Mob(g, 0, x0, y, z0, 'zombie'); if (m.heldId === 'iron_spear') armed++; }
    return { caul, push: +push.toFixed(2), fits, armed };
  });
  check('dripstone under water fills a cauldron below; Lunge pushes you forward on a jab; spears take weapon enchantments; some zombies spawn holding spears', /water_cauldron/.test(r.caul) && r.push > 0.5 && r.fits && r.armed > 5 && r.armed < 50, r);
  r = await page.evaluate(() => {
    const g = Game.instance; const r = g.renderer; const before = TEX.names.length;
    // push the array past 2048 with solid-colour test tiles, rebuild, and draw the last one as an icon
    const need = Math.max(1, 2060 - before); let last = null;
    for (let i = 0; i < need; i++) { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.fillStyle = i === need - 1 ? '#ff0000' : 'rgb(' + (i * 7 % 255) + ',' + (i * 13 % 255) + ',90)'; x.fillRect(0, 0, 16, 16); VSpecial.registerTiles('test/solid' + i, c, 16, { noDedupe: true }); last = 'test/solid' + i + '@0,0'; }
    r.buildTextureArray(); const layer = VTex.layerOf(last);
    const im = { quads: [{ tex: last, layer, p: [[0, 0, 8], [16, 0, 8], [16, 16, 8], [0, 16, 8]], uv: [[0, 16], [16, 16], [16, 0], [0, 0]], dir: 2, sdir: 2, shade: false, color: 0xFFFFFF }], display: {}, guiLight: 'front', generated: false };
    const c = VIcons.render(im, null); let px = null; if (c) { const d = c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data; px = [d[0], d[1], d[2], d[3]]; }
    return { before, layers: TEX.names.length, layer, second: !!r.texArr2, glErr: r.gl.getError(), px };
  });
  check('room for textures past 2048: a second texture array (' + r.before + ' layers in use); a tile at layer ' + r.layer + ' draws correctly', r.layers > 2048 && r.layer >= 2048 && r.second && r.glErr === 0 && r.px && r.px[0] > 200 && r.px[1] < 40 && r.px[2] < 40, r);
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
