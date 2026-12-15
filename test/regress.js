const H = require('./harness');
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 1000, mode: 'creative', diff: 2, seed: process.env.SEED || '777' });
  await page.evaluate(() => { const g = Game.instance; g.world.rules.spawn_mobs = true; });
  // let the game run in real time for a while, moving the player
  for (let i = 0; i < 6; i++) { await page.evaluate((i) => { const p = Game.instance.player; p.flying = true; p.x += 40; p.z += (i % 2 ? 30 : -20); }, i); await page.waitForTimeout(2500); }
  let r = await page.evaluate(() => { const g = Game.instance; const c = {}; for (const e of g.entities) if (e.isMob && !e.removed) c[e.mobType] = (c[e.mobType] || 0) + 1; return { c, biome: g.dim.biomeAt(Math.floor(g.player.x), Math.floor(g.player.z)).name }; });
  console.log('overworld', JSON.stringify(r));
  console.log(await H.shot(page, 'reg_ow'));
  await page.evaluate(async () => { await Game.instance.changeDimension(1, false); });
  await page.waitForTimeout(6000);
  await page.evaluate(() => { const g = Game.instance; const p = g.player; const d = g.dim; for (let y = 100; y > 20; y--) { if (!B_SOLID[d.getBlock(Math.floor(p.x), y, Math.floor(p.z)) & ID_MASK] && !B_SOLID[d.getBlock(Math.floor(p.x), y + 1, Math.floor(p.z)) & ID_MASK] && B_SOLID[d.getBlock(Math.floor(p.x), y - 1, Math.floor(p.z)) & ID_MASK]) { p.y = y; break; } } });
  await page.waitForTimeout(15000);
  r = await page.evaluate(() => { const g = Game.instance; const c = {}; for (const e of g.entities) if (e.isMob && !e.removed && e.dim === 1) c[e.mobType] = (c[e.mobType] || 0) + 1; return { c, fort: !!(g.worldGen && g.worldGen.structures) }; });
  console.log('nether', JSON.stringify(r));
  console.log(await H.shot(page, 'reg_nether'));
  console.log('ERRORS', JSON.stringify(errs.slice(0, 8), null, 1));
  await ctx.close();
})();
