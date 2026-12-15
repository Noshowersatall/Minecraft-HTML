// ===== Mobs: models (Java-style box UV layout), fallback skins, AI, spawning =====
// Model space follows Java conventions: units of 1/16, y down, front = -z. Cubes: {o:[x,y,z], s:[w,h,d], uv:[u,v], m:mirror, g:grow}
const MODELS = {
  pig: { tex: [64, 64], parts: {
    head: { p: [0, 12, -6], c: [{ o: [-4, -4, -8], s: [8, 8, 8], uv: [0, 0] }, { o: [-2, 0, -9], s: [4, 3, 1], uv: [16, 16] }] },
    body: { p: [0, 11, 2], r: [Math.PI / 2, 0, 0], c: [{ o: [-5, -10, -7], s: [10, 16, 8], uv: [28, 8] }] },
    leg0: { p: [-3, 18, 7], c: [{ o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16] }] }, leg1: { p: [3, 18, 7], c: [{ o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16] }] },
    leg2: { p: [-3, 18, -5], c: [{ o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16] }] }, leg3: { p: [3, 18, -5], c: [{ o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16] }] },
  } },
  cow: { tex: [64, 64], parts: {
    head: { p: [0, 4, -8], c: [{ o: [-4, -4, -6], s: [8, 8, 6], uv: [0, 0] }, { o: [-3, 1, -7], s: [6, 3, 1], uv: [1, 33] }, { o: [-5, -5, -5], s: [1, 3, 1], uv: [22, 0] }, { o: [4, -5, -5], s: [1, 3, 1], uv: [22, 0] }] },
    body: { p: [0, 5, 2], r: [Math.PI / 2, 0, 0], c: [{ o: [-6, -10, -7], s: [12, 18, 10], uv: [18, 4] }, { o: [-2, 2, -8], s: [4, 6, 1], uv: [52, 0] }] },
    leg0: { p: [-4, 12, 7], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16] }] }, leg1: { p: [4, 12, 7], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16] }] },
    leg2: { p: [-4, 12, -6], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16] }] }, leg3: { p: [4, 12, -6], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16] }] },
  } },
  sheep: { tex: [64, 32], parts: {
    head: { p: [0, 6, -8], c: [{ o: [-3, -4, -6], s: [6, 6, 8], uv: [0, 0] }] },
    body: { p: [0, 5, 2], r: [Math.PI / 2, 0, 0], c: [{ o: [-4, -10, -7], s: [8, 16, 6], uv: [28, 8], g: 1.75 }] },
    leg0: { p: [-3, 12, 7], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16] }] }, leg1: { p: [3, 12, 7], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16] }] },
    leg2: { p: [-3, 12, -5], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16] }] }, leg3: { p: [3, 12, -5], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16] }] },
  } },
  chicken: { tex: [64, 32], parts: {
    head: { p: [0, 15, -4], c: [{ o: [-2, -6, -2], s: [4, 6, 3], uv: [0, 0] }, { o: [-2, -4, -4], s: [4, 2, 2], uv: [14, 0] }, { o: [-1, -2, -3], s: [2, 2, 2], uv: [14, 4] }] },
    body: { p: [0, 16, 0], r: [Math.PI / 2, 0, 0], c: [{ o: [-3, -4, -3], s: [6, 8, 6], uv: [0, 9] }] },
    leg0: { p: [-2, 19, 1], c: [{ o: [-1, 0, -3], s: [3, 5, 3], uv: [26, 0] }] }, leg1: { p: [1, 19, 1], c: [{ o: [-1, 0, -3], s: [3, 5, 3], uv: [26, 0] }] },
    wing0: { p: [-4, 13, 0], c: [{ o: [0, 0, -3], s: [1, 4, 6], uv: [24, 13] }] }, wing1: { p: [4, 13, 0], c: [{ o: [-1, 0, -3], s: [1, 4, 6], uv: [24, 13] }] },
  } },
  zombie: { tex: [64, 64], parts: {
    head: { p: [0, 0, 0], c: [{ o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 0] }, { o: [-4, -8, -4], s: [8, 8, 8], uv: [32, 0], g: 0.5 }] },
    body: { p: [0, 0, 0], c: [{ o: [-4, 0, -2], s: [8, 12, 4], uv: [16, 16] }] },
    rarm: { p: [-5, 2, 0], c: [{ o: [-3, -2, -2], s: [4, 12, 4], uv: [40, 16] }] }, larm: { p: [5, 2, 0], c: [{ o: [-1, -2, -2], s: [4, 12, 4], uv: [40, 16], m: true }] },
    rleg: { p: [-1.9, 12, 0], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16] }] }, lleg: { p: [1.9, 12, 0], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16], m: true }] },
  } },
  skeleton: { tex: [64, 32], parts: {
    head: { p: [0, 0, 0], c: [{ o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 0] }] },
    body: { p: [0, 0, 0], c: [{ o: [-4, 0, -2], s: [8, 12, 4], uv: [16, 16] }] },
    rarm: { p: [-5, 2, 0], c: [{ o: [-1, -2, -1], s: [2, 12, 2], uv: [40, 16] }] }, larm: { p: [5, 2, 0], c: [{ o: [-1, -2, -1], s: [2, 12, 2], uv: [40, 16], m: true }] },
    rleg: { p: [-2, 12, 0], c: [{ o: [-1, 0, -1], s: [2, 12, 2], uv: [0, 16] }] }, lleg: { p: [2, 12, 0], c: [{ o: [-1, 0, -1], s: [2, 12, 2], uv: [0, 16], m: true }] },
  } },
  creeper: { tex: [64, 32], parts: {
    head: { p: [0, 6, 0], c: [{ o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 0] }] },
    body: { p: [0, 6, 0], c: [{ o: [-4, 0, -2], s: [8, 12, 4], uv: [16, 16] }] },
    leg0: { p: [-2, 18, 4], c: [{ o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16] }] }, leg1: { p: [2, 18, 4], c: [{ o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16] }] },
    leg2: { p: [-2, 18, -4], c: [{ o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16] }] }, leg3: { p: [2, 18, -4], c: [{ o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16] }] },
  } },
  spider: { tex: [64, 32], parts: {
    head: { p: [0, 15, -3], c: [{ o: [-4, -4, -8], s: [8, 8, 8], uv: [32, 4] }] },
    neck: { p: [0, 15, 0], c: [{ o: [-3, -3, -3], s: [6, 6, 6], uv: [0, 0] }] },
    body: { p: [0, 15, 9], c: [{ o: [-5, -4, -6], s: [10, 8, 12], uv: [0, 12] }] },
    leg0: { p: [-4, 15, 2], r: [0, Math.PI / 4, -Math.PI / 4], c: [{ o: [-15, -1, -1], s: [16, 2, 2], uv: [18, 0] }] }, leg1: { p: [4, 15, 2], r: [0, -Math.PI / 4, Math.PI / 4], c: [{ o: [-1, -1, -1], s: [16, 2, 2], uv: [18, 0] }] },
    leg2: { p: [-4, 15, 1], r: [0, Math.PI / 8, -Math.PI * 0.18], c: [{ o: [-15, -1, -1], s: [16, 2, 2], uv: [18, 0] }] }, leg3: { p: [4, 15, 1], r: [0, -Math.PI / 8, Math.PI * 0.18], c: [{ o: [-1, -1, -1], s: [16, 2, 2], uv: [18, 0] }] },
    leg4: { p: [-4, 15, 0], r: [0, -Math.PI / 8, -Math.PI * 0.18], c: [{ o: [-15, -1, -1], s: [16, 2, 2], uv: [18, 0] }] }, leg5: { p: [4, 15, 0], r: [0, Math.PI / 8, Math.PI * 0.18], c: [{ o: [-1, -1, -1], s: [16, 2, 2], uv: [18, 0] }] },
    leg6: { p: [-4, 15, -1], r: [0, -Math.PI / 4, -Math.PI / 4], c: [{ o: [-15, -1, -1], s: [16, 2, 2], uv: [18, 0] }] }, leg7: { p: [4, 15, -1], r: [0, Math.PI / 4, Math.PI / 4], c: [{ o: [-1, -1, -1], s: [16, 2, 2], uv: [18, 0] }] },
  } },
};
MODELS.player = MODELS.zombie;
// PlayerModel (wide arms) with the second skin layer; each outer cube names its Skin Customization part
MODELS.player_full = { tex: [64, 64], parts: {
  head: { p: [0, 0, 0], c: [{ o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 0] }, { o: [-4, -8, -4], s: [8, 8, 8], uv: [32, 0], g: 0.5, layer: 'hat' }] },
  body: { p: [0, 0, 0], c: [{ o: [-4, 0, -2], s: [8, 12, 4], uv: [16, 16] }, { o: [-4, 0, -2], s: [8, 12, 4], uv: [16, 32], g: 0.25, layer: 'jacket' }] },
  rarm: { p: [-5, 2, 0], c: [{ o: [-3, -2, -2], s: [4, 12, 4], uv: [40, 16] }, { o: [-3, -2, -2], s: [4, 12, 4], uv: [40, 32], g: 0.25, layer: 'right_sleeve' }] },
  larm: { p: [5, 2, 0], c: [{ o: [-1, -2, -2], s: [4, 12, 4], uv: [32, 48] }, { o: [-1, -2, -2], s: [4, 12, 4], uv: [48, 48], g: 0.25, layer: 'left_sleeve' }] },
  rleg: { p: [-1.9, 12, 0], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16] }, { o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 32], g: 0.25, layer: 'right_pants_leg' }] },
  lleg: { p: [1.9, 12, 0], c: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [16, 48] }, { o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 48], g: 0.25, layer: 'left_pants_leg' }] },
} };
// the full model needs a modern 64x64 skin (an imported steve.png); the generated fallback skin uses the legacy layout
function playerModel() {
  const sk = entitySkin('player'); if (sk._full === undefined) { try { sk._full = sk.height >= 64 && sk.getContext ? sk.getContext('2d').getImageData(36, 52, 1, 1).data[3] > 0 : sk.height >= 64 && !!(Assets.entityVersion); } catch (e) { sk._full = false; } }
  return sk._full ? MODELS.player_full : MODELS.zombie;
}
// Java 1.21 sheep: the base skin model has no wool; the wool is a second, inflated model textured with sheep_wool.png
MODELS.sheep_base = { tex: [64, 32], parts: Object.assign({}, MODELS.sheep.parts, { body: { p: [0, 5, 2], r: [Math.PI / 2, 0, 0], c: [{ o: [-4, -10, -7], s: [8, 16, 6], uv: [28, 8] }] } }) };
// 1.21.5+ undercoat (sheep_wool_undercoat.png): drawn over the skin model, visible once the sheep is sheared
MODELS.sheep_under = { tex: [64, 32], parts: Object.fromEntries(Object.entries(MODELS.sheep_base.parts).map(([k, P]) => [k, Object.assign({}, P, { c: P.c.map(c => Object.assign({}, c, { g: 0.02 })) })])) };
MODELS.sheep_fur = { tex: [64, 32], parts: {
  head: { p: [0, 6, -8], c: [{ o: [-3, -4, -4], s: [6, 6, 6], uv: [0, 0], g: 0.6 }] },
  body: { p: [0, 5, 2], r: [Math.PI / 2, 0, 0], c: [{ o: [-4, -10, -7], s: [8, 16, 6], uv: [28, 8], g: 1.75 }] },
  leg0: { p: [-3, 12, 7], c: [{ o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16], g: 0.5 }] }, leg1: { p: [3, 12, 7], c: [{ o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16], g: 0.5 }] },
  leg2: { p: [-3, 12, -5], c: [{ o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16], g: 0.5 }] }, leg3: { p: [3, 12, -5], c: [{ o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16], g: 0.5 }] },
} };
// Vanilla texture paths used by the importer (relative to assets/minecraft/textures/)
const ENTITY_TEX_PATHS = {
  pig: ['entity/pig/temperate_pig.png', 'entity/pig/pig.png'], cow: ['entity/cow/temperate_cow.png', 'entity/cow/cow.png'],
  sheep: ['entity/sheep/sheep.png'], chicken: ['entity/chicken/temperate_chicken.png', 'entity/chicken/chicken.png'], zombie: ['entity/zombie/zombie.png'],
  skeleton: ['entity/skeleton/skeleton.png'], creeper: ['entity/creeper/creeper.png'], spider: ['entity/spider/spider.png'], player: ['entity/player/wide/steve.png', 'entity/steve.png'],
};
const ENTITY_IMG = {}; // key -> canvas (imported or fallback)

// Build geometry (Float32Array: pos3 uv2 norm3 per vertex, 4 verts per quad) in entity-local world units
function buildModelGeometry(model, pose) {
  const out = []; const [TW, TH] = model.tex; const yOff = model.yOffset !== undefined ? model.yOffset : 1.501;
  const tm = new Float32Array(16), part = new Float32Array(16);
  for (const name in model.parts) {
    const P = model.parts[name];
    const ps = pose && pose[name] || {};
    if (ps.hidden) continue;
    M4.identity(part);
    // root: y-flip & 1.501 offset are applied in mob matrix; here model space -> scaled
    M4.t(part, P.p[0] + (ps.dx || 0), P.p[1] + (ps.dy || 0), P.p[2] + (ps.dz || 0));
    const rx = (P.r ? P.r[0] : 0) + (ps.rx || 0), ry = (P.r ? P.r[1] : 0) + (ps.ry || 0), rz = (P.r ? P.r[2] : 0) + (ps.rz || 0);
    if (rz) M4.rz(part, rz); if (ry) M4.ry(part, ry); if (rx) M4.rx(part, rx);
    for (const c of P.c) {
      if (c.layer && typeof Game !== 'undefined' && Game.instance && Game.instance.settings.skin && Game.instance.settings.skin[c.layer] === false) continue;
      const g = c.g || 0;
      const x0 = c.o[0] - g, y0 = c.o[1] - g, z0 = c.o[2] - g, x1 = c.o[0] + c.s[0] + g, y1 = c.o[1] + c.s[1] + g, z1 = c.o[2] + c.s[2] + g;
      const [w, h, d] = c.s; const [u, v] = c.uv;
      const V = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
      const f4 = u, f5 = u + d, f6 = u + d + w, f7 = u + d + w + w, f8 = u + d + w + d, f9 = u + d + w + d + w, f10 = v, f11 = v + d, f12 = v + d + h;
      let polys = [
        [[5, 4, 0, 1], f5, f10, f6, f11, [0, -1, 0]], [[2, 3, 7, 6], f6, f11, f7, f10, [0, 1, 0]],
        [[0, 4, 7, 3], f4, f11, f5, f12, [-1, 0, 0]], [[1, 0, 3, 2], f5, f11, f6, f12, [0, 0, -1]],
        [[5, 1, 2, 6], f6, f11, f8, f12, [1, 0, 0]], [[4, 5, 6, 7], f8, f11, f9, f12, [0, 0, 1]],
      ];
      if (c.m) { // mirror: swap west/east uv and flip u
        const w0 = polys[2].slice(1, 5), e0 = polys[4].slice(1, 5);
        polys[2] = [polys[2][0], e0[2], e0[1], e0[0], e0[3], polys[2][5]];
        polys[4] = [polys[4][0], w0[2], w0[1], w0[0], w0[3], polys[4][5]];
        for (const k of [0, 1, 3, 5]) { const p = polys[k]; polys[k] = [p[0], p[3], p[2], p[1], p[4], p[5]]; }
      }
      for (const [vi, u1, v1, u2, v2, n] of polys) {
        const uvs = [[u2, v1], [u1, v1], [u1, v2], [u2, v2]];
        for (let k = 0; k < 4; k++) {
          const p = V[vi[k]];
          const x = part[0] * p[0] + part[4] * p[1] + part[8] * p[2] + part[12];
          const y = part[1] * p[0] + part[5] * p[1] + part[9] * p[2] + part[13];
          const z = part[2] * p[0] + part[6] * p[1] + part[10] * p[2] + part[14];
          const nx = part[0] * n[0] + part[4] * n[1] + part[8] * n[2], ny = part[1] * n[0] + part[5] * n[1] + part[9] * n[2], nz = part[2] * n[0] + part[6] * n[1] + part[10] * n[2];
          // to entity-local world: scale(-1,-1,1)/16, translate up 1.501
          out.push(-x / 16, -y / 16 + yOff, z / 16, uvs[k][0] / TW, uvs[k][1] / TH, -nx, -ny, nz);
        }
      }
    }
  }
  return new Float32Array(out);
}
// Fallback skins painted on the same UV layout (original art)
function paintSkin(type) {
  const model = MODELS[type]; const [TW, TH] = model.tex;
  const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
  const ctx = cv.getContext('2d'); const r = RNG(type.length * 977);
  const COLS = { pig: ['#f0a6a0', '#e48e88'], cow: ['#4a3426', '#e8e8e8'], sheep: ['#e8e8e0', '#d8c8b8'], chicken: ['#f4f4f4', '#e0e0e0'], zombie: ['#3a8a4a', '#2a6e8a'], skeleton: ['#c8c8c8', '#a8a8a8'], creeper: ['#5aa848', '#3a7a30'], spider: ['#3a3030', '#2a2020'], player: ['#c8946a', '#2a8ab0'] };
  const [c1, c2] = COLS[type];
  const fillBox = (c, col, faceCols) => {
    const [w, h, d] = c.s; const [u, v] = c.uv;
    const regions = { top: [u + d, v, w, d], bottom: [u + d + w, v, w, d], right: [u, v + d, d, h], front: [u + d, v + d, w, h], left: [u + d + w, v + d, d, h], back: [u + d + w + d, v + d, w, h] };
    for (const k in regions) {
      const [x, y, ww, hh] = regions[k];
      for (let yy = 0; yy < hh; yy++) for (let xx = 0; xx < ww; xx++) {
        const base = (faceCols && faceCols[k]) || col;
        const p = PAL(base); const s = shade(p, (r() - 0.5) * 24);
        ctx.fillStyle = `rgb(${s[0]},${s[1]},${s[2]})`; ctx.fillRect(x + xx, y + yy, 1, 1);
      }
    }
    return regions;
  };
  for (const name in model.parts) for (const c of model.parts[name].c) {
    let col = c1; let fc = null;
    if (type === 'zombie' || type === 'player') { if (name === 'body' || name.includes('arm')) col = name === 'body' ? c2 : c1; if (name.includes('leg')) col = '#3a3a8a'; if (name === 'head') col = c1; }
    if (type === 'cow' && name === 'body' && c.s[0] === 12) fc = { right: c1, left: c1, top: c1 };
    if (type === 'cow' && name.includes('leg')) col = '#e0e0e0';
    if (type === 'chicken' && c.uv[0] === 14) col = c.uv[1] === 0 ? '#e8a020' : '#d02020';
    if (type === 'chicken' && name.includes('leg')) col = '#e8a020';
    if (type === 'pig' && c.uv[0] === 16 && c.uv[1] === 16) col = '#e07a78';
    if (type === 'sheep' && name.includes('leg')) col = '#d8c8b0';
    if (type === 'sheep' && name === 'head') col = '#d8c0a8';
    if (c.g === 0.5) { const [w, h, d] = c.s; ctx.clearRect(c.uv[0], c.uv[1], 2 * (w + d), h + d); continue; }
    const reg = fillBox(c, col, fc);
    if (name === 'head' && c === model.parts[name].c[0]) {
      const [x, y, w, h] = reg.front;
      const eye = type === 'creeper' || type === 'zombie' || type === 'skeleton' || type === 'player' ? '#101010' : '#202020';
      ctx.fillStyle = eye;
      if (type === 'spider') { ctx.fillStyle = '#c01010'; ctx.fillRect(x + 1, y + 3, 2, 1); ctx.fillRect(x + w - 3, y + 3, 2, 1); ctx.fillRect(x + 2, y + 2, 1, 1); ctx.fillRect(x + w - 3, y + 2, 1, 1); }
      else if (type === 'creeper') { ctx.fillRect(x + 1, y + 2, 2, 2); ctx.fillRect(x + w - 3, y + 2, 2, 2); ctx.fillRect(x + 3, y + 4, 2, 3); ctx.fillRect(x + 2, y + 5, 1, 3); ctx.fillRect(x + 5, y + 5, 1, 3); }
      else if (type === 'skeleton') { ctx.fillRect(x + 1, y + 3, 2, 2); ctx.fillRect(x + w - 3, y + 3, 2, 2); ctx.fillRect(x + 3, y + 5, 2, 1); ctx.fillRect(x + 1, y + 6, 6, 1); }
      else { ctx.fillRect(x + 1, y + Math.floor(h / 2) - 1, 2, 1); ctx.fillRect(x + w - 3, y + Math.floor(h / 2) - 1, 2, 1); if (type === 'zombie' || type === 'player') { ctx.fillStyle = '#5a3a2a'; ctx.fillRect(x, y, w, 2); } }
      if (type === 'cow') { ctx.fillStyle = '#c8a890'; ctx.fillRect(x + 2, y + h - 3, w - 4, 3); }
      if (type === 'sheep') { ctx.fillStyle = '#e8e8e0'; ctx.fillRect(x, y, w, 1); }
    }
    if (type === 'cow' && name === 'body') { ctx.fillStyle = '#e8e8e8'; for (let i = 0; i < 6; i++) ctx.fillRect(c.uv[0] + r() * 40 | 0, c.uv[1] + 10 + r() * 14 | 0, 4, 3); }
  }
  return cv;
}
function entitySkin(type) { if (!ENTITY_IMG[type]) ENTITY_IMG[type] = (typeof SKIN_PAINTERS !== 'undefined' && SKIN_PAINTERS[type]) ? SKIN_PAINTERS[type]() : paintSkin(type); return ENTITY_IMG[type]; }

const BREED_FOOD = { pig: ['carrot', 'potato'], cow: ['wheat'], sheep: ['wheat'], chicken: ['wheat_seeds'] };
const MOB_TYPES = {
  pig: { hp: 10, speed: 0.25, w: 0.9, h: 0.9, passive: true, drops: () => [['porkchop', 1, 3]], xp: [1, 3], sounds: 'pig' },
  cow: { hp: 10, speed: 0.2, w: 0.9, h: 1.4, passive: true, drops: () => [['leather', 0, 2], ['beef', 1, 3]], xp: [1, 3], sounds: 'cow' },
  sheep: { hp: 8, speed: 0.23, w: 0.9, h: 1.3, passive: true, drops: (m) => [m.sheared ? null : ['white_wool', 1, 1], ['mutton', 1, 2]].filter(Boolean), xp: [1, 3], sounds: 'sheep' },
  chicken: { hp: 4, speed: 0.25, w: 0.4, h: 0.7, passive: true, drops: () => [['feather', 0, 2], ['chicken', 1, 1]], xp: [1, 3], sounds: 'chicken' },
  zombie: { hp: 20, speed: 0.23, w: 0.6, h: 1.95, hostile: true, attack: [2, 3, 4.5], drops: () => [['rotten_flesh', 0, 2]], xp: [5, 5], burns: true, sounds: 'zombie', armor: 2 },
  skeleton: { hp: 20, speed: 0.25, w: 0.6, h: 1.99, hostile: true, ranged: true, drops: () => [['bone', 0, 2], ['arrow', 0, 2]], xp: [5, 5], burns: true, sounds: 'skeleton' },
  creeper: { hp: 20, speed: 0.25, w: 0.6, h: 1.7, hostile: true, creeper: true, drops: () => [['gunpowder', 0, 2]], xp: [5, 5], sounds: 'creeper' },
  spider: { hp: 16, speed: 0.3, w: 1.4, h: 0.9, hostile: true, spider: true, attack: [2, 2, 3], drops: () => [['string', 0, 2]], xp: [5, 5], sounds: 'spider' },
};
class Mob extends Entity {
  constructor(game, dim, x, y, z, type) {
    super(game, dim, x, y, z);
    const T = MOB_TYPES[type]; this.T = T;
    this.type = 'mob'; this.mobType = type; this.isMob = true;
    this.health = T.hp; this.w = T.w; this.h = T.h;
    this.yaw = Math.random() * Math.PI * 2; this.bodyYaw = this.yaw; this.headYaw = 0; this.headPitch = 0;
    this.limbSwing = 0; this.limbAmount = 0; this.prevLimb = 0;
    this.hurtTime = 0; this.invuln = 0; this.deathTime = 0; this.attackCooldown = 0;
    this.target = null; this.wander = null; this.panic = 0; this.fuse = -1; this.persistent = !!T.passive;
    this.noDespawnTicks = 0; this.shootTimer = 20 + (Math.random() * 20 | 0); this.sheared = false; this.fireTicks = 0; this.air = 300;
    this.growAge = 0; this.love = 0; this.breedCooldown = 0; this.eggTime = 6000 + (Math.random() * 6000 | 0);
    if (T.init) T.init(this);
  }
  eyeHeight() { return this.h * 0.85; }
  hurt(amount, attacker, kind) {
    if (this.dead) return false;
    if (this.T.onHurt && this.T.onHurt(this, amount, attacker, kind) === false) return false;
    if (this.invuln > 10) { if (amount <= this.lastHurt) return false; const d = amount - this.lastHurt; this.lastHurt = amount; amount = d; }
    else { this.lastHurt = amount; this.invuln = 20; this.hurtTime = 10; }
    if (this.T.armor && kind !== 'magic') amount *= 1 - Math.min(20, Math.max(this.T.armor / 5, this.T.armor - 4 * amount / 8)) / 25;
    this.health -= amount;
    if (this.health > 0) SFX.playMob(this, 'hurt'); // the death sound replaces it on the killing blow (die)
    if (attacker && attacker.isPlayer) { this.lastAttackerPlayer = 100; if (this.T.passive) this.panic = 60; else this.target = attacker; if (this.mobType === 'spider') this.angry = 200; }
    if (attacker && !attacker.isPlayer && attacker.isMob && !this.T.passive) this.target = attacker;
    if (this.health <= 0) this.die(attacker, kind);
    return true;
  }
  die(attacker, kind) {
    this.dead = true; this.deathTime = 0;
    SFX.playMob(this, 'death');
    const rules = this.game.world.rules;
    if (rules.mob_drops && this.growAge >= 0) for (const [id, a, b] of this.T.drops(this)) {
      let n = a + Math.floor(Math.random() * (b - a + 1));
      if (attacker && attacker.isPlayer) { const lt = enchLevel(attacker.heldStack(), 'looting'); if (lt) n += Math.floor(Math.random() * (lt + 1)); }
      if (this.fireTicks > 0 && ITEMS['cooked_' + id]) { if (n) this.game.spawnItem(this.dimObj ? this.dim : 0, this.x, this.y + 0.5, this.z, makeStack('cooked_' + id, n)); continue; }
      if (n > 0) this.game.spawnItem(this.dim, this.x, this.y + 0.5, this.z, makeStack(id, n));
    }
    if (this.T.onDeath) this.T.onDeath(this, attacker, kind);
    if (this.lastAttackerPlayer > 0 && rules.mob_drops) { const [a, b] = typeof this.T.xp === 'function' ? this.T.xp(this) : this.T.xp; this.game.spawnXP(this.dim, this.x, this.y + 0.5, this.z, a + Math.floor(Math.random() * (b - a + 1))); }
  }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.bodyYaw; this.prevLimb = this.limbSwing; this.age++;
    if (this.dead) { this.deathTime++; if (this.deathTime >= 20) { this.removed = true; this.game.particles.colored(this.dim, this.x, this.y + this.h / 2, this.z, 0xDDDDDD, 12, this.w, 0.1, 15); } return; }
    if (!this.dimObj.isLoaded(Math.floor(this.x), Math.floor(this.z))) return;
    if (this.invuln > 0) this.invuln--; if (this.hurtTime > 0) this.hurtTime--; if (this.attackCooldown > 0) this.attackCooldown--;
    if (this.lastAttackerPlayer > 0) this.lastAttackerPlayer--;
    this.updateFluids();
    this.ai();
    // physics
    const inF = this.inWater || this.inLava;
    const below = this.dimObj.getBlock(Math.floor(this.x), Math.floor(this.y - 0.5), Math.floor(this.z));
    const slip = this.onGround ? BLOCKS[below & ID_MASK].slip : 1; const fr = slip * 0.91;
    const sp = this.moveSpeed || 0;
    if (sp > 0) {
      const a = inF ? 0.02 : this.onGround ? sp * sp * (0.21600002 / (slip * slip * slip)) : 0.02 * sp * 4;
      this.vx += -Math.sin(this.yaw) * a; this.vz += -Math.cos(this.yaw) * a;
    }
    if (this.wantJump) {
      if (this.onGround) this.vy = 0.42; else if (inF) this.vy += 0.04;
      this.wantJump = false;
    }
    if (this.mobType === 'spider' && this.hCollide) this.vy = 0.2;
    this.move(this.vx, this.vy, this.vz);
    if (inF) { const d = this.inLava ? 0.5 : 0.8; this.vx *= d; this.vz *= d; this.vy *= 0.8; this.vy -= 0.02; if (this.inWater && !this.T.passive === false) { } if (this.inWater && this.eyeInWater && !this.T.sinks) this.vy += 0.03; }
    else if (this.T.flyer) { const f = this.onGround ? fr : 0.91; this.vx *= f; this.vy *= f; this.vz *= f; } // FlyingMob.travel
    else { this.vy -= 0.08; this.vy *= 0.98; this.vx *= fr; this.vz *= fr; }
    if (this.mobType === 'chicken' && !this.onGround && this.vy < 0) this.vy *= 0.6, this.fallDistance = 0;
    // limb animation
    const dist = Math.hypot(this.x - this.px, this.z - this.pz);
    this.limbAmount += (Math.min(1, dist * 4) - this.limbAmount) * 0.4; this.limbSwing += this.limbAmount;
    // body yaw follows yaw
    let dy = this.yaw - this.bodyYaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; this.bodyYaw += dy * 0.3;
    // environment damage
    if (this.inLava) { this.hurt(4, null, 'lava'); this.fireTicks = 300; }
    if (this.inFire || this.onCampfire) { if (this.inFire) this.fireTicks = Math.max(this.fireTicks, 160); this.hurt(!this.inFire && this.onCampfire === 2 ? 2 : 1, null, 'in_fire'); }
    if (this.fireTicks > 0) { this.fireTicks--; if (this.fireTicks % 20 === 0) this.hurt(1, null, 'fire'); if (this.inWater) this.fireTicks = 0; if (this.age % 2 === 0) this.game.particles.colored(this.dim, this.x, this.y + Math.random() * this.h, this.z, Math.random() < 0.5 ? 0xff9020 : 0xffd040, 2, this.w, 0.02, 12, -0.01); }
    if (this.T.burns && this.dim === 0) {
      const w = this.game.world; const day = w.skyDarken() < 4 && !w.weather.rain;
      if (day && !this.inWater && this.dimObj.rainHeight(Math.floor(this.x), Math.floor(this.z)) <= Math.floor(this.y + this.eyeHeight()) && Math.random() < 0.04) this.fireTicks = Math.max(this.fireTicks, 160);
    }
    if (this.T.tickExtra) this.T.tickExtra(this);
    if (this.eyeInWater && !this.T.passive && !this.T.noDrown && this.mobType !== 'skeleton') { if (--this.air < -20) { this.air = 0; this.hurt(2, null, 'drown'); } } else this.air = 300;
    if (this.y < WORLD_MIN_Y - 64) this.hurt(4, null, 'void');
  }
  onLand(dist) { if (this.T.noFall) return; if (dist > 3 && this.mobType !== 'chicken') { const d = Math.ceil(dist - 3); const h = MOB_HOSTILE(this); this.game.sound.play((h ? 'entity.hostile.' : 'entity.generic.') + (d > 4 ? 'big_fall' : 'small_fall'), [this.x, this.y, this.z], 1, 1, h ? 'hostile' : 'neutral'); const [v, x, y, z] = SFX.footBlock(this.game, this); SFX.block(this.game, 'fall', v, x, y, z, h ? 'hostile' : 'neutral'); this.hurt(d, null, 'fall'); } }
  ai() {
    const p = this.game.player; const T = this.T; const w = this.game.world;
    this.moveSpeed = 0;
    if (T.passive) {
      if (this.growAge < 0 && ++this.growAge === 0) { this.w = T.w; this.h = T.h; }
      if (this.breedCooldown > 0) this.breedCooldown--;
      if (this.mobType === 'chicken' && this.growAge >= 0 && --this.eggTime <= 0) { this.eggTime = 6000 + (Math.random() * 6000 | 0); this.game.spawnItem(this.dim, this.x, this.y + 0.3, this.z, makeStack('egg', 1)); this.game.sound.play('entity.chicken.egg', [this.x, this.y, this.z], 1, (Math.random() - Math.random()) * 0.2 + 1, 'neutral'); }
      if (this.love > 0) {
        this.love--;
        if (this.age % 10 === 0) this.game.particles.colored(this.dim, this.x, this.y + this.h, this.z, 0xff4060, 1, 0.5, 0.02, 15, -0.005);
        let mate = null, md = 8;
        for (const e of this.game.entities) if (e !== this && e.isMob && e.mobType === this.mobType && e.love > 0 && !e.dead && e.dim === this.dim) { const d = this.distTo(e); if (d < md) { md = d; mate = e; } }
        if (mate) {
          if (md > 1.2) { this.steer(mate.x, mate.z, T.speed); return; }
          this.love = 0; mate.love = 0; this.breedCooldown = mate.breedCooldown = 6000;
          const baby = new Mob(this.game, this.dim, (this.x + mate.x) / 2, this.y, (this.z + mate.z) / 2, this.mobType);
          baby.growAge = -24000; baby.w = T.w * 0.5; baby.h = T.h * 0.5; baby.persistent = true; this.game.addEntity(baby);
          this.game.spawnXP(this.dim, this.x, this.y + 0.5, this.z, 1 + (Math.random() * 7 | 0));
          return;
        }
      }
      // follow a player holding breeding food
      const held = p.heldStack();
      if (!p.dead && p.dim === this.dim && held && BREED_FOOD[this.mobType] && BREED_FOOD[this.mobType].includes(held.id) && this.distTo(p) < 10 && this.distTo(p) > 2.5 && this.panic <= 0) { this.lookAt(p); this.steer(p.x, p.z, T.speed); return; }
    }
    if (this.inWater && this.eyeInWater) this.wantJump = true;
    if (T.passive) {
      // look at player sometimes; wander; panic
      if (this.panic > 0) {
        this.panic--;
        if (!this.wander || this.age % 20 === 0) this.wander = { x: this.x + (Math.random() - 0.5) * 10, z: this.z + (Math.random() - 0.5) * 10 };
        this.steer(this.wander.x, this.wander.z, 1.25 * T.speed);
        return;
      }
      if (!this.wander && Math.random() < 1 / 120) {
        const tx = this.x + (Math.random() - 0.5) * 20, tz = this.z + (Math.random() - 0.5) * 20;
        const h = this.dimObj.heightAt(Math.floor(tx), Math.floor(tz));
        if (Math.abs(h + 1 - this.y) < 4) this.wander = { x: tx, z: tz, t: 200 };
      }
      if (this.wander) {
        if (--this.wander.t <= 0 || Math.hypot(this.wander.x - this.x, this.wander.z - this.z) < 1) this.wander = null;
        else this.steer(this.wander.x, this.wander.z, T.speed, true);
      }
      return;
    }
    // hostile
    if (w.difficulty === 0) { this.removed = true; return; }
    if (T.customAI) return T.customAI(this, p, w);
    let target = this.target && !this.target.dead && this.target.dim === this.dim ? this.target : null;
    const canTarget = !p.dead && p.dim === this.dim && p.survivalLike && !p.effects.invisibility;
    if (T.spider) {
      const l = this.dimObj.getLight(Math.floor(this.x), Math.floor(this.y + 0.5), Math.floor(this.z));
      const bright = l >= 0 && Math.max(l & 15, (l >> 4) - Math.round(w.skyDarken())) > 11;
      if (bright && !this.angry) { if (Math.random() < 0.01) target = null; } else if (canTarget && this.distTo(p) < 16) target = p;
      if (this.angry > 0) this.angry--;
    } else if (canTarget && this.distTo(p) < 16 && (target || this.canSee(p))) target = p;
    if (target && (target.isPlayer && !target.survivalLike || this.distTo(target) > 32)) target = null;
    this.target = target;
    if (!target) {
      this.fuse = -1;
      if (!this.wander && Math.random() < 1 / 120) this.wander = { x: this.x + (Math.random() - 0.5) * 16, z: this.z + (Math.random() - 0.5) * 16, t: 200 };
      if (this.wander) { if (--this.wander.t <= 0 || Math.hypot(this.wander.x - this.x, this.wander.z - this.z) < 1) this.wander = null; else this.steer(this.wander.x, this.wander.z, T.speed, true); }
      return;
    }
    const d = this.distTo(target);
    this.lookAt(target);
    if (T.creeper) {
      if (d < 3 && this.canSee(target)) { if (this.fuse < 0) { this.fuse = 0; this.game.sound.play('entity.creeper.primed', [this.x, this.y + 1, this.z], 1, 0.5, 'hostile'); } }
      else if (d > 7) this.fuse = -1;
      if (this.fuse >= 0) { this.fuse++; if (this.fuse >= 30) { this.removed = true; this.dead = true; this.game.explode(this.dim, this.x, this.y + 0.5, this.z, 3, this, w.rules.mob_griefing); } return; }
      this.steer(target.x, target.z, T.speed);
      return;
    }
    if (T.ranged) {
      if (d > 12 || !this.canSee(target)) this.steer(target.x, target.z, T.speed);
      else if (d < 5) this.steer(this.x - (target.x - this.x), this.z - (target.z - this.z), T.speed);
      this.yaw = Math.atan2(-(target.x - this.x), -(target.z - this.z));
      if (--this.shootTimer <= 0 && d < 15 && this.canSee(target)) {
        this.shootTimer = (w.difficulty === 3 ? 20 : 40) + (Math.random() * 20 | 0);
        const ey = this.y + this.eyeHeight() - 0.1;
        const tx = target.x - this.x, ty = target.y + target.h * 0.33 - ey, tz = target.z - this.z; const hd = Math.hypot(tx, tz);
        const vy = ty + hd * 0.2; const l = Math.hypot(tx, vy, tz); const sp = 1.6; const inac = (14 - w.difficulty * 4) * 0.0075;
        this.game.addEntity(new Arrow(this.game, this.dim, this.x, ey, this.z, tx / l * sp + (Math.random() - 0.5) * inac, vy / l * sp + (Math.random() - 0.5) * inac, tz / l * sp + (Math.random() - 0.5) * inac, this, 2 + w.difficulty * 0.11));
        this.game.sound.play('entity.skeleton.shoot', [this.x, this.y + 1.5, this.z], 1, 1 / (Math.random() * 0.4 + 0.8), 'hostile');
      }
      return;
    }
    // melee
    this.steer(target.x, target.z, T.speed * (T.spider ? 1 : 1));
    if (T.spider && d < 4 && d > 2 && this.onGround && Math.random() < 0.1) { const l = Math.hypot(target.x - this.x, target.z - this.z) || 1; this.vx += (target.x - this.x) / l * 0.4; this.vz += (target.z - this.z) / l * 0.4; this.vy = 0.4; }
    const reach = this.w * 2 * this.w * 2 + target.w;
    const bb = target.aabb();
    if (this.attackCooldown <= 0 && (this.x - target.x) ** 2 + (this.z - target.z) ** 2 <= reach + 0.5 && this.y < bb[4] && this.y + this.h > bb[1]) {
      this.attackCooldown = 20;
      const dmg = (T.attackFor ? T.attackFor(this) : T.attack)[clamp(w.difficulty - 1, 0, 2)];
      const hit = target.isPlayer ? target.hurt(dmg, 'mob', false, this) : target.hurt(dmg, this);
      if (hit) { const l = Math.hypot(target.x - this.x, target.z - this.z) || 1; target.vx += (target.x - this.x) / l * 0.4; target.vz += (target.z - this.z) / l * 0.4; target.vy = Math.max(target.vy, 0.36); }
      this.swing = 10;
    }
  }
  lookAt(e) { const dx = e.x - this.x, dz = e.z - this.z; const dy = (e.y + (e.eyeHeight ? e.eyeHeight() : 1)) - (this.y + this.eyeHeight()); this.headPitch = -Math.atan2(dy, Math.hypot(dx, dz)); }
  steer(tx, tz, speed, careful) {
    const dx = tx - this.x, dz = tz - this.z; if (dx * dx + dz * dz < 0.04) return;
    const want = Math.atan2(-dx, -dz);
    let d = want - this.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += clamp(d, -0.5, 0.5);
    // avoid cliffs/lava ahead when wandering
    const ax = this.x - Math.sin(this.yaw) * (this.w / 2 + 0.4), az = this.z - Math.cos(this.yaw) * (this.w / 2 + 0.4);
    const dim = this.dimObj;
    if (careful || this.T.passive) {
      let drop = 0; while (drop < 4 && !B_SOLID[dim.getBlock(Math.floor(ax), Math.floor(this.y) - 1 - drop, Math.floor(az)) & ID_MASK] && !BLOCKS[dim.getBlock(Math.floor(ax), Math.floor(this.y) - 1 - drop, Math.floor(az)) & ID_MASK].fluid) drop++;
      const ahead = dim.getBlock(Math.floor(ax), Math.floor(this.y), Math.floor(az)), ahead2 = dim.getBlock(Math.floor(ax), Math.floor(this.y) - 1, Math.floor(az));
      if (drop >= 3 || BLOCKS[ahead & ID_MASK].fluid === 'lava' || BLOCKS[ahead2 & ID_MASK].fluid === 'lava') { this.wander = null; return; }
    }
    this.moveSpeed = speed;
    // jump if blocked by a 1-high step
    const front = dim.getBlock(Math.floor(ax), Math.floor(this.y + 0.1), Math.floor(az));
    const above = dim.getBlock(Math.floor(ax), Math.floor(this.y + 1.1), Math.floor(az));
    if ((B_SOLID[front & ID_MASK] && !B_SOLID[above & ID_MASK]) || (this.hCollide && this.onGround)) this.wantJump = true;
  }
  canSee(e) {
    const x0 = this.x, y0 = this.y + this.eyeHeight(), z0 = this.z, x1 = e.x, y1 = e.y + (e.eyeHeight ? e.eyeHeight() : 1), z1 = e.z;
    const d = Math.hypot(x1 - x0, y1 - y0, z1 - z0); const n = Math.ceil(d * 2);
    for (let i = 1; i < n; i++) { const t = i / n; const v = this.dimObj.getBlock(Math.floor(x0 + (x1 - x0) * t), Math.floor(y0 + (y1 - y0) * t), Math.floor(z0 + (z1 - z0) * t)); if (B_OPAQUE[v & ID_MASK]) return false; }
    return true;
  }
  pose(partial) {
    const ls = lerp(this.prevLimb, this.limbSwing, partial), la = this.limbAmount;
    const sw = Math.cos(ls * 0.6662) * 1.4 * la, sw2 = Math.cos(ls * 0.6662 + Math.PI) * 1.4 * la;
    const P = {};
    const hy = 0, hp = this.headPitch || 0;
    if (this.T.pose) return this.T.pose(this, sw, sw2, hp, ls, la, partial);
    switch (this.mobType) {
      case 'pig': case 'cow': case 'sheep':
        P.leg0 = { rx: sw }; P.leg1 = { rx: sw2 }; P.leg2 = { rx: sw2 }; P.leg3 = { rx: sw }; P.head = { rx: hp * 0.5, ry: hy };
        break;
      case 'chicken': P.leg0 = { rx: sw }; P.leg1 = { rx: sw2 }; const fl = this.onGround ? 0 : Math.sin(this.age * 1.5) * 0.8 + 0.8; P.wing0 = { rz: fl }; P.wing1 = { rz: -fl }; P.head = { rx: hp * 0.5 }; break;
      case 'zombie': case 'skeleton': case 'player': {
        const armUp = this.mobType === 'zombie' ? -Math.PI / 2 : (this.mobType === 'skeleton' && this.target ? -Math.PI / 2 : 0);
        const atk = this.swing > 0 ? Math.sin((10 - this.swing) / 10 * Math.PI) * -0.6 : 0;
        P.rarm = { rx: armUp ? armUp + atk + Math.sin(this.age * 0.067) * 0.05 : sw2 * 0.5, ry: this.mobType === 'skeleton' && this.target ? -0.1 : 0 };
        P.larm = { rx: armUp ? armUp + Math.sin(this.age * 0.067 + 1) * 0.05 : sw * 0.5, ry: this.mobType === 'skeleton' && this.target ? 0.4 : 0 };
        P.rleg = { rx: sw * 0.5 }; P.lleg = { rx: sw2 * 0.5 }; P.head = { rx: hp };
        if (this.swing > 0) this.swing--;
        break;
      }
      case 'creeper': P.leg0 = { rx: sw }; P.leg1 = { rx: sw2 }; P.leg2 = { rx: sw2 }; P.leg3 = { rx: sw }; P.head = { rx: hp }; break;
      case 'spider': for (let i = 0; i < 8; i++) { const a = Math.cos(ls * 0.6662 * 2 + (i >> 1) * Math.PI / 2) * 0.4 * la * (i % 2 ? 1 : -1); P['leg' + i] = { ry: a }; } P.head = { rx: hp }; break;
    }
    return P;
  }
  serialize() { return { t: this.mobType, x: this.x, y: this.y, z: this.z, yaw: this.yaw, hp: this.health, sh: this.sheared || undefined, p: this.persistent || undefined, ga: this.growAge || undefined, x2: this.T.save ? this.T.save(this) : undefined }; }
  // shared melee helper (difficulty-scaled damage like vanilla Mob.doHurtTarget)
  tryMelee(target, dmg, reachSq) {
    const bb = target.aabb(); const reach = reachSq !== undefined ? reachSq : this.w * 2 * this.w * 2 + target.w;
    if (this.attackCooldown > 0 || (this.x - target.x) ** 2 + (this.z - target.z) ** 2 > reach + 0.5 || this.y >= bb[4] || this.y + this.h <= bb[1]) return false;
    this.attackCooldown = 20;
    const hit = target.isPlayer ? target.hurt(dmg, 'mob', false, this) : target.hurt(dmg, this);
    if (hit) { const l = Math.hypot(target.x - this.x, target.z - this.z) || 1; target.vx += (target.x - this.x) / l * 0.4; target.vz += (target.z - this.z) / l * 0.4; target.vy = Math.max(target.vy, 0.36); }
    this.swing = 10; return hit;
  }
}
// ---- spawning ----
class MobSpawner {
  constructor(game) { this.game = game; }
  initialSpawn(dim, c) {
    const w = this.game.world; if (!w.rules.spawn_mobs) return;
    const r = Math.random;
    if (r() > 0.1) return;
    const bio = BIOMES[c.biomes[136]];
    if (!bio || bio.name.includes('ocean') || bio.name === 'desert' || bio.name.includes('peaks') || bio.name === 'beach' || bio.name === 'river') return;
    const types = ['pig', 'cow', 'sheep', 'chicken'];
    const type = types[(r() * types.length) | 0];
    const n = 2 + (r() * 3 | 0);
    for (let i = 0; i < n; i++) {
      const x = c.cx * 16 + (r() * 16 | 0), z = c.cz * 16 + (r() * 16 | 0);
      const y = dim.heightAt(x, z);
      if ((dim.getBlock(x, y, z) & ID_MASK) !== BID.grass_block) continue;
      if (dim.getBlock(x, y + 1, z) & ID_MASK && B_SOLID[dim.getBlock(x, y + 1, z) & ID_MASK]) continue;
      this.game.addEntity(new Mob(this.game, dim.id, x + 0.5, y + 1, z + 0.5, type));
    }
  }
  tick() {
    const g = this.game, w = g.world, p = g.player; const dim = g.dim;
    if (!w.rules.spawn_mobs || g.world.tickCount % 20 !== 0 || p.dead) return;
    let hostile = 0, passive = 0;
    for (const e of g.entities) if (e.isMob && e.dim === p.dim && !e.T.village) { if (e.T.passive) passive++; else hostile++; }
    // despawn hostiles far away (villagers and iron golems stay)
    for (const e of g.entities) if (e.isMob && !e.T.passive && !e.T.village && e.dim === p.dim) { const d = g.nearestPlayerDist ? g.nearestPlayerDist(e) : e.distTo(p); if (d > 128 || (d > 32 && Math.random() < 1 / 40)) e.removed = true; }
    if (w.difficulty === 0 || !w.rules.spawn_monsters) return;
    if (hostile >= 35) return;
    for (let attempt = 0; attempt < 12; attempt++) {
      const ang = Math.random() * Math.PI * 2, dist = 24 + Math.random() * 56;
      const x = Math.floor(p.x + Math.cos(ang) * dist), z = Math.floor(p.z + Math.sin(ang) * dist);
      if (!dim.isLoaded(x, z)) continue;
      const top = dim.heightAt(x, z);
      const y = dim.id === 1 ? 10 + Math.floor(Math.random() * 110) : Math.floor(WORLD_MIN_Y + Math.random() * (top - WORLD_MIN_Y + 2));
      const b0 = dim.getBlock(x, y - 1, z), b1 = dim.getBlock(x, y, z), b2 = dim.getBlock(x, y + 1, z);
      // drowned: in deep enough water in rivers (1/15) and oceans (1/40), in the dark
      if ((b1 & ID_MASK) === BID.water && (b2 & ID_MASK) === BID.water && dim.id === 0 && y < SEA_LEVEL - 5) {
        const bn = dim.biomeAt(x, z).name; const L = dim.getLight(x, y, z);
        if ((bn.includes('river') ? Math.random() < 1 / 15 : bn.includes('ocean') ? Math.random() < 1 / 40 : false) && L >= 0 && (L & 15) === 0 && Math.max(0, (L >> 4) - Math.round(w.skyDarken())) <= Math.random() * 8 && Math.hypot(x - p.x, y - p.y, z - p.z) >= 24) { g.addEntity(new Mob(g, dim.id, x + 0.5, y, z + 0.5, 'drowned')); hostile++; }
        continue;
      }
      if (!B_FULL[b0 & ID_MASK] || (b0 & ID_MASK) === BID.bedrock) continue;
      // slimes ignore the darkness rule in slime chunks (vanilla Slime.checkSlimeSpawnRules)
      if (dim.id === 0 && Math.random() < 100 / 515 && !B_SOLID[b1 & ID_MASK] && !B_SOLID[b2 & ID_MASK] && !BLOCKS[b1 & ID_MASK].fluid && Math.hypot(x - p.x, y - p.y, z - p.z) >= 24) {
        const t = pickMonster(g, dim, x, y, z, false); if (t === 'slime') { g.addEntity(new Mob(g, dim.id, x + 0.5, y, z + 0.5, 'slime')); hostile++; continue; }
      }
      if (B_SOLID[b1 & ID_MASK] || B_SOLID[b2 & ID_MASK] || BLOCKS[b1 & ID_MASK].fluid || BLOCKS[b2 & ID_MASK].fluid) continue;
      const L = dim.getLight(x, y, z); if (L < 0) continue;
      const bl = L & 15, sl = dim.hasSky ? Math.max(0, (L >> 4) - Math.round(w.skyDarken())) : 0;
      if (bl > 0 || sl > Math.random() * 8) continue;
      if (Math.hypot(x - p.x, y - p.y, z - p.z) < 24) continue;
      const t = pickMonster(g, dim, x, y, z, true); if (!t) continue;
      if (t === 'enderman' && (B_SOLID[dim.getBlock(x, y + 2, z) & ID_MASK] || BLOCKS[dim.getBlock(x, y + 2, z) & ID_MASK].fluid)) continue;
      if (t === 'spider' && (B_SOLID[dim.getBlock(x + 1, y, z) & ID_MASK] || B_SOLID[dim.getBlock(x, y, z + 1) & ID_MASK])) continue;
      g.addEntity(new Mob(g, dim.id, x + 0.5, y, z + 0.5, t));
      hostile++;
      if (hostile >= 35) break;
    }
    // occasional passive respawn on grass in light
    if (dim.id === 0 && passive < 12 && Math.random() < 0.05) {
      const ang = Math.random() * Math.PI * 2, dist = 32 + Math.random() * 40;
      const x = Math.floor(p.x + Math.cos(ang) * dist), z = Math.floor(p.z + Math.sin(ang) * dist);
      if (dim.isLoaded(x, z)) { const y = dim.heightAt(x, z); if ((dim.getBlock(x, y, z) & ID_MASK) === BID.grass_block && ((dim.getLight(x, y + 1, z) >> 4) >= 9)) g.addEntity(new Mob(g, 0, x + 0.5, y + 1, z + 0.5, ['pig', 'cow', 'sheep', 'chicken'][(Math.random() * 4) | 0])); }
    }
  }
}
