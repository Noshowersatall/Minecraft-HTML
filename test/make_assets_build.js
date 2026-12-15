// Builds the real-textures file: imports the assets ZIP into a fresh copy of dist/minecraft.html with the game's own
// importer, then saves the game's own "Export standalone HTML" result.  node test/make_assets_build.js ZIP OUT.html
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const SP = require('os').tmpdir();
const [ZIP, OUT] = process.argv.slice(2);
(async () => {
  const ctx = await chromium.launchPersistentContext(path.join(SP, 'profile-build-' + Date.now()), { headless: true, acceptDownloads: true, viewport: { width: 900, height: 520 }, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=6144'] });
  const page = ctx.pages()[0]; const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '../dist/minecraft.html'));
  for (let i = 0; i < 160; i++) { await page.waitForTimeout(500); if (await page.evaluate(() => typeof UI !== 'undefined' && UI.screen === 'title')) break; }
  await page.evaluate(() => UI.open('assets'));
  await page.setInputFiles('input[type=file][accept=".jar,.zip"]', ZIP);
  for (let i = 0; i < 1200; i++) {
    await page.waitForTimeout(1000);
    const st = await page.evaluate(() => ({ n: Assets.sources.length, vm: VM.enabled }));
    if (st.n > 0 && st.vm) break;
  }
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => ({ summary: Assets.summary(), music: Game.instance.sound.music ? Game.instance.sound.music.files.size : 0, layers: TEX.names.length, sounds: Game.instance.sound.files ? Game.instance.sound.files.size : -1 }));
  console.log(JSON.stringify(info));
  const dl = page.waitForEvent('download', { timeout: 900000 });
  page.evaluate(() => Assets.exportStandalone(Game.instance, (t) => console.log(t))).catch(e => console.log('export error', e.message));
  const d = await dl; await d.saveAs(OUT);
  console.log('saved', OUT, fs.statSync(OUT).size, 'errors', JSON.stringify(errs.slice(0, 5)));
  await ctx.close();
})();
