// ===== Banner patterns on the held shield =====
// ShieldSpecialRenderer: a shield with a base colour is drawn from entity/shield_base with the banner layers of
// entity/shield/ over its face; here the composed sheet goes into one of six reserved texture slots, so any patterned
// shield shows on the held 3D model.
(function () {
  const SLOTS = 6, TILES = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1]]; // the shield model only uses these 16-px tiles of its sheet
  const ShieldTex = window.ShieldTex = {
    img: {}, ready: false, slot: new Map(), order: [],
    async load(A, files) {
      const T = 'assets/minecraft/textures/entity/'; this.img = {}; this.ready = false; this.slot.clear(); this.order = [];
      if (!files.has(T + 'shield_base.png')) return;
      this.img.shield_base = await A.decodePNG(files.get(T + 'shield_base.png'));
      for (const p of ['base'].concat(typeof BANNER_ALL !== 'undefined' ? BANNER_ALL : [])) { const f = T + 'shield/' + p + '.png'; if (files.has(f)) this.img[p] = await A.decodePNG(files.get(f)); }
      for (let i = 0; i < SLOTS; i++) VSpecial.registerTiles('entity/shield_dyn' + i, this.img.shield_base, 64, { only: TILES, noDedupe: true });
      this.ready = !!this.img.base;
    },
    sig(s) { return s.baseColor + ';' + (s.patterns || []).map(p => p.p + ':' + p.c).join(','); },
    compose(s) {
      const b = this.img.shield_base; const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      x.drawImage(b, 0, 0); x.drawImage(BannerPat.tint(this.img.base, DYE_RGB[s.baseColor]), 0, 0, c.width, c.height);
      for (const p of s.patterns || []) { const im = this.img[p.p]; if (im) x.drawImage(BannerPat.tint(im, DYE_RGB[p.c]), 0, 0, c.width, c.height); }
      return c;
    },
    // put the composed sheet into a reserved slot's 16 texture layers
    upload(i, canvas) {
      const g = Game.instance; const r = g && g.renderer; if (!r || !r.texArr) return false; const gl = r.gl;
      const size = r.texSize; const levels = Math.max(1, Math.min(r.mipmaps, Math.log2(size)) + 1);
      const k = canvas.width / 64; const S = Math.round(16 * k); const sx = canvas.getContext('2d', { willReadFrequently: true });
      const tmp = document.createElement('canvas'); tmp.width = tmp.height = size; const tx = tmp.getContext('2d', { willReadFrequently: true }); tx.imageSmoothingEnabled = false;
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, r.texArr);
      for (const [tu, tv] of TILES) {
        const name = 'entity/shield_dyn' + i + '@' + tu + ',' + tv; const layer = TEX.index[name]; if (layer === undefined) continue;
        const id = sx.getImageData(tu * S, tv * S, S, S); TEX.src[name] = { frames: [id], frametime: 1 };
        tx.clearRect(0, 0, size, size); const t2 = document.createElement('canvas'); t2.width = t2.height = S; t2.getContext('2d').putImageData(id, 0, 0); tx.drawImage(t2, 0, 0, size, size);
        const lv = r.mipChain(tx.getImageData(0, 0, size, size), levels);
        r.uploadLayer(layer, lv);
      }
      return true;
    },
    slotFor(sig, s) {
      if (this.slot.has(sig)) { this.order = this.order.filter(x => x !== sig); this.order.push(sig); return this.slot.get(sig); }
      let i;
      if (this.slot.size < SLOTS) i = this.slot.size;
      else { const old = this.order.shift(); i = this.slot.get(old); this.slot.delete(old); this.forget(old); }
      if (!this.upload(i, this.compose(s))) return -1;
      this.slot.set(sig, i); this.order.push(sig); return i;
    },
    forget(sig) {
      const g = Game.instance; const r = g && g.renderer;
      for (const k of [...VItemModels.cache.keys()]) if (k.startsWith('shield|') && k.includes(sig)) VItemModels.cache.delete(k);
      if (r && r.itemMeshCache) for (const k of [...r.itemMeshCache.keys()]) if (k.startsWith('shield|') && k.includes(sig)) r.itemMeshCache.delete(k);
    },
    stacks: new Map(),
  };
  const lp = TradeItemsRender.loadPack;
  TradeItemsRender.loadPack = async function (A, files) { await lp.call(this, A, files); try { await ShieldTex.load(A, files); } catch (e) { console.warn('shield patterns', e); } };
  // the mesh key carries the pattern signature: 'p:<sig>' or 'blocking|p:<sig>'
  const smk = stackMeshKey;
  stackMeshKey = function (s) {
    const k = smk(s);
    if (s && s.id === 'shield' && s.baseColor && ShieldTex.ready) { const sig = ShieldTex.sig(s); ShieldTex.stacks.set(sig, { baseColor: s.baseColor, patterns: s.patterns || [] }); return (k ? k + '|' : '') + 'p:' + sig; }
    return k;
  };
  const vmg = VItemModels.get;
  VItemModels.get = function (id, ctx, key) {
    const m = id === 'shield' && typeof key === 'string' && /(^|\|)p:/.exec(key);
    if (!m) return vmg.call(this, id, ctx, key);
    const sig = key.slice(key.indexOf('p:') + 2), blocking = /^blocking\|/.test(key);
    const s = ShieldTex.stacks.get(sig); const base = vmg.call(this, id, ctx, blocking ? 'blocking' : null);
    if (!s || !base) return base;
    const i = ShieldTex.slotFor(sig, s); if (i < 0) return base;
    const ck = 'shield|' + (blocking ? 'b' : 'n') + '|' + sig; if (this.cache.has(ck)) return this.cache.get(ck);
    const quads = base.quads.map(q => { const t = q.tex && q.tex.replace('entity/shield_base_nopattern', 'entity/shield_dyn' + i); return Object.assign({}, q, { tex: t, layer: VTex.layerOf(t) }); });
    const r = Object.assign({}, base, { quads }); this.cache.set(ck, r); return r;
  };
})();
