// ===== The End, part 1: the dimension, its sky, the portal blocks, end stone, chorus and travel =====
// Dimension 2 is the End (no sky light, the 0.15-scaled 0xA080A0 fog, the end_sky.png box tinted 0x282828, the
// "force bright" lightmap). End portal and end gateway blocks are drawn with the vanilla end_portal shader (the
// end_sky layer plus 15 or 16 parallax layers of end_portal.png in screen space, coloured by its COLORS table). Walking
// into an end portal in the Overworld sends you to 100,49,0 on a fresh 5x5 obsidian platform; the exit portal sends you
// back to your spawn point. End gateways throw you to the outer islands (and their return gateways bring you back).
// Chorus plants connect to each other and to end stone, break when unsupported and grow from chorus flowers; chorus
// fruit teleports you; the dragon egg teleports when touched. The dragon fight is in 66_dragon.js.
const DIM_NAMES = ['overworld', 'the_nether', 'the_end'];

// ---------- the third dimension ----------
(function () {
  const iw = World.prototype.initWorkers;
  World.prototype.initWorkers = function () { if (this.dims && !this.dims[2]) this.dims.push(new Dimension(this, 2)); return iw.apply(this, arguments); };
})();

// ---------- sky, fog and light ----------
(function () {
  const fp = Game.prototype.frameParams;
  Game.prototype.frameParams = function (partial) {
    const fr = fp.call(this, partial);
    if (fr.dim !== 2) return fr;
    const p = this.player; const s = this.settings; const nv = p.effects.night_vision ? 1 : 0;
    // FogRenderer: the End biome fog colour 0xA080A0 scaled by 0.15
    if (!fr.underwater && !(p.eyeInLava && !this.thirdPerson) && !p.effects.blindness) {
      fr.fogColor = [160 / 255 * 0.15, 128 / 255 * 0.15, 160 / 255 * 0.15];
      // a boss bar with "create world fog" (the dragon fight) pulls the fog in
      if (typeof DragonFight !== 'undefined' && DragonFight.fogActive(this)) { const rd = s.renderDistance * 16; fr.fogStart = rd * 0.05; fr.fogEnd = Math.min(rd, 192) * 0.5; }
    }
    fr.skyColor = [0, 0, 0]; fr.skyDarken = nv ? 0 : 15; fr.starBrightness = 0; fr.sunrise = null; fr.clouds = 0;
    fr.ambient = 0.26 + nv * 0.55; fr.endSky = true; fr.gameTime = (this.world.tickCount % 24000 + partial) / 24000;
    return fr;
  };
  // the end sky: end_sky.png on the inside of a box, 16 repeats per face, colour 0x282828
  const ds = Renderer.prototype.drawSky;
  Renderer.prototype.drawSky = function (fr) {
    if (fr.dim !== 2 || fr.underwater) return ds.call(this, fr);
    const tex = EndTex.sky(this); if (!tex) return;
    const gl = this.gl, P = this.sprProg; gl.useProgram(P.p);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.uniformMatrix4fv(P.u.u_proj, false, this.proj); gl.uniformMatrix4fv(P.u.u_view, false, this.view); gl.uniformMatrix4fv(P.u.u_model, false, this.ident);
    const c = 40 / 255; gl.uniform4f(P.u.u_mul, c, c, c, 1);
    if (!this._endSkyData) {
      const out = []; const R = 100;
      const faces = [(a, b) => [a, -R, b], (a, b) => [a, b, R], (a, b) => [a, -b, -R], (a, b) => [a, R, -b], (a, b) => [R, a, b], (a, b) => [-R, -a, b]];
      for (const f of faces) { const q = [f(-R, -R), f(-R, R), f(R, R), f(R, -R)], uv = [[0, 0], [0, 16], [16, 16], [16, 0]]; for (const i of [0, 1, 2, 0, 2, 3]) out.push(...q[i], ...uv[i]); }
      this._endSkyData = new Float32Array(out);
    }
    gl.bindVertexArray(this.sprVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.sprBuf); gl.bufferData(gl.ARRAY_BUFFER, this._endSkyData, gl.STREAM_DRAW);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(P.u.u_tex, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
  };
  // end portal / gateway faces: the chunk shader draws the portal effect for this texture layer
  const scu = Renderer.prototype.setChunkUniforms;
  Renderer.prototype.setChunkUniforms = function (fr) {
    scu.call(this, fr);
    const gl = this.gl, P = this.chunkProg; if (P.u.u_portalLayer === undefined || P.u.u_portalLayer === null) return;
    const sky = EndTex.sky(this), pt = EndTex.portal(this);
    gl.uniform1f(P.u.u_portalLayer, sky && pt ? TL('end_portal_fallback') : -1); gl.uniform1f(P.u.u_portalLayer2, sky && pt ? TL('end_gateway_fallback') : -1);
    gl.uniform1f(P.u.u_ptime, fr.gameTime !== undefined ? fr.gameTime : ((Game.instance && Game.instance.world ? Game.instance.world.tickCount % 24000 : 0) / 24000));
    gl.uniform2f(P.u.u_vp, this.forceVP || this.canvas.width, this.forceVP || this.canvas.height);
    if (sky && pt) {
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, sky); gl.uniform1i(P.u.u_psky, 4);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, pt); gl.uniform1i(P.u.u_pnoise, 5);
      gl.activeTexture(gl.TEXTURE0);
    }
  };
})();
// the end_sky.png and end_portal.png textures (from the imported pack, otherwise generated)
const EndTex = {
  img: { sky: null, portal: null }, tex: { sky: null, portal: null }, ver: -1,
  get(r, k) {
    const v = Assets.entityVersion || 0; if (this.ver !== v) { this.ver = v; for (const q of ['sky', 'portal']) { if (this.tex[q]) r.gl.deleteTexture(this.tex[q]); this.tex[q] = null; } }
    if (!this.tex[k]) { const im = this.img[k] || this.placeholder(k); this.tex[k] = r.makeTexture2D(im, true); }
    return this.tex[k];
  },
  sky(r) { return this.get(r, 'sky'); }, portal(r) { return this.get(r, 'portal'); },
  placeholder(k) {
    const N = k === 'sky' ? 128 : 256; const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
    const id = x.createImageData(N, N); const r = RNG(k === 'sky' ? 9123 : 4242);
    for (let i = 0; i < N * N; i++) {
      let v;
      if (k === 'sky') v = 60 + r() * 50 + ((i % N) * 7 + Math.floor(i / N) * 13) % 9;
      else v = r() < 0.012 ? 120 + r() * 135 : 0;
      id.data[i * 4] = v; id.data[i * 4 + 1] = k === 'sky' ? v : v * (0.6 + r() * 0.4); id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255;
    }
    x.putImageData(id, 0, 0); return c;
  },
};
(function () {
  const ap = Assets.applyPack;
  Assets.applyPack = async function (g, files) {
    const res = await ap.call(this, g, files);
    const T = 'assets/minecraft/textures/';
    try {
      EndTex.img.sky = files.has(T + 'environment/end_sky.png') ? await this.decodePNG(files.get(T + 'environment/end_sky.png')) : null;
      EndTex.img.portal = files.has(T + 'entity/end_portal.png') ? await this.decodePNG(files.get(T + 'entity/end_portal.png')) : null;
      EndTex.ver = -1;
    } catch (e) { console.warn('end textures', e); }
    return res;
  };
})();

// ---------- block shapes, collision and vanilla states ----------
VSKIP[BID.end_portal] = 1; VSKIP[BID.end_gateway] = 1; VDYNAMIC[BID.chorus_plant] = 1;
texReg('end_gateway_fallback'); BLOCKS[BID.end_gateway].tex = 'end_gateway_fallback';
const CHORUS_CONNECT = (id) => id === BID.chorus_plant || id === BID.chorus_flower;
function chorusConnections(get) { // [north, south, west, east, down, up]
  const o = []; for (let d = 0; d < 6; d++) { const n = get(DIRS[d][0], DIRS[d][1], DIRS[d][2]) & ID_MASK; o.push(CHORUS_CONNECT(n) || (d === 4 && n === BID.end_stone)); } return o;
}
(function () {
  const bb = blockBoxes;
  blockBoxes = function (def, v, get) {
    const id = def.id; const meta = v >>> META_SHIFT;
    const out = []; const box = (from, to, faces, extra) => { const b = Object.assign({ from: from.slice(), to: to.slice(), faces }, extra || {}); out.push(b); return b; };
    if (id === BID.end_portal) { const L = TL('end_portal_fallback'); box([0, 6, 0], [16, 12, 16], [null, null, null, null, { layer: L }, { layer: L }]); return out; }
    if (id === BID.end_gateway) { box([0, 0, 0], [16, 16, 16], allFaces(TL('end_gateway_fallback')), { cullOuter: true }); return out; }
    if (id === BID.end_portal_frame) {
      const side = TL('end_portal_frame_side'), top = TL('end_portal_frame_top'), bot = TL('end_stone');
      const s = { layer: side, uv: [0, 3, 16, 16] };
      orient(box([0, 0, 0], [16, 13, 16], [s, s, s, s, { layer: bot }, { layer: top }]), meta & 3);
      if (meta & 4) { const e = TL('end_portal_frame_eye'); const es = { layer: e, uv: [4, 0, 12, 3] }; orient(box([4, 13, 4], [12, 16, 12], [es, es, es, es, null, { layer: e, uv: [4, 4, 12, 12] }]), meta & 3); }
      return out;
    }
    if (id === BID.dragon_egg) {
      const L = TL('dragon_egg');
      for (const [a, b] of [[[6, 15, 6], [10, 16, 10]], [[5, 14, 5], [11, 15, 11]], [[4, 13, 4], [12, 14, 12]], [[3, 11, 3], [13, 13, 13]], [[2, 8, 2], [14, 11, 14]], [[1, 3, 1], [15, 8, 15]], [[2, 1, 2], [14, 3, 14]], [[3, 0, 3], [13, 1, 13]]]) box(a, b, allFaces(L).map((f, i) => Object.assign(f, { uv: i >= 4 ? [a[0], a[2], b[0], b[2]] : [i < 2 ? a[0] : a[2], 16 - b[1], i < 2 ? b[0] : b[2], 16 - a[1]] })));
      return out;
    }
    if (id === BID.chorus_plant) {
      const L = TL('chorus_plant'); const c = get ? chorusConnections(get) : [false, false, false, false, true, false];
      box([4, 4, 4], [12, 12, 12], allFaces(L).map((f, d) => c[d] ? null : f));
      const arms = [[[4, 4, 0], [12, 12, 4]], [[4, 4, 12], [12, 12, 16]], [[0, 4, 4], [4, 12, 12]], [[12, 4, 4], [16, 12, 12]], [[4, 0, 4], [12, 4, 12]], [[4, 12, 4], [12, 16, 12]]];
      for (let d = 0; d < 6; d++) if (c[d]) box(arms[d][0], arms[d][1], allFaces(L).map((f, k) => (k === d || k === (d ^ 1)) ? null : f));
      return out;
    }
    if (id === BID.chorus_flower) {
      const L = TL((meta & 7) >= 5 ? 'chorus_flower_dead' : 'chorus_flower');
      box([2, 14, 2], [14, 16, 14], allFaces(L)); box([0, 2, 2], [2, 14, 14], allFaces(L)); box([2, 2, 0], [14, 14, 2], allFaces(L));
      box([2, 2, 14], [14, 14, 16], allFaces(L)); box([2, 0, 2], [14, 2, 14], allFaces(L)); box([14, 2, 2], [16, 14, 14], allFaces(L)); box([2, 2, 2], [14, 14, 14], allFaces(L));
      return out;
    }
    return bb(def, v, get);
  };
  const s = 1 / 16;
  const bc = blockCollision;
  blockCollision = function (v, get) {
    const id = v & ID_MASK;
    if (id === BID.end_portal || id === BID.end_gateway) return null;
    if (id === BID.end_portal_frame) return (v >>> META_SHIFT) & 4 ? [[0, 0, 0, 1, 13 * s, 1], [4 * s, 13 * s, 4 * s, 12 * s, 1, 12 * s]] : [[0, 0, 0, 1, 13 * s, 1]];
    if (id === BID.dragon_egg) return [[s, 0, s, 15 * s, 1, 15 * s]];
    if (id === BID.chorus_flower) return [[0, 0, 0, 1, 1, 1]];
    if (id === BID.chorus_plant) {
      const c = get ? chorusConnections(get) : [false, false, false, false, false, false]; const a = 3 * s, b = 13 * s;
      const o = [[a, a, a, b, b, b]];
      if (c[0]) o.push([a, a, 0, b, b, a]); if (c[1]) o.push([a, a, b, b, b, 1]); if (c[2]) o.push([0, a, a, a, b, b]); if (c[3]) o.push([b, a, a, 1, b, b]); if (c[4]) o.push([a, 0, a, b, a, b]); if (c[5]) o.push([a, b, a, b, 1, b]);
      return o;
    }
    return bc(v, get);
  };
  const vs = vanillaState;
  vanillaState = function (def, v, get) {
    const id = def.id; const m = v >>> META_SHIFT;
    if (id === BID.end_portal_frame) return { name: def.name, props: { facing: FACING_NAMES[m & 3], eye: (m & 4) ? 'true' : 'false' } };
    if (id === BID.chorus_flower) return { name: def.name, props: { age: String(Math.min(5, m & 7)) } };
    if (id === BID.chorus_plant) { const c = get ? chorusConnections(get) : [false, false, false, false, false, false]; const p = {}; ['north', 'south', 'west', 'east', 'down', 'up'].forEach((n, i) => p[n] = c[i] ? 'true' : 'false'); return { name: def.name, props: p }; }
    return vs(def, v, get);
  };
  // placeholder art
  const pb = paintBlock;
  paintBlock = function (name) {
    const P = (h) => PAL(h);
    switch (name) {
      case 'end_stone': return noisy(name, '#dbdea0', 18, 10, '#c4c88a');
      case 'end_stone_bricks': { const p = noisy(name, '#dbdea0', 12); for (let x = 0; x < 16; x++) { p.set(x, 7, P('#b8bb84')); p.set(x, 15, P('#b8bb84')); } for (let y = 0; y < 16; y++) p.set(y < 8 ? 7 : 15, y, P('#b8bb84')); return p; }
      case 'end_portal_frame_side': { const p = noisy(name, '#5f8a74', 10); for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) p.set(x, y, P('#dbdea0')); return p; }
      case 'end_portal_frame_top': { const p = noisy(name, '#5f8a74', 10); p.rect(3, 3, 10, 10, P('#2a4a3a')); return p; }
      case 'end_portal_frame_eye': { const p = noisy(name, '#2a8a5a', 20); p.rect(5, 5, 6, 6, P('#0a2a1a')); return p; }
      case 'end_portal_fallback': case 'end_gateway_fallback': return noisy(name, '#0a1a1a', 10);
      case 'dragon_egg': return noisy(name, '#0c0912', 14, 12, '#3a1a4a');
      case 'chorus_plant': return noisy(name, '#5a3a6a', 22, 10, '#8a6a9a');
      case 'chorus_flower': { const p = noisy(name, '#9a7aaa', 18); p.rect(5, 5, 6, 6, P('#d0b8e0')); return p; }
      case 'chorus_flower_dead': return noisy(name, '#5a4a52', 18);
      case 'nether_bricks': { const p = noisy(name, '#2c1418', 10); for (let x = 0; x < 16; x++) { p.set(x, 3, P('#160a0c')); p.set(x, 11, P('#160a0c')); } for (let y = 0; y < 16; y++) { p.set(y < 4 || y >= 12 ? 4 : 12, y, P('#160a0c')); } return p; }
      case 'nether_wart_stage0': case 'nether_wart_stage1': case 'nether_wart_stage2': { const p = new Px(name).clear(); const st = +name.slice(-1); const n = 3 + st * 2; for (let i = 0; i < n; i++) { const x = 3 + p.r.int(10), h = 3 + st * 3 + p.r.int(3); for (let y = 15; y > 15 - h; y--) p.set(x, y, P(y < 15 - h + 2 ? '#b02020' : '#701010')); } return p; }
    }
    return pb(name);
  };
})();

// ---------- chorus, the dragon egg, end stone items ----------
(function () {
  // ChorusPlantBlock / ChorusFlowerBlock.canSurvive
  const sup = BlockLogic.isSupported;
  BlockLogic.isSupported = function (dim, x, y, z, v, def) {
    const id = def.id;
    if (id === BID.chorus_plant) {
      const below = dim.getBlock(x, y - 1, z) & ID_MASK, above = dim.getBlock(x, y + 1, z) & ID_MASK;
      const flag = above !== 0 && below !== 0;
      for (let d = 0; d < 4; d++) {
        const n = dim.getBlock(x + DIRS[d][0], y, z + DIRS[d][2]) & ID_MASK;
        if (n === BID.chorus_plant) { if (flag) return false; const nb = dim.getBlock(x + DIRS[d][0], y - 1, z + DIRS[d][2]) & ID_MASK; if (nb === BID.chorus_plant || nb === BID.end_stone) return true; }
      }
      return below === BID.chorus_plant || below === BID.end_stone;
    }
    if (id === BID.chorus_flower) {
      const below = dim.getBlock(x, y - 1, z) & ID_MASK;
      if (below === BID.chorus_plant || below === BID.end_stone) return true;
      if (below !== 0) return false;
      let flag = false;
      for (let d = 0; d < 4; d++) { const n = dim.getBlock(x + DIRS[d][0], y, z + DIRS[d][2]) & ID_MASK; if (n === BID.chorus_plant) { if (flag) return false; flag = true; } else if (n !== 0) return false; }
      return flag;
    }
    return sup.call(this, dim, x, y, z, v, def);
  };
  B_RANDOM[BID.chorus_flower] = 1;
  const rt = BlockLogic.randomTick;
  BlockLogic.randomTick = function (dim, x, y, z, v, def) {
    if (def.id !== BID.chorus_flower) return rt.call(this, dim, x, y, z, v, def);
    ChorusGrow.tick(dim, x, y, z, v);
  };
})();
const ChorusGrow = {
  empty(dim, x, y, z) { return !(dim.getBlock(x, y, z) & ID_MASK); },
  allNeighborsEmpty(dim, x, y, z, except) { for (let d = 0; d < 4; d++) { if (d === except) continue; if (!this.empty(dim, x + DIRS[d][0], y, z + DIRS[d][2])) return false; } return true; },
  flower(dim, x, y, z, age) { dim.setBlock(x, y, z, mkb(BID.chorus_flower, age)); Game.instance.sound.at('block.chorus_flower.grow', x, y, z, 1, 1); },
  dead(dim, x, y, z) { dim.setBlock(x, y, z, mkb(BID.chorus_flower, 5)); Game.instance.sound.at('block.chorus_flower.death', x, y, z, 1, 1); },
  // ChorusFlowerBlock.randomTick
  tick(dim, x, y, z, v) {
    const age = (v >>> META_SHIFT) & 7; if (age >= 5 || !this.empty(dim, x, y + 1, z) || y + 1 > WORLD_MAX_Y) return;
    let flag = false, flag1 = false; const below = dim.getBlock(x, y - 1, z) & ID_MASK;
    if (below === BID.end_stone) flag = true;
    else if (below === BID.chorus_plant) {
      let j = 1;
      for (let k = 0; k < 4; k++) { const b = dim.getBlock(x, y - (j + 1), z) & ID_MASK; if (b !== BID.chorus_plant) { if (b === BID.end_stone) flag1 = true; break; } j++; }
      if (j < 2 || j <= Math.floor(Math.random() * (flag1 ? 5 : 4))) flag = true;
    } else if (below === 0) flag = true;
    if (flag && this.allNeighborsEmpty(dim, x, y + 1, z, -1) && this.empty(dim, x, y + 2, z)) { dim.setBlock(x, y, z, BID.chorus_plant); this.flower(dim, x, y + 1, z, age); }
    else if (age < 4) {
      let l = Math.floor(Math.random() * 4); if (flag1) l++;
      let grew = false;
      for (let i = 0; i < l; i++) {
        const d = Math.floor(Math.random() * 4); const nx = x + DIRS[d][0], nz = z + DIRS[d][2];
        if (this.empty(dim, nx, y, nz) && this.empty(dim, nx, y - 1, nz) && this.allNeighborsEmpty(dim, nx, y, nz, d ^ 1)) { this.flower(dim, nx, y, nz, age + 1); grew = true; }
      }
      if (grew) dim.setBlock(x, y, z, BID.chorus_plant); else this.dead(dim, x, y, z);
    } else this.dead(dim, x, y, z);
  },
};
(function () {
  const add = (id, p, look, name) => { if (ITEMS[id]) { Object.assign(ITEMS[id], p || {}); if (name) ITEMS[id].name = name; if (look) { ITEM_LOOK[id] = look; } return ITEMS[id]; } texReg(id, 'item'); if (look) ITEM_LOOK[id] = look; const d = I(id, p || {}); if (name) d.name = name; return d; };
  add('chorus_fruit', { food: { hunger: 4, sat: 2.4, always: true } }, ['ball', '#8a5a9a', '#c8a0d8', '#4a2a5a'], 'Chorus Fruit');
  add('popped_chorus_fruit', {}, ['ball', '#a080b0', '#e0c8f0', '#5a3a6a'], 'Popped Chorus Fruit');
  add('ender_eye', {}, ['ball', '#2a8a5a', '#a0f0c0', '#0a3a20'], 'Eye of Ender');
  add('dragon_breath', { maxStack: 64 }, ['bucket', '#d070c0', '#f0b0e8', '#7a2a6a', '#000', '#f8d8f0'], "Dragon's Breath");
  if (ITEMS.end_portal_frame) ITEMS.end_portal_frame.name = 'End Portal Frame';
  if (ITEMS.end_stone_bricks) ITEMS.end_stone_bricks.name = 'End Stone Bricks';
  if (ITEMS.chorus_plant) delete ITEMS.chorus_plant.place; // creative-only item
  SMELT.chorus_fruit = ['popped_chorus_fruit', 0.1];
  shaped('end_stone_bricks', 4, ['EE', 'EE'], { E: 'end_stone' });
  BLOCKS[BID.chorus_flower].drops = 'chorus_flower';
  BLOCKS[BID.dragon_egg].interact = 'dragon_egg';
  BLOCKS[BID.dragon_egg].drops = 'dragon_egg';
})();
// DragonEggBlock.teleport: up to 1000 tries within 15 blocks across, 7 up or down; portal particles along the way
function dragonEggTeleport(g, dim, x, y, z) {
  for (let i = 0; i < 1000; i++) {
    const tx = x + Math.floor(Math.random() * 16) - Math.floor(Math.random() * 16), ty = y + Math.floor(Math.random() * 8) - Math.floor(Math.random() * 8), tz = z + Math.floor(Math.random() * 16) - Math.floor(Math.random() * 16);
    if (ty < WORLD_MIN_Y || ty > WORLD_MAX_Y || (dim.getBlock(tx, ty, tz) & ID_MASK) || !dim.isLoaded(tx, tz)) continue;
    const v = dim.getBlock(x, y, z); dim.setBlock(x, y, z, 0); dim.setBlock(tx, ty, tz, v);
    for (let k = 0; k < 128; k++) { const t = Math.random(); g.particles.colored(dim.id, lerp(tx + 0.5, x + 0.5, t) + (Math.random() - 0.5), lerp(ty, y, t) + Math.random() - 0.5, lerp(tz + 0.5, z + 0.5, t) + (Math.random() - 0.5), 0x9a40d0, 1, 0.05, 0.03, 20, 0); }
    return true;
  }
  return false;
}
(function () {
  const ib = Game.prototype.interactBlock;
  Game.prototype.interactBlock = function (hit) {
    const def = BLOCKS[hit.v & ID_MASK];
    if (def.interact === 'dragon_egg') { dragonEggTeleport(this, this.dim, hit.x, hit.y, hit.z); return true; }
    const st = this.player.heldStack();
    if (def.id === BID.end_portal_frame && st && st.id === 'ender_eye') return EndPortals.insertEye(this, hit);
    return ib.call(this, hit);
  };
  // left-clicking the egg in survival teleports it instead of mining it
  const lc = Game.prototype.onLeftClick;
  Game.prototype.onLeftClick = function () {
    const p = this.player;
    if (!p.dead && !p.spectator && !p.creative && !UI.screen) {
      const bh = this.raycast(this.reach()); const eh = this.raycastEntity(3);
      if (bh && (bh.v & ID_MASK) === BID.dragon_egg && !(eh && eh.t < bh.t)) { this.swingHand(); dragonEggTeleport(this, this.dim, bh.x, bh.y, bh.z); this.mining = null; return; }
    }
    return lc.apply(this, arguments);
  };
  // chorus fruit: up to 16 tries to teleport within 8 blocks (Consumable teleport_randomly, diameter 16)
  const tu = Game.prototype.tickUse;
  Game.prototype.tickUse = function () {
    const e = this.eating; const p = this.player; const done = e && e.id === 'chorus_fruit' && e.t + 1 >= e.total;
    const r = tu.apply(this, arguments);
    if (done && !this.eating) { chorusTeleport(this, p); p.cooldowns = p.cooldowns || {}; p.cooldowns.chorus_fruit = 20; }
    return r;
  };
  const ui = Game.prototype.useItem;
  Game.prototype.useItem = function (stack, hit, hand) {
    const p = this.player;
    if (stack.id === 'chorus_fruit' && p.cooldowns && p.cooldowns.chorus_fruit > 0) return false;
    return ui.call(this, stack, hit, hand);
  };
})();
function chorusTeleport(g, p) {
  const dim = g.dim;
  for (let i = 0; i < 16; i++) {
    const x = p.x + (Math.random() - 0.5) * 16, z = p.z + (Math.random() - 0.5) * 16;
    let y = Math.floor(clamp(p.y + Math.floor(Math.random() * 16) - 8, dim.id === 1 ? 0 : dim.id === 2 ? 0 : WORLD_MIN_Y, dim.id === 1 ? 127 : dim.id === 2 ? 255 : WORLD_MAX_Y));
    const bx = Math.floor(x), bz = Math.floor(z); if (!dim.isLoaded(bx, bz)) continue;
    // LivingEntity.randomTeleport: move down to the first block with a solid floor
    while (y > WORLD_MIN_Y && !B_SOLID[dim.getBlock(bx, y - 1, bz) & ID_MASK]) y--;
    if (y <= WORLD_MIN_Y) continue;
    const bb = p.aabb(x, y, z); if (p.collectBoxes(bb, []).some(q => q[0] < bb[3] && q[3] > bb[0] && q[1] < bb[4] && q[4] > bb[1] && q[2] < bb[5] && q[5] > bb[2])) continue;
    if (BLOCKS[dim.getBlock(bx, y, bz) & ID_MASK].fluid || BLOCKS[dim.getBlock(bx, y + 1, bz) & ID_MASK].fluid) continue;
    const ox = p.x, oy = p.y, oz = p.z; if (p.vehicle) p.dismount();
    p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0; p.fallDistance = 0;
    for (let k = 0; k < 64; k++) g.particles.colored(p.dim, lerp(ox, x, k / 64) + (Math.random() - 0.5) * 0.6, lerp(oy, y, k / 64) + Math.random() * 2, lerp(oz, z, k / 64) + (Math.random() - 0.5) * 0.6, 0x9a40d0, 1, 0.05, 0.03, 20, 0);
    g.sound.play('item.chorus_fruit.teleport', [p.x, p.y, p.z], 1, 1, 'player');
    return true;
  }
  return false;
}

// ---------- portals: end portal blocks, the arrival platform, gateways ----------
const EndPortals = {
  // EnderEyeItem.useOn + EndPortalFrameBlock.getOrCreatePortalShape
  insertEye(g, hit) {
    const dim = g.dim; const m = hit.v >>> META_SHIFT; const p = g.player;
    if (m & 4) return false;
    dim.setBlock(hit.x, hit.y, hit.z, mkb(BID.end_portal_frame, m | 4));
    g.consumeHeld(1); g.swingHand();
    g.sound.at('block.end_portal_frame.fill', hit.x, hit.y, hit.z, 1, 1);
    for (let k = 0; k < 16; k++) g.particles.colored(dim.id, hit.x + 0.2 + Math.random() * 0.6, hit.y + 0.8125, hit.z + 0.2 + Math.random() * 0.6, 0x20202a, 1, 0.02, 0.02, 12, 0);
    const c = this.findShape(dim, hit.x, hit.y, hit.z);
    if (c) {
      for (let dx = 0; dx < 3; dx++) for (let dz = 0; dz < 3; dz++) dim.setBlock(c[0] + dx, c[1], c[2] + dz, BID.end_portal);
      g.sound.play('block.end_portal.spawn', null, 1, 1, 'hostile');
    }
    return true;
  },
  // the 5x5 ring with 12 frames (all with eyes, all facing out or all facing in) around a free 3x3 interior
  findShape(dim, x, y, z) {
    const eyeFrame = (a, b, want) => { const v = dim.getBlock(a, y, b); if ((v & ID_MASK) !== BID.end_portal_frame) return null; const m = v >>> META_SHIFT; if (!(m & 4)) return null; return (m & 3); };
    for (let ox = -4; ox <= 0; ox++) for (let oz = -4; oz <= 0; oz++) {
      const x0 = x + ox, z0 = z + oz; // ring corner (the 5x5 box)
      let outward = true, inward = true, ok = true;
      for (let i = 1; i <= 3 && ok; i++) {
        const checks = [[x0 + i, z0, 0], [x0 + i, z0 + 4, 1], [x0, z0 + i, 2], [x0 + 4, z0 + i, 3]]; // north row faces north (0), south row south (1), west col west (2), east col east (3)
        for (const [a, b, out] of checks) { const f = eyeFrame(a, b); if (f === null) { ok = false; break; } if (f !== out) outward = false; if (f !== (out ^ 1)) inward = false; }
      }
      if (!ok || !(outward || inward)) continue;
      return [x0 + 1, y, z0 + 1];
    }
    return null;
  },
  // EndPlatformFeature.createEndPlatform: 5x5 obsidian with three blocks of air above (existing blocks are dropped)
  platform(g, dim) {
    const [sx, sy, sz] = END_SPAWN; const y0 = sy - 1;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -1; k < 3; k++) {
      const x = sx + j, y = y0 + k, z = sz + i; const want = k === -1 ? BID.obsidian : 0; const cur = dim.getBlock(x, y, z);
      if ((cur & ID_MASK) === want) continue;
      if (cur && g.world.rules.block_drops) for (const s of getBlockDrops(cur, null, false)) g.spawnItem(dim.id, x + 0.5, y + 0.5, z + 0.5, s);
      dim.setBlock(x, y, z, want);
    }
  },
  inPortal(dim, e, id) {
    const bb = e.aabb(); const x0 = Math.floor(bb[0]), x1 = Math.floor(bb[3] - 1e-7), y0 = Math.floor(bb[1]), y1 = Math.floor(bb[4] - 1e-7), z0 = Math.floor(bb[2]), z1 = Math.floor(bb[5] - 1e-7);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      if ((dim.getBlock(x, y, z) & ID_MASK) !== id) continue;
      if (id === BID.end_portal && bb[1] > y + 0.75) continue; // EndPortalBlock: the shape is 12 pixels tall
      return [x, y, z];
    }
    return null;
  },
  async travel(g) {
    const p = g.player; const from = g.dim.id;
    p.portalCooldown = 100; p.portalTime = 0;
    if (from === 2) {
      // back to the Overworld: the spawn point (bed or world spawn), like respawning; the first time, the credits roll
      const first = !p.seenCredits && !(g.world.meta.seenCredits && !Net.active); p.seenCredits = true;
      const sp = p.spawn && (p.spawn.dim || 0) === 0 ? p.spawn : null; const ws = g.world.spawn;
      const target = sp ? [sp.x + 0.5, sp.y + 0.6, sp.z + 0.5] : [ws.x + 0.5, ws.y, ws.z + 0.5];
      await g.changeDimension(0, false, target);
      if (!sp) p.needsGround = true;
      if (first && typeof WinScreen !== 'undefined') WinScreen.open(g);
      return;
    }
    await g.changeDimension(2, false, [END_SPAWN[0] + 0.5, END_SPAWN[1] - 1, END_SPAWN[2] + 0.5]);
    EndPortals.platform(g, g.dim);
    p.yaw = Math.PI / 2; p.pitch = 0; p.x = END_SPAWN[0] + 0.5; p.y = END_SPAWN[1] - 1; p.z = END_SPAWN[2] + 0.5; p.vx = p.vy = p.vz = 0; p.fallDistance = 0;
    g.sound.play('block.portal.travel', null, 0.25, Math.random() * 0.4 + 0.8, 'ambient');
  },
};
(function () {
  const tp = Game.prototype.tickPortal;
  Game.prototype.tickPortal = function () {
    const p = this.player; if (p.dead || p.spectator || this._endTravel) return tp.apply(this, arguments);
    const dim = this.dim;
    if ((dim.id === 0 || dim.id === 2) && (p.portalCooldown || 0) <= 0 && EndPortals.inPortal(dim, p, BID.end_portal)) {
      this._endTravel = true; EndPortals.travel(this).finally(() => { this._endTravel = false; }); return;
    }
    if (dim.id === 2 && (p.portalCooldown || 0) <= 0) { const gp = EndPortals.inPortal(dim, p, BID.end_gateway); if (gp) { this._endTravel = true; Gateways.enter(this, gp).finally(() => { this._endTravel = false; }); return; } }
    return tp.apply(this, arguments);
  };
})();
// ---------- end gateways (TheEndGatewayBlockEntity) ----------
const Gateways = {
  // findExitPortalXZPosTentative: 1024 blocks out from the centre along the gateway's direction, then in 16-block
  // steps back toward the centre while the chunk has blocks, and out again while it is empty
  tentative(g, x, z) {
    const E = EndGen.state(g.worldGen); const l = Math.hypot(x, z) || 1; const dx = x / l, dz = z / l;
    const empty = (px, pz) => { const cx = Math.floor(px) >> 4, cz = Math.floor(pz) >> 4; for (const [a, b] of [[8, 8], [0, 0], [15, 0], [0, 15], [15, 15], [4, 11], [11, 4]]) if (EndGen.topAt(E, cx * 16 + a, cz * 16 + b) >= 0) return false; return true; };
    let vx = dx * 1024, vz = dz * 1024;
    for (let i = 16; !empty(vx, vz) && i-- > 0;) { vx -= dx * 16; vz -= dz * 16; }
    for (let j = 16; empty(vx, vz) && j-- > 0;) { vx += dx * 16; vz += dz * 16; }
    return [vx, vz];
  },
  // findValidSpawnInChunk: the end stone with two free blocks above that is closest to 0,0,0
  spawnInChunk(g, cx, cz) {
    const E = EndGen.state(g.worldGen); let best = null, bd = Infinity;
    for (let x = cx * 16; x < cx * 16 + 16; x++) for (let z = cz * 16; z < cz * 16 + 16; z++) {
      const y = EndGen.topAt(E, x, z); if (y < 30) continue;
      const d = x * x + y * y + z * z; if (d < bd) { bd = d; best = [x, y, z]; }
    }
    return best;
  },
  async enter(g, gp) {
    const dim = g.dim; const p = g.player; const [gx, gy, gz] = gp;
    let be = dim.getBE(gx, gy, gz); if (!be) { be = { type: 'end_gateway', x: gx, y: gy, z: gz, age: 200 }; dim.setBE(gx, gy, gz, be); }
    const now = g.world.tickCount; if ((be.until || 0) > now) return;
    be.until = now + 40; p.portalCooldown = 20;
    let build = null;
    if (!be.exit) {
      const [vx, vz] = this.tentative(g, gx + 0.5, gz + 0.5);
      let sp = this.spawnInChunk(g, Math.floor(vx) >> 4, Math.floor(vz) >> 4);
      let island = false; if (!sp) { sp = [Math.floor(vx + 0.5), 75, Math.floor(vz + 0.5)]; island = true; }
      be.exit = null; build = { sp, island, from: [gx, gy, gz] };
    }
    g.sound.play('block.end_gateway.spawn', [gx + 0.5, gy + 0.5, gz + 0.5], 1, 1, 'block');
    if (build) {
      const [sx, sy, sz] = build.sp;
      await g.changeDimension(2, false, [sx + 0.5, sy + 1, sz + 0.5]);
      const d2 = g.dim;
      // a slow machine may still be generating the destination: hold the player in place until it is there
      for (let i = 0; i < 300 && !(d2.isLoaded(sx, sz) && d2.isLoaded(sx + 16, sz + 16) && d2.isLoaded(sx - 16, sz - 16)); i++) { p.x = sx + 0.5; p.y = sy + 1; p.z = sz + 0.5; p.vx = p.vy = p.vz = 0; await new Promise(r => setTimeout(r, 100)); }
      if (build.island) EndGen.island2(sx, sy, sz, RNG(hash32(sx, sy, sz, 7)), (x, y, z, v) => { if (!(d2.getBlock(x, y, z) & ID_MASK)) d2.setBlock(x, y, z, v); });
      const tall = this.tallest(d2, sx, sy, sz, 16, true);
      const ex = [tall[0], tall[1] + 10, tall[2]];
      EndGen.gateway(ex[0], ex[1], ex[2], (x, y, z, v) => d2.setBlock(x, y, z, v));
      d2.setBE(ex[0], ex[1], ex[2], { type: 'end_gateway', x: ex[0], y: ex[1], z: ex[2], exit: build.from, exact: false, age: 0, until: g.world.tickCount + 40 });
      be.exit = ex; be.exact = false;
      const old = d2.getBE(gx, gy, gz); if (old) { old.exit = ex; old.exact = false; }
      const t = this.exitPos(d2, ex); this._dbg = { sp: build.sp, island: build.island, tall, ex, t };
      p.x = t[0] + 0.5; p.y = t[1]; p.z = t[2] + 0.5; p.vx = p.vy = p.vz = 0; p.fallDistance = 0; p._pin = [p.x, p.y, p.z, 10];
      return;
    }
    const ex = be.exit;
    await g.changeDimension(2, false, be.exact ? [ex[0] + 0.5, ex[1], ex[2] + 0.5] : [ex[0] + 0.5, ex[1] + 2, ex[2] + 0.5]);
    if (!be.exact) { const t = this.exitPos(g.dim, ex); p.x = t[0] + 0.5; p.y = t[1]; p.z = t[2] + 0.5; }
    p.vx = p.vy = p.vz = 0; p.fallDistance = 0;
    const b2 = g.dim.getBE(ex[0], ex[1], ex[2]); if (b2) b2.until = g.world.tickCount + 40;
  },
  // findTallestBlock: the highest full block within the radius (the centre column only when bedrock is allowed)
  tallest(dim, x, y, z, r, allowBedrock) {
    let best = null;
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      if (i === 0 && j === 0 && !allowBedrock) continue;
      for (let k = 255; k > (best ? best[1] : 0); k--) { const v = dim.getBlock(x + i, k, z + j); const id = v & ID_MASK; if (B_FULL[id] && (allowBedrock || id !== BID.bedrock)) { best = [x + i, k, z + j]; break; } }
    }
    return best || [x, y, z];
  },
  exitPos(dim, ex) { const t = this.tallest(dim, ex[0], ex[1] + 2, ex[2], 5, false); return [t[0], t[1] + 1, t[2]]; },
};

// ---------- entities generated with the terrain (end crystals on the spikes) ----------
const GenSpawns = {
  handlers: {},
  process(g, dim, c) {
    let list = null; for (const [k, be] of c.blockEntities) if (be.type === 'spawn_entity') (list || (list = [])).push([k, be]);
    if (!list) return;
    for (const [k, be] of list) { c.blockEntities.delete(k); c.modified = true; const h = this.handlers[be.kind]; if (h) try { h(g, dim, be); } catch (e) { console.warn('spawn', be.kind, e); } }
  },
};
(function () {
  const ig = World.prototype.integrate;
  World.prototype.integrate = function (budgetMs) {
    const before = this.integrateQueue.slice(0, 64);
    const r = ig.call(this, budgetMs);
    if (typeof Net !== 'undefined' && Net.isClient) return r;
    for (const q of before) {
      if (this.integrateQueue.includes(q)) continue;
      const dim = this.dims[q.m.dim]; const c = dim && dim.chunk(q.m.cx, q.m.cz);
      if (c && c.blockEntities.size) GenSpawns.process(this.game, dim, c);
    }
    return r;
  };
})();

// ---------- monsters in the End, void, names, music ----------
(function () {
  const pm = pickMonster;
  pickMonster = function (game, dim, x, y, z, dark) {
    if (dim.id === 2) return dark && (dim.getBlock(x, y - 1, z) & ID_MASK) === BID.end_stone ? 'enderman' : null;
    return pm(game, dim, x, y, z, dark);
  };
  // the End's world bottom is y 0, so the void starts at -64
  const pt = Player.prototype.tick;
  Player.prototype.tick = function () { if (this._pin) { const q = this._pin; this.x = q[0]; this.y = q[1]; this.z = q[2]; this.vx = this.vy = this.vz = 0; this.fallDistance = 0; if (--q[3] <= 0) this._pin = null; } const r = pt.apply(this, arguments); if (this.dim === 2 && this.y < -64 && !this.dead) this.hurt(4, 'void', true); return r; };
  const mt = Mob.prototype.tick;
  Mob.prototype.tick = function () { const r = mt.apply(this, arguments); if (this.dim === 2 && this.y < -64 && !this.dead && !this.netProxy) this.hurt(4, null, 'void'); return r; };
  // Musics.END (6000-24000 ticks apart) and Musics.END_BOSS while the dragon's boss bar shows
  {
    const mn = Sound.prototype.musicNeeded;
    Sound.prototype.musicNeeded = function () { const s = mn.call(this); if (this.vjson) for (const id of ['music.end', 'music.dragon']) if (this.vjson[id]) for (const e of this.vEntries(id)) s.add(e.path); return s; };
    const ms = Sound.prototype.musicSituation;
    Sound.prototype.musicSituation = function () {
      const g = this.game;
      if (g.world && g.player && g.running && g.dim && g.dim.id === 2) {
        const has = (id) => this.vjson && this.vjson[id] && this.vEntries(id).some(e => this.music.files.has(e.path));
        if (typeof DragonFight !== 'undefined' && DragonFight.barVisible(g) && has('music.dragon')) return { id: 'music.dragon', min: 0, max: 0, replace: true };
        if (has('music.end')) return { id: 'music.end', min: 6000, max: 24000, replace: false };
      }
      return ms.call(this);
    };
  }
})();
