const H = require('./harness');
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F, { w: 960, h: 540 });
  await H.world(page, { day: 6000, flat: true, mode: 'survival', diff: 1 });
  for (const t of ['horse', 'camel']) {
    await page.evaluate((t) => {
      const g = Game.instance; const p = g.player; g.world.rules.spawn_mobs = false; for (const e of g.entities) if (e.isMob) e.removed = true; if (p.vehicle) p.dismount();
      const h = new Mob(g, p.dim, p.x + 1, p.y, p.z, t); h.tame = true; h.owner = 'me'; h.items[0] = makeStack('saddle', 1); if (t === 'horse') { h.items[1] = makeStack('golden_horse_armor', 1); h.coat = 'chestnut'; h.marks = 'white'; } h.persistent = true; g.addEntity(h);
      g.interactEntity(h, null); g.thirdPerson = 2; p.yaw = 0.6; p.pitch = 0.35; for (let i = 0; i < 5; i++) g.tick();
      g.rideJump = { was: true, ticks: 6, scale: 0.6 };
    }, t);
    await page.waitForTimeout(1500);
    console.log(await H.shot(page, 'ride_' + t));
  }
  console.log('ERRORS', JSON.stringify(errs.slice(0, 5)));
  await ctx.close();
})();
