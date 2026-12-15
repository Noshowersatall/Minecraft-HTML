// Build: join the sources, in the order src/load-order.txt gives, into one self-contained HTML file
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, 'src');

// ---- the load order ----
const sections = { shared: [], game: [] }; let cur = null;
fs.readFileSync(path.join(SRC, 'load-order.txt'), 'utf8').split('\n').forEach((raw, i) => {
  const line = raw.replace(/#.*/, '').trim(); if (!line) return;
  const m = /^\[(\w+)\]$/.exec(line); if (m) { cur = m[1]; if (!sections[cur]) throw new Error(`load-order.txt line ${i + 1}: unknown section [${cur}]`); return; }
  if (!cur) throw new Error(`load-order.txt line ${i + 1}: a file before any [section]`);
  sections[cur].push(line);
});
// every .js file under src/shared and src/game is listed exactly once, and nothing listed is missing
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.relative(SRC, path.join(d, e.name)).split(path.sep).join('/')] : []);
const onDisk = new Set([...walk(path.join(SRC, 'shared')), ...walk(path.join(SRC, 'game'))]);
const listed = [...sections.shared, ...sections.game]; const seen = new Set(); const problems = [];
for (const f of listed) { if (seen.has(f)) problems.push('listed twice: ' + f); seen.add(f); if (!onDisk.has(f)) problems.push('listed but not found: ' + f); }
for (const f of onDisk) if (!seen.has(f)) problems.push('not in load-order.txt: ' + f);
for (const f of sections.shared) if (!f.startsWith('shared/')) problems.push('[shared] lists a file outside src/shared: ' + f);
for (const f of sections.game) if (!f.startsWith('game/')) problems.push('[game] lists a file outside src/game: ' + f);
if (problems.length) { console.error('load-order.txt problems:\n  ' + problems.join('\n  ')); process.exit(1); }

const read = (files) => files.map(f => `// ---- ${f} ----\n` + fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
const shared = read(sections.shared);
const main = read(sections.game);
const css = fs.readFileSync(path.join(SRC, 'style.css'), 'utf8');
const esc = (s) => s.replace(/<\/script/gi, '<\\/script');
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Minecraft Java 1.21.11 — Browser Recreation</title>
<style>${css}</style>
</head><body>
<canvas id="gl"></canvas><canvas id="hud"></canvas>
<div id="ui"></div>
<div id="tooltip"></div>
<div id="cursorItem"><canvas width="32" height="32"></canvas><span class="cnt"></span></div>
<div id="loading"><div class="msg">Loading...</div><div class="bar"><i></i></div></div>
<div id="fatal"><div class="msg"></div></div>
<noscript>This game requires JavaScript.</noscript>
<script id="shared-src">${esc(shared)}</script>
<script>${esc(main)}</script>
</body></html>`;
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/minecraft.html'), html);
console.log('built dist/minecraft.html', (html.length / 1024).toFixed(0) + ' KB', `(${listed.length} files)`);
