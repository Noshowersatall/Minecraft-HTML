// ===== Intra-chunk light computation (worker side). Edge exchange with neighbours happens on the main thread. =====
// Light section byte: sky << 4 | block. A null light section means "all 0xF0" (full sky, no block light).
function computeChunkLight(sections, hasSky) {
  const N = WORLD_HEIGHT * 256;
  const L = new Uint8Array(N);
  const opac = new Uint8Array(N);
  let topY = WORLD_MIN_Y - 1;
  for (let s = SECTIONS - 1; s >= 0; s--) if (sections[s]) { topY = WORLD_MIN_Y + s * 16 + 15; break; }
  const QM = (1 << 18) - 1; const queue = new Int32Array(QM + 1);
  let qh = 0, qt = 0;
  // opacity + emission
  for (let s = 0; s < SECTIONS; s++) {
    const sec = sections[s]; if (!sec) continue;
    const base = s * 4096;
    for (let i = 0; i < 4096; i++) {
      const v = sec[i]; if (!v) continue;
      opac[base + i] = blockLightOpacity(v);
      const e = blockLightEmission(v);
      if (e) { L[base + i] = e; queue[(qt++) & QM] = base + i; }
    }
  }
  // block light BFS
  const bfs = (shift) => {
    while (qh < qt) {
      const i = queue[(qh++) & QM];
      const lv = (L[i] >> shift) & 15;
      if (lv <= 1) continue;
      const y = (i >> 8), z = (i >> 4) & 15, x = i & 15;
      for (let d = 0; d < 6; d++) {
        let j;
        if (d === 0) { if (z === 0) continue; j = i - 16; } else if (d === 1) { if (z === 15) continue; j = i + 16; }
        else if (d === 2) { if (x === 0) continue; j = i - 1; } else if (d === 3) { if (x === 15) continue; j = i + 1; }
        else if (d === 4) { if (y === 0) continue; j = i - 256; } else { if (y >= WORLD_HEIGHT - 1) continue; j = i + 256; }
        const op = opac[j]; if (op >= 15) continue;
        let nl;
        if (shift === 4 && d === 4 && lv === 15 && op === 0) nl = 15; else nl = lv - Math.max(1, op);
        if (nl <= 0) continue;
        const cur = (L[j] >> shift) & 15;
        if (cur < nl) { L[j] = (L[j] & (shift ? 0x0F : 0xF0)) | (nl << shift); queue[(qt++) & QM] = j; }
      }
    }
  };
  bfs(0);
  if (hasSky) {
    // direct skylight columns
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      let lv = 15;
      for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
        const i = (y << 8) | (z << 4) | x;
        if (y + WORLD_MIN_Y > topY) { L[i] |= 0xF0; continue; }
        const op = opac[i];
        if (op >= 15) lv = 0; else if (op > 0 || lv < 15) lv = Math.max(0, lv - Math.max(1, op));
        if (lv === 0) break;
        L[i] = (L[i] & 0x0F) | (lv << 4);
      }
    }
    // seeds: lit cells next to darker transparent cells
    qh = 0; qt = 0;
    const yMax = Math.min(WORLD_HEIGHT - 1, topY - WORLD_MIN_Y + 1);
    for (let y = 0; y <= yMax; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const i = (y << 8) | (z << 4) | x;
      const lv = L[i] >> 4; if (lv < 2) continue;
      let need = false;
      if (x > 0 && (L[i - 1] >> 4) < lv - 1 && opac[i - 1] < 15) need = true;
      else if (x < 15 && (L[i + 1] >> 4) < lv - 1 && opac[i + 1] < 15) need = true;
      else if (z > 0 && (L[i - 16] >> 4) < lv - 1 && opac[i - 16] < 15) need = true;
      else if (z < 15 && (L[i + 16] >> 4) < lv - 1 && opac[i + 16] < 15) need = true;
      else if (y > 0 && (L[i - 256] >> 4) < lv - 1 && opac[i - 256] < 15) need = true;
      if (need) queue[(qt++) & QM] = i;
    }
    bfs(4);
  }
  // split into sections
  const out = new Array(SECTIONS).fill(null);
  for (let s = 0; s < SECTIONS; s++) {
    const sub = L.subarray(s * 4096, s * 4096 + 4096);
    let allSky = hasSky;
    if (allSky) for (let i = 0; i < 4096; i++) if (sub[i] !== 0xF0) { allSky = false; break; }
    if (allSky) continue;
    out[s] = new Uint8Array(sub);
  }
  return out;
}
