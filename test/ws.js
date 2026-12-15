const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 600) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, flat: true, mode: 'survival', diff: 0 });
  await page.evaluate(() => { const g = Game.instance; g.world.rules.spawn_mobs = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); }; });
  const place = (id) => page.evaluate((id) => { const g = Game.instance; const p = g.player; const x = Math.floor(p.x) + 2, y = Math.floor(p.y), z = Math.floor(p.z); g.dim.setBlock(x, y, z, mkb(BID[id], 0)); g.interactBlock({ x, y, z, v: g.dim.getBlock(x, y, z), face: 1 }); return UI.screen; }, id);
  // --- smithing: netherite upgrade keeps enchantments and damage ---
  let scr = await place('smithing_table');
  let r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const d = UI.data;
    const sw = makeStack('diamond_sword', 1); sw.damage = 100; sw.ench = { sharpness: 5 }; sw.name = 'Edge';
    p.inv.fill(null); p.inv[0] = makeStack('netherite_upgrade_smithing_template', 2); p.inv[1] = sw; p.inv[2] = makeStack('netherite_ingot', 3);
    UI.quickMove({ c: 'inv', i: 0 }); UI.quickMove({ c: 'inv', i: 1 }); UI.quickMove({ c: 'inv', i: 2 });
    const res = UI.get({ c: 'ws' }); const shown = JSON.stringify(res);
    UI.slotClick({ c: 'ws' }, { button: 0, shiftKey: true });
    const got = p.inv.find(s => s && s.id === 'netherite_sword');
    return { res: shown, got: got && [got.damage, got.ench, got.name], left: d.tmp.map(s => s && s.id + ':' + s.count) };
  });
  check('smithing table upgrades diamond gear to netherite, keeping damage, enchantments and name', scr === 'smithing' && r.got && r.got[0] === 100 && r.got[1].sharpness === 5 && r.got[2] === 'Edge' && r.left[0] === 'netherite_upgrade_smithing_template:1' && r.left[2] === 'netherite_ingot:2', r);
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const d = UI.data; d.tmp = [makeStack('coast_armor_trim_smithing_template', 1), makeStack('iron_chestplate', 1), makeStack('gold_ingot', 1)];
    const res = UI.get({ c: 'ws' }); const tip = itemTooltipLines(res).map(l => l.text); const icon = !!Icons.forStack(res);
    d.tmp[2] = makeStack('stick', 1); const bad = UI.get({ c: 'ws' }); UI.updateWS(); const errShown = UI.wsErr ? UI.wsErr.style.display !== 'none' : null;
    const ttip = itemTooltipLines(makeStack('coast_armor_trim_smithing_template', 1)).map(l => l.text);
    return { trim: res && res.trim, tip, icon, bad, errShown, ttip };
  });
  check('armour trims: template + armour + material, tooltip and icon; error mark on a bad mix', r.trim && r.trim.pattern === 'coast' && r.trim.material === 'gold' && r.tip.some(t => /Coast Armor Trim/.test(t)) && r.tip.some(t => /Gold Material/.test(t)) && r.icon && !r.bad && r.errShown !== false && r.ttip.some(t => /Applies to/.test(t)), r);
  await page.evaluate(() => { const d = UI.data; d.tmp = [makeStack('coast_armor_trim_smithing_template', 1), makeStack('iron_chestplate', 1), makeStack('gold_ingot', 1)]; UI.updateWS(); UI.refresh(); });
  await H.shot(page, 'ws_smithing');
  await page.evaluate(() => UI.close());
  // --- grindstone ---
  scr = await place('grindstone');
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const d = UI.data;
    const a = makeStack('iron_pickaxe', 1); a.damage = 200; a.ench = { efficiency: 3, vanishing_curse: 1 }; const b = makeStack('iron_pickaxe', 1); b.damage = 150; b.ench = { unbreaking: 2 };
    d.tmp = [a, b]; const res = UI.get({ c: 'ws' });
    const orbs0 = g.entities.filter(e => e.type === 'xp').length; UI.slotClick({ c: 'ws' }, { button: 0, shiftKey: true }); const orbs = g.entities.filter(e => e.type === 'xp').length - orbs0;
    d.tmp = [Object.assign(makeStack('enchanted_book', 1), { stored: { sharpness: 3 } }), null]; const book = UI.get({ c: 'ws' });
    d.tmp = [makeStack('iron_pickaxe', 1), makeStack('diamond_pickaxe', 1)]; const mixed = UI.get({ c: 'ws' });
    return { dmg: res && res.damage, ench: res && res.ench, orbs, book: book && book.id, mixed };
  });
  // durability 250: (50 + 100 + 12) remaining -> damage 88
  check('grindstone combines durability, strips enchantments but keeps curses, gives xp; books become plain', scr === 'grindstone' && r.dmg === 88 && r.ench && r.ench.vanishing_curse === 1 && !r.ench.efficiency && r.orbs > 0 && r.book === 'book' && !r.mixed, r);
  await page.evaluate(() => { const d = UI.data; const a = makeStack('iron_pickaxe', 1); a.ench = { efficiency: 3 }; d.tmp = [a, null]; UI.updateWS(); UI.refresh(); });
  await H.shot(page, 'ws_grindstone');
  await page.evaluate(() => UI.close());
  // --- stonecutter ---
  scr = await place('stonecutter');
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const d = UI.data;
    p.inv.fill(null); p.inv[0] = makeStack('stone', 10); UI.quickMove({ c: 'inv', i: 0 });
    const list = UI.scList().map(([id, n]) => id + ':' + n);
    const iSlab = UI.scList().findIndex(e => e[0] === 'stone_brick_slab'); d.sel = iSlab; const res = UI.get({ c: 'ws' });
    UI.slotClick({ c: 'ws' }, { button: 0, shiftKey: false }); const cur = p.cursor && p.cursor.id + ':' + p.cursor.count; p.cursor = null;
    const cobble = (STONECUT.cobblestone || []).map(e => e[0]), copper = (STONECUT.copper_block || []).map(e => e.join(':')), deep = (STONECUT.cobbled_deepslate || []).length;
    return { n: list.length, list, res: res && res.id + ':' + res.count, cur, left: d.tmp[0] && d.tmp[0].count, cobble, copper, deep };
  });
  check('stonecutter: stone gives slabs (2), stairs, bricks and their slabs/stairs/walls, chiseled; one input per craft', scr === 'stonecutter' && r.list.includes('stone_slab:2') && r.list.includes('stone_bricks:1') && r.list.includes('stone_brick_wall:1') && r.res === 'stone_brick_slab:2' && r.cur === 'stone_brick_slab:2' && r.left === 9 && r.cobble.includes('cobblestone_wall'), r);
  await page.evaluate(() => { UI.data.sel = 2; UI.updateWS(); UI.refresh(); });
  await H.shot(page, 'ws_stonecutter');
  await page.evaluate(() => UI.close());
  r = await page.evaluate(() => { const g = Game.instance; const p = g.player; return { inv: p.inv.filter(Boolean).map(s => s.id + ':' + s.count) }; });
  check('closing the screens returns the inputs', r.inv.some(s => s === 'stone:9'), r);
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
