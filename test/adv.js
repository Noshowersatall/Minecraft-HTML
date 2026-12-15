const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 700) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, flat: true, mode: 'survival', diff: 2 });
  await page.evaluate(() => { const g = Game.instance; g.world.rules.spawn_mobs = false; for (const e of g.entities) if (e.isMob) e.removed = true; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); }; window.spawn = (t, dx, dz) => { const p = g.player; const m = new Mob(g, p.dim, p.x + dx, p.y, p.z + dz, t); m.persistent = true; g.addEntity(m); return m; }; });
  // --- getting items grants the story chain, with toasts and chat ---
  let r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; p.inv[5] = makeStack('crafting_table', 1); T(12);
    const root = Advancements.done(p, 'story/root');
    p.inv[6] = makeStack('cobblestone', 3); T(12); p.inv[7] = makeStack('stone_pickaxe', 1); T(12); p.inv[8] = makeStack('iron_ingot', 1); T(12);
    const chain = ['story/mine_stone', 'story/upgrade_tools', 'story/smelt_iron'].map(id => Advancements.done(p, id));
    const toasts = document.querySelectorAll('#mctoasts .advt').length; const chat = g.chatLog.slice(-3).map(m => m.text);
    return { root, chain, toasts, chat, next: Advancements.visible(p, Advancements.defs.get('story/obtain_armor')), hidden: Advancements.visible(p, Advancements.defs.get('story/mine_diamond')) };
  });
  check('getting a crafting table, cobblestone, a stone pickaxe and iron unlocks the story chain with toasts and chat messages', r.root && r.chain.every(Boolean) && r.toasts >= 3 && r.chat.some(t => /has made the advancement \[Acquire Hardware\]/.test(t)) && r.next, r);
  await H.shot(page, 'adv_toast');
  // --- kills, challenges, dimensions ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const z = spawn('zombie', 2, 0); z.die(p, 'melee'); T(2);
    const sk = spawn('skeleton', 2, 0); sk.x = p.x + 60; sk.die(p, 'arrow'); T(2);
    const c = spawn('cow', 3, 0), c2 = spawn('cow', 3.5, 0); Animal.breed(c, c2); T(2);
    p.inv[0] = makeStack('bread', 1); p.selected = 0; p.food = 10; g.eating = { id: 'bread', hand: 'main', t: 31, total: 32 }; g.mouse.r = true; g.tickUse(); g.mouse.r = false;
    const ids = ['adventure/root', 'adventure/kill_a_mob', 'adventure/sniper_duel', 'husbandry/breed_an_animal', 'husbandry/root'];
    const [a, b] = Advancements.progress(p, Advancements.defs.get('husbandry/balanced_diet')); const [k1, k2] = Advancements.progress(p, Advancements.defs.get('adventure/kill_all_mobs'));
    return { done: ids.map(id => Advancements.done(p, id)), diet: [a, b], hunted: [k1, k2], challengeToast: [...document.querySelectorAll('#mctoasts .advt .tt')].some(e => /Challenge Complete/.test(e.textContent)) };
  });
  check('killing, a 50-block skeleton kill, breeding and eating grant their advancements; the challenges count progress', r.done.every(Boolean) && r.diet[0] === 1 && r.diet[1] > 20 && r.hunted[0] === 2 && r.challengeToast, r);
  // --- the screen ---
  await page.evaluate(() => { const g = Game.instance; const p = g.player; for (const id of ['story/lava_bucket', 'story/iron_tools', 'story/obtain_armor']) Advancements.grant(g, id); document.querySelectorAll('#mctoasts .advt').forEach(e => e.remove()); UI.open('advancements', {}); });
  await page.waitForTimeout(400);
  r = await page.evaluate(() => ({ scr: UI.screen, tabs: document.querySelectorAll('.advtab').length, frames: document.querySelectorAll('.advcontent .advframe').length, title: [...document.querySelectorAll('.mct')].map(e => e.textContent).find(t => t === 'Minecraft') }));
  // hover one widget
  const fr = await page.$('.advcontent .advframe[data-id="story/smelt_iron"]'); if (fr) { const b = await fr.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(200); }
  const tip = await page.evaluate(() => { const t = document.querySelector('.advtip'); return t && t.textContent; });
  check('the advancements screen: tabs for earned roots, the tree with frames, and a hover with title and description', r.scr === 'advancements' && r.tabs >= 3 && r.frames >= 6 && r.title === 'Minecraft' && /Acquire Hardware/.test(tip || '') && /Smelt an Iron Ingot/i.test(tip || ''), Object.assign(r, { tip }));
  await H.shot(page, 'adv_screen');
  // drag the tree
  const inner = await page.$('.advinner'); const ib = await inner.boundingBox(); await page.mouse.move(ib.x + 100, ib.y + 50); await page.mouse.down(); await page.mouse.move(ib.x + 40, ib.y + 50, { steps: 4 }); await page.mouse.up();
  await page.evaluate(() => { const t = [...document.querySelectorAll('.advtab')][2]; t && t.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  await page.waitForTimeout(300); await H.shot(page, 'adv_screen_tab');
  await page.evaluate(() => { UI.close(); if (UI.screen) UI.close(); });
  // --- saving, /advancement, statistics ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const d = g.playerData(); const saved = Object.keys(d.adv || {}).length;
    const out = []; const c0 = g.chat; g.chat = (m) => out.push(m); try { Commands.run(g, 'advancement grant @s only minecraft:end/root'); } finally { g.chat = c0; }
    const end = Advancements.done(p, 'end/root');
    Stats.add(p, 'mined', 'stone', 5); Stats.add(p, 'mined', 'dirt', 9); Stats.add(p, 'crafted', 'torch', 12);
    UI.open('stats', { tab: 1, sortCol: 0, sortDir: -1 }); const rows = [...document.querySelectorAll('.mcli .mct')].map(e => e.textContent).slice(0, 4);
    return { saved, out, end, rows };
  });
  check('advancements save with the player; /advancement grant works; the statistics item list sorts by a column', r.saved >= 8 && r.end && r.out.some(t => /Granted 1/.test(t)) && r.rows[0] === '9', r);
  await H.shot(page, 'adv_stats');
  await page.evaluate(() => { UI.close(); if (UI.screen) UI.close(); });
  // --- spawner with a spinning mob, a patterned shield in hand ---
  await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const d = g.dim; const x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z) - 3;
    d.setBlock(x, y, z, BID.spawner); d.setBE(x, y, z, { type: 'spawner', x, y, z, mob: 'zombie', delay: 200 });
    d.setBlock(x + 2, y, z, BID.spawner); d.setBE(x + 2, y, z, { type: 'spawner', x: x + 2, y, z, mob: 'spider', delay: 100 });
    p.yaw = 0; p.pitch = -0.25; g.world.difficulty = 0;
    const sh = makeStack('shield', 1); sh.baseColor = 'red'; sh.patterns = [{ p: 'cross', c: 'white' }, { p: 'border', c: 'black' }]; p.inv.fill(null); p.inv[0] = sh; p.selected = 0; p.offhand = null; T(5);
  });
  await page.waitForTimeout(800);
  await H.shot(page, 'polish_spawner_shield');
  r = await page.evaluate(() => {
    const g = Game.instance; const s = g.player.inv[0]; const key = stackMeshKey(s); const im = VItemModels.get('shield', null, key);
    return { key, dyn: im && im.quads.some(q => /shield_dyn/.test(q.tex)), slots: ShieldTex.slot.size, ready: ShieldTex.ready, err: [g._spErr, g._advErr].filter(Boolean) };
  });
  check('a shield with a banner on it shows the patterns on the held model; spawners draw their mob', /p:red;cross:white/.test(r.key || '') && r.dyn && r.slots >= 1 && !r.err.length, r);
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
