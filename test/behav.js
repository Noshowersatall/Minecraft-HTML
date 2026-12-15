const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 300) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, flat: true, mode: 'survival', diff: 2 });
  await page.evaluate(() => {
    const g = Game.instance; g.world.rules.spawn_mobs = false; for (const e of g.entities) if (e.isMob) e.removed = true;
    window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); };
    window.spawn = (t, dx, dz, dy = 0) => { const p = g.player; const x = p.x + dx, z = p.z + dz; const m = new Mob(g, p.dim, x, g.dim.heightAt(Math.floor(x), Math.floor(z)) + 1 + dy, z, t); m.persistent = true; g.addEntity(m); return m; };
    window.give = (id, n = 1) => { const p = g.player; p.inv[p.selected] = makeStack(id, n); };
    g.player.abilities = g.player.abilities || {};
  });
  // --- wolf taming ---
  let r = await page.evaluate(() => {
    const g = Game.instance; const w = spawn('wolf', 2, 0); let tries = 0;
    while (!w.tame && tries < 60) { give('bone', 1); g.interactEntity(w, g.player.heldStack()); tries++; }
    const tamed = w.tame, sat = w.sitting, hp = w.health;
    g.interactEntity(w, null); const stood = !w.sitting;
    // follow: move the player 20 blocks away
    g.player.x += 20; T(40); const d = Math.hypot(w.x - g.player.x, w.z - g.player.z);
    // dye collar
    give('blue_dye', 1); g.interactEntity(w, g.player.heldStack());
    return { tamed, tries, sat, hp, stood, d, collar: w.collar, owner: w.owner };
  });
  check('wolf tames with bones, sits, follows (teleports) and takes dye', r.tamed && r.sat && r.hp === 40 && r.stood && r.d < 12 && r.collar === 'blue', r);
  // --- wolf defends owner ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const w = g.entities.find(e => e.mobType === 'wolf'); w.x = p.x + 1; w.z = p.z; const z = spawn('zombie', 4, 0); z.noAI = true;
    p.lastHurtMob = z; p.lastHurtMobT = g.world.tickCount; T(60); return { tgt: w.target && w.target.mobType, zhp: z.health };
  });
  check('tamed wolf attacks what its owner attacks', r.tgt === 'zombie' || r.zhp < 20, r);
  // --- cat taming ---
  r = await page.evaluate(() => { const g = Game.instance; const c = spawn('cat', -2, 0); let n = 0; while (!c.tame && n < 60) { give('cod', 1); g.interactEntity(c, g.player.heldStack()); n++; } return { tame: c.tame, n, sit: c.sitting }; });
  check('cat tames with raw cod', r.tame && r.sit, r);
  // --- horse taming and riding ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const h = spawn('horse', 0, 3); h.temper = 95;
    g.interactEntity(h, null); const mounted = p.vehicle === h; let t = 0; while (!h.tame && t < 3000) { if (!p.vehicle) g.interactEntity(h, null); T(1); t++; }
    if (p.vehicle) p.dismount();
    give('saddle', 1); g.interactEntity(h, p.heldStack()); const sad = Equine.saddled(h);
    g.interactEntity(h, null); const riding = p.vehicle === h; const x0 = h.x, z0 = h.z;
    p.yaw = 0; g.keys[KB.code('forward')] = true; T(40); g.keys[KB.code('forward')] = false; const moved = Math.hypot(h.x - x0, h.z - z0);
    // charged jump
    T(20); let maxY = h.y; const y0 = h.y; for (let i = 0; i < 12; i++) { g.keys[KB.code('jump')] = true; T(1); } g.keys[KB.code('jump')] = false; T(1); for (let i = 0; i < 30; i++) { T(1); maxY = Math.max(maxY, h.y); }
    const rp = Math.abs(p.y - (h.y + 1.12)) < 0.6;
    return { mounted, tame: h.tame, t, sad, riding, moved: +moved.toFixed(2), speed: h.hSpeed, jump: +(maxY - y0).toFixed(2), js: h.jumpStr, rp };
  });
  check('horse: mounting, taming by temper, saddling, riding forward and the charged jump', r.mounted && r.tame && r.sad && r.riding && r.moved > 2 && r.jump > 0.8 && r.rp, r);
  // --- horse inventory screen ---
  r = await page.evaluate(() => { const g = Game.instance; const p = g.player; const h = p.vehicle; UI.open('inventory'); const scr = UI.screen; const slots = document.querySelectorAll('.slot').length; return { scr, slots }; });
  await page.waitForTimeout(400); console.log(await H.shot(page, 'horse_screen'));
  await page.evaluate(() => { UI.close(); const p = Game.instance.player; if (p.vehicle) p.dismount(); });
  check('E while riding opens the horse inventory', r.scr === 'horse' && r.slots >= 38, r);
  // --- donkey chest ---
  r = await page.evaluate(() => { const g = Game.instance; const d = spawn('donkey', 3, 3); d.tame = true; d.owner = 'me'; give('chest', 1); g.interactEntity(d, g.player.heldStack()); return { chest: d.chest, slots: Equine.chestSlots(d) }; });
  check('donkey takes a chest (15 slots)', r.chest && r.slots === 15, r);
  // --- piglin bartering ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; g.player.dim; const pg = spawn('piglin', 2, -2); pg.growAge = 0; pg.w = 0.6; pg.h = 1.95; pg.heldId = 'golden_sword'; pg.zombify = -99999;
    p.armor[0] = makeStack('golden_helmet', 1); give('gold_ingot', 1); const ok = g.interactEntity(pg, p.heldStack());
    const before = g.entities.filter(e => e.type === 'item').length; for (let i = 0; i < 125; i++) { pg.zombify = 0; T(1); }
    const after = g.entities.filter(e => e.type === 'item').length; return { ok, admireDone: pg.admire === 0, items: after - before };
  });
  check('piglin admires a gold ingot and barters', r.ok && r.admireDone, r);
  r = await page.evaluate(() => { const got = {}; for (let i = 0; i < 400; i++) { const s = barterLoot(); if (s) got[s.id] = (got[s.id] || 0) + 1; } return got; });
  check('bartering gives the piglin_bartering items', Object.keys(r).length >= 10 && r.obsidian > 0 && r.ender_pearl > 0, r);
  r = await page.evaluate(() => { const g = Game.instance; const pg = g.entities.find(e => e.mobType === 'piglin'); for (let i = 0; i < 320; i++) T(1); const z = g.entities.filter(e => e.mobType === 'zombified_piglin' && !e.removed).length; return { z, gone: pg.removed }; });
  check('a piglin in the Overworld turns into a zombified piglin', r.z >= 1 && r.gone, r);
  // --- ghast shoots ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; p.armor[0] = null; const gh = spawn('ghast', 0, -20, 0); gh.y = p.y; gh.noAI = false;
    let fb = 0; for (let i = 0; i < 80; i++) { T(1); fb = Math.max(fb, g.entities.filter(e => e instanceof LargeFireball && !e.removed).length); }
    gh.removed = true; return { fb, charge: gh.charge };
  });
  check('a ghast shoots a large fireball at the player', r.fb >= 1, r);
  // --- zombie villager curing ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const z = spawn('zombie_villager', 3, -1); z.prof = 'farmer'; z.vtype = 'plains'; z.weakness = 200; z.T = Object.assign({}, z.T, { burns: false });
    give('golden_apple', 1); const ok = g.interactEntity(z, p.heldStack()); const conv = z.convert;
    z.convert = 5; T(10); const v = g.entities.find(e => e.mobType === 'villager' && !e.removed);
    return { ok, conv, cured: !!v, prof: v && v.prof, gossip: v && v.gossip.me };
  });
  check('a zombie villager with Weakness is cured with a golden apple', r.ok && r.conv >= 3600 && r.cured && r.prof === 'farmer' && r.gossip && r.gossip.MP === 20, r);
  // --- villager killed by a zombie on Hard ---
  r = await page.evaluate(() => { const g = Game.instance; g.world.difficulty = 3; const v = g.entities.find(e => e.mobType === 'villager' && !e.removed); const z = spawn('zombie', 6, 6); v.hurt(100, z, 'mob'); const zv = g.entities.filter(e => e.mobType === 'zombie_villager' && !e.removed && !e.dead).length; g.world.difficulty = 2; z.removed = true; return { zv }; });
  check('a villager killed by a zombie on Hard becomes a zombie villager', r.zv >= 1, r);
  // --- splash potion of weakness ---
  r = await page.evaluate(() => { const g = Game.instance; const z = g.entities.find(e => e.mobType === 'zombie_villager' && !e.removed); z.weakness = 0; const t = new Thrown(g, z.dim, z.x, z.y + 1, z.z, 'splash_potion', g.player); t.effect = 'weakness'; t.impact(z); return { wk: z.weakness }; });
  check('a splash potion of Weakness affects a zombie villager', r.wk > 1000, r);
  // --- breeze wind charge ---
  r = await page.evaluate(() => { const g = Game.instance; const p = g.player; const vy0 = p.vy; const w = new WindCharge(g, p.dim, p.x, p.y + 0.2, p.z, 0, -1, 0, null, false); w.burst(); return { vy: +p.vy.toFixed(2) }; });
  check('a wind charge burst launches the player upward', r.vy > 0.6, r);
  // --- armadillo rolls up ---
  r = await page.evaluate(() => { const g = Game.instance; const p = g.player; const a = spawn('armadillo', 2, 2); p.sprinting = true; T(20); const st = a.roll; p.sprinting = false; return { st }; });
  check('an armadillo rolls up near a sprinting player', r.st === 'scared' || r.st === 'rolling', r);
  // --- phantoms from insomnia ---
  r = await page.evaluate(() => { const g = Game.instance; const p = g.player; g.world.rules.spawn_mobs = true; g.world.dayTime = 18000; p.dead = false; p.health = 20; p.sinceRest = 10000000; let n = 0; for (let i = 0; i < 6; i++) { g.phantomTimer = 1; T(1); n = g.entities.filter(e => e.mobType === 'phantom' && !e.removed).length; if (n) break; } g.world.rules.spawn_mobs = false; return { n, rest: p.sinceRest }; });
  check('phantoms spawn above a player who has not slept', r.n >= 1, r);
  // --- saves ---
  r = await page.evaluate(() => {
    const g = Game.instance; const out = {};
    for (const t of ['wolf', 'horse', 'donkey', 'cat']) { const e = g.entities.find(x => x.mobType === t && !x.removed); if (!e) continue; const s = JSON.parse(JSON.stringify(g.serializeEntity(e))); const before = g.entities.length; g.spawnSavedEntities(g.dim, [s]); const n = g.entities[g.entities.length - 1]; out[t] = { tame: n.tame, owner: n.owner, sad: n.items ? Equine.saddled(n) : null, chest: n.chest, collar: n.collar, hp: n.health }; n.removed = true; }
    return out;
  });
  check('tamed animals keep owner, saddle, chest and collar through a save', r.wolf && r.wolf.tame && r.wolf.collar === 'blue' && r.horse && r.horse.sad && r.donkey && r.donkey.chest && r.cat && r.cat.tame, r);
  console.log('ERRORS', JSON.stringify(errs.slice(0, 8), null, 1));
  console.log(R.filter(Boolean).length + '/' + R.length + ' passed');
  await ctx.close();
})();
