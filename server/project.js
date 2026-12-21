/* =====================================================================
   PROJECT — an AI app is a small project: several files (index.html,
   style.css, game.js…). The AI writes each file it changes in its own
   code block whose first line names the file:

       ```css style.css
       body { … }
       ```

   A block holding only DELETE removes that file. A plain ```html block
   with no name is index.html (how the older one-file apps were written).
   ===================================================================== */
const MAX_FILES = 30, MAX_FILE = 200000, MAX_ALL = 600000;
const NAME = /^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,40}(\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,40}){0,2}$/;   // style.css, js/game.js
const okName = p => NAME.test(p) && !p.split('/').some(x => x === '.' || x === '..');

/* note data → { path: text }; old apps kept their one file in data.code */
function filesOf(d){
  d = d || {};
  if(d.files){ try { const f = JSON.parse(d.files); if(f && typeof f === 'object') return f; } catch(e){} }
  return d.code ? { 'index.html':d.code } : {};
}

/* the AI's answer → the files it wrote: { path: text | null (deleted) } */
const BLOCK = /```([^\n`]*)\n([\s\S]*?)```/g;
function changesFrom(text){
  const out = {};
  let m; BLOCK.lastIndex = 0;
  while((m = BLOCK.exec(text || ''))){
    const info = m[1].trim().split(/\s+/), lang = (info[0] || '').toLowerCase();
    let p = info.find((x, i) => i > 0 && okName(x)) || (okName(info[0]) && /\./.test(info[0]) ? info[0] : null);
    if(!p && lang === 'html') p = 'index.html';
    if(!p) continue;                         // a small example in an explanation, not a file
    out[p] = m[2].trim() === 'DELETE' ? null : m[2].replace(/\s+$/, '') + '\n';
  }
  return out;
}

/* old files + changes, kept inside the limits. Returns null if a limit is broken */
function merge(files, changes){
  const f = { ...files };
  for(const [p, t] of Object.entries(changes || {})){ if(!okName(p)) continue; if(t == null) delete f[p]; else f[p] = String(t); }
  return check(f) ? f : null;
}
function check(f){
  if(!f || typeof f !== 'object' || Array.isArray(f)) return false;
  const ks = Object.keys(f);
  if(ks.length > MAX_FILES || !ks.every(okName) || !ks.every(k => typeof f[k] === 'string' && f[k].length <= MAX_FILE)) return false;
  return ks.reduce((n, k) => n + f[k].length, 0) <= MAX_ALL;
}

/* what the AI is told about the project as it is now */
function context(files){
  const ks = Object.keys(files || {}).sort((a, b) => (a !== 'index.html') - (b !== 'index.html') || a.localeCompare(b));
  if(!ks.length) return '';
  return 'The project right now (' + ks.length + ' file' + (ks.length > 1 ? 's' : '') + '):\n\n' +
    ks.map(k => '```' + (k.split('.').pop() || '') + ' ' + k + '\n' + files[k].replace(/\s+$/, '') + '\n```').join('\n\n') + '\n\n';
}

const RULES = `The student's app is a small project of files that runs in the browser. index.html is the page that opens; it can load the project's other files with normal relative links, like <link rel="stylesheet" href="style.css"> and <script src="game.js"></script>.
- For a new app, start with index.html, and split it into files when that makes it clearer (for example index.html, style.css, script.js). Keep a small app in one or two files.
- Write each file you create or change in its own code block. The first line of the block is the language and then the file name, like \`\`\`css style.css or \`\`\`javascript js/game.js. Always write the WHOLE file, never a part of it.
- Send only the files you changed; the others stay as they are. To delete a file, send a block with that name holding only the word DELETE.
- File names use letters, numbers, - _ and ., at most two folders deep. No other outside files, except well-known CDNs if truly needed.
- The student can also edit the files by hand, so always work from the files as they are now.`;

module.exports = { filesOf, changesFrom, merge, check, context, okName, RULES, MAX_FILES, MAX_FILE, MAX_ALL };
