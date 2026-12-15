// ===== Boot =====
window.addEventListener('load', async () => {
  try {
    UI.init();
    const g = new Game();
    window.game = g; // exposed for debugging/tests
    await g.init();
    UI.open('title');
  } catch (e) {
    console.error(e);
    document.getElementById('fatal').style.display = 'flex';
    document.getElementById('fatal').querySelector('.msg').textContent = 'Could not start: ' + (e && e.message ? e.message : e) + '. This game needs a browser with WebGL 2 and IndexedDB (current Chrome, Edge, Firefox or Safari).';
  }
});
