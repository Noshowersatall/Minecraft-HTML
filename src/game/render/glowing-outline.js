// ===== The Glowing effect's outline =====
// A mob with Glowing (spectral arrows) is drawn with a white outline, and faintly through walls. This wraps renderMob,
// records its drawModel calls, draws a faint flat silhouette where something stands in front (depth GREATER), then a
// slightly grown white copy and the mob again on top of it, which leaves a white rim. The entity shader takes
// u_hurt < -0.5 as its flat-colour mode (game/engine/renderer.js).
(function () {
  const mul = (A, B) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += A[k * 4 + r] * B[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  function silhouette(r, geom, tex, model, offset, fr, color, cull) {
    const gl = r.gl, P = r.entProg; gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.u.u_proj, false, r.proj); gl.uniformMatrix4fv(P.u.u_view, false, r.view); gl.uniformMatrix4fv(P.u.u_model, false, model);
    gl.uniform3f(P.u.u_offset, offset[0], offset[1], offset[2]); gl.uniform2f(P.u.u_light, 1, 1); gl.uniform1f(P.u.u_skyDarken, 0); gl.uniform3fv(P.u.u_fogColor, fr.fogColor); gl.uniform2f(P.u.u_fog, 1e5, 1e6);
    gl.uniform1f(P.u.u_gamma, 0); gl.uniform1f(P.u.u_ambient, 1); gl.uniform4fv(P.u.u_tint, color); gl.uniform1f(P.u.u_hurt, -1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(P.u.u_tex, 0);
    gl.bindVertexArray(r.entVao); gl.bindBuffer(gl.ARRAY_BUFFER, r.entBuf); gl.bufferData(gl.ARRAY_BUFFER, geom, gl.STREAM_DRAW);
    if (cull) { gl.enable(gl.CULL_FACE); gl.cullFace(cull); } else gl.disable(gl.CULL_FACE);
    gl.drawElements(gl.TRIANGLES, geom.length / 8 / 4 * 6, gl.UNSIGNED_INT, 0);
    gl.cullFace(gl.BACK); gl.enable(gl.CULL_FACE);
  }
  const rm = Game.prototype.renderMob;
  Game.prototype.renderMob = function (e, x, y, z, fr, partial, light) {
    const glow = e && !e.dead && e.effects && e.effects.glowing && e.mobType !== 'player';
    if (!glow) return rm.apply(this, arguments);
    const r = this.renderer; const calls = []; const dm = r.drawModel;
    r.drawModel = function () { calls.push(Array.from(arguments)); return dm.apply(this, arguments); };
    let out; try { out = rm.apply(this, arguments); } finally { r.drawModel = dm; }
    try {
      const gl = r.gl; const blend = gl.isEnabled(gl.BLEND);
      const k = 1 + 0.12 / Math.max(e.h || 1, 0.5), c = (e.h || 1) / 2;
      const S = new Float32Array([k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, c * (1 - k), 0, 1]);
      gl.depthMask(false);
      // through walls: a faint white shape where something stands in front
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.GREATER);
      for (const a of calls) silhouette(r, a[0], a[1], a[2], a[3], fr, [1, 1, 1, 0.28], gl.BACK);
      // in view: a slightly grown white copy, then the mob again on top of it, leaves a white rim around it
      gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
      for (const a of calls) silhouette(r, a[0], a[1], mul(S, a[2]), a[3], fr, [1, 1, 1, 1], 0);
      for (const a of calls) dm.apply(r, a);
      gl.depthMask(true); if (blend) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
    } catch (er) { if (!this._glowErr) { this._glowErr = true; console.warn('glowing outline', er); } }
    return out;
  };

})();
