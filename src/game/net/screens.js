// ===== Multiplayer screens (Open to LAN, invites, joining, disconnected), other players' models, name tags, player list =====
const NetUI = {
  copy(text, input) {
    const done = () => { UI._toastTitle = 'Copied'; UI.toast('The code is on your clipboard. Send it to the other player.'); UI._toastTitle = null; };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, () => { fallback(); }); return; } } catch (e) { }
    fallback();
    function fallback() { try { if (input) { input.focus(); input.select(); document.execCommand('copy'); done(); } } catch (e) { UI.toast('Select the code and copy it with Ctrl+C / Cmd+C.', true); } }
  },
  wrap(c, y, text, color) { return c.text(Math.floor(GUI.W / 2) - 150, y, text, { w: 300, color: color || '#a0a0a0', cls: 'netnote' }); },
};
// (Open to LAN, the host's server screen and the join-by-name screen are in 58_netlobby.js)
// ---------- Invite codes (host): connect without the matchmaking server ----------
SCREENS.invitecode = {
  bg: 'world', escape() { UI.open('invite'); },
  build(c, d) {
    const W = c.W, H = c.H; const cx = Math.floor(W / 2);
    c.centered(14, 'Invite with a Code');
    const names = Net.others().map(p => p.name);
    c.centered(28, names.length ? 'In this world: ' + Net.name + ', ' + names.join(', ') : 'Only you are in this world.', { color: '#a0a0a0' });
    if (!d.inv && !d.fresh && NetHost.lastInvite && NetHost.invites.has(NetHost.lastInvite.id)) d.inv = NetHost.lastInvite; // an invite still waiting for its reply
    if (!d.inv) {
      NetUI.wrap(c, 52, '1. Create an invite code and send it to your friend (any chat app works).\n2. Your friend pastes it under Multiplayer and sends you back a reply code.\n3. Paste the reply code here. Each code works once, for one player.');
      c.button(cx - 100, 104, 200, 20, d.busy ? 'Creating code...' : 'Create Invite Code', async () => {
        if (d.busy) return; d.busy = true; UI.mc(SCREENS.invitecode, d);
        try { d.inv = await NetHost.createInvite(); } catch (e) { d.err = e.message; }
        d.busy = false; if (UI.screen === 'invitecode') UI.mc(SCREENS.invitecode, d);
      }, { active: !d.busy });
    } else {
      c.text(cx - 150, 50, 'Invite code (send this to your friend):', { color: '#a0a0a0' });
      const code = c.edit(cx - 150, 62, 246, 20, d.inv.code, null, { max: 20000 }); code.readOnly = true; code.addEventListener('focus', () => code.select());
      c.button(cx + 100, 62, 50, 20, 'Copy', () => NetUI.copy(d.inv.code, code));
      c.text(cx - 150, 92, 'Reply code from your friend:', { color: '#a0a0a0' });
      const rep = c.edit(cx - 150, 104, 246, 20, d.reply || '', (v) => d.reply = v, { max: 20000, hint: 'Paste the reply code here', enter: () => go() });
      const go = async () => {
        if (!d.reply) return; d.err = null; d.status = 'Connecting...'; UI.mc(SCREENS.invitecode, d);
        try { await NetHost.acceptReply(d.reply); d.status = 'Connecting to ' + 'your friend...'; }
        catch (e) { d.err = e.message; d.status = null; }
        if (UI.screen === 'invitecode') UI.mc(SCREENS.invitecode, d);
      };
      c.button(cx + 100, 104, 50, 20, 'Connect', go);
      if (d.status) c.centered(132, d.status, { color: '#ffff55' });
      c.button(cx - 100, 150, 200, 20, 'New Invite Code', () => { d.inv = null; d.fresh = true; d.reply = ''; d.status = null; d.err = null; UI.mc(SCREENS.invitecode, d); });
      setTimeout(() => (d.reply ? rep : code).focus({ preventScroll: true }), 0);
    }
    if (d.err) NetUI.wrap(c, 178, d.err, '#ff5555');
    c.button(cx - 155, H - 28, 150, 20, Tr('gui.back'), () => UI.open('invite'));
    c.button(cx + 5, H - 28, 150, 20, NetUI.relayLabel(), () => UI.open('relay', { back: 'invitecode' }), { tooltip: 'Connect through a relay server when your network blocks direct connections. New invite codes use it.' });
  },
};
// ---------- Relay Server (not in Java Edition: lets players connect through a TURN relay when the network blocks direct connections) ----------
SCREENS.relay = {
  bg: 'auto', escape(d) { UI.open(d.back || 'title', d.backData || {}); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2);
    const r = d.r = d.r || Object.assign({ text: '', user: '', pass: '', only: false }, g.settings.relay || {});
    const save = () => { g.settings.relay = { text: r.text.trim(), user: r.user.trim(), pass: r.pass, only: !!r.only }; g.saveSettings(); };
    c.centered(12, 'Relay Server');
    NetUI.wrap(c, 26, 'For networks that block direct connections (schools, offices, public Wi-Fi). Get a free relay (TURN server) from a provider such as Metered or Cloudflare and paste its details here. Only the host needs this: invites carry it to the other player.');
    c.text(cx - 150, 74, 'Relay addresses (turn:... / turns:...), or paste the whole snippet:', { color: '#a0a0a0' });
    c.edit(cx - 150, 86, 300, 20, r.text, (v) => { r.text = v; d.test = null; }, { max: 4000, hint: 'turn:relay.example.com:443?transport=tcp' });
    c.text(cx - 150, 110, 'Username:', { color: '#a0a0a0' }); c.text(cx + 5, 110, 'Password:', { color: '#a0a0a0' });
    c.edit(cx - 150, 122, 145, 20, r.user, (v) => { r.user = v; d.test = null; }, { max: 300 });
    const pw = c.edit(cx + 5, 122, 145, 20, r.pass, (v) => { r.pass = v; d.test = null; }, { max: 300 }); pw.type = 'password';
    c.onOff(cx - 150, 148, 145, 20, 'Relay only', () => r.only, (v) => { r.only = v; }, { tooltip: 'On: always connect through the relay. Off: connect directly when the network allows it and use the relay otherwise.' });
    c.button(cx + 5, 148, 145, 20, d.testing ? 'Testing...' : 'Test Relay', async () => {
      if (d.testing) return; d.testing = true; d.test = null; UI.mc(SCREENS.relay, d);
      try { const t = await NetRelay.test(r); d.test = t.ok ? { ok: true, msg: 'The relay works. Invites you create will use it.' } : { ok: false, msg: 'The relay did not answer' + (t.error ? ' (' + t.error.trim() + ')' : '') + '. Check the address, username and password.' }; }
      catch (e) { d.test = { ok: false, msg: e.message }; }
      d.testing = false; if (UI.screen === 'relay') UI.mc(SCREENS.relay, d);
    }, { active: !d.testing });
    if (d.test) NetUI.wrap(c, 174, d.test.msg, d.test.ok ? '#55ff55' : '#ff5555');
    c.button(cx - 155, H - 28, 150, 20, Tr('gui.done'), () => { try { NetRelay.parse(r); } catch (e) { d.test = { ok: false, msg: e.message }; UI.mc(SCREENS.relay, d); return; } save(); UI.open(d.back || 'title', d.backData || {}); });
    c.button(cx + 5, H - 28, 150, 20, 'Remove Relay', () => { r.text = ''; r.user = ''; r.pass = ''; r.only = false; save(); d.test = null; UI.mc(SCREENS.relay, d); });
  },
};
NetUI.relayLabel = () => { const s = Game.instance.settings.relay; if (!s || !s.text) return 'Relay: off'; let host = ''; try { const p = NetRelay.parse(s); const all = p.flatMap(x => [].concat(x.urls)); const u = all.find(x => /^turns?:/i.test(x)) || all[0]; host = (/:(?:\/\/)?([^:?/]+)/.exec(u) || [])[1] || ''; } catch (e) { return 'Relay: invalid'; } return 'Relay: ' + (host || 'on'); };
// ---------- Multiplayer (join with an invite code) ----------
SCREENS.joincode = {
  bg: 'panorama', escape(d) { if (NetClient.peer && !Net.isClient) NetClient.peer.close('cancelled'); UI.open('join'); },
  build(c, d) {
    const g = this.game(); const W = c.W, H = c.H; const cx = Math.floor(W / 2);
    c.centered(14, 'Join with a Code');
    NetUI.wrap(c, 30, 'Join a friend whose world is open to LAN. Ask them for an invite code (Game Menu > Open to LAN > Create Invite Code). Online servers and Realms are not supported.');
    c.text(cx - 150, 64, 'Your name:', { color: '#a0a0a0' });
    c.edit(cx - 150, 76, 300, 20, g.settings.playerName || Net.defaultName(), (v) => { g.settings.playerName = Net.cleanName(v); g.saveSettings(); }, { max: 16 });
    c.text(cx - 150, 104, 'Invite code from the host:', { color: '#a0a0a0' });
    const inv = c.edit(cx - 150, 116, 246, 20, d.invite || '', (v) => d.invite = v, { max: 20000, hint: 'Paste the invite code here', enter: () => make() });
    const make = async () => {
      if (!d.invite || d.busy) return; d.busy = true; d.err = null; d.reply = null; UI.mc(SCREENS.joincode, d);
      try { d.reply = await NetClient.replyToInvite(d.invite, (s) => { if (s === 'connected') { d.status = 'Connected. Joining the world...'; if (UI.screen === 'joincode') UI.mc(SCREENS.joincode, d); } }); d.status = 'Send this reply code to the host and wait. The game starts when they paste it.'; }
      catch (e) { d.err = e.message; }
      d.busy = false; if (UI.screen === 'joincode') UI.mc(SCREENS.joincode, d);
    };
    c.button(cx + 100, 116, 50, 20, d.busy ? '...' : 'Reply', make, { active: !d.busy, tooltip: 'Create a reply code for the host' });
    if (d.reply) {
      c.text(cx - 150, 146, 'Reply code (send this to the host):', { color: '#a0a0a0' });
      const rc = c.edit(cx - 150, 158, 246, 20, d.reply, null, { max: 20000 }); rc.readOnly = true; rc.addEventListener('focus', () => rc.select());
      c.button(cx + 100, 158, 50, 20, 'Copy', () => NetUI.copy(d.reply, rc));
    } else setTimeout(() => inv.focus({ preventScroll: true }), 0);
    if (d.status) NetUI.wrap(c, 186, d.status, '#ffff55');
    if (d.err) NetUI.wrap(c, 186, d.err, '#ff5555');
    c.button(cx - 155, H - 28, 150, 20, Tr('gui.back'), () => { if (NetClient.peer && !Net.isClient) NetClient.peer.close('cancelled'); UI.open('join'); });
    c.button(cx + 5, H - 28, 150, 20, NetUI.relayLabel(), () => UI.open('relay', { back: 'joincode' }), { tooltip: 'Connect through a relay server when your network blocks direct connections' });
  },
};
// ---------- Connection Lost (DisconnectedScreen) ----------
SCREENS.disconnected = {
  bg: 'panorama', escape() { UI.open('title'); },
  build(c, d) {
    const H = c.H; const cx = Math.floor(c.W / 2);
    const t = Tr('disconnect.lost'); c.centered(Math.floor(H / 2) - 40, t === 'disconnect.lost' ? 'Connection Lost' : t, { color: '#a0a0a0' });
    NetUI.wrap(c, Math.floor(H / 2) - 20, d.reason || 'Disconnected', '#ffffff').style.textAlign = 'center';
    c.button(cx - 100, Math.floor(H / 2) + 20, 200, 20, Tr('gui.toTitle') === 'gui.toTitle' ? 'Back to Title Screen' : Tr('gui.toTitle'), () => UI.open('title'));
  },
};
for (const k of ['disconnected', 'relay']) UI['scr_' + k] = function (data) { return this.mc(SCREENS[k], data || {}); };
// the invite screen refreshes when someone connects or leaves
UI.netChanged = function () {
  if (UI.screen === 'invitecode' && UI.data) { if (NetHost.clients.size && UI.data.status) UI.data.status = 'Connected!'; UI.data.inv = UI.data.status === 'Connected!' ? null : UI.data.inv; UI.data.reply = ''; UI.mc(SCREENS.invitecode, UI.data); }
  else if (UI.screen === 'invite' && UI.data) UI.mc(SCREENS.invite, UI.data);
};
// container edits are sent before the screen closes
(function () {
  const close = UI.close;
  UI.close = function () { if (Net.isClient && this.data && this.data.be) { try { NetClient.checkContainer(); } catch (e) { } } return close.call(this); };
  const open = UI.open;
  UI.open = function (n, d) { if (Net.isClient && this.data && this.data.be && n !== this.screen) { try { NetClient.checkContainer(); } catch (e) { } } return open.call(this, n, d); };
})();

// ---------- other players: models, name tags, player list ----------
(function () {
  const G = Game.prototype;
  const re = G.renderEntities;
  G.renderEntities = function (fr, partial) {
    re.call(this, fr, partial);
    if (!Net.active) return;
    const me = this.localPlayer || this.player;
    for (const o of Net.others()) {
      if (o.dim !== me.dim || o.dead || o.spectator) continue;
      const x = lerp(o.px ?? o.x, o.x, partial), y = lerp(o.py ?? o.y, o.y, partial), z = lerp(o.pz ?? o.z, o.z, partial);
      if ((x - fr.cam.x) ** 2 + (z - fr.cam.z) ** 2 > (fr.renderDist * 16) ** 2) continue;
      const L = this.dim.getLight(Math.floor(x), Math.floor(y + 0.3), Math.floor(z)); const light = L < 0 ? [1, 0] : [(L >> 4) / 15, (L & 15) / 15];
      const speed = Math.hypot(o.x - (o.px ?? o.x), o.z - (o.pz ?? o.z)); const la = Math.min(1, speed * 6);
      const held = o.held !== undefined ? o.held : (o.inv && o.inv[0] ? o.inv[0].id : null);
      const swing = o.swingT || 0;
      try {
        this.renderMob({ mobType: 'player', bodyYaw: o.yaw, pyaw: o.pyaw ?? o.yaw, headPitch: -o.pitch, hurtTime: o.hurtTime || 0, sneaking: !!o.sneaking, heldId: held,
          pose: () => { const ls = (o.walkDist || 0) * 2.5; const sw = Math.cos(ls) * 1.4 * la; return { rarm: { rx: -sw * 0.5 - (swing > 0 ? Math.sin((6 - swing) / 6 * Math.PI) : 0) }, larm: { rx: sw * 0.5 }, rleg: { rx: sw * 0.5 }, lleg: { rx: -sw * 0.5 }, head: { rx: -o.pitch }, body: {} }; } }, x, y, z, fr, partial, light);
      } catch (e) { }
    }
  };
  // name tags (EntityRenderer.renderNameTag): white text on a dark backing, seen through walls unless sneaking
  const project = (r, v) => {
    const P = r.proj, V = r.view; const m = (M, a) => [M[0] * a[0] + M[4] * a[1] + M[8] * a[2] + M[12] * a[3], M[1] * a[0] + M[5] * a[1] + M[9] * a[2] + M[13] * a[3], M[2] * a[0] + M[6] * a[1] + M[10] * a[2] + M[14] * a[3], M[3] * a[0] + M[7] * a[1] + M[11] * a[2] + M[15] * a[3]];
    const c = m(P, m(V, [v[0], v[1], v[2], 1])); if (c[3] <= 0.05) return null; return [c[0] / c[3], c[1] / c[3]];
  };
  const hd = HUD.draw;
  HUD.draw = function (g, fr, partial) {
    const r = hd.call(this, g, fr, partial);
    if (!Net.active || !g.world || g.hideHud) return r;
    const c = g.hctx; const k = GUI.vs; const GW = g.hud.width / k, GH = g.hud.height / k; const me = g.localPlayer || g.player; const R = g.renderer;
    c.save(); c.setTransform(k, 0, 0, k, 0, 0);
    for (const o of Net.others()) {
      if (o.dim !== me.dim || o.dead || o.spectator) continue;
      const x = lerp(o.px ?? o.x, o.x, partial), y = lerp(o.py ?? o.y, o.y, partial) + (o.sneaking ? 1.5 : 1.8) + 0.5, z = lerp(o.pz ?? o.z, o.z, partial);
      const d = Math.hypot(x - fr.cam.x, y - fr.cam.y, z - fr.cam.z); if (d > 64) continue;
      const a = project(R, [x - fr.cam.x, y - fr.cam.y, z - fr.cam.z]), b = project(R, [x - fr.cam.x, y + 0.225 - fr.cam.y, z - fr.cam.z]); if (!a || !b) continue;
      const sx = (a[0] * 0.5 + 0.5) * GW, sy = (0.5 - a[1] * 0.5) * GH; const s = Math.max(0.35, Math.min(3, Math.abs((b[1] - a[1]) * 0.5 * GH) / 9));
      if (sx < -50 || sx > GW + 50 || sy < -20 || sy > GH + 20) continue;
      c.save(); c.translate(sx, sy); c.scale(s, s); HUDX.font(c); const w = c.measureText(o.name).width;
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-w / 2 - 1, -9, w + 2, 9);
      c.textAlign = 'center'; c.fillStyle = o.sneaking ? 'rgba(255,255,255,0.35)' : '#ffffff'; c.fillText(o.name, 0, -8.5);
      c.restore();
    }
    // player list (Tab): names centred at the top
    if (g.keys && g.keys[KB.code('playerlist')] && !UI.screen) {
      const names = Net.isClient ? (NetClient.plist.length ? NetClient.plist : [Net.name].concat(Net.others().map(o => o.name))) : Net.allNames();
      HUDX.font(c); const w = Math.max(80, ...names.map(n => c.measureText(n).width)) + 6; const x0 = Math.floor(GW / 2 - w / 2), y0 = 10;
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x0 - 1, y0 - 1, w + 2, names.length * 9 + 1);
      names.forEach((n, i) => { c.fillStyle = 'rgba(255,255,255,0.13)'; c.fillRect(x0, y0 + i * 9, w, 8); HUDX.text(c, n, x0 + 1, y0 + i * 9, '#ffffff'); });
    }
    c.restore();
    return r;
  };
})();
// leaving a joined world from the death screen or anywhere else disconnects instead of saving
(function () { const q = Game.prototype.quitToTitle; Game.prototype.quitToTitle = function () { if (Net.isClient) return NetClient.leave(); return q.call(this); }; })();
