// ===== Multiplayer safety: lookup tables without a prototype, moderation commands, stale invites =====
// Names that arrive from another player ("constructor", "__proto__", "toString"...) must never find something in the
// game's own tables, so those tables get no prototype: a lookup of a name the game does not define gives undefined.
(function () {
  const tables = { ITEMS, EFFECTS, MOB_TYPES, ENCHANTS, BID, MODELS, LOOT_TABLES };
  if (typeof CONTAINER_SLOTS !== 'undefined') tables.CONTAINER_SLOTS = CONTAINER_SLOTS;
  if (typeof SMELT !== 'undefined') tables.SMELT = SMELT;
  for (const k in tables) { const t = tables[k]; if (t && typeof t === 'object' && Object.getPrototypeOf(t) === Object.prototype) Object.setPrototypeOf(t, null); }
})();
// /kick, /ban, /pardon, /banlist (the host only), and /list with the real players
(function () {
  const build = Commands.build;
  Commands.build = function () {
    build.call(this);
    Object.assign(this.defs, {
      kick: { usage: '/kick <player> [<reason>]', v: [[{ name: 'rest', type: 'greedy' }]] },
      ban: { usage: '/ban <player> [<reason>]', v: [[{ name: 'rest', type: 'greedy' }]] },
      pardon: { usage: '/pardon <player>', v: [[{ name: 'rest', type: 'greedy' }]] },
      banlist: { usage: '/banlist', v: [[]] },
    });
  };
  const hostOnly = () => { if (!Net.isHost) throw new CmdError('Only the host of a multiplayer world can use this command', 0); if (NetHost.cmdFrom) throw new CmdError('Only the host can use this command', 0); };
  const find = (name) => [...NetHost.clients.values()].find(c => c.ready && c.name && c.name.toLowerCase() === String(name).toLowerCase());
  const split = (a) => { const t = String(a.rest || '').trim(); const i = t.indexOf(' '); return i < 0 ? [t, ''] : [t.slice(0, i), t.slice(i + 1).trim().slice(0, 100)]; };
  Object.assign(Commands.exec, {
    kick(g, a) { hostOnly(); const [n, why] = split(a); const c = find(n); if (!c) throw new CmdError('No player was found', 0); NetHost.kick(c, 'Kicked by the host' + (why ? ': ' + why : '')); return 'Kicked ' + c.name + (why ? ': ' + why : ''); },
    ban(g, a) {
      hostOnly(); const [n, why] = split(a); if (!/^[A-Za-z0-9_]{1,16}$/.test(n)) throw new CmdError('Invalid player name', 0);
      const m = g.world.meta; m.bans = m.bans || []; const c = find(n); const key = c ? c.keyHash : (m.playerKeys && Object.prototype.hasOwnProperty.call(m.playerKeys, n) ? m.playerKeys[n] : null);
      if (m.bans.some(b => b.name.toLowerCase() === n.toLowerCase())) throw new CmdError('Nothing changed. The player is already banned', 0);
      m.bans.push({ name: c ? c.name : n, key: key || null, reason: why || '', t: Date.now() });
      if (c) NetHost.kick(c, 'You are banned from this server' + (why ? ': ' + why : ''));
      return 'Banned ' + (c ? c.name : n) + (why ? ': ' + why : '');
    },
    pardon(g, a) { hostOnly(); const [n] = split(a); const m = g.world.meta; const before = (m.bans || []).length; m.bans = (m.bans || []).filter(b => b.name.toLowerCase() !== n.toLowerCase()); if (m.bans.length === before) throw new CmdError('Nothing changed. The player isn\'t banned', 0); return 'Unbanned ' + n; },
    banlist(g) { hostOnly(); const b = g.world.meta.bans || []; if (!b.length) return 'There are no bans'; g.chat('There are ' + b.length + ' ban(s):', '#bbb'); for (const x of b) g.chat(x.name + (x.reason ? ': ' + x.reason : ''), '#bbb'); return null; },
  });
  const list = Commands.exec.list;
  Commands.exec.list = function (g) { if (!Net.active) return list.call(this, g); const names = Net.allNames(); return 'There are ' + names.length + ' of a max of ' + (Net.isHost ? (NetHost.lan.max || 8) + 1 : '?') + ' players online: ' + names.join(', '); };
  // the host's own commands: kick/ban are not cheats
  if (typeof NOCHEAT_CMDS !== 'undefined') for (const k of ['kick', 'ban', 'pardon', 'banlist']) NOCHEAT_CMDS.add(k);
})();
// invites that were never used are closed (codes copied by hand: 15 minutes)
setInterval(() => {
  if (typeof NetHost === 'undefined') return; const now = Date.now();
  for (const [id, inv] of NetHost.invites) if (now - inv.created > (inv.lobby ? 60000 : 900000)) { NetHost.invites.delete(id); try { inv.peer.close('cancelled'); } catch (e) { } }
}, 10000);
