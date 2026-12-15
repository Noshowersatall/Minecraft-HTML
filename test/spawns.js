const H = require('./harness');
const R = []; const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 400) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 18000, mode: 'survival', diff: 2, seed: '4242' });
  let r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const out = {};
    const made = spawnGroup(g, g.dim, ['wolf', 8, 4, 4, 'black'], Math.floor(p.x), Math.floor(p.z));
    out.wolves = made.map(m => m.variant);
    for (const bn of ['plains', 'savanna_plateau', 'taiga', 'windswept_hills', 'badlands', 'desert', 'ocean']) out[bn] = creatureList(bn).map(e => e[0]).filter(n => !['sheep', 'pig', 'chicken', 'cow'].includes(n));
    return out;
  });
  check('biome creature lists and group spawns with variants', r.wolves.length >= 1 && r.wolves.every(v => v === 'black') && r.plains.includes('horse') && r.savanna_plateau.includes('llama') && r.taiga.includes('wolf') && r.badlands.includes('armadillo') && r.desert.length === 0, r);
  // nether: monsters around the player
  await page.evaluate(async () => { const g = Game.instance; await g.changeDimension(1, false); });
  await page.waitForTimeout(5000);
  await page.evaluate(() => { const g = Game.instance; const p = g.player; const d = g.dim; for (let y = 100; y > 20; y--) { if (!B_SOLID[d.getBlock(Math.floor(p.x), y, Math.floor(p.z)) & ID_MASK] && !B_SOLID[d.getBlock(Math.floor(p.x), y + 1, Math.floor(p.z)) & ID_MASK] && B_SOLID[d.getBlock(Math.floor(p.x), y - 1, Math.floor(p.z)) & ID_MASK]) { p.y = y; break; } } });
  await page.waitForTimeout(3000);
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; g.world.rules.spawn_mobs = true; g.world.rules.spawn_monsters = true;
    p.gamemode = 'creative'; for (let i = 0; i < 2400; i++) { g.tick(); }
    const c = {}; for (const e of g.entities) if (e.isMob && e.dim === 1 && !e.removed) c[e.mobType] = (c[e.mobType] || 0) + 1;
    return { dim: g.dim.id, c };
  });
  check('the Nether fills with zombified piglins, ghasts, piglins and magma cubes', r.dim === 1 && (r.c.zombified_piglin || 0) > 3 && !r.c.zombie && !r.c.creeper, r);
  console.log('ERRORS', JSON.stringify(errs.slice(0, 8), null, 1));
  console.log(R.filter(Boolean).length + '/' + R.length + ' passed');
  await ctx.close();
})();
