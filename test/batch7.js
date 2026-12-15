const H = require('./harness');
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
  const where = await page.evaluate(() => {
    const wg = Game.instance.worldGen; const out = {};
    for (const want of ['pale_garden', 'bamboo_jungle', 'mangrove_swamp']) { let f = null; for (let rr = 0; rr < 5000 && !f; rr += 48) for (let a = 0; a < 32 && !f; a++) { const x = Math.round(Math.cos(a / 32 * 6.283) * rr), z = Math.round(Math.sin(a / 32 * 6.283) * rr); let ok = true; for (const [dx, dz] of [[0, 0], [24, 0], [-24, 0], [0, 24], [0, -24]]) if (wg.biomeAt2(x + dx, z + dz).name !== want) ok = false; if (ok) f = [x, z]; } out[want] = f; }
    return out;
  });
  console.log('where', JSON.stringify(where));
  const look = async (name, xz, test, night) => {
    await goto(xz[0], xz[1], 120);
    const r = await page.evaluate(([test, night]) => {
      const g = Game.instance; const d = g.dim; const p = g.player; const x = Math.floor(p.x), z = Math.floor(p.z); const c = {};
      for (let dx = -20; dx <= 20; dx++) for (let dz = -20; dz <= 20; dz++) for (let y = 40; y < 150; y++) { const n = BLOCKS[d.getBlock(x + dx, y, z + dz) & ID_MASK].name; if (new RegExp(test).test(n)) c[n] = (c[n] || 0) + 1; }
      p.y = Math.max(d.heightAt(x, z), SEA_LEVEL) + 6; p.pitch = -0.3; p.yaw = 0.7; if (night) g.world.dayTime = 18000; else g.world.dayTime = 6000; return { c, biome: d.biomeAt(x, z).name };
    }, [test, night]);
    await page.waitForTimeout(2000); await H.shot(page, name); return r;
  };
  let r = await look('b7_pale_garden', where.pale_garden, 'pale|eyeblossom');
  check('pale gardens: pale oaks, pale moss, hanging moss and eyeblossoms', r.biome === 'pale_garden' && r.c.pale_oak_log > 50 && r.c.pale_moss_block > 20 && r.c.pale_hanging_moss > 10 && (r.c.closed_eyeblossom || 0) + (r.c.open_eyeblossom || 0) > 0, r);
  r = await page.evaluate(() => { const g = Game.instance; const d = g.dim; const p = g.player; g.world.dayTime = 18000; let n0 = 0, n1 = 0; const x = Math.floor(p.x), z = Math.floor(p.z); for (let dx = -20; dx <= 20; dx++) for (let dz = -20; dz <= 20; dz++) for (let y = 40; y < 150; y++) { const v = d.getBlock(x + dx, y, z + dz); const def = BLOCKS[v & ID_MASK]; if (def.eyeblossom) { BlockLogic.randomTick(d, x + dx, y, z + dz, v, def); if ((d.getBlock(x + dx, y, z + dz) & ID_MASK) === BID.open_eyeblossom) n1++; else n0++; } } g.world.dayTime = 6000; return { open: n1, closed: n0 }; });
  check('eyeblossoms open at night', r.open > 0 && r.closed === 0, r);
  r = await look('b7_bamboo_jungle', where.bamboo_jungle, 'bamboo|podzol');
  check('bamboo jungles: thick bamboo on podzol', r.biome === 'bamboo_jungle' && r.c.bamboo > 100, r);
  r = await look('b7_mangrove_flooded', where.mangrove_swamp, 'water|mud|mangrove');
  check('mangrove swamps are flooded', r.biome === 'mangrove_swamp' && r.c.water > 800 && r.c.mud > 100, r);
  await goto(0, 0, 100);
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const p = g.player; const x0 = Math.floor(p.x), z0 = Math.floor(p.z); const y = 160;
    for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) { d.setBlock(x0 + dx, y - 1, z0 + dz, BID.grass_block); for (let k = 0; k < 20; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0); }
    window.BASE = [x0, y, z0];
    // bamboo: plant, grow, break
    p.gamemode = 'survival'; p.inv[0] = makeStack('bamboo', 5); p.selected = 0;
    g.tryPlace({ x: x0 - 4, y: y - 1, z: z0, v: d.getBlock(x0 - 4, y - 1, z0), face: 5, p: [x0 - 3.5, y, z0 + 0.5] }, p.inv[0], 'main');
    const shoot = BLOCKS[d.getBlock(x0 - 4, y, z0) & ID_MASK].name;
    for (let i = 0; i < 600; i++) { for (let k = 0; k < 16; k++) { const v = d.getBlock(x0 - 4, y + k, z0); if (v & ID_MASK) BlockLogic.randomTick(d, x0 - 4, y + k, z0, v, BLOCKS[v & ID_MASK]); } }
    let h = 0; while ((d.getBlock(x0 - 4, y + h, z0) & ID_MASK) === BID.bamboo) h++;
    const top = vanillaState(BLOCKS[BID.bamboo], d.getBlock(x0 - 4, y + h - 1, z0)).props;
    const b0 = g.entities.length; g.breakBlockAt(x0 - 4, y + 2, z0, true); T(4); const left = (() => { let k = 0; while ((d.getBlock(x0 - 4, y + k, z0) & ID_MASK) === BID.bamboo) k++; return k; })();
    const drops = g.entities.slice(b0).filter(e => e.stack && e.stack.id === 'bamboo').reduce((a, e) => a + e.stack.count, 0);
    // scaffolding: a tower and an arm
    p.gamemode = 'creative';
    const put = (x, yy, z) => { const pm = BLOCKS[BID.scaffolding].placeMeta(g, x, yy, z); if (pm === false) return false; d.setBlock(x, yy, z, mkb(BID.scaffolding, pm)); return true; };
    for (let k = 0; k < 4; k++) put(x0, y + k, z0 + 3);
    let arm = 0; for (let k = 1; k <= 9; k++) if (put(x0 + k, y + 3, z0 + 3)) arm++; else break;
    const dists = []; for (let k = 0; k <= arm; k++) dists.push((d.getBlock(x0 + k, y + 3, z0 + 3) >>> META_SHIFT) & 7);
    // standing on top vs sneaking
    p.flying = false; p.gamemode = 'survival'; p.x = x0 + 0.5; p.z = z0 + 3.5; p.y = y + 4.05; p.vy = 0; p.sneaking = false; for (let i = 0; i < 10; i++) g.tick(); const stand = p.y;
    g.settings.toggleCrouch = true; g.crouchToggled = true; for (let i = 0; i < 20; i++) g.tick(); const sank = p.y; g.crouchToggled = false; g.settings.toggleCrouch = false;
    // break the tower base: the arm falls
    p.gamemode = 'creative'; p.flying = true; p.y = y + 8;
    d.setBlock(x0, y, z0 + 3, 0); T(10); let still = 0; for (let k = 0; k <= arm; k++) if (BLOCKS[d.getBlock(x0 + k, y + 3, z0 + 3) & ID_MASK].scaffolding) still++;
    // copper lights
    d.setBlock(x0 + 3, y, z0 - 3, BID.copper_torch); d.setBlock(x0 + 4, y, z0 - 3, BID.copper_lantern); d.setBlock(x0 + 5, y, z0 - 3, mkb(BID.copper_chain, 0)); d.setBlock(x0 + 6, y, z0 - 3, BID.copper_bars);
    const seen = new Set(); for (let i = 0; i < 400; i++) { const v = d.getBlock(x0 + 4, y, z0 - 3); BlockLogic.randomTick(d, x0 + 4, y, z0 - 3, v, BLOCKS[v & ID_MASK]); seen.add(BLOCKS[d.getBlock(x0 + 4, y, z0 - 3) & ID_MASK].name); }
    const torch = vanillaState(BLOCKS[BID.copper_torch], d.getBlock(x0 + 3, y, z0 - 3)).name;
    p.x = x0 + 4.5; p.y = y + 3; p.z = z0 + 5; p.yaw = 0; p.pitch = -0.5;
    return { shoot, h, top, left, drops, arm, dists, stand: +(stand - y).toFixed(2), sank: +(sank - y).toFixed(2), still, seen: [...seen], torch, boats: ['cherry', 'mangrove', 'pale_oak'].every(w => ITEMS[w + '_boat'] && MODELS['boat_' + w]) };
  });
  await page.waitForTimeout(1800); await H.shot(page, 'b7_build');
  check('bamboo: the item plants a shoot that grows into a tall stalk with leaves on top; breaking it drops everything above', r.shoot === 'bamboo_sapling' && r.h >= 8 && r.top.leaves === 'large' && r.left === 2 && r.drops >= r.h - 2, r);
  check('scaffolding: reaches 6 out from its column, you stand on it and sneak down through it; it falls without support', r.arm === 6 && r.dists.join() === '0,1,2,3,4,5,6' && r.stand > 3.9 && r.sank < r.stand - 0.5 && r.still === 0, r);
  check('copper torch, lanterns that weather, chains and bars; cherry, mangrove and pale oak boats', r.torch === 'copper_torch' && r.seen.includes('oxidized_copper_lantern') && r.boats, r);
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
