// shared test harness: H.open(file) -> {page, errs}; H.world(page, opts)
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const SP = process.env.SHOTS || fs.mkdtempSync(path.join(require('os').tmpdir(), 'blockcraft-shots-'));
fs.mkdirSync(SP, { recursive: true });
async function open(file, opts = {}) {
  const ctx = await chromium.launchPersistentContext(path.join(SP, 'prof-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)), { headless: true, viewport: { width: opts.w || 960, height: opts.h || 540 }, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', (opts.bigHeap === false ? '--js-flags=--max-old-space-size=1024' : '--js-flags=--max-old-space-size=' + (process.env.HEAP || 6144)), '--autoplay-policy=no-user-gesture-required', '--disable-features=WebRtcHideLocalIpsWithMdns'].concat(opts.args || []) });
  const page = ctx.pages()[0]; const errs = [];
  page.on('pageerror', e => errs.push(e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); if (opts.log) console.log('[page]', m.text()); });
  await page.goto('file://' + path.resolve(file));
  for (let i = 0; i < 240; i++) { await page.waitForTimeout(500); if (await page.evaluate(() => typeof UI !== 'undefined' && UI.screen === 'title')) break; }
  // wait for the embedded pack to be applied (VM.enabled) when present
  for (let i = 0; i < 240; i++) { const ok = await page.evaluate(() => !document.getElementById('embedded-pack') || (typeof VM !== 'undefined' && VM.enabled)); if (ok) break; await page.waitForTimeout(500); }
  return { ctx, page, errs };
}
async function world(page, o = {}) {
  await page.evaluate(async (o) => {
    const meta = { id: 'wt' + Date.now().toString(36), name: 'Test', seed: o.seed || '12345', created: Date.now(), lastPlayed: Date.now(), version: SAVE_VERSION, genVersion: GEN_VERSION, gameMode: o.mode || 'creative', difficulty: o.diff ?? 2, dayTime: o.day ?? 6000, gameTime: 0 }; if (o.flat) { meta.worldType = 'flat'; meta.structures = false; }
    await Game.instance.startWorld(meta);
  }, o);
  await page.waitForTimeout(1500);
}
async function shot(page, name) { const f = path.join(SP, name + '.png'); await page.screenshot({ path: f }); return f; }
module.exports = { open, world, shot, SP };
