// ===== Entities drawn with their vanilla textures when the pack provides them: experience orbs and arrows =====
const VEnt = {
  buf: null,
  B() { return this.buf || (this.buf = new MeshBuf(64, 256)); },
  // ExperienceOrbRenderer: camera-facing 0.3-block sprite, icon by value, colour cycling red/green, near full-bright
  xp(r, e, x, y, z, cam, partial, light) {
    if (!VP.xporb) return false;
    const v = e.value || 1; const icon = v >= 2477 ? 10 : v >= 1237 ? 9 : v >= 617 ? 8 : v >= 307 ? 7 : v >= 149 ? 6 : v >= 73 ? 5 : v >= 37 ? 4 : v >= 17 ? 3 : v >= 7 ? 2 : v >= 3 ? 1 : 0;
    const layer = TEX.index['entity/experience_orb@' + (icon % 4) + ',' + (icon >> 2)]; if (layer === undefined) return false;
    const f = ((e.age || 0) + partial) / 2; const cr = Math.round((Math.sin(f) + 1) * 0.5 * 255), cb = Math.round((Math.sin(f + 4.1887903) + 1) * 0.1 * 255);
    const b = this.B(); b.reset();
    const pts = [[-0.5, -0.25], [0.5, -0.25], [0.5, 0.75], [-0.5, 0.75]], uv = [[0, 1], [1, 1], [1, 0], [0, 0]];
    for (let i = 0; i < 4; i++) b.v(pts[i][0], pts[i][1], 0, uv[i][0], uv[i][1], layer, 240, 240, 3, 255, cr, 255, cb, 0);
    const m = M4.create(); M4.t(m, 0, 0.1, 0); M4.ry(m, -cam.yaw); M4.rx(m, cam.pitch); M4.s(m, 0.3, 0.3, 0.3);
    const L = [Math.max(light[0], 0), Math.min(1, light[1] + 7 / 15)];
    r.gl.disable(r.gl.CULL_FACE); r.drawDynamic(b, [x - cam.x, y - cam.y, z - cam.z], m, { light: L }); r.gl.enable(r.gl.CULL_FACE);
    return true;
  },
  // ArrowRenderer: a 5x5 back cross plus four 16x5 shaft planes rotated 90 degrees apart, texture arrow.png (32x32)
  arrow(r, e, x, y, z, cam, light) {
    if (!VP.arrow) return false;
    const layer = TEX.index['entity/projectiles/arrow@0,0']; if (layer === undefined) return false;
    const b = this.B(); b.reset(); const q = (p, uv) => { for (let i = 0; i < 4; i++) b.v(p[i][0], p[i][1], p[i][2], uv[i][0], uv[i][1], layer, 240, 240, 3, 255, 255, 255, 255, 0); };
    const s5 = 5 / 16, s10 = 10 / 16;
    q([[-7, -2, -2], [-7, -2, 2], [-7, 2, 2], [-7, 2, -2]], [[0, s5], [s5, s5], [s5, s10], [0, s10]]);
    for (let j = 0; j < 4; j++) {
      const a = (j + 1) * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a); const R = (X, Y) => [X, Y * c, Y * sn]; // Rx(90 * (j+1))
      q([R(-8, -2), R(8, -2), R(8, 2), R(-8, 2)], [[0, 0], [1, 0], [1, s5], [0, s5]]);
    }
    const m = M4.create(); M4.ry(m, e.yaw - Math.PI / 2); M4.rz(m, e.pitch);
    if (e.shake > 0) M4.rz(m, -Math.sin(e.shake * 3) * e.shake * Math.PI / 180);
    M4.rx(m, Math.PI / 4); M4.s(m, 0.05625, 0.05625, 0.05625); M4.t(m, -4, 0, 0);
    r.gl.disable(r.gl.CULL_FACE); r.drawDynamic(b, [x - cam.x, y - cam.y, z - cam.z], m, { light }); r.gl.enable(r.gl.CULL_FACE);
    return true;
  },
};
