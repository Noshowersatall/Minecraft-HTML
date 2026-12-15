const H = require('./harness');
const fs = require('fs');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 700) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, mode: 'creative', diff: 2, seed: '12345' });
  await page.waitForTimeout(4000);
  await page.evaluate(() => { const g = Game.instance; g.world.rules.spawn_mobs = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); }; });
  const goto = async (x, z, y) => {
    await page.evaluate(([x, z, y]) => { const p = Game.instance.player; p.flying = true; p.x = x + 0.5; p.z = z + 0.5; p.y = y || 70; p.vx = p.vy = p.vz = 0; }, [x, z, y]);
    for (let i = 0; i < 80; i++) { await page.waitForTimeout(500); const ok = await page.evaluate(([x, z]) => { const d = Game.instance.dim; for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const c = d.chunk((x >> 4) + dx, (z >> 4) + dz); if (!c || !c.ready) return false; } return true; }, [x, z]); if (ok) break; }
    await page.waitForTimeout(1500);
  };
  // ---- mushroom fields ----
  let where = await page.evaluate(() => { const wg = Game.instance.worldGen; let f = null; for (let rr = 0; rr < 20000 && !f; rr += 128) for (let a = 0; a < 32 && !f; a++) { const x = Math.round(Math.cos(a / 32 * 6.283) * rr), z = Math.round(Math.sin(a / 32 * 6.283) * rr); let ok = true; for (const [dx, dz] of [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]]) if (wg.biomeAt2(x + dx, z + dz).name !== 'mushroom_fields') ok = false; if (ok) f = [x, z]; } return f; });
  await goto(where[0], where[1], 110);
  let r = await page.evaluate(() => { const g = Game.instance; const d = g.dim; const p = g.player; const x = Math.floor(p.x), z = Math.floor(p.z); const c = {}; for (let dx = -20; dx <= 20; dx++) for (let dz = -20; dz <= 20; dz++) for (let y = 40; y < 110; y++) { const n = BLOCKS[d.getBlock(x + dx, y, z + dz) & ID_MASK].name; if (/mush|mycel/.test(n)) c[n] = (c[n] || 0) + 1; } p.y = d.heightAt(x, z) + 12; p.pitch = -0.4; p.yaw = 0.8; const mons = []; for (let i = 0; i < 50; i++) mons.push(pickMonster(g, d, x, SEA_LEVEL + 2, z, true)); return { c, biome: d.biomeAt(x, z).name, mons: mons.filter(Boolean).length }; });
  await page.waitForTimeout(2000); await H.shot(page, 'b8_mushroom_fields');
  check('mushroom fields: mycelium islands with huge red and brown mushrooms and small mushrooms; no hostile spawns', r.biome === 'mushroom_fields' && r.c.mycelium > 200 && (r.c.red_mushroom_block || 0) + (r.c.brown_mushroom_block || 0) > 20 && r.c.mushroom_stem > 3 && r.mons === 0, r);
  // ---- desert wells and fossils (from the generator) ----
  r = await page.evaluate(() => { const wg = Game.instance.worldGen; let f = null; for (let rr = 0; rr < 20000 && !f; rr += 128) for (let a = 0; a < 32 && !f; a++) { const x = Math.round(Math.cos(a / 32 * 6.28) * rr), z = Math.round(Math.sin(a / 32 * 6.28) * rr); let ok = true; for (const [dx, dz] of [[0, 0], [200, 0], [-200, 0], [0, 200], [0, -200]]) if (wg.biomeAt2(x + dx, z + dz).name !== 'desert') ok = false; if (ok) f = [x, z]; }
    let wells = 0, fos = 0; for (let cx = (f[0] >> 4) - 12; cx < (f[0] >> 4) + 12; cx++) for (let cz = (f[1] >> 4) - 12; cz < (f[1] >> 4) + 12; cz++) { const c = wg.generate(0, cx, cz); let bone = 0, ss = 0, sus = 0; for (const s of c.sections) if (s) for (const v of s) { const id = v & ID_MASK; if (id === BID.bone_block) bone++; if (id === BID.sandstone_slab) ss++; } if (bone > 8) fos++; if (ss > 8) wells++; } return { f, wells, fos }; });
  check('desert wells and buried fossils generate in deserts', r.wells > 0 && r.fos > 0, r);
  // ---- waterlogging ----
  await goto(0, 0, 100);
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const p = g.player; const x0 = Math.floor(p.x), z0 = Math.floor(p.z); const y = 150;
    for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) { d.setBlock(x0 + dx, y - 1, z0 + dz, BID.stone); for (let k = 0; k < 8; k++) d.setBlock(x0 + dx, y + k, z0 + dz, (Math.abs(dx) < 5 && Math.abs(dz) < 5 && k === 0) ? BID.water : 0); }
    window.BASE = [x0, y, z0]; p.gamemode = 'survival';
    // placing stairs into water keeps the water
    p.inv[0] = makeStack('oak_stairs', 4); p.selected = 0;
    g.tryPlace({ x: x0, y: y - 1, z: z0, v: d.getBlock(x0, y - 1, z0), face: 5, p: [x0 + 0.5, y, z0 + 0.5] }, p.inv[0], 'main');
    const st = d.getBlock(x0, y, z0); const placed = BLOCKS[st & ID_MASK].name; const wl = aquaV(st); const vstate = vanillaState(BLOCKS[st & ID_MASK], st).props.waterlogged;
    // a bucket empties a waterlogged fence; a water bucket fills it
    d.setBlock(x0 + 6, y, z0, BID.oak_fence); p.inv[0] = makeStack('water_bucket', 1);
    g.useItem(p.inv[0], { x: x0 + 6, y, z: z0, v: d.getBlock(x0 + 6, y, z0), face: 5, p: [x0 + 6.5, y + 1, z0 + 0.5] }, 'main'); const filled = aquaV(d.getBlock(x0 + 6, y, z0)); const afterB = p.inv[0] && p.inv[0].id;
    g.useItem(p.inv[0], { x: x0 + 6, y, z: z0, v: d.getBlock(x0 + 6, y, z0), face: 5, p: [x0 + 6.5, y + 1, z0 + 0.5] }, 'main'); const emptied = !aquaV(d.getBlock(x0 + 6, y, z0)); const afterB2 = p.inv[0] && p.inv[0].id;
    // a waterlogged top slab still collides as a top slab; breaking a waterlogged block leaves water
    d.setBlock(x0 + 2, y, z0 + 2, mkb(BID.oak_slab, 1 | 32)); const coll = blockCollision(d.getBlock(x0 + 2, y, z0 + 2), () => 0);
    g.breakBlockAt(x0, y, z0, true); T(2); const left = BLOCKS[d.getBlock(x0, y, z0) & ID_MASK].name;
    // swimming in a waterlogged cell
    d.setBlock(x0 + 1, y, z0 + 1, mkb(BID.oak_trapdoor, 32)); p.flying = false; p.x = x0 + 1.5; p.y = y + 0.05; p.z = z0 + 1.5; p.updateFluids(); const swim = p.inWater;
    // lanterns and chains in water
    d.setBlock(x0 - 2, y, z0 - 2, mkb(BID.lantern, 32)); d.setBlock(x0 - 3, y, z0 - 2, mkb(BID.copper_chain, 32)); d.setBlock(x0 - 4, y, z0 - 2, mkb(BID.glass_pane, 32));
    p.gamemode = 'creative'; p.flying = true; p.x = x0 + 0.5; p.y = y + 3; p.z = z0 + 6; p.yaw = 0; p.pitch = -0.6;
    return { placed, wl, vstate, filled, afterB, emptied, afterB2, coll: coll && coll[0].map(v => +v.toFixed(2)), left, swim };
  });
  await page.waitForTimeout(1800); await H.shot(page, 'b8_waterlogged');
  check('waterlogging: blocks placed into water hold it; buckets fill and empty them; the state is kept apart from the shape; breaking leaves water; you swim in them', r.placed === 'oak_stairs' && r.wl && r.vstate === true && r.filled && r.afterB === 'bucket' && r.emptied && r.afterB2 === 'water_bucket' && r.coll && r.coll[1] === 0.5 && r.left === 'water' && r.swim, r);
  // ---- mycelium, mushrooms, stalagmites ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const [x0, y, z0] = BASE; const X = x0 + 3, Z = z0 - 4;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { d.setBlock(X + dx, y - 1, Z + dz, BID.dirt); d.setBlock(X + dx, y, Z + dz, 0); }
    d.setBlock(X, y - 1, Z, BID.mycelium); for (let i = 0; i < 300; i++) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const v = d.getBlock(X + dx, y - 1, Z + dz); if ((v & ID_MASK) === BID.mycelium) BlockLogic.randomTick(d, X + dx, y - 1, Z + dz, v, BLOCKS[v & ID_MASK]); }
    let myc = 0; for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if ((d.getBlock(X + dx, y - 1, Z + dz) & ID_MASK) === BID.mycelium) myc++;
    d.setBlock(X, y, Z, BID.red_mushroom); let huge = false; for (let i = 0; i < 20 && !huge; i++) { g.applyBoneMeal(d, X, y, Z); if ((d.getBlock(X, y + 1, Z) & ID_MASK) === BID.mushroom_stem) huge = true; }
    // stalagmite: water over a stalactite, floor below
    const SX = x0 - 5, SZ = z0 + 5; for (let k = 0; k < 12; k++) d.setBlock(SX, y + k, SZ, 0); d.setBlock(SX, y - 1, SZ, BID.stone); d.setBlock(SX, y + 9, SZ, BID.water); d.setBlock(SX, y + 8, SZ, BID.stone); d.setBlock(SX, y + 7, SZ, mkb(BID.pointed_dripstone, 1));
    for (let i = 0; i < 4000; i++) { let ty = y + 7; while ((d.getBlock(SX, ty - 1, SZ) & ID_MASK) === BID.pointed_dripstone && ((d.getBlock(SX, ty - 1, SZ) >>> META_SHIFT) & 1)) ty--; BlockLogic.randomTick(d, SX, ty, SZ, d.getBlock(SX, ty, SZ), BLOCKS[BID.pointed_dripstone]); }
    let mites = 0; for (let k = 0; k < 6; k++) { const v = d.getBlock(SX, y + k, SZ); if ((v & ID_MASK) === BID.pointed_dripstone && !((v >>> META_SHIFT) & 1)) mites++; }
    return { myc, huge, mites, stew: !!ITEMS.mushroom_stew };
  });
  check('mycelium spreads over dirt; bone meal grows a huge mushroom; a dripping stalactite grows a stalagmite below; mushroom stew', r.myc > 5 && r.huge && r.mites >= 1 && r.stew, r);
  // ---- Java import ----
  const b64 = (fs.existsSync('/tmp/jw/JavaTest.zip') || require('child_process').execSync('mkdir -p /tmp/jw && node ' + __dirname + '/javaworld_make.js'), fs.readFileSync('/tmp/jw/JavaTest.zip')).toString('base64');
  r = await page.evaluate(async (b64) => {
    const g = Game.instance; const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const file = new File([bin], 'JavaTest.zip');
    const res = await JavaImport.importFile(g.storage, file); const id = res.meta.id;
    const data = await g.storage.loadChunk(id, 0, 0, 0); const c = decodeChunk(data); const s = c.sections[(64 - WORLD_MIN_Y) >> 4];
    const at = (x, y, z) => { const v = s[((y - 64) * 16 + z) * 16 + x]; return BLOCKS[v & ID_MASK].name + ':' + vanillaState(BLOCKS[v & ID_MASK], v).props.facing + ':' + (aquaV(v) ? 'wl' : '') + ':' + (vanillaState(BLOCKS[v & ID_MASK], v).props.type || ''); };
    const be = (data.be || []).find(b => b.type === 'chest'); const sg = (data.be || []).find(b => b.type === 'sign');
    const w = await g.storage.getWorld(id);
    return { name: w.name, seed: w.seed, mode: w.gameMode, chunks: res.stats.chunks, unknown: [...res.unknown.keys()], floor: at(0, 64, 0), stairs: at(1, 65, 1), chest: at(2, 65, 2), fence: at(3, 65, 3), frog: at(4, 65, 4), slab: at(5, 65, 5), sign: at(6, 65, 6), signText: sg && sg.front, items: be && be.items.filter(Boolean), player: { inv0: w.player.inv[0], helmet: w.player.armor[0], health: w.player.health, yaw: +w.player.yaw.toFixed(2) } };
  }, b64);
  check('Java worlds import: level.dat (name, seed, mode, player and inventory), region chunks with block states (stairs facing, waterlogged fence, top slab), chest contents with enchantments; unknown blocks listed', r.name === 'Java Test World (from Java)' && r.seed === '-1234567890123' && r.mode === 'creative' && r.chunks === 1 && r.floor.startsWith('stone') && r.stairs.startsWith('oak_stairs:east') && r.chest.startsWith('chest:north') && r.fence.startsWith('oak_fence') && r.fence.includes(':wl:') && r.slab.endsWith(':top') && r.sign.startsWith('oak_sign') && r.signText && r.signText.lines[0] === 'Hi' && r.signText.lines[1] === 'there' && r.signText.color === 'red' && r.signText.glow && r.unknown.includes('frogspawn') && r.items && r.items.length === 2 && r.items[1].ench && r.items[1].ench.sharpness === 2 && r.player.inv0.id === 'diamond_pickaxe' && r.player.helmet.id === 'iron_helmet' && r.player.health === 15, r);
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
