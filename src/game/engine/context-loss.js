// ===== WebGL context loss: the browser can drop the GPU context (driver reset, sleep, GPU memory pressure).
// The canvas then shows nothing and every draw call fails, so the world is saved and the page reloads straight back into it.
(function () {
  const RESUME = 'blockcraft:resume';
  const init = Game.prototype.init;
  Game.prototype.init = async function () {
    const cv = this.canvas;
    cv.addEventListener('webglcontextlost', async (e) => {
      e.preventDefault(); if (this._glLost) return; this._glLost = true;
      console.warn('WebGL context lost');
      const id = this.world && this.world.meta && this.world.meta.id;
      try { UI.showLoading('Graphics were reset by the browser', 0); } catch (err) { }
      try { if (this.world) { this.running = false; await this.saveWorld('quit'); } } catch (err) { console.warn('save before reload failed', err); }
      try { sessionStorage.setItem(RESUME, JSON.stringify({ id: id || null, t: Date.now() })); } catch (err) { }
      location.reload();
    }, false);
    await init.call(this);
    let r = null; try { r = JSON.parse(sessionStorage.getItem(RESUME) || 'null'); sessionStorage.removeItem(RESUME); } catch (err) { }
    if (r && Date.now() - r.t < 60000) {
      UI._toastTitle = 'Graphics reset'; UI.toast('The browser reset the graphics context. Your world was saved and reopened.'); UI._toastTitle = null;
      if (r.id) { try { const meta = await this.storage.getWorld(r.id); if (meta) UI.playWorld(meta); } catch (err) { } }
    }
  };
})();
