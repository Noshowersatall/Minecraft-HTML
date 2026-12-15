// ===== Minimal matrix math (column-major, WebGL convention) =====
const M4 = {
  create() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  identity(m) { m.fill(0); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  perspective(out, fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    out.fill(0); out[0] = f / aspect; out[5] = f; out[10] = (far + near) * nf; out[11] = -1; out[14] = 2 * far * near * nf; return out;
  },
  ortho(out, l, r, b, t, n, f) {
    out.fill(0); out[0] = 2 / (r - l); out[5] = 2 / (t - b); out[10] = -2 / (f - n); out[12] = -(r + l) / (r - l); out[13] = -(t + b) / (t - b); out[14] = -(f + n) / (f - n); out[15] = 1; return out;
  },
  mul(out, a, b) {
    const r = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s; }
    out.set(r); return out;
  },
  rotX(out, a) { const c = Math.cos(a), s = Math.sin(a); M4.identity(out); out[5] = c; out[6] = s; out[9] = -s; out[10] = c; return out; },
  rotY(out, a) { const c = Math.cos(a), s = Math.sin(a); M4.identity(out); out[0] = c; out[2] = -s; out[8] = s; out[10] = c; return out; },
  rotZ(out, a) { const c = Math.cos(a), s = Math.sin(a); M4.identity(out); out[0] = c; out[1] = s; out[4] = -s; out[5] = c; return out; },
  translate(out, x, y, z) { M4.identity(out); out[12] = x; out[13] = y; out[14] = z; return out; },
  scale(out, x, y, z) { M4.identity(out); out[0] = x; out[5] = y; out[10] = z; return out; },
  // chainable helpers that multiply in place: m = m * X
  rx(m, a) { return M4.mul(m, m, M4.rotX(_tm, a)); }, ry(m, a) { return M4.mul(m, m, M4.rotY(_tm, a)); }, rz(m, a) { return M4.mul(m, m, M4.rotZ(_tm, a)); },
  t(m, x, y, z) { return M4.mul(m, m, M4.translate(_tm, x, y, z)); }, s(m, x, y, z) { return M4.mul(m, m, M4.scale(_tm, x, y, z)); },
  frustumPlanes(m) {
    // m = proj*view; returns 6 normalized planes [a,b,c,d]
    const p = [];
    const row = (i) => [m[i], m[4 + i], m[8 + i], m[12 + i]];
    const r0 = row(0), r1 = row(1), r2 = row(2), r3 = row(3);
    const add = (a, b, s) => { const q = [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2], a[3] + s * b[3]]; const l = Math.hypot(q[0], q[1], q[2]); return q.map(v => v / l); };
    p.push(add(r3, r0, 1), add(r3, r0, -1), add(r3, r1, 1), add(r3, r1, -1), add(r3, r2, 1), add(r3, r2, -1));
    return p;
  },
};
const _tm = new Float32Array(16);
function aabbInFrustum(planes, x0, y0, z0, x1, y1, z1) {
  for (let i = 0; i < 6; i++) {
    const p = planes[i];
    const x = p[0] > 0 ? x1 : x0, y = p[1] > 0 ? y1 : y0, z = p[2] > 0 ? z1 : z0;
    if (p[0] * x + p[1] * y + p[2] * z + p[3] < 0) return false;
  }
  return true;
}
