// Escape in a screen goes back to the game, even when the browser also reports the pointer lock as lost for the same press
const H = require('./harness');
const R = []; const check = (n, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (info !== undefined ? '  -> ' + JSON.stringify(info) : '')); };
(async () => {
  const { ctx, page, errs } = await H.open(process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html'));
  await H.world(page, { day: 6000, mode: 'survival', diff: 0, seed: '4242' }); await page.waitForTimeout(3000);
  const r = await page.evaluate(async () => {
    const g = Game.instance; const p = g.player; const d = g.dim; const x0 = Math.floor(p.x), z0 = Math.floor(p.z), y = Math.floor(p.y);
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const esc = async (lockLost) => { const o = { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true }; document.dispatchEvent(new KeyboardEvent('keydown', o)); if (lockLost) document.dispatchEvent(new Event('pointerlockchange')); await wait(60); document.dispatchEvent(new KeyboardEvent('keyup', o)); if (lockLost === 'late') document.dispatchEvent(new Event('pointerlockchange')); await wait(200); };
    const out = {}; let req = 0; const rq = g.canvas.requestPointerLock.bind(g.canvas); g.canvas.requestPointerLock = function () { req++; try { return rq.apply(null, arguments); } catch (e) { } };
    for (const [name, open] of [['inventory', () => UI.open('inventory')], ['chest', () => { d.setBlock(x0 + 2, y, z0, BID.chest); g.interactBlock({ x: x0 + 2, y, z: z0, v: d.getBlock(x0 + 2, y, z0), face: 4, t: 1 }); }], ['crafting', () => { d.setBlock(x0 + 2, y, z0, BID.crafting_table); g.interactBlock({ x: x0 + 2, y, z: z0, v: d.getBlock(x0 + 2, y, z0), face: 4, t: 1 }); }]]) {
      for (const mode of [false, true, 'late']) { UI.close(); await wait(1200); open(); await wait(200); const s = UI.screen; await esc(mode); out[name + ':' + mode] = s + '->' + UI.screen; }
    }
    // Escape out of a screen takes the mouse back once the key is up; a lock the browser drops right after is taken back
    UI.close(); await wait(3000); UI.open('inventory'); await wait(200); req = 0; await esc(false); await wait(200); out.escReq = req; out.hint = typeof g._needClick;
    req = 0; document.dispatchEvent(new Event('pointerlockchange')); await wait(300); out.bounceReq = req; out.bounceScreen = UI.screen;
    await wait(3000); UI.open('inventory'); await wait(200); req = 0; const o = { code: 'KeyE', key: 'e', bubbles: true, cancelable: true }; document.dispatchEvent(new KeyboardEvent('keydown', o)); await wait(50); document.dispatchEvent(new KeyboardEvent('keyup', o)); await wait(100); out.eClose = UI.screen; out.eReq = req;
    // in the game, losing the lock (the browser's own Escape) still opens the Game Menu
    UI.close(); await wait(3000); document.dispatchEvent(new Event('pointerlockchange')); await wait(100); out.inGame = UI.screen;
    UI.close(); await wait(3000); await esc(false); out.escInGame = UI.screen;
    return out;
  });
  check('Escape in a screen returns to the game', Object.entries(r).filter(([k]) => k.includes(':')).every(([, v]) => /->null$/.test(v)), r);
  check('Escape (or losing the lock) in the game opens the Game Menu', r.inGame === 'pause' && r.escInGame === 'pause', r);
  check('Escape from a screen takes the mouse back; a lock lost right after is taken back, not the Game Menu', r.escReq >= 1 && r.hint === 'undefined' && r.bounceReq >= 1 && r.bounceScreen === null && r.eClose === null && r.eReq === 1, r);
  check('no page errors', errs.length === 0, errs.slice(0, 3));
  console.log(`${R.filter(Boolean).length}/${R.length} passed`); await ctx.close(); process.exit(0);
})();
