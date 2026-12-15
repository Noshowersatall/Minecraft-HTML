// ===== Local asset importer: Minecraft client .jar / resource-pack .zip / .minecraft/assets folder =====
const ZipReader = {
  async open(file) {
    const size = file.size;
    const tailLen = Math.min(size, 65557);
    const tail = new DataView(await file.slice(size - tailLen).arrayBuffer());
    let eocd = -1;
    for (let i = tailLen - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Not a ZIP/JAR file (no central directory found).');
    let count = tail.getUint16(eocd + 10, true), cdSize = tail.getUint32(eocd + 12, true), cdOff = tail.getUint32(eocd + 16, true);
    if (cdOff === 0xFFFFFFFF || count === 0xFFFF) {
      // ZIP64
      const loc = eocd - 20; if (loc < 0 || tail.getUint32(loc, true) !== 0x07064b50) throw new Error('Unsupported ZIP64 archive.');
      const z64off = Number(tail.getBigUint64(loc + 8, true));
      const z = new DataView(await file.slice(z64off, z64off + 56).arrayBuffer());
      count = Number(z.getBigUint64(32, true)); cdSize = Number(z.getBigUint64(40, true)); cdOff = Number(z.getBigUint64(48, true));
    }
    const cd = new DataView(await file.slice(cdOff, cdOff + cdSize).arrayBuffer());
    const entries = new Map(); let p = 0; const dec = new TextDecoder();
    for (let i = 0; i < count && p + 46 <= cd.byteLength; i++) {
      if (cd.getUint32(p, true) !== 0x02014b50) break;
      const method = cd.getUint16(p + 10, true); let csize = cd.getUint32(p + 20, true), usize = cd.getUint32(p + 24, true);
      const nlen = cd.getUint16(p + 28, true), xlen = cd.getUint16(p + 30, true), clen = cd.getUint16(p + 32, true); let off = cd.getUint32(p + 42, true);
      const name = dec.decode(new Uint8Array(cd.buffer, p + 46, nlen));
      if (csize === 0xFFFFFFFF || usize === 0xFFFFFFFF || off === 0xFFFFFFFF) {
        let q = p + 46 + nlen; const end = q + xlen;
        while (q + 4 <= end) { const id = cd.getUint16(q, true), sz = cd.getUint16(q + 2, true); if (id === 1) { let r = q + 4; if (usize === 0xFFFFFFFF) { usize = Number(cd.getBigUint64(r, true)); r += 8; } if (csize === 0xFFFFFFFF) { csize = Number(cd.getBigUint64(r, true)); r += 8; } if (off === 0xFFFFFFFF) { off = Number(cd.getBigUint64(r, true)); } } q += 4 + sz; }
      }
      entries.set(name, { method, csize, usize, off });
      p += 46 + nlen + xlen + clen;
    }
    // archives up to 512 MB are read into memory once (far faster than thousands of small Blob slices)
    let buf = null; if (size <= 512 * 1024 * 1024) { try { buf = new Uint8Array(await file.arrayBuffer()); } catch (e) { buf = null; } }
    return { file, entries, buf };
  },
  // read many entries with bounded concurrency; returns Map name -> bytes
  async readMany(zip, names, onProgress) {
    const out = new Map(); let i = 0, done = 0;
    const worker = async () => { while (i < names.length) { const n = names[i++]; out.set(n, await this.read(zip, n)); if (++done % 250 === 0 && onProgress) onProgress(done, names.length); } };
    await Promise.all(Array.from({ length: 24 }, worker));
    return out;
  },
  async read(zip, name) {
    const e = zip.entries.get(name); if (!e) return null;
    const B = zip.buf;
    const lh = B ? new DataView(B.buffer, B.byteOffset + e.off, 30) : new DataView(await zip.file.slice(e.off, e.off + 30).arrayBuffer());
    if (lh.getUint32(0, true) !== 0x04034b50) throw new Error('Bad local header for ' + name);
    const start = e.off + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
    if (B && e.method === 0) return B.slice(start, start + e.csize);
    const blob = B ? new Blob([B.subarray(start, start + e.csize)]) : zip.file.slice(start, start + e.csize);
    if (e.method === 0) return new Uint8Array(await blob.arrayBuffer());
    if (e.method === 8) {
      if (typeof DecompressionStream === 'undefined') throw new Error('This browser lacks DecompressionStream; cannot read compressed ZIP entries.');
      return new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    }
    throw new Error('Unsupported ZIP compression method ' + e.method);
  },
};
const ITEM_TEX_ALIASES = { repeater_item: 'repeater', sugar_cane_item: 'sugar_cane', lantern_item: 'lantern', campfire_item: 'campfire', hopper_item: 'hopper', comparator_item: 'comparator' };
const GUI_SPRITES = { hotbar: 'hud/hotbar', hotbar_selection: 'hud/hotbar_selection', crosshair: 'hud/crosshair', heart: 'hud/heart/full', heartHalf: 'hud/heart/half', heartEmpty: 'hud/heart/container', food: 'hud/food_full', foodEmpty: 'hud/food_empty', armor: 'hud/armor_full', armorHalf: 'hud/armor_half', armorEmpty: 'hud/armor_empty', bubble: 'hud/air' };
const Assets = {
  env: {}, gui: {}, counts: { textures: 0, items: 0, entities: 0, sounds: 0, env: 0, gui: 0 }, entityVersion: 0, sources: [],
  summary() {
    const c = this.counts;
    const total = TEX.names.length;
    return `Imported: ${c.textures} block/item textures of ${total} used, ${c.entities} mob skins, ${c.env} sky textures, ${c.gui} HUD sprites, ${c.sounds} sounds.` + (this.sources.length ? ' Sources: ' + this.sources.join(', ') : ' Using built-in original fallback art and synthesized sounds.');
  },
  async decodePNG(bytes) {
    const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0);
    return c;
  },
  // .mcmeta animation: frame order, per-frame "time", default frametime, "interpolate", optional frame width/height
  framesFrom(canvas, mcmeta) {
    const W = canvas.width, H = canvas.height; const x = canvas.getContext('2d', { willReadFrequently: true });
    let m = null; try { if (mcmeta) m = JSON.parse(mcmeta).animation || null; } catch (e) { m = null; }
    let fw = W, fh = W; if (m && (m.width || m.height)) { fw = m.width || W; fh = m.height || H; }
    if (!m && (H <= W || H % W)) return { frames: [x.getImageData(0, 0, W, Math.min(W, H))], frametime: 1 };
    if (fh > H || fw > W) return { frames: [x.getImageData(0, 0, W, Math.min(W, H))], frametime: 1 };
    const cols = Math.max(1, Math.floor(W / fw)), n = Math.min(128, cols * Math.floor(H / fh));
    const ft = (m && m.frametime) || 1; let order = [...Array(n).keys()], times = order.map(() => ft);
    if (m && Array.isArray(m.frames)) { const fr = m.frames.map(f => typeof f === 'number' ? { i: f, t: ft } : { i: f.index, t: f.time || ft }).filter(f => f.i < n); if (fr.length) { order = fr.map(f => f.i); times = fr.map(f => f.t); } }
    const cache = new Map(); const get = (i) => { if (!cache.has(i)) cache.set(i, x.getImageData((i % cols) * fw, Math.floor(i / cols) * fh, fw, fh)); return cache.get(i); };
    const frames = order.map(get);
    return { frames, frametime: ft, times, interpolate: !!(m && m.interpolate) };
  },
  applyTexture(name, canvas, mcmeta) {
    if (TEX.index[name] === undefined) return false;
    const f = this.framesFrom(canvas, mcmeta);
    if (/^leather_/.test(name)) this.tintFrames(f.frames, 0xA06540);
    TEX.src[name] = { frames: f.frames, frametime: f.frametime, times: f.times, interpolate: f.interpolate };
    return true;
  },
  tintFrames(frames, tint) { for (const fr of frames) { const d = fr.data; for (let i = 0; i < d.length; i += 4) { d[i] = d[i] * (tint >> 16) / 255; d[i + 1] = d[i + 1] * ((tint >> 8) & 255) / 255; d[i + 2] = d[i + 2] * (tint & 255) / 255; } } },
  // the sound files of every event the game plays (from sounds.json); music is listed separately
  neededSounds() { return Game.instance.sound.neededFiles(); },
  // keep everything the renderer can use from a client jar / assets zip / resource pack
  PACK_KEEP: /^assets\/minecraft\/(blockstates\/[^/]+\.json|models\/(block|item)\/.+\.json|items\/[^/]+\.json|textures\/(block|item|colormap|entity|environment|gui|misc|particle)\/.+\.(png|mcmeta)|font\/include\/default\.json|textures\/font\/(ascii|accented|nonlatin_european)\.png|textures\/mob_effect\/[^/]+\.png|texts\/splashes\.txt|lang\/en_us\.json)$/,
  async importZip(g, file, progress) {
    const store = g.storage;
    try {
      progress && progress('Reading ' + file.name + '...');
      const zip = await ZipReader.open(file);
      const files = new Map(this.packFiles || []);
      let n = 0; const keep = [...zip.entries.keys()].filter(k => this.PACK_KEEP.test(k));
      for (const [path, bytes] of await ZipReader.readMany(zip, keep, (d, t) => progress && progress(`Reading ${d}/${t} files...`))) files.set(path, bytes);
      // sounds: sounds.json (event definitions) + the files our sound events use; music is stored but streamed
      let snd = 0, mus = 0; const SP = 'assets/minecraft/sounds/';
      if (zip.entries.has('assets/minecraft/sounds.json')) {
        const sj = JSON.parse(new TextDecoder().decode(await ZipReader.read(zip, 'assets/minecraft/sounds.json')));
        g.sound.setSoundsJson(sj); await store.assetPut('meta:soundsjson', sj);
      }
      const need = this.neededSounds();
      const sfx = [...zip.entries.keys()].filter(p => p.startsWith(SP) && p.endsWith('.ogg') && need.has(p.slice(SP.length)));
      if (sfx.length) progress && progress(`Storing ${sfx.length} sounds...`);
      for (const [path, bytes] of await ZipReader.readMany(zip, sfx)) {
        const rel = path.slice(SP.length);
        const blob = new Blob([bytes], { type: 'audio/ogg' }); g.sound.addFile(rel, blob); snd++; await store.assetPut('snd:' + rel, blob); // decoded on first use
      }
      const musicSet = g.sound.musicNeeded(); const mfiles = [...zip.entries.keys()].filter(p => p.startsWith(SP) && musicSet.has(p.slice(SP.length)));
      for (let i = 0; i < mfiles.length; i++) {
        progress && progress(`Storing music ${i + 1}/${mfiles.length}...`);
        const rel = mfiles[i].slice(SP.length); const blob = new Blob([await ZipReader.read(zip, mfiles[i])], { type: 'audio/ogg' });
        await store.assetPut('mus:' + rel, blob); g.sound.addMusic(rel, blob); mus++;
      }
      // languages: en_us travels with the pack; the others are stored separately and loaded on demand
      const langs = [...zip.entries.keys()].filter(p => /^assets\/minecraft\/lang\/[a-z_]+\.json$/.test(p) && !p.endsWith('/en_us.json'));
      if (langs.length) {
        progress && progress(`Storing ${langs.length} languages...`); const list = [];
        for (const [path, bytes] of await ZipReader.readMany(zip, langs)) {
          const code = path.split('/').pop().replace('.json', ''); const txt = new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.length, 400000)));
          const nm = /"language\.name"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(txt), rg = /"language\.region"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(new TextDecoder().decode(bytes));
          list.push({ code, name: nm ? JSON.parse('"' + nm[1] + '"') : code, region: rg ? JSON.parse('"' + rg[1] + '"') : '' });
          await store.assetPut('lang:' + code, new Blob([bytes], { type: 'application/json' }));
        }
        const enB = zip.entries.has('assets/minecraft/lang/en_us.json') ? JSON.parse(new TextDecoder().decode(await ZipReader.read(zip, 'assets/minecraft/lang/en_us.json'))) : null;
        if (enB) list.push({ code: 'en_us', name: enB['language.name'] || 'English', region: enB['language.region'] || 'United States' });
        await store.assetPut('meta:langs', list); Lang.list = list.sort((a, b) => a.name.localeCompare(b.name));
      }
      progress && progress('Saving the pack in this browser...');
      await this.savePack(store, files);
      progress && progress('Building models and textures...');
      const r = await this.applyPack(g, files);
      this.sources.push(file.name); await store.assetPut('meta:sources', this.sources);
      await this.refresh(g);
      const msg = `${file.name}: ${keep.length} files kept — ${r.tex} textures, ${r.models ? r.blocks + ' block states / ' + r.items + ' item models from the pack JSON' : 'no block models (texture-only pack)'}, ${r.ent} mob skins, ${r.env} sky, ${r.gui} HUD sprites, ${snd} sounds` + (mus ? `, ${mus} music tracks.` : '.') + (keep.length + snd === 0 ? ' Nothing usable was found (is this a Minecraft jar or resource pack?).' : '') + (zip.entries.has('assets/minecraft/sounds.json') || snd ? '' : ' Client .jar files do not contain sounds — import your .minecraft/assets folder or the full assets ZIP for those.');
      UI.toast(msg); progress && progress(msg);
    } catch (e) { console.error(e); UI.toast('Import failed: ' + e.message, true); progress && progress('Import failed: ' + e.message); }
  },
  // the kept files are stored as one blob + index (fast to save and restore)
  async savePack(store, files) {
    const paths = [...files.keys()]; const sizes = paths.map(p => files.get(p).length);
    const total = sizes.reduce((a, b) => a + b, 0); const data = new Uint8Array(total); let o = 0;
    for (let i = 0; i < paths.length; i++) { data.set(files.get(paths[i]), o); o += sizes[i]; }
    await store.assetPut('pack:index', { paths, sizes, version: 1 });
    await store.assetPut('pack:data', new Blob([data]));
  },
  async restorePack(index, blob) {
    const buf = new Uint8Array(await blob.arrayBuffer()); const files = new Map(); let o = 0;
    for (let i = 0; i < index.paths.length; i++) { files.set(index.paths[i], buf.subarray(o, o + index.sizes[i])); o += index.sizes[i]; }
    return files;
  },
  // GUI textures and sprites used by the Java-style screens (with their nine-slice metadata)
  guiMeta: {},
  async loadGuiExtras(files, png) {
    const T = 'assets/minecraft/textures/'; const S = T + 'gui/sprites/';
    const meta = (p) => { const b = files.get(p + '.mcmeta'); if (!b) return null; try { const j = JSON.parse(new TextDecoder().decode(b)); return j.gui && j.gui.scaling || null; } catch (e) { return null; } };
    const put = async (key, path) => { if (!files.has(path)) return false; try { const c = await png(path); this.gui[key] = c; const m = meta(path); if (m) this.guiMeta[key] = m; return c; } catch (e) { return false; } };
    const sprites = { w_tab: 'widget/tab', w_tab_hi: 'widget/tab_highlighted', w_tab_sel: 'widget/tab_selected', w_tab_sel_hi: 'widget/tab_selected_highlighted', w_tip_bg: 'tooltip/background', w_tip_fr: 'tooltip/frame',
      w_scroller: 'widget/scroller', w_scroller_bg: 'widget/scroller_background', w_locked: 'widget/locked_button', w_locked_hi: 'widget/locked_button_highlighted', w_locked_dis: 'widget/locked_button_disabled', w_unlocked: 'widget/unlocked_button', w_unlocked_hi: 'widget/unlocked_button_highlighted',
      w_checkbox: 'widget/checkbox', w_checkbox_hi: 'widget/checkbox_highlighted', w_checkbox_sel: 'widget/checkbox_selected', w_checkbox_sel_hi: 'widget/checkbox_selected_highlighted', w_slot_frame: 'widget/slot_frame',
      toast_system: 'toast/system', toast_now_playing: 'toast/now_playing', icon_language: 'icon/language', icon_accessibility: 'icon/accessibility', icon_checkmark: 'icon/checkmark', icon_info: 'icon/info', icon_search: 'icon/search', icon_music: 'icon/music_notes',
      wl_join: 'world_list/join', wl_join_hi: 'world_list/join_highlighted', wl_warning: 'world_list/warning', wl_warning_hi: 'world_list/warning_highlighted', wl_error: 'world_list/error',
      st_header: 'statistics/header', st_block_mined: 'statistics/block_mined', st_item_broken: 'statistics/item_broken', st_item_crafted: 'statistics/item_crafted', st_item_used: 'statistics/item_used', st_item_picked_up: 'statistics/item_picked_up', st_item_dropped: 'statistics/item_dropped', st_sort_up: 'statistics/sort_up', st_sort_down: 'statistics/sort_down',
      ci_scroller: 'container/creative_inventory/scroller', ci_scroller_dis: 'container/creative_inventory/scroller_disabled' };
    for (let i = 1; i <= 7; i++) for (const k of ['top_selected', 'top_unselected', 'bottom_selected', 'bottom_unselected']) sprites['ci_tab_' + k + '_' + i] = 'container/creative_inventory/tab_' + k + '_' + i;
    for (const k in sprites) await put(k, S + sprites[k] + '.png');
    for (const p of [...files.keys()]) { const m = /^assets\/minecraft\/textures\/gui\/sprites\/(hud\/.+)\.png$/.exec(p); if (m && !/locator/.test(m[1])) await put(m[1], p); }
    const tex = { menu_background: 'gui/menu_background', menu_list_background: 'gui/menu_list_background', inworld_menu_background: 'gui/inworld_menu_background', inworld_menu_list_background: 'gui/inworld_menu_list_background',
      header_separator: 'gui/header_separator', footer_separator: 'gui/footer_separator', inworld_header_separator: 'gui/inworld_header_separator', inworld_footer_separator: 'gui/inworld_footer_separator', tab_header_background: 'gui/tab_header_background',
      logo: 'gui/title/minecraft', logo_edition: 'gui/title/edition', unknown_server: 'misc/unknown_server', unknown_pack: 'misc/unknown_pack', vignette: 'misc/vignette',
      ci_bg_items: 'gui/container/creative_inventory/tab_items', ci_bg_search: 'gui/container/creative_inventory/tab_item_search', ci_bg_inventory: 'gui/container/creative_inventory/tab_inventory' };
    for (const k in tex) await put(k, T + tex[k] + '.png');
    // the title panorama is only used when the pack has real images (some extracted asset sets ship 1x1 placeholders)
    const pano = []; for (let i = 0; i < 6; i++) { const path = T + 'gui/title/background/panorama_' + i + '.png'; if (!files.has(path)) break; const c = await png(path); if (c.width < 16) break; pano.push(c.toDataURL()); }
    this.packPanorama = pano.length === 6 ? pano : null; if (this.packPanorama) Panorama.faces = this.packPanorama;
    const ov = T + 'gui/title/background/panorama_overlay.png'; if (files.has(ov)) { const c = await png(ov); if (c.width >= 16) this.gui.panorama_overlay = c; }
    for (const p of files.keys()) { const m = /^assets\/minecraft\/textures\/mob_effect\/([a-z_]+)\.png$/.exec(p); if (m) await put('eff_' + m[1], p); }
    const sp = files.get('assets/minecraft/texts/splashes.txt'); this.splashes = sp ? new TextDecoder().decode(sp).split('\n').map(s => s.trim()).filter(Boolean) : null;
    const en = files.get('assets/minecraft/lang/en_us.json'); if (en) { try { Lang.en = JSON.parse(new TextDecoder().decode(en)); if (Lang.code === 'en_us') Lang.data = Lang.en; } catch (e) { } }
  },
  // apply a set of pack files: legacy texture names, entity skins, sky, HUD, and (if present) the full JSON model pipeline
  async applyPack(g, files) {
    this.packFiles = files;
    const T = 'assets/minecraft/textures/'; const res = { tex: 0, ent: 0, env: 0, gui: 0, models: false, blocks: 0, items: 0 };
    const mcmeta = (path) => files.has(path + '.mcmeta') ? new TextDecoder().decode(files.get(path + '.mcmeta')) : null;
    const png = async (path) => this.decodePNG(files.get(path));
    // textures under the game's own names (used by the built-in renderers: liquids, particles, fallback models)
    for (const name of TEX.names) {
      if (name.includes('/')) continue;
      const kind = TEX.kind[name]; const alias = ITEM_TEX_ALIASES[name] || name;
      const cands = kind === 'item' ? [T + 'item/' + alias + '.png', T + 'block/' + alias + '.png'] : [T + 'block/' + alias + '.png', T + 'item/' + alias + '.png'];
      for (const path of cands) { if (!files.has(path)) continue; try { if (this.applyTexture(name, await png(path), mcmeta(path))) { res.tex++; TEX.src[name].path = path; } } catch (e) { console.warn('bad png', path, e); } break; }
    }
    for (const m of Object.keys(MOB_TYPES)) { const path = T + 'item/' + m + '_spawn_egg.png'; if (files.has(path) && ITEMS[m + '_spawn_egg']) { texReg(m + '_spawn_egg', 'item'); ITEMS[m + '_spawn_egg'].tex = m + '_spawn_egg'; this.applyTexture(m + '_spawn_egg', await png(path), null); } }
    if (files.has(T + 'entity/chest/normal.png')) { await this.applyChest(await png(T + 'entity/chest/normal.png')); }
    for (const type in ENTITY_TEX_PATHS) for (const rel of ENTITY_TEX_PATHS[type]) { if (!files.has(T + rel)) continue; ENTITY_IMG[type] = this.fitEntity(type, await png(T + rel)); ENTITY_IMG[type].imported = true; res.ent++; break; }
    if (files.has(T + 'entity/enchanting_table_book.png')) { ENTITY_IMG.book = await png(T + 'entity/enchanting_table_book.png'); ENTITY_IMG.book.imported = true; }
    if (files.has(T + 'entity/sheep/sheep_wool_undercoat.png')) { ENTITY_IMG.sheep_under = await png(T + 'entity/sheep/sheep_wool_undercoat.png'); ENTITY_IMG.sheep_under.imported = true; }
    if (files.has(T + 'entity/sheep/sheep_wool.png')) { ENTITY_IMG.sheep_wool = await png(T + 'entity/sheep/sheep_wool.png'); ENTITY_IMG.sheep_wool.imported = true; }
    for (const [k, rels] of [['sun', ['environment/celestial/sun.png', 'environment/sun.png']], ['clouds', ['environment/clouds.png']], ['moon', ['environment/moon_phases.png']]]) {
      for (const rel of rels) if (files.has(T + rel)) { this.env[k] = await png(T + rel); res.env++; break; }
    }
    if (!this.env.moon && files.has(T + 'environment/celestial/moon/full_moon.png')) { // 1.21.11 splits the moon phases into separate files
      const order = ['full_moon', 'waning_gibbous', 'third_quarter', 'waning_crescent', 'new_moon', 'waxing_crescent', 'first_quarter', 'waxing_gibbous'];
      const imgs = []; for (const o of order) imgs.push(files.has(T + 'environment/celestial/moon/' + o + '.png') ? await png(T + 'environment/celestial/moon/' + o + '.png') : null);
      const w = imgs[0].width, h = imgs[0].height; const c = document.createElement('canvas'); c.width = w * 4; c.height = h * 2; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      imgs.forEach((im, i) => im && x.drawImage(im, (i % 4) * w, Math.floor(i / 4) * h)); this.env.moon = c; res.env++;
    }
    for (const k in GUI_SPRITES) { const path = T + 'gui/sprites/' + GUI_SPRITES[k] + '.png'; if (files.has(path)) { this.gui[k] = await png(path); res.gui++; } }
    for (const [k, sp] of [['s_furnace_lit', 'container/furnace/lit_progress'], ['s_furnace_burn', 'container/furnace/burn_progress'], ['s_ench_slot', 'container/enchanting_table/enchantment_slot'], ['s_ench_slot_dis', 'container/enchanting_table/enchantment_slot_disabled'], ['s_ench_slot_hi', 'container/enchanting_table/enchantment_slot_highlighted'], ['s_anvil_text', 'container/anvil/text_field'], ['s_slot_a0', 'container/slot/helmet'], ['s_slot_a1', 'container/slot/chestplate'], ['s_slot_a2', 'container/slot/leggings'], ['s_slot_a3', 'container/slot/boots'], ['s_slot_off', 'container/slot/shield'], ['s_slot_lapis', 'container/slot/lapis_lazuli'], ['s_ench_l1', 'container/enchanting_table/level_1'], ['s_ench_l2', 'container/enchanting_table/level_2'], ['s_ench_l3', 'container/enchanting_table/level_3'], ['s_ench_l1d', 'container/enchanting_table/level_1_disabled'], ['s_ench_l2d', 'container/enchanting_table/level_2_disabled'], ['s_ench_l3d', 'container/enchanting_table/level_3_disabled'], ['w_button', 'widget/button'], ['w_button_hi', 'widget/button_highlighted'], ['w_button_dis', 'widget/button_disabled'], ['w_text', 'widget/text_field'], ['w_text_hi', 'widget/text_field_highlighted'], ['w_slider', 'widget/slider'], ['w_slider_hi', 'widget/slider_highlighted'], ['w_handle', 'widget/slider_handle'], ['w_handle_hi', 'widget/slider_handle_highlighted']]) { const path = T + 'gui/sprites/' + sp + '.png'; if (files.has(path)) this.gui[k] = await png(path); }
    await this.loadGuiExtras(files, png);
    VGUI.urls = {}; VGUI.applyRoot();
    for (const k of ['inventory', 'crafting_table', 'furnace', 'generic_54', 'dispenser', 'hopper', 'enchanting_table', 'anvil']) { const path = T + 'gui/container/' + k + '.png'; if (files.has(path)) this.gui['c_' + k] = await png(path); }
    // vanilla JSON models
    VP.files = files; VP.jsonCache.clear(); VP.missing.clear();
    VP.active = files.has('assets/minecraft/blockstates/stone.json') && files.has('assets/minecraft/models/block/cube_all.json');
    VM.enabled = false; VItems.defs.clear(); VItemModels.cache.clear(); VIcons.cache.clear();
    if (VP.active) {
      VM.init(); const need = new Set();
      for (const b of BLOCKS) { if (VSKIP[b.id]) continue; const names = [b.name]; if (b.name === 'torch') names.push('wall_torch'); if (b.name === 'redstone_torch') names.push('redstone_wall_torch'); for (const nm of names) for (const mid of VScan.blockModels(nm)) VScan.modelTextures(mid, need); res.blocks++; }
      for (const id in ITEMS) {
        const d = VItems.get(id); if (!d) continue; VScan.modelTextures(d.model, need); res.items++;
        // every model the item definition can switch to (bow pulling stages etc.)
        const walk = (n) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(walk); return; } if ((n.type === 'model' || n.type === 'minecraft:model') && typeof n.model === 'string') VScan.modelTextures(VP.rl(n.model), need); for (const k in n) if (typeof n[k] === 'object') walk(n[k]); };
        walk(VP.json('items/' + id + '.json'));
      }
      for (const path of need) {
        if (TEX.index[path] !== undefined) continue;
        const file = T + path + '.png'; if (!files.has(file)) { VP.missing.add(file); continue; }
        // share the layer with a legacy name that already holds the very same file
        const legacy = path.split('/').pop(); const ls = TEX.src[legacy];
        if (ls && ls.path === file && !/^leather_|^grass_block_side$/.test(legacy)) { TEX.index[path] = TEX.index[legacy]; continue; }
        texReg(path, path.startsWith('item/') ? 'item' : 'block');
        try { this.applyTexture(path, await png(file), mcmeta(file)); TEX.src[path].path = file; res.tex++; } catch (e) { console.warn('bad png', file, e); }
      }
      VP.tiles = false;
      if (files.has(T + 'entity/chest/normal.png') && files.has(T + 'entity/bed/red.png')) { VSpecial.registerTiles('entity/chest/normal', await png(T + 'entity/chest/normal.png')); VSpecial.registerTiles('entity/bed/red', await png(T + 'entity/bed/red.png')); VP.tiles = true; }
      // double chest halves and the shield (registered here, before the texture array is built)
      for (const n of ['entity/chest/normal_left', 'entity/chest/normal_right', 'entity/shield_base_nopattern', 'entity/shield_base']) if (files.has(T + n + '.png')) VSpecial.registerTiles(n, await png(T + n + '.png'));
      // copper chests (with their double halves) and the sign boards (64x32 sheets)
      for (const st of ['', '_exposed', '_weathered', '_oxidized']) for (const h of ['', '_left', '_right']) { const n = 'entity/chest/copper' + st + h; if (files.has(T + n + '.png')) VSpecial.registerTiles(n, await png(T + n + '.png')); }
      if (typeof SIGN_WOODS !== 'undefined') for (const w of SIGN_WOODS) for (const n of ['entity/signs/' + w, 'entity/signs/hanging/' + w]) if (files.has(T + n + '.png')) VSpecial.registerTiles(n, await png(T + n + '.png'), 64, { only: [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1]] });
      for (const b of ['trapped', 'ender']) for (const h of b === 'ender' ? [''] : ['', '_left', '_right']) { const n = 'entity/chest/' + b + h; if (files.has(T + n + '.png')) VSpecial.registerTiles(n, await png(T + n + '.png')); }
      VP.christmas = files.has(T + 'entity/chest/christmas.png'); if (VP.christmas) VSpecial.registerTiles('entity/chest/christmas', await png(T + 'entity/chest/christmas.png'));
      VP.xporb = files.has(T + 'entity/experience_orb.png'); if (VP.xporb) VSpecial.registerTiles('entity/experience_orb', await png(T + 'entity/experience_orb.png'));
      VP.arrow = files.has(T + 'entity/projectiles/arrow.png'); if (VP.arrow) VSpecial.registerTiles('entity/projectiles/arrow', await png(T + 'entity/projectiles/arrow.png'), 32);
      for (const k of ['grass', 'foliage', 'dry_foliage']) { const f = T + 'colormap/' + k + '.png'; if (files.has(f)) { const c = await png(f); VP.colormap[k] = c.getContext('2d').getImageData(0, 0, c.width, c.height); } }
      for (const b of BIOMES) delete b._vc;
      try { res.font = await VFont.build(files, png); } catch (e) { console.warn('font', e); }
      VM.enabled = true; res.models = true;
      // armor trim textures (textures/trims/items/*_trim_<material>) are not files in the game: Java builds them at runtime
      // from paletted permutations, so the item models reference them but no pack contains them. Only real gaps are reported.
      const missing = [...VP.missing].filter(p => !/\/textures\/trims\//.test(p));
      if (missing.length) console.warn('pack: missing files', missing.slice(0, 30));
    }
    return res;
  },
  async importAssetsDir(g, files, progress) {
    try {
      const byPath = new Map();
      for (const f of files) { const p = (f.webkitRelativePath || f.name).replace(/\\/g, '/'); byPath.set(p.slice(p.indexOf('/') + 1), f); byPath.set(p, f); }
      const indexes = [...files].filter(f => /indexes\/[^/]+\.json$/.test(f.webkitRelativePath || ''));
      if (!indexes.length) throw new Error('No indexes/*.json found. Select the ".minecraft/assets" folder.');
      // choose the index with the most sound entries (usually the newest)
      let best = null, bestN = -1;
      for (const f of indexes) { try { const j = JSON.parse(await f.text()); const n = Object.keys(j.objects || {}).filter(k => k.startsWith('minecraft/sounds/')).length; if (n > bestN) { best = j; bestN = n; } } catch (e) { } }
      if (!best) throw new Error('Could not read asset indexes.');
      let snd = 0, i = 0, mus = 0;
      const findObj = (hash) => { for (const [p, f] of byPath) if (p.endsWith('objects/' + hash.slice(0, 2) + '/' + hash)) return f; return null; };
      const objIndex = new Map(); for (const [p, f] of byPath) { const m = p.match(/objects\/[0-9a-f]{2}\/([0-9a-f]{40})$/); if (m) objIndex.set(m[1], f); }
      const sjo = best.objects['minecraft/sounds.json']; const sjf = sjo && (objIndex.get(sjo.hash) || findObj(sjo.hash));
      if (sjf) { const sj = JSON.parse(await sjf.text()); g.sound.setSoundsJson(sj); await g.storage.assetPut('meta:soundsjson', sj); }
      const need = this.neededSounds();
      for (const rel of g.sound.musicNeeded()) {
        const o = best.objects['minecraft/sounds/' + rel]; if (!o) continue; const f = objIndex.get(o.hash) || findObj(o.hash); if (!f) continue;
        const blob = new Blob([await f.arrayBuffer()], { type: 'audio/ogg' }); await g.storage.assetPut('mus:' + rel, blob); g.sound.addMusic(rel, blob); mus++;
        progress && progress('Music ' + mus + '...');
      }
      for (const rel of need) {
        const o = best.objects['minecraft/sounds/' + rel]; if (!o) continue;
        const f = objIndex.get(o.hash) || findObj(o.hash); if (!f) continue;
        i++; if (i % 10 === 0) progress && progress('Sounds ' + i + '...');
        const blob = new Blob([await f.arrayBuffer()], { type: 'audio/ogg' }); g.sound.addFile(rel, blob); snd++; await g.storage.assetPut('snd:' + rel, blob);
      }
      this.sources.push('assets folder'); await g.storage.assetPut('meta:sources', this.sources);
      this.counts.sounds = g.sound.imported;
      const msg = `Imported ${snd} sounds` + (mus ? ` and ${mus} music tracks` : '') + ` from the assets folder.` + (snd === 0 ? ' None matched — make sure Minecraft has been run once so the assets are downloaded.' : '');
      UI.toast(msg); progress && progress(msg);
    } catch (e) { console.error(e); UI.toast('Sound import failed: ' + e.message, true); progress && progress('Sound import failed: ' + e.message); }
  },
  fitEntity(type, cv) {
    // scale to the model's declared texture size if the image is a higher-resolution version
    const [TW, TH] = MODELS[type].tex;
    if (cv.width === TW && cv.height === TH) return cv;
    const c = document.createElement('canvas'); c.width = TW; c.height = TH; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const sx = cv.width / TW; x.drawImage(cv, 0, 0, TW * sx, Math.min(cv.height, TH * sx), 0, 0, TW, Math.min(TH, cv.height / sx));
    return c;
  },
  async applyChest(cv) {
    const k = cv.width / 64; const S = 16 * k;
    const mk = (draws) => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; for (const [sx, sy, w, h, dx, dy] of draws) x.drawImage(cv, sx * k, sy * k, w * k, h * k, dx * k, dy * k, w * k, h * k); return x.getImageData(0, 0, S, S); };
    TEX.src.chest_top = { frames: [mk([[14, 0, 14, 14, 1, 1]])] };
    TEX.src.chest_side = { frames: [mk([[0, 33, 14, 10, 1, 6], [0, 14, 14, 5, 1, 2]])] };
    TEX.src.chest_front = { frames: [mk([[14, 33, 14, 10, 1, 6], [14, 14, 14, 5, 1, 2], [1, 1, 2, 4, 7, 4]])] };
  },
  async refresh(g) {
    this.counts.textures = Object.values(TEX.src).filter(s => s && !s.fallback).length;
    this.counts.entities = Object.keys(ENTITY_IMG).filter(k => ENTITY_IMG[k] && ENTITY_IMG[k].imported).length;
    this.counts.env = Object.keys(this.env).length; this.counts.gui = Object.keys(this.gui).length; this.counts.sounds = g.sound.imported;
    this.entityVersion++;
    for (const k in g.renderer.entityTex) g.renderer.gl.deleteTexture(g.renderer.entityTex[k]);
    g.renderer.entityTex = {};
    HUD.sprites = {};
    g.renderer.buildTextureArray(); Icons.clear(); VItemModels.cache.clear(); VIcons.cache.clear(); g.buildEnvTextures();
    if (g.world) for (const d of Object.values(g.world.dims)) if (d) for (const c of d.chunks.values()) { c.colors = null; c.dirty = 0xFFFFFF; }
    if (UI.slotEls) UI.refresh();
  },
  // sound bank embedded into an exported standalone HTML file: sounds.json plus each sound file as its own base64 run,
  // decoded only when that sound is first played
  loadEmbeddedSounds(g) {
    const ie = document.getElementById('embedded-sounds-index'), de = document.getElementById('embedded-sounds');
    if (!ie || !de) return false;
    let idx; try { idx = JSON.parse(ie.textContent); } catch (e) { console.warn('embedded sounds unreadable', e); return false; }
    let text = null; const b64 = (a, n) => { if (text === null) text = de.textContent; const bin = atob(text.substr(a, n)); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
    if (!g.sound.vjson) g.sound.setSoundsJson(idx.sj);
    for (const [p, a, n] of idx.f) if (!g.sound.files.has(p)) g.sound.addFile(p, () => b64(a, n));
    this.embeddedSounds = idx.f.length; return true;
  },
  async soundBankHTML(g) {
    const S = g.sound; if (!S.vjson) return '';
    const parts = []; const f = []; let off = 0;
    for (const p of S.neededFiles()) {
      if (!S.files.has(p)) continue; const b = await S.bytesOf(p); if (!b || !b.length) continue;
      let bin = ''; for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      const t = btoa(bin); parts.push(t); f.push([p, off, t.length]); off += t.length;
    }
    // only the events this game uses are kept from sounds.json
    const sj = {}; for (const id of soundEventIds()) if (S.vjson[id]) sj[id] = S.vjson[id];
    for (const id in S.vjson) if (id.startsWith('music.') || id.startsWith('music_disc.')) sj[id] = S.vjson[id];
    // nested event references
    for (const id of Object.keys(sj)) for (const x of sj[id].sounds || []) if (x && x.type === 'event' && S.vjson[x.name]) sj[x.name] = S.vjson[x.name];
    return '<script type="application/json" id="embedded-sounds-index">' + JSON.stringify({ sj, f }).replace(/</g, '\\u003c') + '<\/script><script type="text/plain" id="embedded-sounds">' + parts.join('') + '<\/script>';
  },
  // pack embedded into an exported standalone HTML file (gzip + base64), used when this browser has no stored pack
  async embeddedPack() {
    const ie = document.getElementById('embedded-pack-index'), de = document.getElementById('embedded-pack');
    if (!ie || !de) return null;
    const index = JSON.parse(ie.textContent); const bin = atob(de.textContent.trim()); const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const data = await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).blob();
    return { index, data };
  },
  // download a copy of this page with the imported visual pack embedded (personal use: the copy contains your asset files)
  async exportStandalone(g, progress) {
    let index = await g.storage.assetGet('pack:index'), data = await g.storage.assetGet('pack:data');
    if ((!index || !data) && this.embeddedSrc) ({ index, data } = this.embeddedSrc);
    if (!index || !data) throw new Error('Import a resource pack or the visual assets ZIP first.');
    progress && progress('Compressing ' + (data.size / 1048576).toFixed(1) + ' MB...');
    const gz = new Uint8Array(await new Response(data.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    let b64 = ''; for (let i = 0; i < gz.length; i += 0x8000) b64 += String.fromCharCode.apply(null, gz.subarray(i, i + 0x8000));
    b64 = btoa(b64);
    // the embedded blocks always sit right before the game source; only that head part is rewritten
    const at = SELF_HTML.indexOf('<script id="shared-src">'); if (at < 0) throw new Error('Could not locate the game source in this page.');
    let head = SELF_HTML.slice(0, at);
    for (const tag of ['<script type="application/json" id="embedded-pack-index">', '<script type="application/json" id="embedded-sounds-index">']) { const cut = head.indexOf(tag); if (cut >= 0) head = head.slice(0, cut); }
    progress && progress('Packing sounds...');
    const sounds = await this.soundBankHTML(g);
    const html = head + '<script type="application/json" id="embedded-pack-index">' + JSON.stringify(index).replace(/</g, '\\u003c') + '<\/script>' + '<script type="text/plain" id="embedded-pack">' + b64 + '<\/script>' + sounds + SELF_HTML.slice(at);
    const blob = new Blob([html], { type: 'text/html' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'blockcraft-1.21.11-with-assets.html'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    const msg = 'Exported ' + (blob.size / 1048576).toFixed(1) + ' MB standalone file. It contains your imported asset files — keep it for personal use.';
    progress && progress(msg); return { size: blob.size, html };
  },
  async loadSaved(g) {
    this.loadEmbeddedSounds(g); // sounds carried inside this HTML file (imported ones below replace them)
    const all = await g.storage.assetsAll();
    if (!(all['pack:index'] && all['pack:data'])) { try { const e = await this.embeddedPack(); if (e) { all['pack:index'] = e.index; all['pack:data'] = e.data; this.embeddedSrc = e; } } catch (err) { console.warn('embedded pack unreadable', err); } }
    if (all['pack:index'] && all['pack:data']) { try { const files = await this.restorePack(all['pack:index'], all['pack:data']); await this.applyPack(g, files); for (const k of Object.keys(all)) if (k.startsWith('tex:') || k.startsWith('ent:') || k.startsWith('env:') || k.startsWith('gui:') || k === 'chest') delete all[k]; } catch (e) { console.warn('could not restore pack', e); } }
    delete all['pack:index']; delete all['pack:data'];
    const jobs = [];
    for (const key in all) {
      const v = all[key];
      if (key === 'meta:sources') { this.sources = v || []; continue; }
      jobs.push((async () => {
        try {
          if (key.startsWith('tex:')) { const name = key.slice(4); if (v.egg) { texReg(name, 'item'); ITEMS[name].tex = name; } const cv = await this.decodePNG(await v.png.arrayBuffer()); this.applyTexture(name, cv, v.mcmeta); }
          else if (key === 'chest') await this.applyChest(await this.decodePNG(await v.png.arrayBuffer()));
          else if (key.startsWith('ent:')) { const t = key.slice(4); ENTITY_IMG[t] = this.fitEntity(t, await this.decodePNG(await v.png.arrayBuffer())); ENTITY_IMG[t].imported = true; }
          else if (key.startsWith('env:')) this.env[key.slice(4)] = await this.decodePNG(await v.png.arrayBuffer());
          else if (key.startsWith('gui:')) this.gui[key.slice(4)] = await this.decodePNG(await v.png.arrayBuffer());
          else if (key.startsWith('snd:')) g.sound.addFile(key.slice(4), v); // decoded lazily, the first time the sound plays
          else if (key.startsWith('mus:')) g.sound.addMusic(key.slice(4), v);
          else if (key === 'meta:soundsjson') g.sound.setSoundsJson(v);
        } catch (e) { console.warn('could not restore asset', key, e); }
      })());
    }
    await Promise.all(jobs);
    this.counts.textures = Object.values(TEX.src).filter(s => s && !s.fallback).length;
    this.counts.entities = Object.values(ENTITY_IMG).filter(c => c && c.imported).length; this.counts.env = Object.keys(this.env).length; this.counts.gui = Object.keys(this.gui).length; this.counts.sounds = g.sound.imported;
  },
  async clear(g) {
    await g.storage.assetsClear();
    this.packFiles = null; VP.files = null; VP.active = false; VP.jsonCache.clear(); VP.colormap = {}; VP.tiles = false; for (const b of BIOMES) delete b._vc; VM.enabled = false; if (VM.byV) VM.init();
    for (const n of Object.keys(TEX.index)) if (n.includes('/') && !TEX.names.includes(n)) delete TEX.index[n];
    for (const k of Object.keys(TEX.src)) delete TEX.src[k];
    for (const k of Object.keys(ENTITY_IMG)) delete ENTITY_IMG[k];
    this.env = {}; this.gui = {}; this.sources = []; g.sound.stopAllLoops(); g.sound.files.clear(); g.sound.imported = 0; g.sound.setSoundsJson(null); this.loadEmbeddedSounds(g); VFont.clear(); this.guiMeta = {}; this.splashes = null; this.packPanorama = null; Panorama.faces = this.capturedPanorama || null; Lang.en = null; Lang.data = null; VGUI.urls = {}; VGUI.applyRoot(); if (g.sound.music) { g.sound.musicStop(); g.sound.music.files.clear(); }
    for (const m of Object.keys(MOB_TYPES)) ITEMS[m + '_spawn_egg'].tex = 'spawn_egg';
    buildFallbackTextures();
    await this.refresh(g);
    for (const k in this.counts) this.counts[k] = 0;
    UI.toast('Imported assets removed. Using built-in art.');
  },
};
