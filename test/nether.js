const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 700) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, mode: 'creative', diff: 2, seed: '12345' });
  await page.evaluate(async () => { const g = Game.instance; g.world.rules.spawn_mobs = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); }; await g.changeDimension(1, false); });
  await page.waitForTimeout(3000);
  const goto = async (x, z) => {
    await page.evaluate(([x, z]) => { const p = Game.instance.player; p.flying = true; p.x = x + 0.5; p.z = z + 0.5; p.y = 70; p.vx = p.vy = p.vz = 0; }, [x, z]);
    for (let i = 0; i < 60; i++) { await page.waitForTimeout(500); const ok = await page.evaluate(([x, z]) => { const d = Game.instance.dim; for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const c = d.chunk((x >> 4) + dx, (z >> 4) + dz); if (!c || !c.ready) return false; } return true; }, [x, z]); if (ok) break; }
    await page.waitForTimeout(1500);
  };
  // find columns of each biome near the origin
  const spots = await page.evaluate(() => {
    const g = Game.instance; const wg = g.worldGen; const out = {};
    const cand = { crimson_forest: [], warped_forest: [] };
    for (let r = 0; r < 700; r += 8) for (let a = 0; a < 32; a++) { const x = Math.round(Math.cos(a / 32 * Math.PI * 2) * r), z = Math.round(Math.sin(a / 32 * Math.PI * 2) * r); const b = NetherForest.biomeAt(wg, x, z).name; if (cand[b] && cand[b].length < 8) { let ok = true; for (let k = -24; k <= 24; k += 8) for (let q = -24; q <= 24; q += 8) if (NetherForest.biomeAt(wg, x + k, z + q).name !== b) ok = false; if (ok && !cand[b].some(c => Math.hypot(c[0] - x, c[1] - z) < 64)) cand[b].push([x, z]); } }
    for (const b in cand) { let best = -1; for (const [x, z] of cand[b]) { const ch = wg.generateNether(x >> 4, z >> 4); let n = 0; for (const sec of ch.sections) if (sec) for (const v of sec) if (BLOCKS[v & ID_MASK].nylium) n++; if (n > best) { best = n; out[b] = [x, z]; } } }
    // the nearest bastion
    let best = null; for (let rx = -3; rx <= 3; rx++) for (let rz = -3; rz <= 3; rz++) { const s = Bastion.startIn(wg, rx, rz); if (!s) continue; const L = Bastion.layout(wg, s[0], s[1]); const d = Math.hypot(L.ox, L.oz); if (!best || d < best.d) best = { d, x: L.ox, z: L.oz, kind: L.kind, rot: L.rot }; }
    out.bastion = best; return out;
  });
  console.log('spots', JSON.stringify(spots));
  // --- crimson forest ---
  const look = async (name) => {
    const r = await page.evaluate(() => {
      const g = Game.instance; const p = g.player; const d = g.dim; const x = Math.floor(p.x), z = Math.floor(p.z);
      const c = {}; for (let dx = -20; dx <= 20; dx++) for (let dz = -20; dz <= 20; dz++) for (let y = 20; y < 120; y++) { const n = BLOCKS[d.getBlock(x + dx, y, z + dz) & ID_MASK].name; if (/nylium|stem|wart_block|shroomlight|fungus|roots|sprouts|vines/.test(n)) c[n] = (c[n] || 0) + 1; }
      // stand on a nylium floor with open air in front
      let best = null, bs = -1; for (let dx = -12; dx <= 12; dx++) for (let dz = -12; dz <= 12; dz++) for (let y = 34; y < 100; y++) { const v = d.getBlock(x + dx, y, z + dz) & ID_MASK; if (!BLOCKS[v].nylium) continue; let air = 0; for (let k = 1; k <= 3; k++) if (!B_SOLID[d.getBlock(x + dx, y + k, z + dz) & ID_MASK]) air++; if (air < 3) continue; let sc = 0; for (let a = -6; a <= 6; a += 2) for (let b = -6; b <= 6; b += 2) for (let k = 1; k <= 7; k += 2) if (!B_SOLID[d.getBlock(x + dx + a, y + k, z + dz + b) & ID_MASK]) sc++; if (sc > bs) { bs = sc; best = [x + dx, y, z + dz]; } }
      if (best) { p.flying = false; p.x = best[0] + 0.5; p.y = best[1] + 1; p.z = best[2] + 0.5; }
      p.pitch = -0.1; g.thirdPerson = 0; return { c, best, biome: d.biomeAt(x, z).name };
    });
    await page.waitForTimeout(800);
    // turn to the most open direction
    await page.evaluate(() => { const g = Game.instance; const p = g.player; const d = g.dim; let bestA = 0, bestN = -1; for (let a = 0; a < 8; a++) { const yaw = a / 8 * Math.PI * 2; let n = 0; for (let s = 1; s < 14; s++) { const xx = Math.floor(p.x - Math.sin(yaw) * s), zz = Math.floor(p.z - Math.cos(yaw) * s); if (B_SOLID[d.getBlock(xx, Math.floor(p.y + 1), zz) & ID_MASK]) break; n++; } if (n > bestN) { bestN = n; bestA = yaw; } } p.yaw = bestA; T(2); });
    await page.waitForTimeout(1200);
    await H.shot(page, name);
    return r;
  };
  await goto(...spots.crimson_forest);
  let r = await look('nether_crimson');
  const fogC = await page.evaluate(() => { const g = Game.instance; for (let i = 0; i < 120; i++) g.frameParams(1); return g.frameParams(1).fogColor.map(v => +v.toFixed(3)); });
  check('crimson forest generates: nylium, stems, wart blocks, shroomlights, fungi, roots, weeping vines; red fog', r.biome === 'crimson_forest' && r.c.crimson_nylium > 50 && r.c.crimson_stem > 5 && r.c.nether_wart_block > 20 && r.c.crimson_roots > 5 && r.c.weeping_vines > 5 && fogC[0] > 0.15 && fogC[1] < 0.03, Object.assign(r, { fogC }));
  const spawn = await page.evaluate(() => { const g = Game.instance; const p = g.player; const c = {}; for (let i = 0; i < 400; i++) { const t = pickMonster(g, g.dim, Math.floor(p.x), Math.floor(p.y), Math.floor(p.z), true); if (t) c[t] = (c[t] || 0) + 1; } return c; });
  check('crimson forest spawn list: hoglins most, then piglins, a few zombified piglins', spawn.hoglin > spawn.piglin && spawn.piglin > (spawn.zombified_piglin || 0) && !spawn.ghast, spawn);
  await goto(...spots.warped_forest);
  r = await look('nether_warped');
  const fogW = await page.evaluate(() => { const g = Game.instance; for (let i = 0; i < 200; i++) g.frameParams(1); return g.frameParams(1).fogColor.map(v => +v.toFixed(3)); });
  check('warped forest generates: warped nylium, stems, wart blocks, roots, sprouts, twisting vines; purple fog', r.biome === 'warped_forest' && r.c.warped_nylium > 50 && r.c.warped_stem > 5 && r.c.warped_wart_block > 20 && r.c.warped_roots > 5 && (r.c.nether_sprouts || 0) > 3 && fogW[2] > 0.08 && fogW[2] > fogW[1], Object.assign(r, { fogW }));
  // --- growth and bone meal ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const d = g.dim; const x = Math.floor(p.x) + 30, y = 100, z = Math.floor(p.z);
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) { d.setBlock(x + dx, y, z + dz, BID.crimson_nylium); for (let k = 1; k < 30; k++) d.setBlock(x + dx, y + k, z + dz, 0); }
    const bm = (xx, yy, zz) => g.applyBoneMeal(d, xx, yy, zz);
    bm(x, y, z); let plants = 0; for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) if (d.getBlock(x + dx, y + 1, z + dz) & ID_MASK) plants++;
    // fungus -> huge fungus
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) d.setBlock(x + dx, y + 1, z + dz, 0);
    d.setBlock(x, y + 1, z, BID.crimson_fungus); let tries = 0; while ((d.getBlock(x, y + 1, z) & ID_MASK) === BID.crimson_fungus && tries < 40) { bm(x, y + 1, z); tries++; }
    let stem = 0, hat = 0; for (let k = 1; k < 30; k++) if ((d.getBlock(x, y + k, z) & ID_MASK) === BID.crimson_stem) stem++; for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (let k = 1; k < 30; k++) { const id = d.getBlock(x + dx, y + k, z + dz) & ID_MASK; if (id === BID.nether_wart_block || id === BID.shroomlight) hat++; }
    // netherrack next to nylium turns into nylium
    d.setBlock(x + 6, y, z, BID.netherrack); d.setBlock(x + 5, y, z, BID.warped_nylium); d.setBlock(x + 6, y + 1, z, 0); const spread = bm(x + 6, y, z) && (d.getBlock(x + 6, y, z) & ID_MASK) === BID.warped_nylium;
    // nylium under a solid block decays on a random tick
    d.setBlock(x + 8, y, z, BID.crimson_nylium); d.setBlock(x + 8, y + 1, z, BID.stone); BlockLogic.randomTick(d, x + 8, y, z, d.getBlock(x + 8, y, z), BLOCKS[BID.crimson_nylium]); const decayed = (d.getBlock(x + 8, y, z) & ID_MASK) === BID.netherrack;
    return { plants, tries, stem, hat, spread, decayed };
  });
  check('bone meal: nylium sprouts vegetation, a fungus grows into a huge fungus, netherrack takes nylium from a neighbour; covered nylium decays', r.plants > 4 && r.stem >= 4 && r.hat > 10 && r.spread && r.decayed, r);
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const d = g.dim; const x = Math.floor(p.x) + 30, y = 100, z = Math.floor(p.z) + 10;
    for (let k = -12; k <= 2; k++) d.setBlock(x, y + k, z, 0); d.setBlock(x, y + 1, z, BID.netherrack);
    // place a weeping vine under the netherrack, grow it with bone meal
    p.inv[0] = makeStack('weeping_vines', 3); p.selected = 0; p.gamemode = 'survival';
    g.tryPlace({ x, y: y + 1, z, v: d.getBlock(x, y + 1, z), face: 4, p: [x + 0.5, y + 1, z + 0.5] }, p.inv[0], 'main');
    const placed = (d.getBlock(x, y, z) & ID_MASK) === BID.weeping_vines;
    g.applyBoneMeal(d, x, y, z); let len = 0; while ((d.getBlock(x, y - len, z) & ID_MASK) === BID.weeping_vines) len++;
    const top = vanillaState(BLOCKS[BID.weeping_vines], d.getBlock(x, y, z)).name, tip = vanillaState(BLOCKS[BID.weeping_vines], d.getBlock(x, y - len + 1, z)).name;
    // a vine can't hang from air
    const bad = g.tryPlace({ x: x + 2, y: y + 5, z, v: 0, face: 4, p: [x + 2.5, y + 5, z + 0.5] }, makeStack('weeping_vines', 1), 'main');
    // breaking the top breaks the whole vine
    g.breakBlockAt(x, y, z, true); T(2); let left = 0; for (let k = 0; k < 12; k++) if ((d.getBlock(x, y - k, z) & ID_MASK) === BID.weeping_vines) left++;
    // gilded blackstone and sprouts
    let gold = 0, gb = 0; for (let i = 0; i < 400; i++) { const o = getBlockDrops(BID.gilded_blackstone, null, false, 0); if (o[0].id === 'gold_nugget') gold++; else gb++; }
    const sprouts = getBlockDrops(BID.nether_sprouts, null, false, 0).length, sprShears = getBlockDrops(BID.nether_sprouts, makeStack('shears', 1), false, 0).length;
    p.gamemode = 'creative';
    return { placed, len, top, tip, bad, left, gold, gb, sprouts, sprShears };
  });
  check('weeping vines: hang only from a block, bone meal grows them, body/tip states, breaking the top drops the rest; gilded blackstone and sprout drops', r.placed && r.len >= 2 && r.top === 'weeping_vines_plant' && r.tip === 'weeping_vines' && !r.bad && r.left === 0 && r.gold > 20 && r.gold < 70 && r.sprouts === 0 && r.sprShears === 1, r);
  // --- bastion ---
  const B = spots.bastion; await goto(B.x, B.z);
  await page.waitForTimeout(2000);
  r = await page.evaluate((B) => {
    const g = Game.instance; const d = g.dim; const L = Bastion.at(g.worldGen, B.x, 40, B.z); const c = {};
    for (let dx = -17; dx <= 17; dx++) for (let dz = -17; dz <= 17; dz++) for (let y = 30; y < 64; y++) { const n = BLOCKS[d.getBlock(B.x + dx, y, B.z + dz) & ID_MASK].name; if (/blackstone|basalt|gold_block|chain|chest|spawner/.test(n)) c[n] = (c[n] || 0) + 1; }
    const chests = []; for (const ch of d.chunks.values()) for (const be of ch.blockEntities.values()) if (be.type === 'chest' && Math.abs(be.x - B.x) <= 17 && Math.abs(be.z - B.z) <= 17) chests.push((be.items || []).filter(Boolean).map(s => s.id + 'x' + s.count));
    const mobs = {}; for (const e of g.entities) if (e.isMob && Math.abs(e.x - B.x) < 20 && Math.abs(e.z - B.z) < 20) mobs[e.mobType] = (mobs[e.mobType] || 0) + 1;
    // view from the doorway
    const p = g.player; const [wx, wz] = Bastion.toWorld(L, 3, 9); p.flying = true; p.x = wx + 0.5; p.z = wz + 0.5; p.y = L.y0 + 2; const [tx, tz] = Bastion.toWorld(L, -2, -14); p.yaw = Math.atan2(-(tx - p.x), -(tz - p.z)); p.pitch = 0.35;
    return { kind: L && L.kind, c, chests, mobs };
  }, B);
  check('a bastion remnant generates: blackstone walls, loot chests with bastion loot, piglins', r.c.polished_blackstone_bricks > 500 && r.c.chest >= 2 && r.chests.length >= 2 && r.chests.every(x => x.length > 0) && (r.mobs.piglin || 0) >= 1, r);
  await page.waitForTimeout(2500);
  await H.shot(page, 'nether_bastion');
  r = await page.evaluate(() => { const r = RNG(5); const c = {}; for (let i = 0; i < 200; i++) for (const s of rollLoot('bastion_treasure', r)) c[s.id] = (c[s.id] || 0) + 1; const o = {}; for (let i = 0; i < 400; i++) for (const s of rollLoot('bastion_other', r)) o[s.id] = (o[s.id] || 0) + 1; const f = {}; for (let i = 0; i < 400; i++) for (const s of rollLoot('nether_bridge', r)) f[s.id] = (f[s.id] || 0) + 1; return { tmpl: c.netherite_upgrade_smithing_template, other: o.netherite_upgrade_smithing_template, book: o.enchanted_book, fort: f.netherite_upgrade_smithing_template || 0 }; });
  check('the netherite upgrade template: every treasure chest, 1 in 10 other bastion chests, no longer in fortresses', r.tmpl === 200 && r.other > 20 && r.other < 70 && r.fort === 0, r);
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
