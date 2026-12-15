// ===== Snapshot of this page's own source, taken before the UI touches the DOM (used by "Export standalone HTML") =====
// Only the head and the game source are kept: the export writes the embedded pack, sounds and music afresh, so the
// (large) embedded blocks are cut here instead of being held in memory for the whole session.
const SELF_HTML = (() => {
  const s = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
  const at = s.indexOf('<script id="shared-src">'); if (at < 0) return s;
  let head = s.slice(0, at);
  for (const tag of ['<script type="application/json" id="embedded-pack-index">', '<script type="application/json" id="embedded-sounds-index">', '<script type="application/json" id="embedded-music-index">']) { const c = head.indexOf(tag); if (c >= 0) head = head.slice(0, c); }
  // a fresh copy, so the full page text (which slices would keep alive) can be collected
  return new TextDecoder().decode(new TextEncoder().encode(head + s.slice(at)));
})();
