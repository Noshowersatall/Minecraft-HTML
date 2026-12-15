const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 500) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, flat: true, mode: 'survival', diff: 0 });
  await page.evaluate(() => {
    const g = Game.instance; g.world.rules.spawn_mobs = false; for (const e of g.entities) if (e.isMob) e.removed = true;
    window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); };
    window.spawn = (t, dx, dz) => { const p = g.player; const x = p.x + dx, z = p.z + dz; const m = new Mob(g, p.dim, x, g.dim.heightAt(Math.floor(x), Math.floor(z)) + 1, z, t); m.persistent = true; g.addEntity(m); return m; };
    // a 9x9 pond, 3 deep, in front of the player
    const p = g.player; const bx = Math.floor(p.x), by = Math.floor(p.y) - 1, bz = Math.floor(p.z) - 8;
    for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) for (let y = -2; y <= 0; y++) g.dim.setBlock(bx + x, by + y, bz + z, mkb(BID.water, 0));
    window.POND = [bx, by, bz];
  });
  // --- cast into water, wait for a bite, reel in ---
  let r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; p.inv.fill(null); p.inv[0] = makeStack('fishing_rod', 1); p.inv[0].ench = { lure: 3 }; p.selected = 0;
    p.yaw = 0; p.pitch = -0.2;
    g.useItem(p.heldStack(), null, 'main'); const h = p.fishing;
    let bobbing = -1; for (let i = 0; i < 80; i++) { g.tick(); if (h.state === 'bobbing' && bobbing < 0) bobbing = i; }
    let bite = -1; for (let i = 0; i < 1000 && bite < 0; i++) { g.tick(); if (h.nibble > 0) bite = i; }
    const open = h.openWater; const before = p.inv.filter(Boolean).length;
    g.useCooldown = 0; g.useItem(p.heldStack(), null, 'main');
    T(40); const got = p.inv.filter(Boolean).map(s => s.id);
    return { bobbing, bite, open, got, dmg: p.inv[0] && p.inv[0].damage, removed: h.removed, key: stackMeshKey(p.inv[0]) };
  });
  check('fishing: cast, bob, bite and reel in a catch', r.bobbing >= 0 && r.bite >= 0 && r.got.length >= 2 && r.dmg === 1 && r.removed && r.open, r);
  // --- the loot tables ---
  r = await page.evaluate(() => {
    const c = {}; for (let i = 0; i < 4000; i++) { const s = Fishing.roll(0, true); c[s.id] = (c[s.id] || 0) + 1; }
    const lucky = {}; for (let i = 0; i < 4000; i++) { const s = Fishing.roll(3, true); const k = /^(cod|salmon|tropical_fish|pufferfish)$/.test(s.id) ? 'fish' : /^(name_tag|saddle|bow|fishing_rod|enchanted_book|nautilus_shell)$/.test(s.id) && (s.ench || s.stored || s.id === 'name_tag' || s.id === 'saddle' || s.id === 'nautilus_shell') ? 'treasure' : 'junk'; lucky[k] = (lucky[k] || 0) + 1; }
    const closed = {}; for (let i = 0; i < 2000; i++) { const s = Fishing.roll(0, false); if (/^(name_tag|saddle|nautilus_shell)$/.test(s.id)) closed.t = (closed.t || 0) + 1; }
    const book = Fishing.make(['book', 1, 0, { ench: 30 }]);
    return { cod: c.cod / 4000, salmon: c.salmon / 4000, lucky, closed, book };
  });
  check('fishing loot: about 51% cod, luck raises treasure, closed water has none', r.cod > 0.45 && r.cod < 0.57 && r.lucky.treasure > 4000 * 0.09 && !r.closed.t && r.book.id === 'enchanted_book', r);
  // --- hooking a mob pulls it ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const c = spawn('cow', 4, 0); c.noAI = true; p.yaw = -Math.PI / 2; p.pitch = -0.1;
    g.useCooldown = 0; g.useItem(p.heldStack(), null, 'main'); const h = p.fishing; for (let i = 0; i < 30 && h.state !== 'hooked'; i++) g.tick();
    const st = h.state; const z0 = c.x; g.useCooldown = 0; g.useItem(p.heldStack(), null, 'main'); T(3);
    return { st, moved: z0 - c.x };
  });
  check('the bobber hooks a mob and reeling pulls it in', r.st === 'hooked' && r.moved > 0.1, r);
  await page.evaluate(() => { const g = Game.instance; const p = g.player; for (const e of g.entities) if (e.isMob) e.removed = true; p.yaw = 0; p.pitch = -0.25; g.useCooldown = 0; g.useItem(p.heldStack(), null, 'main'); T(40); });
  await H.shot(page, 'fish_cast');
  await page.evaluate(() => { const g = Game.instance; g.thirdPerson = 2; });
  await H.shot(page, 'fish_cast3');
  await page.evaluate(() => { const g = Game.instance; g.thirdPerson = 0; g.useCooldown = 0; g.useItem(g.player.heldStack(), null, 'main'); });
  // --- crossbow: charge, load, shoot with multishot and piercing ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; p.inv.fill(null); p.inv[0] = makeStack('crossbow', 1); p.inv[0].ench = { multishot: 1 }; p.inv[3] = makeStack('arrow', 5); p.selected = 0;
    const s = p.inv[0]; g.mouse.r = true; g.useItem(s, null, 'main'); for (let i = 0; i < 30; i++) g.tickUse(); g.mouse.r = false; g.tickUse();
    const loaded = s.charged && s.charged.length, ammo = p.inv[3].count, key = stackMeshKey(s), tip = itemTooltipLines(s).map(l => l.text);
    const a0 = g.entities.filter(e => e.type === 'arrow').length; g.useItem(s, null, 'main'); const shot = g.entities.filter(e => e.type === 'arrow').length - a0;
    // quick charge 3 loads instantly
    const q = makeStack('crossbow', 1); q.ench = { quick_charge: 3 }; p.inv[1] = q; p.selected = 1; g.mouse.r = true; g.useItem(q, null, 'main'); for (let i = 0; i < 10; i++) g.tickUse(); g.mouse.r = false; g.tickUse();
    return { loaded, ammo, key, tip, shot, qc: q.charged && q.charged.length, dmg: s.damage };
  });
  check('crossbow loads (Multishot uses one arrow for three), fires three, Quick Charge III loads in half a second', r.loaded === 3 && r.ammo === 4 && r.key === 'xb_arrow' && r.shot === 3 && r.qc === 1 && r.dmg === 3 && r.tip.some(t => /Arrow/.test(t)), r);
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; for (const e of g.entities) if (e.isMob || e.type === 'arrow') e.removed = true; T(1);
    const a = spawn('pig', 4, 0), b = spawn('pig', 6, 0), c = spawn('pig', 8, 0); for (const m of [a, b, c]) { m.noAI = true; m.z = p.z; m.health = 100; }
    const s = makeStack('crossbow', 1); s.ench = { piercing: 2 }; s.charged = [makeStack('arrow', 1)]; p.inv[0] = s; p.selected = 0; p.yaw = -Math.PI / 2; p.pitch = -0.12;
    g.useItem(s, null, 'main'); T(20); return { a: a.health, b: b.health, c: c.health };
  });
  check('Piercing II passes through three pigs', r.a < 100 && r.b < 100 && r.c < 100, r);
  // --- enchantments ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player;
    // Mending: an orb repairs instead of giving xp
    const sw = makeStack('iron_sword', 1); sw.damage = 50; sw.ench = { mending: 1 }; p.inv[0] = sw; p.selected = 0; const xp0 = p.xpTotal || p.totalXP || p.xp || 0; const lv0 = p.xpLevel;
    const orb = new XPOrb(g, p.dim, p.x, p.y + 0.5, p.z, 7); orb.age = 10; g.addEntity(orb); T(5);
    const mend = sw.damage;
    // treasure never from the table, sometimes from loot
    let tableT = 0, lootT = 0; for (let i = 0; i < 400; i++) { const r1 = new JavaRandom(i); for (const [k] of selectEnchantments(r1, 'book', 30)) if (TREASURE_ENCH.has(k)) tableT++; for (const [k] of selectEnchantments(new JavaRandom(i), 'book', 30, true)) if (TREASURE_ENCH.has(k)) lootT++; }
    // Frost Walker
    const [bx, by, bz] = POND; const home = [p.x, p.y, p.z]; g.dim.setBlock(bx, by, bz, mkb(BID.stone, 0)); p.x = bx + 0.5; p.z = bz + 0.5; p.y = by + 1; p.vx = p.vy = p.vz = 0; p.onGround = true; p.armor[3] = makeStack('diamond_boots', 1); p.armor[3].ench = { frost_walker: 2 };
    T(2); let ice = 0; for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) if ((g.dim.getBlock(bx + x, by, bz + z) & ID_MASK) === BID.frosted_ice) ice++;
    p.armor[3] = null; p.x = home[0]; p.y = home[1]; p.z = home[2]; T(400); let left = 0; for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) if ((g.dim.getBlock(bx + x, by, bz + z) & ID_MASK) === BID.frosted_ice) left++;
    // Curse of Binding
    p.armor[0] = makeStack('iron_helmet', 1); p.armor[0].ench = { binding_curse: 1 }; UI.open('inventory'); UI.slotClick({ c: 'armor', i: 0 }, { button: 0 }); const bound = !!p.armor[0] && !p.cursor; UI.close(); if (UI.screen) UI.close(); p.armor[0] = null;
    return { dead: p.dead, scr: UI.screen, mend, tableT, lootT, ice, left, bound, st: vanillaState(BLOCKS[BID.frosted_ice], mkb(BID.frosted_ice, 2)) };
  });
  check('Mending repairs from orbs, treasure only from loot, Frost Walker freezes and melts, Binding holds', r.mend < 50 && r.tableT === 0 && r.lootT > 0 && r.ice > 10 && r.left < r.ice && r.bound && r.st.props.age === '2', r);
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; p.y = g.dim.heightAt(Math.floor(p.x), Math.floor(p.z)) + 1;
    if (UI.screen) UI.close();
    // Swift Sneak and soul sand / Soul Speed
    const run = (setup) => { const x0 = p.x, z0 = p.z; setup(); p.vx = p.vz = 0; for (let i = 0; i < 40; i++) { g.keys[KB.code('forward')] = true; g.tick(); } g.keys[KB.code('forward')] = false; const d = Math.hypot(p.x - x0, p.z - z0); p.sneaking = false; return d; };
    p.yaw = Math.PI / 2;
    const sneak = run(() => { p.armor[2] = null; g.keys[KB.code('sneak')] = true; }); g.keys[KB.code('sneak')] = false;
    const swift = run(() => { p.armor[2] = makeStack('iron_leggings', 1); p.armor[2].ench = { swift_sneak: 3 }; g.keys[KB.code('sneak')] = true; }); g.keys[KB.code('sneak')] = false;
    const floorY = Math.floor(p.y) - 1; for (let x = -60; x <= 60; x++) for (let z = -3; z <= 3; z++) g.dim.setBlock(Math.floor(p.x) + x, floorY, Math.floor(p.z) + z, mkb(BID.soul_sand, 0));
    const sand = run(() => { p.armor[3] = null; }); const soul = run(() => { p.armor[3] = makeStack('iron_boots', 1); p.armor[3].ench = { soul_speed: 3 }; });
    return { sneak, swift, sand, soul, scr: UI.screen, dead: p.dead, inp: JSON.stringify(p.input), paused: g.paused, locked: g.pointerLocked };
  });
  check('Swift Sneak speeds sneaking, soul sand slows, Soul Speed outpaces it', r.swift > r.sneak * 1.8 && r.soul > r.sand * 1.5, r);
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; for (const e of g.entities) if (e.isMob) e.removed = true; T(1);
    const t = spawn('pig', 0, -2), n = spawn('pig', 0.8, -2.2); for (const m of [t, n]) { m.noAI = true; m.health = 100; }
    p.inv[0] = makeStack('diamond_sword', 1); p.inv[0].ench = { sweeping_edge: 3 }; p.selected = 0; p.attackTicker = 100; p.onGround = true; p.sprinting = false; p.prevWalkDist = p.walkDist; p.fallDistance = 0;
    g.attack(t); return { t: 100 - t.health, n: 100 - n.health };
  });
  check('Sweeping Edge III: the bystander takes 1 + 75% of the damage', r.n > 4 && r.n < r.t, r);
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
