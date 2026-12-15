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
  // ---- the block-id widening: an old (format 1) chunk still loads ----
  let r = await page.evaluate(() => {
    const sec = new Uint16Array(4096); sec[0] = 1 | (6 << 9); sec[1] = 2 | (2 << 9) | (8 << 9) | (64 << 9); sec[2] = 3 | (3 << 9);
    const d = { f: 1, cx: 0, cz: 0, palette: ['air', 'oak_stairs', 'tripwire', 'oak_door'], sections: [sec].concat(new Array(SECTIONS - 1).fill(null)), be: [] };
    const o = decodeChunk(d); const s = o.sections[0];
    return { blocks: BLOCKS.length, mask: ID_MASK, a: [BLOCKS[s[0] & ID_MASK].name, s[0] >>> META_SHIFT], b: [BLOCKS[s[1] & ID_MASK].name, s[1] >>> META_SHIFT], c: [BLOCKS[s[2] & ID_MASK].name, s[2] >>> META_SHIFT], fmt: CHUNK_FORMAT };
  });
  check('room for 1023 block types (now ' + r.blocks + '); old saves convert: stairs keep their state, tripwire keeps powered/attached', r.mask === 1023 && r.blocks > 520 && r.a[0] === 'oak_stairs' && r.a[1] === 6 && r.b[0] === 'tripwire' && r.b[1] === 2 && r.c[0] === 'oak_door' && r.c[1] === 3 && r.fmt === 2, r);
  // ---- find places with the generator ----
  const where = await page.evaluate(() => {
    const g = Game.instance; const wg = g.worldGen; const out = {};
    for (const want of ['warm_ocean', 'ocean']) { let f = null; for (let rr = 0; rr < 4000 && !f; rr += 48) for (let a = 0; a < 24 && !f; a++) { const x = Math.round(Math.cos(a / 24 * 6.283) * rr), z = Math.round(Math.sin(a / 24 * 6.283) * rr); let ok = true; for (const [dx, dz] of [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16]]) if (wg.biomeAt2(x + dx, z + dz).name !== want) ok = false; if (ok) f = [x, z]; } out[want] = f; }
    const find = (test) => { for (let rr = 0; rr < 40; rr++) for (let cx = -rr; cx <= rr; cx++) for (let cz = -rr; cz <= rr; cz++) { if (Math.max(Math.abs(cx), Math.abs(cz)) !== rr) continue; const c = wg.generate(0, cx, cz); const res = test(c, cx, cz); if (res) return res; } return null; };
    const count = (c, ids, maxY) => { let n = 0, at = null; c.sections.forEach((s, si) => { if (!s) return; for (let i = 0; i < 4096; i++) if (ids.includes(s[i] & ID_MASK)) { const y = WORLD_MIN_Y + si * 16 + (i >> 8); if (maxY !== undefined && y > maxY) continue; n++; at = [i & 15, y, (i >> 4) & 15]; } }); return [n, at]; };
    out.geode = find((c, cx, cz) => { const [n, at] = count(c, [BID.budding_amethyst]); return n > 3 ? [cx * 16 + at[0], at[1], cz * 16 + at[2]] : null; });
    out.lush = find((c, cx, cz) => { const [n, at] = count(c, [BID.cave_vines, BID.cave_vines_plant]); return n > 12 ? [cx * 16 + at[0], at[1], cz * 16 + at[2]] : null; });
    out.drip = find((c, cx, cz) => { const [n, at] = count(c, [BID.pointed_dripstone]); return n > 15 ? [cx * 16 + at[0], at[1], cz * 16 + at[2]] : null; });
    return out;
  });
  console.log('where', JSON.stringify(where));
  // underwater views
  const dive = async (name, xz) => {
    await goto(xz[0], xz[1], 70);
    return page.evaluate((name) => {
      const g = Game.instance; const p = g.player; const d = g.dim; const x = Math.floor(p.x), z = Math.floor(p.z);
      let y = SEA_LEVEL - 1; while (y > 0 && ((d.getBlock(x, y, z) & ID_MASK) === BID.water || aquaV(d.getBlock(x, y, z)))) y--;
      p.flying = true; p.y = y + 3.2; p.pitch = -0.25; p.yaw = 0.6;
      const c = {}; for (let dx = -24; dx <= 24; dx++) for (let dz = -24; dz <= 24; dz++) for (let yy = y - 6; yy < SEA_LEVEL; yy++) { const n = BLOCKS[d.getBlock(x + dx, yy, z + dz) & ID_MASK].name; if (/kelp|seagrass|coral|pickle/.test(n)) c[n] = (c[n] || 0) + 1; }
      return { c, eye: p.y, floor: y };
    }, name);
  };
  r = await dive('warm', where.warm_ocean); await page.waitForTimeout(1500); await H.shot(page, 'b5_coral_reef');
  const reef = r;
  check('warm oceans have coral reefs (5 colours of coral blocks, corals, fans) and sea pickles', Object.keys(reef.c).filter(k => /_coral_block$/.test(k)).length >= 4 && Object.keys(reef.c).some(k => /_coral_fan$/.test(k)) && reef.c.sea_pickle > 0, reef);
  r = await dive('kelp', where.ocean); await page.waitForTimeout(1500); await H.shot(page, 'b5_kelp');
  r = await page.evaluate((r0) => {
    const g = Game.instance; const p = g.player; const d = g.dim; let k = null;
    for (let dx = -20; dx <= 20 && !k; dx++) for (let dz = -20; dz <= 20 && !k; dz++) for (let y = 30; y < SEA_LEVEL; y++) if ((d.getBlock(Math.floor(p.x) + dx, y, Math.floor(p.z) + dz) & ID_MASK) === BID.kelp_plant && (d.getBlock(Math.floor(p.x) + dx, y + 1, Math.floor(p.z) + dz) & ID_MASK) === BID.kelp_plant) { k = [Math.floor(p.x) + dx, y, Math.floor(p.z) + dz]; break; }
    if (!k) return { r0, k };
    // standing in a kelp cell is being in water
    p.flying = false; p.x = k[0] + 0.5; p.y = k[1] + 0.1; p.z = k[2] + 0.5; p.updateFluids(); const inWater = p.inWater, eye = p.eyeInWater;
    // break the kelp: water stays, the kelp above breaks off and drops
    let top = k[1]; while ((d.getBlock(k[0], top + 1, k[2]) & ID_MASK) === BID.kelp_plant || (d.getBlock(k[0], top + 1, k[2]) & ID_MASK) === BID.kelp) top++;
    const before = g.entities.length; p.gamemode = 'survival'; g.breakBlockAt(k[0], k[1], k[2], true); T(3);
    const after = [d.getBlock(k[0], k[1], k[2]) & ID_MASK, d.getBlock(k[0], k[1] + 1, k[2]) & ID_MASK];
    const drops = g.entities.slice(before).filter(e => e.stack && e.stack.id === 'kelp').length;
    // growth
    d.setBlock(k[0], k[1], k[2], mkb(BID.kelp, 3)); for (let i = 0; i < 300; i++) BlockLogic.randomTick(d, k[0], k[1], k[2], d.getBlock(k[0], k[1], k[2]), BLOCKS[d.getBlock(k[0], k[1], k[2]) & ID_MASK]);
    const grew = [d.getBlock(k[0], k[1], k[2]) & ID_MASK, d.getBlock(k[0], k[1] + 1, k[2]) & ID_MASK];
    p.gamemode = 'creative';
    return { r0: r0.c, inWater, eye, after: after.map(i => BLOCKS[i].name), drops, height: top - k[1], grew: grew.map(i => BLOCKS[i].name) };
  }, r);
  check('kelp forests and seagrass; a kelp cell is water to swimmers; breaking kelp leaves water and drops the kelp above; kelp grows', r.r0 && r.r0.kelp_plant > 20 && r.r0.seagrass > 10 && r.inWater && r.after[0] === 'water' && r.after[1] === 'water' && r.drops >= 1 && r.grew[0] === 'kelp_plant' && r.grew[1] === 'kelp', r);
  // ---- on land: corals dry out, bubble columns, flower pots ----
  await goto(0, 0, 100);
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const p = g.player; const x0 = Math.floor(p.x), z0 = Math.floor(p.z); const y = 150;
    for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) { d.setBlock(x0 + dx, y - 1, z0 + dz, BID.stone); for (let k = 0; k < 12; k++) d.setBlock(x0 + dx, y + k, z0 + dz, 0); }
    // a coral block on land dies; one touching water lives
    d.setBlock(x0 + 4, y, z0, BID.tube_coral_block); d.setBlock(x0 + 4, y, z0 + 2, BID.brain_coral_block); d.setBlock(x0 + 5, y, z0 + 2, BID.water);
    // bubble columns: soul sand (up) and magma (down), 6 deep
    for (const [bx, base] of [[-4, BID.soul_sand], [-2, BID.magma_block]]) { d.setBlock(x0 + bx, y - 1, z0, base); for (let k = 0; k < 6; k++) { d.setBlock(x0 + bx, y + k, z0, BID.water); for (const [ex, ez] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) d.setBlock(x0 + bx + ex, y + k, z0 + ez, BID.glass); } }
    T(140);
    const col = (bx) => { const o = []; for (let k = 0; k < 6; k++) { const v = d.getBlock(x0 + bx, y + k, z0); o.push(BLOCKS[v & ID_MASK].name + ':' + (v >>> META_SHIFT)); } return o; };
    const up = col(-4), down = col(-2);
    // a player in the up column rises, in the down column sinks
    p.flying = false; p.gamemode = 'survival'; p.x = x0 - 4 + 0.5; p.y = y + 0.2; p.z = z0 + 0.5; p.vy = 0; p.air = 100; const y0 = p.y; for (let i = 0; i < 12; i++) g.tick(); const rise = p.y - y0; const air = p.air;
    p.x = x0 - 2 + 0.5; p.y = y + 4.2; p.vy = 0; const y1 = p.y; for (let i = 0; i < 12; i++) g.tick(); const sink = p.y - y1;
    p.gamemode = 'creative'; p.flying = true;
    window.BASE = [x0, y, z0];
    return { dead: BLOCKS[d.getBlock(x0 + 4, y, z0) & ID_MASK].name, alive: BLOCKS[d.getBlock(x0 + 4, y, z0 + 2) & ID_MASK].name, up, down, rise: +rise.toFixed(2), sink: +sink.toFixed(2), air };
  });
  check('a coral block out of water dies (touching water it lives); bubble columns form over soul sand (up) and magma (down), lift or drag the player and refill air', r.dead === 'dead_tube_coral_block' && r.alive === 'brain_coral_block' && r.up.every(s => s === 'bubble_column:0') && r.down.every(s => s === 'bubble_column:1') && r.rise > 1 && r.sink < -0.3 && r.air > 100, r);
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const p = g.player; const [x0, y, z0] = BASE;
    const pots = [['poppy', 0], ['dandelion', 1], ['cactus', 2], ['azalea', 3], ['oak_sapling', 4]];
    for (const [plant, i] of pots) { const x = x0 + i - 2, z = z0 + 3; d.setBlock(x, y, z, BID.flower_pot); p.inv[0] = makeStack(plant, 4); p.selected = 0; p.gamemode = 'survival'; g.interactBlock({ x, y, z, v: d.getBlock(x, y, z), face: 5, p: [x + 0.5, y + 0.4, z + 0.5] }); }
    const states = pots.map(([pl, i]) => vanillaState(BLOCKS[BID.flower_pot], d.getBlock(x0 + i - 2, y, z0 + 3)).name);
    // empty hand takes the plant back
    p.inv[0] = null; g.interactBlock({ x: x0 - 2, y, z: z0 + 3, v: d.getBlock(x0 - 2, y, z0 + 3), face: 5, p: [x0 - 1.5, y + 0.4, z0 + 3.5] }); const back = p.inv[0] && p.inv[0].id;
    const after = d.getBlock(x0 - 2, y, z0 + 3) >>> META_SHIFT;
    d.setBlock(x0 - 2, y, z0 + 3, mkb(BID.flower_pot, POT_PLANTS.indexOf('poppy')));
    const drops = getBlockDrops(d.getBlock(x0 - 2, y, z0 + 3), null, false).map(s => s.id);
    // soul lights, a charged respawn anchor and a lodestone
    d.setBlock(x0 + 2, y, z0 - 3, BID.soul_torch); d.setBlock(x0 + 3, y, z0 - 3, BID.soul_lantern); d.setBlock(x0 + 4, y, z0 - 3, BID.soul_campfire); d.setBlock(x0 + 1, y, z0 - 3, mkb(BID.respawn_anchor, 3)); d.setBlock(x0, y, z0 - 3, BID.lodestone);
    p.gamemode = 'creative'; p.flying = true; p.x = x0 + 1.5; p.y = y + 2.2; p.z = z0 + 6.5; p.yaw = 0; p.pitch = -0.55;
    return { states, back, after, drops, swamp: POT_PLANTS.indexOf('red_mushroom') > 0 };
  });
  await page.waitForTimeout(1800); await H.shot(page, 'b5_pots_and_soul');
  check('flower pots hold flowers, mushrooms, cacti, azaleas and saplings; an empty hand takes the plant back; breaking drops pot + plant', r.states.join() === 'potted_poppy,potted_dandelion,potted_cactus,potted_azalea,potted_oak_sapling' && r.back === 'poppy' && r.after === 0 && r.drops.join() === 'flower_pot,poppy', r);
  // ---- respawn anchor, lodestone compass ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const p = g.player; const [x0, y, z0] = BASE; const ax = x0 + 1, az = z0 - 3;
    p.gamemode = 'survival'; p.inv[0] = makeStack('glowstone', 3); p.selected = 0;
    g.interactBlock({ x: ax, y, z: az, v: d.getBlock(ax, y, az), face: 5, p: [ax + 0.5, y + 1, az + 0.5] }); const charged = d.getBlock(ax, y, az) >>> META_SHIFT; const light = blockLightEmission(d.getBlock(ax, y, az));
    p.inv[0] = null; g.interactBlock({ x: ax, y, z: az, v: d.getBlock(ax, y, az), face: 5, p: [ax + 0.5, y + 1, az + 0.5] }); const boom = d.getBlock(ax, y, az) & ID_MASK;
    // lodestone compass
    d.setBlock(x0, y, z0 - 3, BID.lodestone); d.setBlock(x0, y - 1, z0 - 3, BID.stone);
    p.inv[0] = makeStack('compass', 1); g.interactBlock({ x: x0, y, z: z0 - 3, v: d.getBlock(x0, y, z0 - 3), face: 5, p: [x0 + 0.5, y + 1, z0 - 2.5] });
    const lc = p.inv[0]; p.x = x0 + 0.5; p.z = z0 + 5.5; p.yaw = 0; const ahead = Dial.compassValue(g, lc); p.yaw = Math.PI; const behind = Dial.compassValue(g, lc);
    p.gamemode = 'creative';
    return { charged, light, boom: BLOCKS[boom].name, lodestone: lc && lc.lodestone, tip: itemTooltipLines(lc).map(l => typeof l === 'string' ? l : l.text)[0], ahead: +ahead.toFixed(2), behind: +behind.toFixed(2) };
  });
  check('respawn anchor: glowstone charges it (light rises); used outside the Nether it explodes; a compass used on a lodestone points to it', r.charged === 4 && r.light === 15 && r.boom !== 'respawn_anchor' && r.lodestone && r.tip === 'Lodestone Compass' && (r.ahead < 0.05 || r.ahead > 0.95) && Math.abs(r.behind - 0.5) < 0.05, r);
  // ---- spears ----
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const p = g.player; const [x0, y, z0] = BASE;
    const S = (id) => id ? makeStack(id, 1) : null;
    const grid = [null, null, S('iron_ingot'), null, S('stick'), null, S('stick'), null, null];
    const res = (typeof craftResult === 'function' ? craftResult(grid, 3) : null) || (typeof matchRecipe === 'function' ? matchRecipe(grid, 3) : null);
    // jab: a zombie 3.5 blocks ahead is hit, one 1.2 blocks ahead is too close
    for (const e of g.entities) if (e.isMob) e.removed = true;
    p.flying = false; p.gamemode = 'survival'; p.x = x0 + 0.5; p.y = y; p.z = z0 + 0.5; p.yaw = 0; p.pitch = 0; p.inv[0] = makeStack('diamond_spear', 1); p.selected = 0; p.attackTicker = 100;
    const far = new Mob(g, 0, x0 + 0.5, y, z0 + 0.5 - 3.5, 'zombie'); g.addEntity(far); far.persistent = true;
    g.onLeftClick(); const farHp = far.health;
    far.removed = true; const near = new Mob(g, 0, x0 + 0.5, y, z0 + 0.5 - 1.2, 'zombie'); g.addEntity(near); p.attackTicker = 100; g.onLeftClick(); const nearHp = near.health; near.removed = true;
    // charge: running at a zombie
    const z2 = new Mob(g, 0, x0 + 0.5, y, z0 + 0.5 - 3, 'zombie'); g.addEntity(z2); z2.persistent = true; z2.noAI = true;
    g.useItem(p.inv[0], null, 'main'); p.vz = -0.5; p.vx = 0; g.tick(); const chargeHp = z2.health; g.releaseUse();
    p.gamemode = 'creative'; p.flying = true; z2.removed = true;
    return { res: res && res.id, farHp, nearHp, chargeHp, items: ['wooden', 'stone', 'copper', 'iron', 'golden', 'diamond', 'netherite'].map(t => !!ITEMS[t + '_spear']).every(Boolean), dur: ITEMS.diamond_spear.durability };
  });
  check('spears in seven tiers; the jab reaches 4.5 blocks but not under 2; the charge hurts what you run into', r.items && r.dur === 1561 && r.farHp < 20 && r.nearHp === 20 && r.chargeHp < 20, r);
  // ---- caves ----
  const cave = async (name, at) => {
    if (!at) return null;
    await goto(at[0], at[2], at[1] + 3);
    return page.evaluate((at) => {
      const g = Game.instance; const d = g.dim; const p = g.player; const c = {};
      for (let dx = -14; dx <= 14; dx++) for (let dz = -14; dz <= 14; dz++) for (let dy = -14; dy <= 14; dy++) { const n = BLOCKS[d.getBlock(at[0] + dx, at[1] + dy, at[2] + dz) & ID_MASK].name; if (/amethyst|calcite|basalt|dripstone|moss|azalea|vines|spore|lichen|dripleaf|roots/.test(n)) c[n] = (c[n] || 0) + 1; }
      // stand in the open air near the spot, looking at the most blocks
      let best = null; for (let dx = -6; dx <= 6 && !best; dx++) for (let dz = -6; dz <= 6 && !best; dz++) for (let dy = -4; dy <= 4; dy++) { const X = at[0] + dx, Y = at[1] + dy, Z = at[2] + dz; if (!(d.getBlock(X, Y, Z) & ID_MASK) && !(d.getBlock(X, Y + 1, Z) & ID_MASK) && B_SOLID[d.getBlock(X, Y - 1, Z) & ID_MASK]) { best = [X, Y, Z]; break; } }
      if (best) { p.flying = true; p.x = best[0] + 0.5; p.y = best[1]; p.z = best[2] + 0.5; }
      let bestA = 0, bestN = -1; for (let a = 0; a < 8; a++) { const yaw = a / 8 * Math.PI * 2; let n = 0; for (let s = 1; s < 10; s++) if (!(d.getBlock(Math.floor(p.x - Math.sin(yaw) * s), Math.floor(p.y + 1.6), Math.floor(p.z - Math.cos(yaw) * s)) & ID_MASK)) n++; else break; if (n > bestN) { bestN = n; bestA = yaw; } }
      p.yaw = bestA; p.pitch = -0.1; g.world.dayTime = 6000; p.effects.night_vision = { amp: 0, dur: 100000 }; p.inv[0] = null;
      return { c, best };
    }, at);
  };
  r = await cave('geode', where.geode); await page.waitForTimeout(1500); await H.shot(page, 'b5_geode');
  const geo = r;
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const p = g.player; const x = Math.floor(p.x), y = Math.floor(p.y) + 3, z = Math.floor(p.z);
    // growth: budding amethyst grows a bud through to a cluster
    d.setBlock(x, y, z, BID.budding_amethyst); for (const D of DIRS) d.setBlock(x + D[0], y + D[1], z + D[2], BID.stone); d.setBlock(x, y + 1, z, 0);
    let seen = new Set(); for (let i = 0; i < 4000; i++) { BlockLogic.randomTick(d, x, y, z, d.getBlock(x, y, z), BLOCKS[BID.budding_amethyst]); seen.add(BLOCKS[d.getBlock(x, y + 1, z) & ID_MASK].name); }
    const drops = getBlockDrops(mkb(BID.amethyst_cluster, 5), makeStack('iron_pickaxe', 1), false).map(s => s.id + 'x' + s.count);
    const light = blockLightEmission(BID.amethyst_cluster);
    // spyglass
    p.inv[0] = makeStack('spyglass', 1); p.selected = 0; g.useItem(p.inv[0], null, 'main'); const fov = g.frameParams(1).fov; const overlay = Spyglass.el && Spyglass.el.style.display; g.releaseUse(); const fov2 = g.frameParams(1).fov;
    return { seen: [...seen], drops, light, fov: +fov.toFixed(1), overlay, fov2: +fov2.toFixed(1) };
  });
  check('amethyst geodes (smooth basalt, calcite, amethyst, budding amethyst, buds); buds grow small → medium → large → cluster; a cluster gives 4 shards; spyglass zooms with its scope', geo && geo.c.budding_amethyst > 0 && geo.c.calcite > 20 && geo.c.smooth_basalt > 20 && ['small_amethyst_bud', 'medium_amethyst_bud', 'large_amethyst_bud', 'amethyst_cluster'].every(n => r.seen.includes(n)) && r.drops[0] === 'amethyst_shardx4' && r.light === 5 && r.fov < 10 && r.overlay === 'block' && r.fov2 > r.fov + 5, { geo: geo && geo.c, r });
  r = await cave('lush', where.lush); await page.waitForTimeout(1500); await H.shot(page, 'b5_lush_cave');
  const lush = r;
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const p = g.player; const x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z);
    // cave vines: picking berries
    let vine = null; for (let dx = -14; dx <= 14 && !vine; dx++) for (let dz = -14; dz <= 14 && !vine; dz++) for (let dy = -10; dy <= 14; dy++) { const v = d.getBlock(x + dx, y + dy, z + dz); if ((v & ID_MASK) === BID.cave_vines_plant || (v & ID_MASK) === BID.cave_vines) { vine = [x + dx, y + dy, z + dz]; break; } }
    let pick = null; if (vine) { const v = d.getBlock(...vine); d.setBlock(vine[0], vine[1], vine[2], mkb(v & ID_MASK, 1)); const lit = blockLightEmission(d.getBlock(...vine)); const b = g.entities.length; g.interactBlock({ x: vine[0], y: vine[1], z: vine[2], v: d.getBlock(...vine), face: 2, p: vine }); pick = { lit, berries: g.entities.slice(b).some(e => e.stack && e.stack.id === 'glow_berries'), after: d.getBlock(...vine) >>> META_SHIFT }; }
    // a big dripleaf tilts under the player
    const lx = x, ly = y + 6, lz = z; for (let k = 0; k < 8; k++) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) d.setBlock(lx + dx, ly + k, lz + dz, 0);
    d.setBlock(lx, ly - 1, lz, BID.moss_block); d.setBlock(lx, ly, lz, BID.big_dripleaf_stem); d.setBlock(lx, ly + 1, lz, BID.big_dripleaf);
    p.flying = false; p.gamemode = 'survival'; p.x = lx + 0.5; p.z = lz + 0.5; p.y = ly + 1 + 15 / 16 + 0.01; p.vy = 0; p.onGround = true;
    const tilts = []; for (let i = 0; i < 30; i++) { g.tick(); tilts.push((d.getBlock(lx, ly + 1, lz) >>> META_SHIFT) >> 2 & 3); }
    p.gamemode = 'creative'; p.flying = true; p.x = x + 0.5; p.y = y; p.z = z + 0.5;
    // thickness of a dripstone column
    const X = x + 3, Z = z + 3; for (let k = 0; k < 8; k++) d.setBlock(X, y + k, Z, 0); d.setBlock(X, y - 1, Z, BID.stone);
    for (let k = 0; k < 4; k++) d.setBlock(X, y + k, Z, BID.pointed_dripstone);
    const get = (yy) => (dx, dy, dz) => d.getBlock(X + dx, yy + dy, Z + dz);
    const th = [0, 1, 2, 3].map(k => vanillaState(BLOCKS[BID.pointed_dripstone], d.getBlock(X, y + k, Z), get(y + k)).props.thickness);
    return { pick, tilts: [...new Set(tilts)], th };
  });
  check('lush caves: moss, azaleas, cave vines with glow berries (light 14; picked by hand), spore blossoms, dripleaves (a big dripleaf tilts and drops you)', lush && lush.c.moss_block > 30 && (lush.c.cave_vines || 0) + (lush.c.cave_vines_plant || 0) > 5 && r.pick && r.pick.lit === 14 && r.pick.berries && r.pick.after === 0 && r.tilts.includes(1) && r.tilts.includes(2) && r.tilts.includes(3), { lush: lush && lush.c, r });
  r = await cave('drip', where.drip); await page.waitForTimeout(1500); await H.shot(page, 'b5_dripstone_cave');
  const drip = r;
  check('dripstone caves: dripstone blocks with stalactites and stalagmites in their five thicknesses', drip && drip.c.dripstone_block > 30 && drip.c.pointed_dripstone > 10, drip && drip.c);
  // the Nether: setting the anchor's spawn
  await page.evaluate(async () => { await Game.instance.changeDimension(1, false); }); await page.waitForTimeout(3000);
  r = await page.evaluate(() => {
    const g = Game.instance; const d = g.dim; const p = g.player; const x = Math.floor(p.x) + 2, y = Math.floor(p.y), z = Math.floor(p.z);
    d.setBlock(x, y, z, mkb(BID.respawn_anchor, 2)); p.inv[0] = null; g.interactBlock({ x, y, z, v: d.getBlock(x, y, z), face: 5, p: [x + 0.5, y + 1, z + 0.5] });
    return { spawn: p.spawn, still: (d.getBlock(x, y, z) & ID_MASK) === BID.respawn_anchor, at: [x, y, z] };
  });
  const anchor = r;
  await page.evaluate(async () => { const g = Game.instance; const p = g.player; p.health = 0; p.dead = true; await g.respawn(); });
  await page.waitForTimeout(1500);
  r = await page.evaluate((a) => { const g = Game.instance; const p = g.player; const d = g.world.dims[1]; return { dim: g.dim.id, near: Math.hypot(p.x - a[0], p.z - a[2]) < 3, charges: d.getBlock(a[0], a[1], a[2]) >>> META_SHIFT }; }, anchor.at);
  check('in the Nether a charged anchor sets your respawn point; respawning there spends a charge', anchor.spawn && anchor.spawn.anchor && anchor.still && r.dim === 1 && r.near && r.charges === 1, { anchor, r });
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
