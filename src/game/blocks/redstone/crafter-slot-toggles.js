// ===== The crafter's slot toggles =====
// CrafterBlock: an empty slot can be clicked to disable it; disabled slots take no items (hoppers and shift-clicks skip
// them), count as filled for comparators, and show crossed out.
(function () {
  const isCrafterScreen = () => UI.screen === 'dispenser' && UI.data && UI.data.be && UI.data.be.type === 'crafter';
  const sc = UI.slotClick;
  UI.slotClick = function (ref, e) {
    if (isCrafterScreen() && ref && ref.c === 'be' && e.button !== 1) {
      const be = UI.data.be; const p = this.game().player; const dis = be.disabled || (be.disabled = new Array(9).fill(false));
      if (dis[ref.i]) { if (!p.cursor && e.button === 0 && !e.shiftKey) { dis[ref.i] = false; this.game().sound.play('click', null, 0.4, 0.75); } this.refresh(); return; }
      if (!p.cursor && !be.items[ref.i] && e.button === 0 && !e.shiftKey) { dis[ref.i] = true; this.game().sound.play('click', null, 0.4, 1); this.refresh(); return; }
    }
    return sc.call(this, ref, e);
  };
  // shift-clicking into the crafter and hoppers skip disabled slots
  const is = insertSlots;
  insertSlots = function (be, dir, id) { const s = is(be, dir, id); return be.type === 'crafter' && be.disabled ? s.filter(i => !be.disabled[i]) : s; };
  const ac = UI.accepts; UI.accepts = function (r, st) { if (isCrafterScreen() && r && r.c === 'be' && UI.data.be.disabled && UI.data.be.disabled[r.i]) return false; return ac.apply(this, arguments); };
  // CrafterBlock.getAnalogOutputSignal: filled or disabled slots, 0-9
  const cs = containerSignal;
  containerSignal = function (be) { if (be && be.type === 'crafter') { let n = 0; for (let i = 0; i < 9; i++) if (be.items[i] || (be.disabled && be.disabled[i])) n++; return n; } return cs(be); };
  // drawing: a disabled slot gets the crossed-out look
  const rf = UI.refresh;
  UI.refresh = function () {
    const r = rf.apply(this, arguments);
    if (isCrafterScreen()) for (const el of this.slotEls || []) { const ref = el._ref; if (!ref || ref.c !== 'be') continue; const off = !!(UI.data.be.disabled && UI.data.be.disabled[ref.i]); el.classList.toggle('crafter-off', off); }
    return r;
  };
  const st = document.createElement('style'); st.textContent = '.slot.crafter-off{background-image:linear-gradient(45deg,transparent 44%,rgba(170,40,40,.85) 44%,rgba(170,40,40,.85) 56%,transparent 56%),linear-gradient(-45deg,transparent 44%,rgba(170,40,40,.85) 44%,rgba(170,40,40,.85) 56%,transparent 56%) !important;background-color:rgba(60,20,20,.55) !important}'; document.head.appendChild(st);
})();
