// ===== Worn armour on the player (HumanoidArmorLayer): equipment textures, leather tint and overlay, armour trims =====
// Inner layer (leggings) is the humanoid model grown by 0.5, the outer layer (helmet, chestplate, boots) by 1.0; textures
// entity/equipment/humanoid[_leggings]/<material>.png, trims from trims/entity/humanoid[_leggings]/<pattern>.png recoloured.

const ARMOR_LAYER_MODEL = (g) => ({ tex: [64, 32], yOffset: 1.501, parts: {
  head: { p: [0, 0, 0], c: [{ o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 0], g }] },
  body: { p: [0, 0, 0], c: [{ o: [-4, 0, -2], s: [8, 12, 4], uv: [16, 16], g }] },
  rarm: { p: [-5, 2, 0], c: [{ o: [-3, -2, -2], s: [4, 12, 4], uv: [40, 16], g }] }, larm: { p: [5, 2, 0], c: [{ o: [-1, -2, -2], s: [4, 12, 4], uv: [40, 16], g, m: true }] },
  rleg: { p: [-1.9, 12, 0], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16], g }] }, lleg: { p: [1.9, 12, 0], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16], g, m: true }] },
} });
MODELS.armor_outer = ARMOR_LAYER_MODEL(1.0);
MODELS.armor_inner = ARMOR_LAYER_MODEL(0.5);
// which equipment texture an armour item uses
const ARMOR_ASSET = (id) => id === 'turtle_helmet' ? 'turtle_scute' : (/^(leather|chainmail|iron|golden|diamond|netherite|copper)_(helmet|chestplate|leggings|boots)$/.exec(id) || [])[1]?.replace('golden', 'gold') || null;
(function () {
  for (const m of ['leather', 'leather_overlay', 'chainmail', 'iron', 'gold', 'diamond', 'netherite', 'copper', 'turtle_scute']) {
    MOB_TEX['armor_' + m] = ['entity/equipment/humanoid/' + m + '.png'];
    MOB_TEX['armor_legs_' + m] = ['entity/equipment/humanoid_leggings/' + m + '.png'];
  }
  // the trim pattern sheets for worn armour
  const tl = TrimTex.load;
  TrimTex.load = async function (A, files) {
    await tl.call(this, A, files); this.worn = {};
    const T = 'assets/minecraft/textures/';
    for (const p of TRIM_PATTERNS) for (const k of ['humanoid', 'humanoid_leggings']) { const f = T + 'trims/entity/' + k + '/' + p + '.png'; if (files.has(f)) this.worn[k + '/' + p] = await A.decodePNG(files.get(f)); }
    this.wornCache = {};
  };
  TrimTex.wornFor = function (legs, pattern, material) {
    const k = (legs ? 'humanoid_leggings/' : 'humanoid/') + pattern + '|' + material; if (this.wornCache && this.wornCache[k] !== undefined) return this.wornCache[k];
    const src = this.worn && this.worn[(legs ? 'humanoid_leggings/' : 'humanoid/') + pattern];
    const c = src ? this.recolor(src, material) : null; (this.wornCache = this.wornCache || {})[k] = c; return c;
  };
})();
const ArmorRender = {
  // slots: 0 helmet (head), 1 chestplate (body, arms), 2 leggings (inner: body, legs), 3 boots (legs)
  parts: [['head'], ['body', 'rarm', 'larm'], ['body', 'rleg', 'lleg'], ['rleg', 'lleg']],
  draw(g, e, armor, x, y, z, fr, partial, light) {
    if (!armor || !armor.some(a => a && ITEMS[a.id] && ITEMS[a.id].armor)) return;
    const r = g.renderer; const cam = fr.cam;
    const pose = e.pose ? e.pose(partial) : {};
    const m = M4.create(); const yaw = e.pyaw !== undefined ? lerp(e.pyaw, e.bodyYaw, partial) : e.bodyYaw; M4.ry(m, yaw);
    if (e.xform) e.xform(m, partial);
    if (e.dead && e.deathTime !== undefined) { const t = Math.min(1, (e.deathTime + partial) / 20 * 1.6); M4.rz(m, Math.sqrt(t) * Math.PI / 2); }
    if (e.sneaking) M4.t(m, 0, -0.15, 0);
    const pos = [x - cam.x, y - cam.y, z - cam.z]; const hurt = e.hurtTime > 0 ? 1 : 0;
    for (let slot = 0; slot < 4; slot++) {
      const s = armor[slot]; if (!s || !ITEMS[s.id] || !ITEMS[s.id].armor || ITEMS[s.id].armor.slot !== slot) continue;
      const mat = ARMOR_ASSET(s.id); if (!mat) continue;
      const legs = slot === 2; const want = new Set(this.parts[slot]);
      const P = {}; for (const k of ['head', 'body', 'rarm', 'larm', 'rleg', 'lleg']) P[k] = Object.assign({}, pose[k] || {}, want.has(k) ? {} : { hidden: true });
      const geom = buildModelGeometry(legs ? MODELS.armor_inner : MODELS.armor_outer, P);
      const layer = (key, color) => { const cv = mobTex(key); if (!cv) return false; const tex = r.entityTexture(key + '|' + (Assets.entityVersion || 0), cv); r.drawModel(geom, tex, m, pos, light, fr, color || [1, 1, 1, 1], hurt); return true; };
      const pre = legs ? 'armor_legs_' : 'armor_';
      if (mat === 'leather') {
        const c = s.color !== undefined ? s.color : 0xA06540; // DyedItemColor default
        layer(pre + 'leather', [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, 1]); layer(pre + 'leather_overlay');
      } else layer(pre + mat);
      // armour trim (a darker palette when trim and armour share a material)
      if (s.trim) {
        const own = (s.trim.material === 'gold' ? 'gold' : s.trim.material) === mat && TrimTex.pal[s.trim.material + '_darker'];
        const tc = TrimTex.wornFor(legs, s.trim.pattern, s.trim.material + (own ? '_darker' : ''));
        if (tc) { const tex = r.entityTexture('trim|' + (legs ? 'l' : 'h') + '|' + s.trim.pattern + '|' + s.trim.material + (own ? 'd' : '') + '|' + (Assets.entityVersion || 0), tc); r.drawModel(geom, tex, m, pos, light, fr, [1, 1, 1, 1], hurt); }
      }
    }
  },
};
(function () {
  const rm = Game.prototype.renderMob;
  Game.prototype.renderMob = function (e, x, y, z, fr, partial, light) {
    const out = rm.call(this, e, x, y, z, fr, partial, light);
    try {
      if (e && e.mobType === 'player') {
        // the local player in third person is drawn from a stand-in that names its helmet; other players carry their armour
        const armor = e.armor || (e.helmet !== undefined && this.player ? this.player.armor : null);
        ArmorRender.draw(this, e, armor, x, y, z, fr, partial, light);
      } else if (e && e.isMob && e.armor && Array.isArray(e.armor)) ArmorRender.draw(this, e, e.armor, x, y, z, fr, partial, light);
    } catch (er) { if (!this._armErr) { this._armErr = true; console.warn('armor render', er); } }
    return out;
  };
})();
