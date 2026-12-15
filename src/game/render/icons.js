// ===== Inventory icons (2D canvas): isometric blocks and flat item sprites =====
const Icons = {
  cache: new Map(), texCanvas: new Map(), S: 32,
  clear() { this.cache.clear(); this.texCanvas.clear(); },
  tex(name, tint) {
    const key = name + '|' + (tint || '');
    let c = this.texCanvas.get(key); if (c) return c;
    const src = TEX.src[name]; c = document.createElement('canvas');
    if (!src) { c.width = c.height = 16; this.texCanvas.set(key, c); return c; }
    let img = src.frames[0];
    if (name === 'grass_block_side' && TEX.src.grass_block_side_overlay) {
      // composite like the renderer does
      const r = Game.instance && Game.instance.renderer; if (r) { const t = document.createElement('canvas'); t.width = t.height = img.width; const x = t.getContext('2d', { willReadFrequently: true }); img = r.layerImage(name, 0, x, img.width); }
    }
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.putImageData(img, 0, 0);
    if (tint && tint !== 0xFFFFFF) {
      const id = x.getImageData(0, 0, c.width, c.height); const d = id.data;
      const r = (tint >> 16) & 255, g = (tint >> 8) & 255, b = tint & 255;
      for (let i = 0; i < d.length; i += 4) { d[i] = d[i] * r / 255; d[i + 1] = d[i + 1] * g / 255; d[i + 2] = d[i + 2] * b / 255; }
      x.putImageData(id, 0, 0);
    }
    this.texCanvas.set(key, c); return c;
  },
  get(id) {
    let c = this.cache.get(id); if (c) return c;
    if (VM.enabled) { try { c = VIcons.get(id); } catch (e) { console.warn('icon', id, e); c = null; } if (c) { this.cache.set(id, c); return c; } }
    c = document.createElement('canvas'); c.width = c.height = this.S;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const it = ITEMS[id];
    try {
      if (it && it.block && it.blockTex && !it.flat) {
        const def = BLOCK_BY_NAME[it.block];
        if (def.model === 'cube' || def.slab || def.stairs || CHEST_LIKE[def.id] || def.id === BID.farmland || def.snowLayer || def.piston || def.id === BID.cactus || def.fence || def.wall || def.gate || def.carpet || def.redstone === 'plate' || def.campfire || def.anvil || def.id === BID.enchanting_table) this.drawBlock(x, def);
        else this.drawFlat(x, this.flatTexFor(it));
      } else this.drawFlat(x, this.flatTexFor(it || { tex: id }));
    } catch (e) { console.warn('icon', id, e); }
    this.cache.set(id, c); return c;
  },
  flatTexFor(it) {
    let name = it.tex, tint = 0xFFFFFF;
    if (TEX.src[name] === undefined && it.block) { const def = BLOCK_BY_NAME[it.block]; name = typeof def.tex === 'string' ? def.tex : (def.tex.side || def.tex.top || Object.values(def.tex)[0]); }
    if (it.block) { const def = BLOCK_BY_NAME[it.block]; if (def.tint === 'grass') tint = 0x91BD59; if (def.tint === 'foliage') tint = 0x77AB2F; }
    return this.tex(name, tint);
  },
  drawFlat(x, tc) { x.drawImage(tc, 2, 2, this.S - 4, this.S - 4); },
  faceTex(def, face) {
    const v = mkb(def.id, def.facingBlock ? (face === 1 ? 0 : 0) : 0);
    const meta = 0;
    let name;
    const t = def.tex;
    if (def.id === BID.chest) name = face === 5 ? 'chest_top' : face === 1 ? 'chest_front' : 'chest_side'; else if (CHEST_LIKE[def.id]) name = def.tex.side;
    else if (def.piston) name = face === 5 ? texOf(def, 'top') : 'piston_side';
    else if (def.facingBlock && t.front) name = face === 5 ? t.top : face === 1 ? t.front : t.side;
    else if (typeof t === 'string') name = t;
    else if (def.axisBlock) name = face === 5 ? t.end : t.side;
    else if (def.id === BID.farmland) name = face === 5 ? 'farmland' : 'dirt';
    else name = face === 5 ? (t.top || t.side) : (t[face === 1 ? 'south' : 'east'] || t.side || t.top);
    let tint = 0xFFFFFF;
    if (def.tint === 'grass_top' && face === 5) tint = 0x91BD59;
    else if (def.tint === 'foliage') tint = 0x77AB2F; else if (def.tint === 'birch') tint = 0x80A755; else if (def.tint === 'spruce') tint = 0x619961; else if (def.tint === 'grass' ) tint = 0x91BD59;
    return this.tex(name, tint);
  },
  drawBlock(x, def) {
    const S = this.S; const top = this.faceTex(def, 5), left = this.faceTex(def, 1), right = this.faceTex(def, 3);
    let h = 1, y0 = 0;
    if (def.slab) h = 0.5; if (def.snowLayer) h = 0.125; if (CHEST_LIKE[def.id]) h = 14 / 16; if (def.id === BID.farmland) h = 15 / 16; if (def.carpet || def.redstone === 'plate') h = 1 / 16; if (def.campfire) h = 7 / 16; if (def.gate) h = 12 / 16; if (def.id === BID.enchanting_table) h = 12 / 16;
    const cx = S / 2, w = S * 0.43, hh = S * 0.25, side = S * 0.5;
    const topY = S * 0.06 + side * (1 - h);
    // top
    x.save(); x.setTransform(w / 16, hh / 16, -w / 16, hh / 16, cx, topY); x.drawImage(top, 0, 0, 16, 16); x.restore();
    // left (south face)
    const lh = side * h;
    x.save(); x.setTransform(w / 16, hh / 16, 0, lh / 16 / (h), cx - w, topY + hh);
    x.drawImage(left, 0, left.height * (1 - h), left.width, left.height * h, 0, 0, 16, 16 * h); x.restore();
    x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(0,0,0,0.2)'; x.beginPath(); x.moveTo(cx - w, topY + hh); x.lineTo(cx, topY + 2 * hh); x.lineTo(cx, topY + 2 * hh + lh); x.lineTo(cx - w, topY + hh + lh); x.closePath(); x.fill(); x.restore();
    // right (east face)
    x.save(); x.setTransform(w / 16, -hh / 16, 0, lh / 16 / (h), cx, topY + 2 * hh);
    x.drawImage(right, 0, right.height * (1 - h), right.width, right.height * h, 0, 0, 16, 16 * h); x.restore();
    x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(0,0,0,0.4)'; x.beginPath(); x.moveTo(cx, topY + 2 * hh); x.lineTo(cx + w, topY + hh); x.lineTo(cx + w, topY + hh + lh); x.lineTo(cx, topY + 2 * hh + lh); x.closePath(); x.fill(); x.restore();
    if (def.stairs) { // cut away front-top quadrant visually
      x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(cx - w, topY + hh); x.lineTo(cx, topY + 2 * hh); x.lineTo(cx, topY + 2 * hh + side / 2); x.lineTo(cx - w, topY + hh + side / 2); x.closePath(); x.fill(); x.restore();
    }
  },
};
