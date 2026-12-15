const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 600) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, flat: false, mode: 'survival', diff: 0, seed: 12345 });
  await page.evaluate(() => { const g = Game.instance; g.world.rules.spawn_mobs = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); }; });
  // --- make a map and let it fill ---
  let r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; p.inv.fill(null); p.inv[0] = makeStack('map', 2); p.selected = 0;
    g.useItem(p.heldStack(), null, 'main'); const m = p.inv.find(s => s && s.id === 'filled_map');
    p.selected = p.inv.indexOf(m); T(40);
    const d = Maps.get(g, m.map); let filled = 0, distinct = new Set(); for (const v of d.px) if (v) { filled++; distinct.add(v); }
    const name = itemName(m.id, m), tip = itemTooltipLines(m).map(l => l.text);
    const cx = d.cx, cz = d.cz;
    return { id: m.map, filled, distinct: distinct.size, name, tip, cx, cz, left: p.inv[0] && p.inv[0].count, view: document.querySelector('canvas.heldmap') && document.querySelector('canvas.heldmap').style.display };
  });
  check('an empty map becomes Map #0 and fills in around the holder with shaded colours', r.filled > 3000 && r.distinct > 5 && /Map #0/.test(r.name) && r.tip.some(t => /Scaling at 1:1/.test(t)) && r.left === 1 && r.view === '', r);
  await H.shot(page, 'map_held');
  // --- saving and loading the pixels ---
  r = await page.evaluate(() => { const g = Game.instance; const meta = g.worldMeta(); const d = meta.maps[0]; return { has: !!(d && d.data && d.data.length > 1000), keys: Object.keys(d || {}) }; });
  check('map pixels are saved in the world', r.has && !r.keys.includes('px'), r);
  // --- cartography table: zoom, copy, lock ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const x = Math.floor(p.x) + 2, y = Math.floor(p.y), z = Math.floor(p.z);
    g.dim.setBlock(x, y, z, mkb(BID.cartography_table, 0)); g.interactBlock({ x, y, z, v: g.dim.getBlock(x, y, z), face: 1 });
    const m = p.inv.find(s => s && s.id === 'filled_map'); const d = UI.data;
    d.tmp = [Object.assign({}, m), makeStack('paper', 1)]; UI.slotClick({ c: 'ws' }, { button: 0, shiftKey: false }); const z1 = p.cursor; p.cursor = null;
    const zd = Maps.get(g, z1.map);
    d.tmp = [Object.assign({}, m), makeStack('map', 1)]; const copy = UI.get({ c: 'ws' });
    d.tmp = [Object.assign({}, m), makeStack('glass_pane', 1)]; UI.slotClick({ c: 'ws' }, { button: 0, shiftKey: false }); const lk = p.cursor; p.cursor = null; const ld = Maps.get(g, lk.map);
    d.tmp = [Object.assign({}, lk), makeStack('paper', 1)]; const noZoomLocked = UI.get({ c: 'ws' });
    UI.updateWS(); d.tmp = [Object.assign({}, m), makeStack('paper', 1)]; UI.updateWS(); UI.refresh();
    return { scr: UI.screen, zscale: zd.scale, zid: z1.map, copy: copy && [copy.count, copy.map], locked: ld.locked, lockSame: ld.px.every((v, i) => v === Maps.get(g, m.map).px[i]), noZoomLocked };
  });
  check('cartography table zooms out (new map, scale 1), copies (2), locks (a frozen copy)', r.scr === 'cartography' && r.zscale === 1 && r.zid !== 0 && r.copy && r.copy[0] === 2 && r.locked && r.lockSame && !r.noZoomLocked, r);
  await H.shot(page, 'map_cartography');
  await page.evaluate(() => UI.close());
  // --- compass and clock ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const sp = g.world.spawn; p.x = sp.x + 0.5; p.z = sp.z + 20.5; // spawn is to the north
    p.yaw = 0; const ahead = Dial.compassValue(g, { id: 'compass' }); p.yaw = Math.PI / 2; const left = Dial.compassValue(g, { id: 'compass' });
    g.world.dayTime = 6000; const noon = Dial.clockValue(g); g.world.dayTime = 18000; const night = Dial.clockValue(g);
    const k1 = stackMeshKey(makeStack('compass', 1)); const k2 = stackMeshKey(makeStack('clock', 1));
    const im = VM.enabled ? VItemModels.get('clock', null, 'ck0') : null;
    return { ahead, left, noon, night, k1, k2, model: im && im.model };
  });
  check('compass points to spawn relative to facing, the clock follows the day', (r.ahead < 0.02 || r.ahead > 0.98) && Math.abs(r.left - 0.25) < 0.02 && (r.noon < 0.02 || r.noon > 0.98) && Math.abs(r.night - 0.5) < 0.02 && /^cp\d+/.test(r.k1) && /^ck\d+/.test(r.k2), r);
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
