const H = require('./harness');
const R = [];
const check = (name, ok, info) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  -> ' + JSON.stringify(info).slice(0, 600) : '')); };
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000, flat: true, mode: 'survival', diff: 0 });
  await page.evaluate(() => { const g = Game.instance; g.world.rules.spawn_mobs = false; window.T = (n) => { for (let i = 0; i < n; i++) g.tick(); }; });
  // --- write, turn pages, sign ---
  let r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; p.inv.fill(null); p.inv[0] = makeStack('writable_book', 1); p.selected = 0;
    g.useItem(p.heldStack(), null, 'main'); const scr1 = UI.screen;
    const ta = document.querySelector('textarea.booktext'); ta.value = 'Day one. Found iron.'; ta.dispatchEvent(new Event('input'));
    document.querySelectorAll('.bookarrow')[1].dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    const ta2 = document.querySelector('textarea.booktext'); ta2.value = 'Day two.'; ta2.dispatchEvent(new Event('input'));
    // too long for the page: rejected
    ta2.value = 'x'.repeat(1100); ta2.dispatchEvent(new Event('input')); const kept = ta2.value;
    const ind = document.querySelector('.bookind').textContent;
    const btns = [...document.querySelectorAll('.bookscr button')].map(b => b.textContent);
    [...document.querySelectorAll('.bookscr button')].find(b => /Sign/.test(b.textContent)).click();
    const scr2 = UI.screen; const inp = document.querySelector('.bookwin input'); inp.value = 'My Journal'; inp.dispatchEvent(new Event('input'));
    [...document.querySelectorAll('.bookscr button')].find(b => /Sign and Close/.test(b.textContent)).click();
    const w = p.inv[0]; return { scr1, scr2, ind, btns, kept, w: w && [w.id, w.title, w.author, w.pages, w.generation], name: w && itemName(w.id, w), tip: w && itemTooltipLines(w).map(l => l.text) };
  });
  check('book and quill: write pages, page limit, sign into a written book with title, author and generation', r.scr1 === 'book_edit' && r.scr2 === 'book_sign' && r.w && r.w[0] === 'written_book' && r.w[1] === 'My Journal' && r.w[3].length === 2 && r.w[3][0] === 'Day one. Found iron.' && r.kept === 'Day two.' && r.name === 'My Journal' && r.tip.some(t => /^by /.test(t)) && r.tip.some(t => /Original/.test(t)), r);
  await page.evaluate(() => { const g = Game.instance; g.useItem(g.player.heldStack(), null, 'main'); });
  await H.shot(page, 'book_view');
  await page.evaluate(() => UI.close());
  // --- copying ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; UI.open('crafting'); const grid = UI.craftGrid; grid[0] = JSON.parse(JSON.stringify(p.inv[0])); grid[1] = makeStack('writable_book', 1); grid[2] = makeStack('writable_book', 1);
    const res = UI.craftResult(); UI.takeCraft(false); const cur = p.cursor; const back = grid[0];
    const copy2 = SpecialRecipes.match([Object.assign({}, cur, { count: 1 }), makeStack('writable_book', 1)]); const copy3 = copy2 && SpecialRecipes.match([Object.assign({}, copy2, { count: 1 }), makeStack('writable_book', 1)]);
    p.cursor = null; UI.close(); if (UI.screen) UI.close();
    return { res: res && [res.count, res.generation], cur: cur && [cur.count, cur.generation], back: back && back.id, gen2: copy2 && copy2.generation, copy3 };
  });
  check('copying: two blank books make two copies, the original stays; copies of copies cannot be copied', r.res && r.res[0] === 2 && r.res[1] === 1 && r.back === 'written_book' && r.gen2 === 2 && !r.copy3, r);
  // --- lectern ---
  r = await page.evaluate(() => {
    const g = Game.instance; const p = g.player; const dim = g.dim; const x = Math.floor(p.x) + 2, y = Math.floor(p.y), z = Math.floor(p.z);
    dim.setBlock(x, y, z, mkb(BID.lectern, 0)); dim.setBlock(x + 1, y, z, mkb(BID.redstone_lamp, 0));
    const hit = () => ({ x, y, z, v: dim.getBlock(x, y, z), face: 1 });
    p.inv[0].pages = ['a', 'b', 'c']; g.interactBlock(hit()); const placed = (dim.getBlock(x, y, z) >>> META_SHIFT) & 4, held = p.inv[0] ? p.inv[0].count : 0;
    g.interactBlock(hit()); const scr = UI.screen;
    document.querySelectorAll('.bookarrow')[1].dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    const be = Lectern.get(dim, x, y, z); const page = be.page; const powered = (dim.getBlock(x, y, z) >>> META_SHIFT) & 8; const pw = RS.weakFrom(dim, x, y, z, 0);
    T(3); const after = (dim.getBlock(x, y, z) >>> META_SHIFT) & 8;
    const st = vanillaState(BLOCKS[BID.lectern], dim.getBlock(x, y, z));
    [...document.querySelectorAll('.bookscr button')].find(b => /Take/.test(b.textContent)).click();
    return { placed, held, scr, page, powered, pw, after, st: st.props, back: p.inv.some(s => s && s.id === 'written_book'), now: (dim.getBlock(x, y, z) >>> META_SHIFT) & 4 };
  });
  check('lectern: holds a book, opens to its page, turning a page pulses redstone, Take Book returns it', r.placed && r.held === 1 && r.scr === 'book_view' && r.page === 1 && r.powered && r.pw === 15 && !r.after && r.st.has_book === 'true' && r.back && !r.now, r);
  // --- armour on the player in third person ---
  await page.evaluate(() => { const g = Game.instance; const p = g.player; if (UI.screen) UI.close(); p.armor = [makeStack('diamond_helmet', 1), makeStack('iron_chestplate', 1), makeStack('golden_leggings', 1), makeStack('netherite_boots', 1)]; p.armor[1].trim = { pattern: 'coast', material: 'gold' }; g.thirdPerson = 2; p.pitch = 0; });
  await H.shot(page, 'armor_worn');
  r = await page.evaluate(() => ({ outer: !!mobTex('armor_diamond'), legs: !!mobTex('armor_legs_gold'), trim: !!(TrimTex.worn && TrimTex.worn['humanoid/coast']), err: Game.instance._armErr || false }));
  check('worn armour textures and trims load from the pack', r.outer && r.legs && r.trim && !r.err, r);
  console.log('errors:', errs.slice(0, 5));
  console.log(R.filter(Boolean).length + '/' + R.length);
  await ctx.close(); process.exit(0);
})();
