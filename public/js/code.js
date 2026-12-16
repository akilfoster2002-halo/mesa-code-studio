/* =====================================================================
   MY PYTHON — .py files saved to the student's account (cs_pyfiles).
   #/<id> is a file of mine; #/s/<username>/<id> a student's (teacher, read only).
   Same API as My Notes, at /api/pyfiles; data = { topic:'name.py', code }.
   Run puts a person's imported files next to the one that runs, so `import` works.
   ===================================================================== */
(function(){
  const { h, $, $$ } = UI;
  const app = $('#app'), HOME = '/home/student';
  let me = null, mine = [], students = [], file = null, find = '';     // file: { id, owner, name, data, readonly }
  let dirty = false, timer = 0, sending = null;
  const status = h('span', { class:'saved', role:'status' });
  const say = (text, bad) => { status.textContent = text; status.classList.toggle('bad', !!bad); };
  async function api(path, opts={}){
    const r = await fetch('/api' + path, { credentials:'same-origin', ...opts, headers:opts.body ? { 'Content-Type':'application/json' } : {} });
    const j = (r.headers.get('content-type') || '').includes('json') ? await r.json() : null;
    if(!r.ok) throw Object.assign(new Error((j && j.error) || r.statusText), { status:r.status });
    return j;
  }

  /* ------------------------------------------------------------ names: letters, numbers and _, ending in .py */
  function tidy(name){
    const base = name.trim().replace(/\.py$/i, '').replace(/[^\p{L}\p{N}_]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'program';
    const taken = new Set(mine.filter(f => !file || f.id !== file.id).map(f => f.topic));
    let n = base + '.py'; for(let i = 2; taken.has(n); i++) n = base + '_' + i + '.py';
    return n;
  }

  /* ------------------------------------------------------------ saving: a second after typing stops */
  function changed(){
    dirty = true; say('Saving… / Guardando…'); clearTimeout(timer); timer = setTimeout(save, 1000);
    let m = mine.find(x => x.id === file.id);
    if(!m) mine.unshift(m = { id:file.id });
    const redraw = m.topic !== file.data.topic || !m.updated;
    m.topic = file.data.topic; m.updated = new Date().toISOString(); if(redraw) list();
    if(window.SUP && SUP.progress) SUP.progress();
  }
  async function save(){
    clearTimeout(timer);
    if(sending) await sending;                              // one at a time, so an older save never lands last
    if(!dirty || !file || file.readonly) return true;
    dirty = false;
    const n = file, body = JSON.stringify({ data:n.data });
    let ok = true;
    sending = api('/pyfiles/' + n.id, { method:'PUT', body }).then(() => { if(!dirty) say('Saved ✓ / Guardado ✓'); }, e => {
      ok = false; dirty = true;
      say(e.status === 401 ? '⚠ Not saved: log in again / Entra otra vez' : e.status === 413 ? '⚠ Not saved: too big / Muy grande' : '⚠ Not saved yet, trying again / Intentando otra vez', true);
      if(!(e.status >= 400 && e.status < 500)) timer = setTimeout(save, 4000);
    });
    await sending; sending = null;
    return ok;
  }
  addEventListener('beforeunload', e => { if(dirty || sending){ save(); e.preventDefault(); } });
  document.addEventListener('visibilitychange', () => { if(document.hidden && dirty) save(); });

  /* ------------------------------------------------------------ the editor: a see-through textarea over a colored copy */
  const FUNCS = new Set('print input float int str len round abs type range list dict set tuple bool sum min max sorted open enumerate zip'.split(' '));
  const KWS = new Set('if elif else while for in and or not is True False None def return import from as try except finally raise with class break continue pass global nonlocal lambda yield assert del'.split(' '));
  const color = src => src.replace(/(#[^\n]*)|("""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)|(\b\d+(?:\.\d+)?\b)|([\p{L}_][\p{L}\p{N}_]*)|([=+\-*/<>!%]+)|([\s\S])/gu,
    (m, c, str, num, word, op) => { const k = c ? 'c' : str ? 's' : num ? 'n' : op ? 'o' : word ? (FUNCS.has(word) ? 'f' : KWS.has(word) ? 'k' : '') : ''; return k ? '<span class="' + k + '">' + UI.esc(m) + '</span>' : UI.esc(m); }) + '\n';
  let ta = null, nums = null;
  function mark(line){ $$('i', nums).forEach((x, i) => x.classList.toggle('bad', i + 1 === line)); }
  function editor(){
    const pre = h('pre', { 'aria-hidden':'true' }); nums = h('div', { class:'nums', 'aria-hidden':'true' });
    ta = h('textarea', { spellcheck:'false', autocapitalize:'off', autocomplete:'off', maxlength:20000, 'aria-label':'Python code', placeholder:'# your code / tu código' });
    ta.value = file.data.code || ''; ta.readOnly = file.readonly;
    const scroll = () => { pre.scrollTop = nums.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; };
    const paint = () => { pre.innerHTML = color(ta.value); const n = ta.value.split('\n').length;
      if(nums.children.length !== n) nums.replaceChildren(...Array.from({ length:n }, (_, i) => h('i', {}, i + 1))); mark(0); scroll(); };
    ta.addEventListener('scroll', scroll);
    ta.addEventListener('input', () => { file.data.code = ta.value; paint(); changed(); });
    ta.addEventListener('keydown', e => {
      if(e.key === 'Enter' && (e.ctrlKey || e.metaKey)){ e.preventDefault(); run(); return; }
      if(ta.readOnly || e.ctrlKey || e.metaKey || e.altKey) return;
      const put = text => { e.preventDefault(); if(!document.execCommand('insertText', false, text)){ ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } };
      const a = ta.selectionStart, b = ta.selectionEnd, from = ta.value.lastIndexOf('\n', a - 1) + 1, before = ta.value.slice(from, a);
      if(e.key === 'Tab'){                                   // Tab indents, Shift+Tab goes back, on every chosen line
        if(a === b && !e.shiftKey) return put('    ');
        const old = ta.value.slice(from, b), text = old.replace(/^.*$/gm, l => e.shiftKey ? l.replace(/^ {1,4}/, '') : l ? '    ' + l : l);
        ta.setSelectionRange(from, b); put(text); if(a === b) ta.setSelectionRange(Math.max(from, a + text.length - old.length), Math.max(from, a + text.length - old.length)); else ta.setSelectionRange(from, from + text.length);
      } else if(e.key === 'Enter') put('\n' + /^ */.exec(before)[0] + (/:\s*(#.*)?$/.test(before) ? '    ' : ''));
      else if(e.key === 'Backspace' && a === b && before && /^ +$/.test(before)){ e.preventDefault(); ta.setSelectionRange(a - ((before.length - 1) % 4 + 1), a); document.execCommand('delete'); }
    });
    paint();
    return h('div', { class:'ed' }, nums, h('div', { class:'code' }, pre, ta));
  }

  /* ------------------------------------------------------------ running: input() stops the program, which runs again with the answers so far */
  let out = null, runB = null, stopB = null, runs = 0, kill = null;
  const write = (text, cls) => { if(text) out.append(h('span', { class:cls || null }, text)); out.scrollTop = out.scrollHeight; };
  async function around(src, files){                        // the person's other files that this one imports
    const all = file.owner === me.username ? mine : students.filter(f => f.owner === file.owner);
    for(const m of src.matchAll(/^\s*(?:from|import)\s+([\w, ]+)/gmu)) for(const w of m[1].split(/[ ,]+/)){
      const f = all.find(x => x.topic === w + '.py' && x.id !== file.id);
      if(!f || files[f.topic] != null) continue;
      const d = await api('/pyfiles/' + encodeURIComponent(file.owner) + '/' + f.id);
      files[f.topic] = (d.data.code || '') + '\n'; await around(files[f.topic], files);
    }
    return files;
  }
  async function run(){
    if(kill) kill();
    const name = file.data.topic, src = ta.value, mineRun = ++runs;
    out.replaceChildren(); mark(0); runB.hidden = true; stopB.hidden = false;
    const wait = h('span', { class:'tip' }, '⏳ Python is starting… / Python está empezando…\n'); if(!PY.ready) out.append(wait);
    const answers = [], seed = Math.floor(Math.random() * 1e9); let skip = 0, shown = 0, errs = '', over = false, box = null;
    const end = () => { if(over) return; over = true; wait.remove(); if(box) box.remove(); kill = null; PY.listen(null); runB.hidden = false; stopB.hidden = true; };
    kill = () => { PY.stop(); end(); write('\n■ Stopped / Parado\n', 'tip'); };
    let files; try { files = await around(src, { [name]:src + '\n' }); } catch(e){ if(!over){ end(); write('Could not load the files it imports. / No se pudieron cargar los archivos.\n', 'err'); } return; }
    if(over) return;
    const start = () => PY.send({ id:mineRun, home:HOME, cwd:HOME, files, path:name, args:[name], answers:[...answers], piped:false, seed, skip });
    PY.listen(m => {
      if(over) return;
      if(m.k === 'noload'){ end(); write('⚠ Python could not load. Check the internet. / Revisa el internet.\n', 'err'); return; }
      if(m.id !== mineRun) return;
      if(m.k === 'out'){ wait.remove(); write(m.t, m.err ? 'err' : ''); if(m.err) errs += m.t; shown += m.t.length;
        if(shown > 20000){ PY.stop(); end(); write('\nToo much to print. Does your loop end? / Demasiado texto. ¿Termina tu ciclo?\n', 'err'); } }
      else if(m.k === 'need'){ wait.remove(); skip = m.seen;
        box = h('input', { autocomplete:'off', spellcheck:'false', 'aria-label':'Type your answer / Escribe tu respuesta' }); out.append(box); box.focus(); out.scrollTop = out.scrollHeight;
        box.addEventListener('keydown', e => { if(e.key !== 'Enter' || !box) return; const a = box.value; box.remove(); box = null; write(a + '\n', 'ans'); answers.push(a); start(); }); }
      else if(m.k === 'end'){ end(); const last = [...errs.matchAll(/File "([^"]+)", line (\d+)/g)].filter(x => x[1].split('/').pop() === name).pop(); if(last) mark(+last[2]);
        write('\n' + (m.code ? '✖ Finished with an error / Terminó con un error' : '✔ Finished / Terminó'), 'tip'); }
    });
    start(); if(window.SUP && SUP.progress) SUP.progress();
  }

  /* ------------------------------------------------------------ screens */
  const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
  const newBtn = () => h('button', { class:'tbtn big', type:'button', onclick:() => { location.hash = '#/' + newId(); } }, '＋ New file ', h('em', {}, 'Archivo nuevo'));
  const when = d => new Date(d).toLocaleDateString(undefined, { month:'short', day:'numeric' });
  let size = 17; try { size = +localStorage.getItem('cs-code-size') || 17; } catch(e){}
  const grow = d => { size = Math.max(14, Math.min(30, size + d)); document.documentElement.style.setProperty('--cs', size + 'px'); try { localStorage.setItem('cs-code-size', size); } catch(e){} };
  function list(){
    const rows = $('.rows'); if(!rows) return;
    const item = (f, owner) => h('button', { class:'item' + (file && file.id === f.id && file.owner === (owner || me.username) ? ' on' : ''), type:'button', onclick:() => { location.hash = owner ? '#/s/' + owner + '/' + f.id : '#/' + f.id; } },
      '🐍 ' + (f.topic || 'program.py'), h('small', {}, (owner ? f.name + (f.period ? ' · P' + f.period : '') + ' · ' : '') + when(f.updated)));
    const q = find.toLowerCase(), st = students.filter(f => (f.name + ' ' + f.topic).toLowerCase().includes(q));
    rows.replaceChildren(...(mine.length ? mine.map(f => item(f)) : me.role === 'teacher' ? [] : [h('div', { class:'none' }, 'No files yet / Todavía no hay archivos')]),
      ...(me.role === 'teacher' ? [h('h2', {}, 'Student files (' + st.length + ')'), ...st.map(f => item(f, f.owner))] : []));
  }
  async function remove(){
    if(!confirm('Delete ' + file.data.topic + '?\n¿Borrar ' + file.data.topic + '?')) return;
    const f = file; clearTimeout(timer); dirty = false;
    if(sending) await sending;
    try { if(mine.some(x => x.id === f.id)) await api('/pyfiles/' + f.id, { method:'DELETE' }); }
    catch(e){ if(e.status !== 404){ say('⚠ Not deleted. Try again. / Inténtalo otra vez.', true); return; } }
    mine = mine.filter(x => x.id !== f.id); file = null; location.hash = '#/';
  }
  function draw(){
    const panes = [];
    if(!file) panes.push(h('div', { class:'empty', style:{ gridColumn:'span 2', alignSelf:'start' } }, h('div', {}, '🐍'), h('b', {}, 'Pick a file or start a new one'), h('br'), h('em', {}, 'Elige un archivo o empieza uno nuevo'), h('br'), newBtn()));
    else {
      const name = h('input', { class:'name', value:file.data.topic, maxlength:50, readonly:file.readonly, spellcheck:'false', 'aria-label':'File name / Nombre del archivo',
        onchange:() => { const n = tidy(name.value); name.value = n; if(n !== file.data.topic){ file.data.topic = n; changed(); } }, onkeydown:e => { if(e.key === 'Enter') ta.focus(); } });
      runB = h('button', { class:'tbtn run', type:'button', title:'Ctrl + Enter', onclick:run }, '▶ Run ', h('em', {}, 'Correr'));
      stopB = h('button', { class:'tbtn stop', type:'button', hidden:true, onclick:() => kill && kill() }, '■ Stop ', h('em', {}, 'Parar'));
      out = h('div', { class:'out', role:'log', 'aria-live':'polite' }, h('span', { class:'tip' }, 'Press ▶ Run / Presiona ▶ Correr'));
      panes.push(h('section', { class:'pane' }, h('div', { class:'head' }, file.readonly ? h('span', {}, file.name) : null, name, file.readonly ? null : h('button', { class:'icon', type:'button', title:'Delete this file / Borrar', 'aria-label':'Delete this file', onclick:remove }, '🗑')), editor()),
        h('section', { class:'pane' }, h('div', { class:'head' }, h('b', {}, 'Output ', h('em', {}, 'Resultado')), runB, stopB), out));
    }
    app.replaceChildren(h('div', { class:'bar', role:'toolbar', 'aria-label':'Tools' }, h('a', { class:'tbtn', href:'/' }, '← Classroom ', h('em', {}, 'Clase')), h('a', { class:'tbtn', href:'/notes' }, '📝 Notes ', h('em', {}, 'Notas')),
      h('button', { class:'tbtn', type:'button', 'aria-label':'Smaller text', onclick:() => grow(-2) }, 'A−'), h('button', { class:'tbtn', type:'button', 'aria-label':'Bigger text', onclick:() => grow(2) }, 'A+'), h('span', { class:'grow' }), status),
      h('main', { class:'wrap py' }, h('aside', { class:'list' }, h('h2', {}, 'My Python / Mi Python'), newBtn(),
        me.role === 'teacher' ? h('input', { class:'find', type:'search', placeholder:'Find a student or file', 'aria-label':'Find a student or file', value:find, oninput:e => { find = e.target.value; list(); } }) : null, h('div', { class:'rows' })), ...panes));
    list();
  }
  let turn = 0;
  async function route(){
    const my = ++turn;
    if(kill) kill();
    if(dirty && !(await save())){ if(!confirm('This file is not saved yet. Leave it?\nEste archivo no está guardado. ¿Salir?')){ if(my === turn) history.replaceState(null, '', '#/' + file.id); return; } dirty = false; clearTimeout(timer); }
    if(my !== turn) return;
    const m = location.hash.match(/^#\/(?:s\/([\w.-]+)\/)?([a-f0-9]{16,32})$/);
    say(''); let fresh = false;
    if(!m) file = null;
    else {
      const owner = m[1] || me.username, id = m[2]; fresh = owner === me.username && !mine.some(x => x.id === id);
      let d = { data:{} };
      if(!fresh) try { d = await api('/pyfiles/' + encodeURIComponent(owner) + '/' + id); } catch(e){ if(my !== turn) return; file = null; draw(); say('⚠ Could not open that file / No se pudo abrir', true); return; }
      if(my !== turn) return;
      file = { id, owner, name:d.name || '', data:{ code:'', ...d.data }, readonly:owner !== me.username };
      if(!file.data.topic) file.data.topic = tidy('program');
    }
    draw(); scrollTo(0, 0);
    if(file){ PY.open(); if(fresh){ const n = $('.name'); n.focus(); n.setSelectionRange(0, n.value.length - 3); } }
  }

  (async () => {
    grow(0);
    try { me = await api('/me'); } catch(e){
      app.replaceChildren(h('div', { class:'empty', style:{ margin:'60px auto', maxWidth:'500px' } }, h('div', {}, '🐍'), h('b', {}, 'Log in to the Classroom first'), h('br'), h('em', {}, 'Primero entra a la Clase'), h('br'), h('a', { class:'tbtn big', href:'/' }, 'Open the Classroom')));
      return;
    }
    try { const d = await api('/pyfiles'); mine = d.mine; students = d.students || []; }
    catch(e){ app.textContent = 'Could not load your files. Refresh to try again. / Actualiza la página.'; return; }
    SUP.init(me, 'code');
    addEventListener('hashchange', route); route();
  })();
})();
