// spawn mobs on a flat world and photograph each one: MOBS=a,b,c NAME=prefix [SETUP=js run per mob with m]
const H = require('./harness');
(async () => {
  const F = process.env.F || require('path').resolve(__dirname, '../dist/minecraft.html');
  const { ctx, page, errs } = await H.open(F, { w: 900, h: 600 });
  await H.world(page, { day: 6000, flat: true, diff: Number(process.env.DIFF || 1) });
  const list = (process.env.MOBS || 'wolf').split(',');
  await page.evaluate(() => { const ai = Mob.prototype.ai; Mob.prototype.ai = function () { if (this.noAI) { this.moveSpeed = 0; if (this.T.flyer) { this.vx = this.vy = this.vz = 0; } return; } return ai.call(this); }; const g = Game.instance; g.world.rules.spawn_mobs = false; g.world.rules.do_daylight_cycle = false; for (const e of g.entities) if (e.isMob) e.removed = true; });
  for (const t of list) {
    const info = await page.evaluate(({ t, setup, yawOff, dist, hy, myaw }) => {
      const g = Game.instance; const p = g.player; p.flying = true; g.hideHud = true; g.chatLog = [];
      for (const e of g.entities) if (e.isMob) e.removed = true;
      const x = Math.floor(p.x) + 0.5, z = Math.floor(p.z) - 10.5; const y = g.dim.heightAt(Math.floor(x), Math.floor(z)) + 1;
      const m = new Mob(g, p.dim, x, y + (hy || 0), z, t); m.persistent = true; m.noAI = true; m.yaw = m.bodyYaw = m.pyaw = myaw; g.addEntity(m);
      if (setup) (new Function('m', 'g', setup))(m, g);
      const sc = (m.T.renderScale ? m.T.renderScale(m) : 1); const H = Math.max(m.h, 0.5) * (m.T.flyer ? 1 : 1); const D = (dist || 2.2) * Math.max(1.2, Math.max(H, m.w) * 1.1);
      const yaw = (yawOff || 0) + 0.0; p.x = x + Math.sin(yaw) * D; p.z = z + Math.cos(yaw) * D; p.y = m.y + H * 0.6 - 1.62 + D * 0.25; p.yaw = yaw; p.pitch = -Math.atan2(D * 0.25, D) ;
      p.px = p.x; p.py = p.y; p.pz = p.z; p.vx = p.vy = p.vz = 0;
      return t + ' w=' + m.w + ' h=' + m.h;
    }, { t, setup: process.env.SETUP || '', yawOff: Number(process.env.YAW || 0), dist: Number(process.env.DIST || 2.2), hy: Number(process.env.HY || 0), myaw: Number(process.env.MYAW || 2.4) });
    await page.waitForTimeout(Number(process.env.WAIT || 1200));
    const f = await H.shot(page, (process.env.NAME || 'v') + '_' + t); console.log(info, f);
  }
  console.log('ERRORS', JSON.stringify(errs.slice(0, 6), null, 1));
  await ctx.close();
})();
