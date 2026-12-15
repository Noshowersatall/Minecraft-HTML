const H = require('./harness');
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F);
  await H.world(page, { day: 6000 });
  const list = (process.env.MOBS || 'wolf,cat,horse,donkey,llama,camel').split(',');
  const res = await page.evaluate((list) => {
    const g = Game.instance; const p = g.player; g.settings.renderDistance = Math.min(g.settings.renderDistance, 6);
    p.flying = true; p.yaw = 0; p.pitch = -0.25; UI.close && UI.closeAll && UI.closeAll();
    const out = []; let i = 0;
    for (const t of list) {
      const x = p.x + (i - (list.length - 1) / 2) * 3.2, z = p.z - 7; const y = g.dim.heightAt(Math.floor(x), Math.floor(z)) + 1;
      try { const m = new Mob(g, p.dim, x, y, z, t); m.yaw = m.bodyYaw = Math.PI * 0.85; m.persistent = true; m.noAI = true; g.addEntity(m); out.push(t + ':' + m.w); } catch (e) { out.push(t + ' ERR ' + e.message); }
      i++;
    }
    p.y = g.dim.heightAt(Math.floor(p.x), Math.floor(p.z - 7)) + 4;
    return out;
  }, list);
  console.log(res.join(' '));
  // freeze AI so they stay in place
  await page.evaluate(() => { const ai = Mob.prototype.ai; Mob.prototype.ai = function () { if (this.noAI) { this.moveSpeed = 0; return; } return ai.call(this); }; });
  await page.waitForTimeout(2500);
  console.log(await H.shot(page, process.env.NAME || 'mobs1'));
  console.log('ERRORS', JSON.stringify(errs.slice(0, 6), null, 1));
  await ctx.close();
})();
