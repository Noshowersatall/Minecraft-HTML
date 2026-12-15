// ===== Key bindings, statistics, and wiring of the Java-style options into the game =====
// ---------- key bindings (KeyMapping): id, translation key, category, default code ----------
const KEYBINDS = [
  ['forward', 'key.forward', 'movement', 'KeyW'], ['left', 'key.left', 'movement', 'KeyA'], ['back', 'key.back', 'movement', 'KeyS'], ['right', 'key.right', 'movement', 'KeyD'],
  ['jump', 'key.jump', 'movement', 'Space'], ['sneak', 'key.sneak', 'movement', 'ShiftLeft'], ['sprint', 'key.sprint', 'movement', 'ControlLeft'],
  // not in Java Edition: turning the camera from the keyboard, for a MacBook trackpad, which macOS ignores while keys are held
  ['lookLeft', 'key.lookLeft', 'movement', 'ArrowLeft'], ['lookRight', 'key.lookRight', 'movement', 'ArrowRight'], ['lookUp', 'key.lookUp', 'movement', 'ArrowUp'], ['lookDown', 'key.lookDown', 'movement', 'ArrowDown'],
  ['attack', 'key.attack', 'gameplay', 'Mouse0'], ['pickItem', 'key.pickItem', 'gameplay', 'Mouse1'], ['use', 'key.use', 'gameplay', 'Mouse2'],
  ['drop', 'key.drop', 'inventory', 'KeyQ'], ['inventory', 'key.inventory', 'inventory', 'KeyE'], ['swapOffhand', 'key.swapOffhand', 'inventory', 'KeyF'],
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => ['hotbar' + i, 'key.hotbar.' + i, 'inventory', 'Digit' + i]),
  ['saveToolbar', 'key.saveToolbarActivator', 'creative', 'KeyC'], ['loadToolbar', 'key.loadToolbarActivator', 'creative', 'KeyX'],
  ['chat', 'key.chat', 'multiplayer', 'KeyT'], ['command', 'key.command', 'multiplayer', 'Slash'], ['playerlist', 'key.playerlist', 'multiplayer', 'Tab'],
  ['advancements', 'key.advancements', 'misc', 'KeyL'], ['screenshot', 'key.screenshot', 'misc', 'F2'], ['togglePerspective', 'key.togglePerspective', 'misc', 'F5'], ['fullscreen', 'key.fullscreen', 'misc', 'F11'], ['toggleGui', 'key.toggleGui', 'misc', 'F1'],
  ['debugOverlay', 'key.debug.overlay', 'debug', 'F3'],
];
const KB_CAT_ORDER = ['movement', 'gameplay', 'inventory', 'creative', 'multiplayer', 'misc', 'debug'];
const KB_FALLBACK = { lookLeft: 'Look Left', lookRight: 'Look Right', lookUp: 'Look Up', lookDown: 'Look Down', playerlist: 'List Players', forward: 'Walk Forward', left: 'Strafe Left', back: 'Walk Backward', right: 'Strafe Right', jump: 'Jump', sneak: 'Sneak', sprint: 'Sprint', attack: 'Attack/Destroy', pickItem: 'Pick Block', use: 'Use Item/Place Block', drop: 'Drop Selected Item', inventory: 'Open/Close Inventory', swapOffhand: 'Swap Item With Offhand', saveToolbar: 'Save Hotbar Activator', loadToolbar: 'Load Hotbar Activator', chat: 'Open Chat', command: 'Open Command', screenshot: 'Take Screenshot', togglePerspective: 'Toggle Perspective', fullscreen: 'Toggle Fullscreen', toggleGui: 'Toggle GUI', debugOverlay: 'Toggle Overlay' };
const KB = {
  def: Object.fromEntries(KEYBINDS.map(k => [k[0], k[3]])),
  code(id) { const s = Game.instance.settings.keys || {}; return s[id] !== undefined ? s[id] : this.def[id]; },
  is(id, code) { return this.code(id) === code; },
  actionsFor(code) { const out = []; for (const k of KEYBINDS) if (this.code(k[0]) === code) out.push(k[0]); return out; },
  label(id) { const k = KEYBINDS.find(x => x[0] === id); const t = Tr(k[1]); return t === k[1] ? (KB_FALLBACK[id] || (id.startsWith('hotbar') ? 'Hotbar Slot ' + id.slice(6) : id)) : t; },
  keyName(code) {
    if (!code) return Tr('key.keyboard.unknown') === 'key.keyboard.unknown' ? 'Not Bound' : Tr('key.keyboard.unknown');
    const m = { Mouse0: 'key.mouse.left', Mouse1: 'key.mouse.middle', Mouse2: 'key.mouse.right', Space: 'key.keyboard.space', ShiftLeft: 'key.keyboard.left.shift', ShiftRight: 'key.keyboard.right.shift', ControlLeft: 'key.keyboard.left.control', ControlRight: 'key.keyboard.right.control', AltLeft: 'key.keyboard.left.alt', AltRight: 'key.keyboard.right.alt', Tab: 'key.keyboard.tab', Enter: 'key.keyboard.enter', Backspace: 'key.keyboard.backspace', CapsLock: 'key.keyboard.caps.lock', Slash: 'key.keyboard.slash', Backquote: 'key.keyboard.grave.accent', Minus: 'key.keyboard.minus', Equal: 'key.keyboard.equal', BracketLeft: 'key.keyboard.left.bracket', BracketRight: 'key.keyboard.right.bracket', Semicolon: 'key.keyboard.semicolon', Quote: 'key.keyboard.apostrophe', Comma: 'key.keyboard.comma', Period: 'key.keyboard.period', Backslash: 'key.keyboard.backslash', ArrowUp: 'key.keyboard.up', ArrowDown: 'key.keyboard.down', ArrowLeft: 'key.keyboard.left', ArrowRight: 'key.keyboard.right' };
    const FB = { Mouse0: 'Left Button', Mouse1: 'Middle Button', Mouse2: 'Right Button', Space: 'Space', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Control', ControlRight: 'Right Control', AltLeft: 'Left Alt', AltRight: 'Right Alt' };
    if (m[code]) { const t = Tr(m[code]); return t !== m[code] ? t : (FB[code] || code); }
    if (/^Key[A-Z]$/.test(code)) return code.slice(3); if (/^Digit\d$/.test(code)) return code.slice(5); if (/^F\d+$/.test(code)) return code; if (/^Mouse\d+$/.test(code)) return 'Button ' + (+code.slice(5) + 1);
    if (/^Numpad\d$/.test(code)) return 'Keypad ' + code.slice(6);
    return code;
  },
};
OPTION_SCREENS.keybinds = {
  bg: 'auto', escape(d) { if (d.listen) { d.listen = null; UI.mc(SCREENS_KB(), d); return; } Game.instance.saveSettings(); UI.open('controls'); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2); const keys = g.settings.keys || (g.settings.keys = {});
    c.centered(13, Tr('controls.keybinds.title'));
    c.listBg(33, H - 33); c.separators(33, H - 33);
    const rows = []; for (const cat of KB_CAT_ORDER) { const list = KEYBINDS.filter(k => k[2] === cat); if (!list.length) continue; rows.push({ cat }); for (const k of list) rows.push({ k }); }
    const sb = c.scroll(0, 33, W, H - 66, rows.length * 20 + 8, { sbx: cx + 172, offset: d.scroll || 0, onScroll: (o) => d.scroll = o, step: 20 });
    const conflicts = (id) => { const code = KB.code(id); return code && KEYBINDS.some(k => k[0] !== id && KB.code(k[0]) === code && !(id.startsWith('hotbar') && k[0].startsWith('hotbar') && false)); };
    rows.forEach((r, i) => {
      const y = 4 + i * 20;
      if (r.cat) { const key = 'key.category.minecraft.' + r.cat; const t = Tr(key); c.text(cx, y + 6, t === key ? r.cat[0].toUpperCase() + r.cat.slice(1) : t, { center: true, parent: sb.inner }); return; }
      const id = r.k[0];
      c.text(cx - 160, y + 5, KB.label(id), { parent: sb.inner });
      const listening = d.listen === id; const conf = conflicts(id);
      let lbl = KB.keyName(KB.code(id)); if (listening) lbl = '> ' + lbl + ' <'; else if (conf) lbl = '[ ' + lbl + ' ]';
      const b = c.button(cx + 30, y, 75, 20, lbl, () => { d.listen = id; UI.mc(SCREENS_KB(), d); }, { parent: sb.inner, tooltip: conf ? 'This key is also used by another binding.' : null });
      if (listening) { b.firstChild.style.color = '#ffff55'; setTimeout(() => b.focus({ preventScroll: true }), 0); } else if (conf) b.firstChild.style.color = '#ff5555';
      c.button(cx + 109, y, 50, 20, Tr('controls.reset'), () => { delete keys[id]; g.saveSettings(); UI.mc(SCREENS_KB(), d); }, { parent: sb.inner, active: keys[id] !== undefined });
    });
    c.button(cx - 155, H - 27, 150, 20, Tr('controls.resetAll'), () => { g.settings.keys = {}; g.saveSettings(); UI.mc(SCREENS_KB(), d); });
    c.button(cx + 5, H - 27, 150, 20, Tr('gui.done'), () => { g.saveSettings(); UI.open('controls'); });
  },
};
function SCREENS_KB() { return Object.assign({}, OPTION_SCREENS.keybinds, { bg: UI.inWorld() ? 'world' : 'panorama' }); }
UI.scr_keybinds = function (d) { return this.mc(SCREENS_KB(), d || {}); };
// capture the next key / mouse button while a binding is listening
document.addEventListener('keydown', (e) => {
  if (UI.screen !== 'keybinds' || !UI.data || !UI.data.listen) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const g = Game.instance; const id = UI.data.listen; UI.data.listen = null;
  if (e.code === 'Escape') g.settings.keys[id] = ''; else g.settings.keys[id] = e.code;
  if (g.settings.keys[id] === KB.def[id]) delete g.settings.keys[id];
  g.saveSettings(); UI.mc(SCREENS_KB(), UI.data);
}, true);
document.addEventListener('mousedown', (e) => {
  if (UI.screen !== 'keybinds' || !UI.data || !UI.data.listen) return;
  if (e.target && e.target.closest && e.target.closest('button') && e.button === 0 && !UI.data._armed) { UI.data._armed = true; return; }
  e.preventDefault(); e.stopImmediatePropagation();
  const g = Game.instance; const id = UI.data.listen; UI.data.listen = null; UI.data._armed = false;
  g.settings.keys[id] = 'Mouse' + e.button; if (g.settings.keys[id] === KB.def[id]) delete g.settings.keys[id];
  g.saveSettings(); UI.mc(SCREENS_KB(), UI.data);
}, true);

// ---------- statistics (StatsCounter) ----------
const Stats = {
  ensure(p) { if (!p.stats) p.stats = { custom: {}, mined: {}, crafted: {}, used: {}, broken: {}, picked_up: {}, dropped: {}, killed: {}, killed_by: {} }; for (const k of ['custom', 'mined', 'crafted', 'used', 'broken', 'picked_up', 'dropped', 'killed', 'killed_by']) if (!p.stats[k]) p.stats[k] = {}; return p.stats; },
  add(p, type, key, n = 1) { if (!p || !n) return; const s = this.ensure(p)[type]; s[key] = (s[key] || 0) + n; },
};
const STAT_ORDER = ['leave_game', 'play_time', 'total_world_time', 'time_since_death', 'time_since_rest', 'sneak_time', 'walk_one_cm', 'crouch_one_cm', 'sprint_one_cm', 'walk_on_water_one_cm', 'fall_one_cm', 'climb_one_cm', 'fly_one_cm', 'walk_under_water_one_cm', 'minecart_one_cm', 'boat_one_cm', 'swim_one_cm',
  'jump', 'drop', 'damage_dealt', 'damage_taken', 'deaths', 'mob_kills', 'animals_bred', 'sleep_in_bed', 'open_chest', 'interact_with_crafting_table', 'interact_with_furnace', 'enchant_item', 'interact_with_anvil', 'eat_cake_slice'];
const STAT_FB = { leave_game: 'Games Quit', play_time: 'Time Played', total_world_time: 'Time with World Open', time_since_death: 'Time Since Last Death', time_since_rest: 'Time Since Last Rest', sneak_time: 'Sneak Time', walk_one_cm: 'Distance Walked', crouch_one_cm: 'Distance Crouched', sprint_one_cm: 'Distance Sprinted', walk_on_water_one_cm: 'Distance Walked on Water', fall_one_cm: 'Distance Fallen', climb_one_cm: 'Distance Climbed', fly_one_cm: 'Distance Flown', walk_under_water_one_cm: 'Distance Walked under Water', minecart_one_cm: 'Distance by Minecart', boat_one_cm: 'Distance by Boat', swim_one_cm: 'Distance Swum', jump: 'Jumps', drop: 'Items Dropped', damage_dealt: 'Damage Dealt', damage_taken: 'Damage Taken', deaths: 'Number of Deaths', mob_kills: 'Mob Kills', animals_bred: 'Animals Bred', sleep_in_bed: 'Times Slept in a Bed', open_chest: 'Chests Opened', interact_with_crafting_table: 'Interactions with Crafting Table', interact_with_furnace: 'Interactions with Furnace', enchant_item: 'Items Enchanted', interact_with_anvil: 'Interactions with Anvil', eat_cake_slice: 'Cake Slices Eaten' };
function fmtStat(k, v) {
  if (/_one_cm$/.test(k)) { const m = v / 100, km = m / 1000; return km > 0.5 ? km.toFixed(2) + ' km' : m > 0.5 ? m.toFixed(2) + ' m' : v + ' cm'; }
  if (/time|play_time/.test(k)) { const s = v / 20, mi = s / 60, h = mi / 60, dd = h / 24, y = dd / 365; return y > 0.5 ? y.toFixed(2) + ' y' : dd > 0.5 ? dd.toFixed(2) + ' d' : h > 0.5 ? h.toFixed(2) + ' h' : mi > 0.5 ? mi.toFixed(2) + ' min' : s.toFixed(2) + ' s'; }
  if (/^damage_/.test(k)) return (v / 20).toFixed(1).replace(/\.0$/, '') + ' ❤';
  return String(v);
}
OPTION_SCREENS.stats = {
  bg: 'world', escape() { UI.open('pause'); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2); const st = Stats.ensure(g.player);
    c.centered(13, Tr('gui.stats'));
    c.listBg(32, H - 64); c.separators(32, H - 64);
    const tabs = [Tr('stat.generalButton'), Tr('stat.itemsButton'), Tr('stat.mobsButton')];
    tabs.forEach((n, i) => c.button(cx - 120 + i * 80, H - 52, 80, 20, n, () => { d.tab = i; d.scroll = 0; UI.open('stats', d); }, { active: d.tab !== i }));
    c.button(cx - 100, H - 28, 200, 20, Tr('gui.done'), () => UI.open('pause'));
    const tab = d.tab || 0;
    if (tab === 0) {
      const keys = STAT_ORDER.filter(k => st.custom[k] !== undefined || ['play_time', 'total_world_time', 'time_since_death', 'jump', 'deaths', 'mob_kills', 'walk_one_cm', 'damage_taken', 'damage_dealt'].includes(k));
      const sb = c.scroll(0, 32, W, H - 96, keys.length * 10 + 8, { sbx: cx + 140, offset: d.scroll || 0, onScroll: (o) => d.scroll = o, step: 10 });
      keys.forEach((k, i) => { const key = 'stat.minecraft.' + k; const nm = Tr(key) === key ? STAT_FB[k] : Tr(key); const col = i % 2 ? '#ffffff' : '#909090';
        c.text(cx - 140 + 2, 4 + i * 10, nm, { parent: sb.inner, color: col }); c.text(cx + 140 - 2, 4 + i * 10, fmtStat(k, st.custom[k] || 0), { parent: sb.inner, right: true, color: col }); });
    } else if (tab === 1) {
      const cols = [['mined', 'st_block_mined'], ['broken', 'st_item_broken'], ['crafted', 'st_item_crafted'], ['used', 'st_item_used'], ['picked_up', 'st_item_picked_up'], ['dropped', 'st_item_dropped']];
      const ids = new Set(); for (const [t] of cols) for (const k in st[t]) ids.add(k);
      const list = [...ids].filter(id => ITEMS[id] || BLOCK_BY_NAME[id]);
      // StatsScreen.ItemStatisticsList: click a column header to sort by it (again to reverse)
      if (d.sortCol !== undefined) { const t = cols[d.sortCol][0], dir = d.sortDir || -1; list.sort((a, b) => ((st[t][a] || 0) - (st[t][b] || 0)) * dir || a.localeCompare(b)); }
      const x0 = cx - 150; c.text(cx, 36, list.length ? '' : 'No items yet', { center: true, color: '#a0a0a0' });
      cols.forEach(([t, spr], i) => { const hx = x0 + 115 + i * 40; const h = c.img(hx, 34, 18, 18, 'st_header'); c.img(hx, 34, 18, 18, spr); if (d.sortCol === i) c.img(hx + 19, 41, 15, 5, (d.sortDir || -1) < 0 ? 'st_sort_down' : 'st_sort_up');
        const hit = el('div', { class: 'mcimg' }); hit.style.cursor = 'pointer'; hit.addEventListener('mousedown', (e) => { e.stopPropagation(); if (d.sortCol === i) d.sortDir = -(d.sortDir || -1); else { d.sortCol = i; d.sortDir = -1; } d.scroll = 0; UI.open('stats', d); const gg = Game.instance; if (gg && gg.sound) gg.sound.play('ui.button.click', null, 0.25, 1, 'ui'); }); c.place(hit, hx, 34, 18, 18); });
      const sb = c.scroll(0, 54, W, H - 118, list.length * 20 + 4, { sbx: cx + 160, offset: d.scroll || 0, onScroll: (o) => d.scroll = o, step: 20 });
      list.forEach((id, r) => {
        const y = 2 + r * 20; const itemId = ITEMS[id] ? id : (BLOCK_BY_NAME[id] && BLOCK_BY_NAME[id].item) || id;
        const sl = c.img(x0, y, 18, 18, 'w_slot_frame', { parent: sb.inner }); if (ITEMS[itemId]) { const cv = Icons.get(itemId); const im = el('div', { class: 'mcimg' }); im.style.backgroundImage = `url(${cv.toDataURL()})`; c.place(im, x0 + 1, y + 1, 16, 16, sb.inner); }
        cols.forEach(([t], i) => { const v = st[t][id]; c.text(x0 + 115 + i * 40 + 18, y + 5, v ? String(v) : '-', { parent: sb.inner, right: true, color: r % 2 ? '#ffffff' : '#909090' }); });
      });
    } else {
      const mobs = new Set([...Object.keys(st.killed), ...Object.keys(st.killed_by)]); const list = [...mobs];
      const sb = c.scroll(0, 32, W, H - 96, list.length * 32 + 8, { sbx: cx + 140, offset: d.scroll || 0, onScroll: (o) => d.scroll = o });
      if (!list.length) c.text(cx, 40, 'No mobs killed yet', { center: true, color: '#a0a0a0' });
      list.forEach((m, i) => { const key = 'entity.minecraft.' + m; const nm = Tr(key) === key ? titleCase(m) : Tr(key); const y = 4 + i * 32;
        c.text(cx - 140, y, nm, { parent: sb.inner });
        const k = st.killed[m] || 0, kb = st.killed_by[m] || 0;
        c.text(cx - 130, y + 10, k ? Tr('stat.entityKills', k, nm) : Tr('stat.entityKills.none', nm), { parent: sb.inner, color: '#a0a0a0' });
        c.text(cx - 130, y + 20, kb ? Tr('stat.entityKilledBy', nm, kb) : Tr('stat.entityKilledBy.none', nm), { parent: sb.inner, color: '#a0a0a0' }); });
    }
  },
};
UI.scr_stats = function (d) { return this.mc(OPTION_SCREENS.stats, d || {}); };
Object.assign(LANG_FALLBACK, { 'stat.entityKills': 'You killed %s %s', 'stat.entityKills.none': 'You have never killed %s', 'stat.entityKilledBy': '%s killed you %s time(s)', 'stat.entityKilledBy.none': 'You have never been killed by %s' });

// ---------- hooks: statistics ----------
(function () {
  const ptick = Player.prototype.tick;
  Player.prototype.tick = function () {
    if (!this.isPlayer) return ptick.call(this);
    const x = this.x, y = this.y, z = this.z, jt = this.jumpTicks; const wasDead = this.dead;
    const r = ptick.call(this);
    if (wasDead) return r;
    const C = (k, n = 1) => Stats.add(this, 'custom', k, n);
    C('play_time'); C('total_world_time'); C('time_since_death'); C('time_since_rest');
    if (this.sneaking) C('sneak_time');
    const dx = this.x - x, dy = this.y - y, dz = this.z - z; const h = Math.round(Math.hypot(dx, dz) * 100), v = Math.round(Math.abs(dy) * 100);
    if (this.vehicle) C(this.vehicle.type === 'boat' ? 'boat_one_cm' : 'minecart_one_cm', Math.round(Math.hypot(dx, dy, dz) * 100));
    else if (this.flying) C('fly_one_cm', Math.round(Math.hypot(dx, dy, dz) * 100));
    else if (this.inWater) C(this.eyeInWater ? 'walk_under_water_one_cm' : 'swim_one_cm', h);
    else if (this.onClimbable && dy > 0) C('climb_one_cm', v);
    else if (this.onGround) C(this.sneaking ? 'crouch_one_cm' : this.sprinting ? 'sprint_one_cm' : 'walk_one_cm', h);
    else if (dy < 0) C('fall_one_cm', v);
    if (this.jumpTicks === 10 && jt !== 10) C('jump');
    return r;
  };
  const phurt = Player.prototype.hurt;
  Player.prototype.hurt = function (amount, ...rest) { const h = this.health + (this.absorption || 0); const r = phurt.call(this, amount, ...rest); if (r && this.isPlayer) Stats.add(this, 'custom', 'damage_taken', Math.max(0, Math.round((h - this.health - (this.absorption || 0)) * 10))); return r; };
  const pdie = Player.prototype.die;
  Player.prototype.die = function (source, attacker) { if (!this.dead && this.isPlayer) { this.deathScore = this.xpTotal; Stats.add(this, 'custom', 'deaths'); this.stats.custom.time_since_death = 0; if (attacker && attacker.mobType) Stats.add(this, 'killed_by', attacker.mobType); } return pdie.call(this, source, attacker); };
  const mdie = Mob.prototype.die;
  Mob.prototype.die = function (attacker, kind) { if (!this.dead && attacker && attacker.isPlayer) { Stats.add(attacker, 'killed', this.mobType); Stats.add(attacker, 'custom', 'mob_kills'); } return mdie.call(this, attacker, kind); };
  const atk = Game.prototype.attack;
  Game.prototype.attack = function (e) { const hp = e && e.health; const r = atk.call(this, e); if (e && hp !== undefined && e.health < hp) Stats.add(this.player, 'custom', 'damage_dealt', Math.round((hp - Math.max(0, e.health)) * 10)); return r; };
  const brk = Game.prototype.breakBlockAt;
  Game.prototype.breakBlockAt = function (x, y, z, drops) { const v = this.dim.getBlock(x, y, z); const r = brk.call(this, x, y, z, drops); if (v && !this.dim.getBlock(x, y, z) && this.player) Stats.add(this.player, 'mined', BLOCKS[v & ID_MASK].name); return r; };
  const thr = Game.prototype.throwItem;
  Game.prototype.throwItem = function (stack) { if (stack && this.player) { Stats.add(this.player, 'dropped', stack.id, stack.count); Stats.add(this.player, 'custom', 'drop'); } return thr.call(this, stack); };
  const dmg = Game.prototype.damageHeld;
  Game.prototype.damageHeld = function (n) { const p = this.player; const it = p && p.heldStack(); const r = dmg.call(this, n); if (it && p.heldStack() !== it && ITEMS[it.id] && ITEMS[it.id].durability) Stats.add(p, 'broken', it.id); return r; };
  const rc = Game.prototype.onRightClick;
  Game.prototype.onRightClick = function (...a) { const p = this.player; const s = p && p.heldStack(); const id = s && s.id, n = s && s.count, dmg0 = s && s.damage; const r = rc.apply(this, a); const s2 = p && p.inv[p.selected]; if (id && (s2 !== s || (s2 && (s2.count !== n || s2.damage !== dmg0)))) Stats.add(p, 'used', id); return r; };
  const pick = Game.prototype.pickupItems;
  Game.prototype.pickupItems = function () {
    const p = this.player; const before = new Map(); for (const e of this.entities) if (e.type === 'item' && !e.removed) before.set(e, e.stack.count);
    const r = pick.call(this);
    for (const [e, c] of before) { const left = e.removed ? 0 : e.stack.count; if (left < c) Stats.add(p, 'picked_up', e.stack.id, c - left); }
    return r;
  };
  const pd = Game.prototype.playerData;
  Game.prototype.playerData = function () { const d = pd.call(this); d.stats = Stats.ensure(this.player); return d; };
  const lpd = Game.prototype.loadPlayerData;
  Game.prototype.loadPlayerData = function (p, d) { lpd.call(this, p, d); if (d.stats) p.stats = JSON.parse(JSON.stringify(d.stats)); Stats.ensure(p); };
})();
