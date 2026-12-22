/* =====================================================================
   TERMINAL PAGE (/terminal): the screen, the editor, Python, the missions
   and the map around the pretend computer in shell.js. See terminal.html.
   The same page is Password Hunt (/hunt): levels from hunt-levels.js,
   Escape the House (/house): rooms from house-rooms.js,
   Command Line Class (/cmdline): lessons from cmd-lessons.js,
   Command Line Lab (/commands): the same kind of lessons, from cmd-lab.js,
   and Command Line Quiz (/cmdquiz): questions from cmd-quiz.js.
   ===================================================================== */
(function(){
const $ = id => document.getElementById(id), HUNTING = /^\/hunt\b/.test(location.pathname), ESCAPING = /^\/house\b/.test(location.pathname), LAB2 = /^\/commands2\b/.test(location.pathname), LAB = LAB2 || /^\/commands\b/.test(location.pathname), LABSET = LAB2 ? CMDLAB2 : CMDLAB, EXAM = /^\/cmdquiz\b/.test(location.pathname), CLASS = LAB || /^\/cmdline\b/.test(location.pathname), LESSONSET = LAB ? LABSET : CMDCLASS, KEY = EXAM ? 'cmdquiz' : LAB2 ? 'commands2' : LAB ? 'commands' : CLASS ? 'cmdline' : HUNTING ? 'hunt' : ESCAPING ? 'house' : 'terminal';
const { MISSIONS } = SHELLMISSIONS, { LEVELS } = HUNT;
function h(tag, attrs, ...kids){
  const el = document.createElement(tag);
  for(const [k, v] of Object.entries(attrs || {})){
    if(v == null || v === false) continue;
    if(k.startsWith('on')) el[k] = v; else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(2).filter(k => k != null && k !== false));
  return el;
}

/* ------------------------------------------------------------ the terminal window */
function terminal(me, st, changed, ran){
  const out = h('div', { class:'out', role:'log', 'aria-live':'polite' }), label = h('label', { for:'cmdline' });
  const inp = h('input', { id:'cmdline', autocomplete:'off', autocapitalize:'off', autocorrect:'off', spellcheck:'false', 'aria-label':'Type a command' });
  const line = h('form', { class:'line', onsubmit:e => e.preventDefault() }, label, inp), scroll = h('div', { class:'scroll' }, out, line);
  let size = Number(localStorage.termSize) || 17;
  const grow = d => { size = Math.max(14, Math.min(30, size + d)); localStorage.termSize = size; document.documentElement.style.setProperty('--fs', size + 'px'); }; grow(0);
  const stopBtn = h('button', { type:'button', hidden:true, title:'Ctrl + C', onclick:() => interrupt() }, '■ Stop · Parar');
  const bar = h('div', { class:'bar' }, h('span', { class:'grow' }, me.name || me.username), stopBtn,
    h('button', { type:'button', 'aria-label':'Smaller text', onclick:() => grow(-2) }, 'A−'), h('button', { type:'button', 'aria-label':'Bigger text', onclick:() => grow(2) }, 'A+'));
  const box = h('section', { class:'tm', 'aria-label':'Terminal' }, bar, scroll);

  let busy = false, answer = null, at = null, draft = '', kill = null;
  function write(t, cls){
    if(!t || (st.quiet && cls === 'tip')) return;      // quiet: no tips (a quiz)
    const l = out.lastChild; if(l && l.className === (cls || '') && l.textContent.length < 4000) l.append(t); else out.append(h('span', { class:cls || '' }, t));
    while(out.childNodes.length > 1500) out.firstChild.remove();
    scroll.scrollTop = scroll.scrollHeight;
  }
  // a half line (a question with no Enter) goes in front of the typing box
  const tail = () => { const t = out.textContent; return t.slice(t.lastIndexOf('\n') + 1); };
  const freshLine = () => { if(tail()) write('\n'); };
  const sh = new Shell({ user:me.username, files:st.fs, cwd:st.cwd, extra:st.extra, only:st.only, host:{ write, clear:() => out.replaceChildren(), nano, python } });
  const promptBits = () => { const [u, c, p, d] = sh.prompt; return [h('span', { class:'u' }, u), c, h('span', { class:'p' }, p), d]; };
  function ready(){ busy = false; stopBtn.hidden = true; line.hidden = false; line.classList.remove('ask'); label.replaceChildren(...promptBits()); inp.value = ''; scroll.scrollTop = scroll.scrollHeight; }

  async function enter(){
    const v = inp.value; inp.value = ''; at = null;
    if(answer){ const a = answer; answer = null; line.hidden = true; showAsked(); write(v + '\n', 'ans'); return a(v); }
    if(busy) return;
    out.append(h('span', { class:'pr' }, ...promptBits(), v + '\n')); busy = true; line.hidden = true;
    const r = await sh.run(v);
    freshLine(); changed(sh); ran(r, sh); ready(); inp.focus({ preventScroll:true });
  }
  function interrupt(){
    if(kill){ sh.stopped = true; kill(); }
    else if(!busy){ out.append(h('span', { class:'pr' }, ...promptBits(), inp.value + '^C\n')); inp.value = ''; at = null; }
  }
  inp.addEventListener('keydown', e => {
    if(e.isComposing) return;
    const k = e.key, low = k.toLowerCase(), hist = sh.history;
    if(k === 'Enter'){ e.preventDefault(); enter(); }
    else if(e.ctrlKey && low === 'c' && inp.selectionStart === inp.selectionEnd && !String(getSelection())){ e.preventDefault(); interrupt(); }
    else if(e.ctrlKey && low === 'l'){ e.preventDefault(); if(!answer) out.replaceChildren(); }
    else if(e.ctrlKey && low === 'u'){ e.preventDefault(); inp.value = inp.value.slice(inp.selectionStart); inp.setSelectionRange(0, 0); }
    else if(answer) return;
    else if(k === 'ArrowUp' || k === 'ArrowDown'){
      e.preventDefault(); if(at == null){ if(k === 'ArrowDown') return; at = hist.length; draft = inp.value; }
      at = Math.max(0, Math.min(hist.length, at + (k === 'ArrowUp' ? -1 : 1))); inp.value = at === hist.length ? draft : hist[at]; inp.setSelectionRange(9999, 9999);
    }
    else if(k === 'Tab' && !e.shiftKey && inp.value.trim()){          // with nothing typed, Tab moves on as on any page
      e.preventDefault(); const c = sh.complete(inp.value.slice(0, inp.selectionStart)), rest = inp.value.slice(inp.selectionStart);
      if(c.options.length && c.text === inp.value.slice(0, inp.selectionStart)){ out.append(h('span', { class:'pr' }, ...promptBits(), inp.value + '\n')); write(c.options.join('   ') + '\n', 'tip'); }
      inp.value = c.text + rest; inp.setSelectionRange(c.text.length, c.text.length);
    }
  });
  document.addEventListener('keydown', e => { if(e.ctrlKey && e.key.toLowerCase() === 'c' && kill && document.activeElement !== inp && !String(getSelection())){ e.preventDefault(); interrupt(); } });
  scroll.addEventListener('click', () => { if(!String(getSelection()) && !line.hidden) inp.focus({ preventScroll:true }); });

  /* nano: write in a file. ^O and Enter save (^S too), ^X leaves (and asks, if something is not saved) */
  function nano(path){
    return new Promise(done => {
      const n = sh.node(path); let saved = n ? n.f : null;
      const ta = h('textarea', { spellcheck:'false', autocapitalize:'off', autocomplete:'off', 'aria-label':'File text' }), msg = h('span', { role:'status' }), foot = h('div', { class:'nf' });
      ta.value = saved || '';
      const dirty = () => ta.value !== (saved || '');
      const save = () => { try { sh.save(path, ta.value.replace(/([^\n])$/, '$1\n')); } catch(e){ msg.textContent = '⚠️ ' + e.message; return false; }
        if(ta.value && !ta.value.endsWith('\n')){ const a = ta.selectionStart; ta.value += '\n'; ta.setSelectionRange(a, a); }
        saved = ta.value; msg.textContent = '✓ Saved · Guardado'; changed(sh); return true; };
      const close = () => { ed.remove(); scroll.hidden = false; done(); };
      const buttons = () => { foot.replaceChildren(h('button', { class:'btn go', type:'button', onclick:() => { save(); ta.focus(); } }, (LAB || EXAM ? 'Ctrl+O' : 'Ctrl+S') + '  💾 Save · Guardar'), h('button', { class:'btn', type:'button', onclick:exit }, 'Ctrl+X  Exit · Salir'), msg); };
      function exit(){
        if(!dirty()) return close();
        const yes = h('button', { class:'btn go', type:'button', onclick:() => { if(save()) close(); else { buttons(); ta.focus(); } } }, '💾 Yes · Sí');
        foot.replaceChildren(h('span', {}, 'Save your changes? · ¿Guardar los cambios?'), yes, h('button', { class:'btn', type:'button', onclick:close }, 'No'), h('button', { class:'btn', type:'button', onclick:() => { buttons(); ta.focus(); } }, 'Keep writing · Seguir')); yes.focus();
      }
      // like the real nano: Ctrl+O asks for the name, Enter says yes
      function writeOut(){
        const yes = h('button', { class:'btn go', type:'button', onclick:() => { const ok = save(); const t = msg.textContent; buttons(); msg.textContent = t; ta.focus(); return ok; } }, 'Enter ✓');
        foot.replaceChildren(h('span', {}, 'File · Archivo: ' + path.split('/').pop()), yes); yes.focus();
      }
      const ed = h('div', { class:'nano' }, h('div', { class:'nh' }, h('span', {}, 'nano'), h('span', {}, sh.short(path))), ta, foot);
      ed.addEventListener('keydown', e => {
        const k = e.key.toLowerCase();
        if((e.ctrlKey || e.metaKey) && k === 's'){ e.preventDefault(); save(); }
        else if(e.ctrlKey && k === 'o'){ e.preventDefault(); writeOut(); }
        else if(e.ctrlKey && k === 'x' && (e.target !== ta || ta.selectionStart === ta.selectionEnd)){ e.preventDefault(); exit(); }
        else if(e.target !== ta || e.isComposing) return;
        else if(k === 'escape') foot.querySelector('button').focus();          // Tab types spaces, so Esc is the way out for the keyboard
        else if(k === 'tab' && !e.shiftKey){ e.preventDefault(); ta.setRangeText('    ', ta.selectionStart, ta.selectionEnd, 'end'); msg.textContent = ''; }
        else if(k === 'enter' && /\.py$/.test(path)){ e.preventDefault(); const cur = ta.value.slice(0, ta.selectionStart).split('\n').pop();
          ta.setRangeText('\n' + cur.match(/^ */)[0] + (/:\s*$/.test(cur) ? '    ' : ''), ta.selectionStart, ta.selectionEnd, 'end'); msg.textContent = ''; ta.blur(); ta.focus(); }
      });
      ta.addEventListener('input', () => { msg.textContent = ''; });
      buttons(); scroll.hidden = true; box.append(ed); ta.focus(); ta.setSelectionRange(0, 0);
      if(/\.py$/.test(path)) PY.open();
    });
  }

  /* python file.py */
  let runs = 0;
  function python(job){
    return new Promise(done => {
      const answers = job.stdin != null ? job.stdin.replace(/\n$/, '').split('\n').filter((x, i, a) => a.length > 1 || x) : [], seed = Math.floor(Math.random() * 1e9);
      let skip = 0, shown = 0, over = false, id = 0;
      const wait = PY.ready ? null : h('span', { class:'tip' }, '⏳ Python is starting… · Python está empezando…\n'); if(wait){ out.append(wait); scroll.scrollTop = scroll.scrollHeight; }
      const end = code => { if(over) return; over = true; if(wait) wait.remove(); PY.listen(null); kill = null; answer = null; stopBtn.hidden = true; line.hidden = true; done(code); };
      kill = () => { PY.stop(); if(wait) wait.remove(); if(answer){ showAsked(); write(inp.value, 'ans'); } write('^C\n'); end(130); };
      stopBtn.hidden = false;
      const start = () => PY.send({ id:id = ++runs, home:sh.home, cwd:sh.cwd, files:sh.flat(), path:job.path, args:job.args, answers:[...answers], piped:job.stdin != null, seed, skip });
      PY.listen(m => {
        if(over || (m.id && m.id !== id)) return;          // from a run that was stopped
        if(m.k === 'ready'){ if(wait) wait.remove(); }
        else if(m.k === 'noload'){ write('python: could not load. Check the internet. · No cargó. Revisa el internet.\n', 'err'); end(1); }
        else if(m.k === 'out'){ shown += m.t.length; if(m.err) write(m.t, 'err'); else job.write(m.t);
          if(shown > 100000){ PY.stop(); write('\nToo much to print. Stopped. Does your loop end? · Demasiado texto. ¿Termina tu ciclo?\n', 'err'); end(1); } }
        else if(m.k === 'need'){
          skip = m.seen; line.hidden = false; line.classList.add('ask'); label.replaceChildren(); inp.value = ''; askInline(); inp.focus({ preventScroll:true });
          answer = v => { answers.push(v); start(); };
        }
        else if(m.k === 'end'){ if(m.files) try { sh.sync(JSON.parse(m.files)); } catch(e){ sh.fail(e); } end(m.code); }
      });
      start();
    });
  }
  // the question Python printed sits on the same line as the answer
  let asked = '';
  function askInline(){ asked = tail(); if(asked){ cut(asked.length); label.textContent = asked; } scroll.scrollTop = scroll.scrollHeight; }
  function showAsked(){ write(asked); asked = ''; }
  function cut(n){ while(n > 0 && out.lastChild){ const l = out.lastChild, t = l.textContent; if(t.length <= n){ n -= t.length; l.remove(); } else { l.textContent = t.slice(0, -n); n = 0; } } }

  write('Type a command and press Enter. ', ''); write('Escribe un comando y presiona Enter.\n', 'tip');
  ready();
  return { box, sh, write, clear:() => out.replaceChildren(), focus:() => inp.focus({ preventScroll:true }), refresh:() => { if(!busy) ready(); }, get busy(){ return busy; } };
}

/* the folders as a list, with the one you are in marked (and 🎯 the one the task is in); hidden ones only once you are inside */
function mapRows(sh, target){
    const goal = target && sh.abs(target), mark = q => q === goal && q !== sh.cwd ? '  🎯' : '';
    const rows = [], go = (n, p, d) => [...n.d].filter(([k]) => k[0] !== '.' || (sh.cwd + '/').startsWith(p + '/' + k + '/')).sort((a, b) => Shell.isDir(b[1]) - Shell.isDir(a[1]) || a[0].localeCompare(b[0])).forEach(([k, v]) => {
      const q = p + '/' + k, here = q === sh.cwd; rows.push(h('li', { class:here ? 'here' : null, 'aria-current':here ? 'location' : null, style:'padding-left:' + (6 + d * 18) + 'px' }, (Shell.isDir(v) ? '📁 ' : '📄 ') + k + (here ? '  ◀ you · tú' : '') + mark(q))); if(Shell.isDir(v)) go(v, q, d + 1); });
    const top = sh.cwd === sh.home; rows.push(h('li', { class:top ? 'here' : null, 'aria-current':top ? 'location' : null }, '🏠 ~' + (top ? '  ◀ you · tú' : '') + mark(sh.home))); go(sh.homeNode, sh.home, 1);
    if(!(sh.cwd + '/').startsWith(sh.home + '/')) rows.push(h('li', { class:'here' }, '📁 ' + sh.cwd + '  ◀ you · tú'));
    return rows;
}
const commandList = (sh, only) => h('details', { class:'card more', open:LAB }, h('summary', {}, '📋 Commands · Comandos'), h('div', { class:'cmds' }, ...(only ? only.map(k => Array.isArray(k) ? k : sh.docs[k]) : Object.values(sh.docs)).map(d => h('div', {}, h('code', {}, d[3]), h('div', {}, d[1]), h('div', { class:'es' }, d[2])))));

/* ------------------------------------------------------------ the whole page: terminal + mission + map */
async function play(me){
  const main = $('main'), saved = h('span', { class:'es', role:'status' });
  const AS = AUTOSAVE.learn(me.username, { status:AUTOSAVE.show(saved) }); let closed = false;
  try { closed = (await AS.load()).closed.includes(KEY); } catch(e){ AUTOSAVE.loadFail(main); return; }
  let st = {}; try { st = JSON.parse(AS.data.code[KEY]) || {}; } catch(e){}
  const done = new Set((Array.isArray(st.done) ? st.done : []).filter(id => MISSIONS.some(m => m.id === id)));
  const firstOpen = () => { const i = MISSIONS.findIndex(m => !done.has(m.id)); return i < 0 ? MISSIONS.length : i; };
  let at = firstOpen(), last = AS.data.code[KEY] || '';
  const mis = h('section', { class:'card mis', 'aria-live':'polite' }), map = h('ul', { class:'map' });
  let T;
  const save = () => { if(closed) return; const t = JSON.stringify({ fs:T.sh.pack(), cwd:T.sh.cwd, done:[...done] }); if(t !== last){ last = t; AS.code(KEY, t); } };
  const changed = sh => { drawMap(sh); save(); };

  T = terminal(me, st, changed, (r, sh) => {
    if(window.SUP) SUP.progress();
    const m = MISSIONS[at]; if(!m || !r.cmds.length) return;
    if(m.ok(r, sh)){
      done.add(m.id); T.write('✓ ' + 'Mission done! · ¡Misión cumplida!\n', 'win');
      const next = MISSIONS.findIndex((x, i) => i > at && !done.has(x.id)); at = next < 0 ? firstOpen() : next; drawMission(); save(); drawMap(sh);
    }
  });
  function drawMap(sh){ map.replaceChildren(...mapRows(sh)); }
  function drawMission(){
    const m = MISSIONS[at], n = done.size, nav = [
      h('div', { class:'meter', role:'img', 'aria-label':n + ' of ' + MISSIONS.length + ' missions done' }, h('i', { style:'width:' + 100 * n / MISSIONS.length + '%' })),
      h('div', { class:'row' }, h('button', { class:'btn', type:'button', disabled:at <= 0, 'aria-label':'Mission before', onclick:() => { at--; drawMission(); T.focus(); } }, '◀'),
        h('span', { class:'es' }, n + ' / ' + MISSIONS.length), h('button', { class:'btn', type:'button', disabled:at >= MISSIONS.length - (n < MISSIONS.length ? 1 : 0), 'aria-label':'Next mission', onclick:() => { at++; drawMission(); T.focus(); } }, '▶'), h('span', { class:'grow' }), saved) ];
    if(closed) saved.textContent = '🔒 Closed: you can play, it does not save · Cerrado: no se guarda';
    if(!m){ mis.className = 'card mis did'; mis.replaceChildren(h('div', { class:'do' }, '🎉 All missions done!'), h('div', { class:'es' }, '¡Todas las misiones cumplidas!'), h('div', { class:'row' }, 'Now it is your computer. Make anything.'), h('div', { class:'es' }, 'Ahora es tu computadora. Crea lo que quieras.'), ...nav); return; }
    if(m.need){ try { m.need(T.sh); } catch(e){ console.error(e); } drawMap(T.sh); }
    mis.className = 'card mis' + (done.has(m.id) ? ' did' : '');
    const en = h('div', { class:'do' }, m.en), cmd = h('code', { class:'cmd' }, m.cmd), hint = h('div', { hidden:true });
    const tip = h('button', { class:'btn', type:'button', onclick:() => {        // the command, and how to get to the right folder first
      const away = m.at && T.sh.short(T.sh.cwd) !== m.at; hint.hidden = false; hint.replaceChildren(...(away ? [h('div', {}, h('code', { class:'cmd' }, 'cd ' + m.at))] : []), ...(m.show && away ? [] : [h('div', {}, h('code', { class:'cmd' }, m.cmd))]),
        ...(m.id === 'input' ? [h('div', {}, h('code', { class:'cmd' }, 'name = input("Your name? ")'))] : [])); T.focus(); } }, '💡 Hint · Pista');
    mis.replaceChildren(h('h2', {}, m.chapter.icon + ' ' + m.chapter.en + ' · ' + m.chapter.es, done.has(m.id) ? ' ✓' : null), SUP.gloss(en), h('div', { class:'es' }, m.es), SUP.sayBtns(m.en, m.es) || '',
      m.show ? h('div', {}, cmd) : '', h('div', { class:'row' }, tip), hint, ...nav);
  }
  const reset = h('button', { class:'btn', type:'button', onclick:() => {
    if(T.busy || !confirm('Start over with new files? Your missions stay done. · ¿Empezar con archivos nuevos? Tus misiones se quedan.')) return;
    T.sh.load(); drawMission(); changed(T.sh); T.refresh(); T.focus(); } }, '↻ New files · Archivos nuevos');
  main.append(T.box, h('div', { class:'side' }, mis, h('section', { class:'card more' }, h('h3', {}, '🗺 Map · Mapa'), map, h('div', { class:'row' }, reset)), commandList(T.sh)));
  drawMission(); drawMap(T.sh); T.focus();
}

/* ------------------------------------------------------------ Password Hunt: find the password, unlock the next level
   Saved as py.code.hunt = {"done":[level ids]}; the files are made again from the user name. */
async function hunt(me){
  const main = $('main'), saved = h('span', { class:'es', role:'status' });
  const AS = AUTOSAVE.learn(me.username, { status:AUTOSAVE.show(saved) }); let closed = false;
  try { closed = (await AS.load()).closed.includes(KEY); } catch(e){ AUTOSAVE.loadFail(main); return; }
  let st = {}; try { st = JSON.parse(AS.data.code[KEY]) || {}; } catch(e){}
  const done = new Set((Array.isArray(st.done) ? st.done : []).filter(id => LEVELS.some(l => l.id === id)));
  const open = () => { const i = LEVELS.findIndex(l => !done.has(l.id)); return i < 0 ? LEVELS.length : i; };
  let at = open(), now = null, hints = 0, won = false, T;
  const card = h('section', { class:'card mis', 'aria-live':'polite' }), map = h('ul', { class:'map' });
  const drawMap = sh => map.replaceChildren(...mapRows(sh));
  const make = () => { now = LEVELS[at] ? HUNT.level(me.username, at) : { pw:'', files:{ d:[['trophy.txt', { f:'You found every password!\n¡Encontraste todas las contraseñas!\n' }]] } }; hints = 0; return now.files; };
  const banner = () => T.write(LEVELS[at] ? '🔒 Level ' + (at + 1) + ' · Nivel ' + (at + 1) + '\n' : '🏆 You opened every lock! · ¡Abriste todos los candados!\n', 'win');
  const go = i => { if(T.busy) return; at = i; T.sh.load(make()); banner(); T.refresh(); drawMap(T.sh); draw(); T.focus(); };
  const unlock = { doc:['unlock password', 'open the next level', 'abre el siguiente nivel', 'unlock red-tiger-123'], run(args, io){
    if(!args.length){ io.write('unlock: type the password too\n', 'err'); io.write('💡 Example: unlock red-tiger-123 · Ejemplo: unlock red-tiger-123\n', 'tip'); return 1; }
    if(!now.pw || args.join(' ').trim().toLowerCase() !== now.pw){ io.write('🔒 Wrong password. Keep looking! · Contraseña incorrecta. ¡Sigue buscando!\n', 'err'); return 1; }
    io.write('🔓 Unlocked! · ¡Abierto!\n', 'win'); won = true; return 0; } };
  T = terminal(me, { fs:make(), extra:{ unlock } }, drawMap, () => {
    SUP.progress(); if(!won) return; won = false;
    done.add(LEVELS[at].id); if(!closed) AS.code(KEY, JSON.stringify({ done:[...done] }));
    at++; T.sh.load(make()); T.write('\n'); banner(); drawMap(T.sh); draw();
  });
  function draw(){
    const l = LEVELS[at], n = done.size, code = x => h('div', {}, h('code', { class:'cmd' }, x));
    if(closed) saved.textContent = '🔒 Closed: you can play, it does not save · Cerrado: no se guarda';
    const nav = [h('div', { class:'meter', role:'img', 'aria-label':n + ' of ' + LEVELS.length + ' levels done' }, h('i', { style:'width:' + 100 * n / LEVELS.length + '%' })),
      h('div', { class:'row' }, h('button', { class:'btn', type:'button', disabled:at <= 0, 'aria-label':'Level before', onclick:() => go(at - 1) }, '◀'), h('span', { class:'es' }, n + ' / ' + LEVELS.length),
        h('button', { class:'btn', type:'button', disabled:at >= open(), 'aria-label':'Next level', onclick:() => go(at + 1) }, '▶'), h('span', { class:'grow' }), saved)];
    card.className = 'card mis' + (!l || done.has(l.id) ? ' did' : '');
    if(!l) return card.replaceChildren(h('div', { class:'do' }, '🏆 You opened every lock!'), h('div', { class:'es' }, '¡Abriste todos los candados!'), ...nav);
    card.replaceChildren(h('h2', {}, l.icon + ' Level ' + (at + 1) + ' · Nivel ' + (at + 1), done.has(l.id) ? ' ✓' : null), SUP.gloss(h('div', { class:'do' }, l.en)), h('div', { class:'es' }, l.es), SUP.sayBtns(l.en, l.es) || '',
      h('div', { class:'es', style:'margin-top:10px' }, 'Found it? · ¿La encontraste?'), code('unlock PASSWORD'),
      hints > 0 ? h('div', { style:'margin-top:10px' }, h('div', {}, '💡 ' + l.idea[0]), h('div', { class:'es' }, l.idea[1])) : '', ...(hints > 1 ? l.cmds.map(code) : []),
      h('div', { class:'row' }, hints < 2 ? h('button', { class:'btn', type:'button', onclick:() => { hints++; draw(); T.focus(); } }, hints ? '💡 Show the commands · Ver los comandos' : '💡 Hint · Pista') : null), ...nav);
  }
  const reset = h('button', { class:'btn', type:'button', onclick:() => go(at) }, '↻ Restart level · Reiniciar nivel');
  main.append(T.box, h('div', { class:'side' }, card, h('section', { class:'card more' }, h('h3', {}, '🗺 Map · Mapa'), map, h('div', { class:'row' }, reset)), commandList(T.sh)));
  banner(); draw(); drawMap(T.sh); T.focus();
}

/* ------------------------------------------------------------ Escape the House: each room has a note; do what it says, the next room opens
   Saved as py.code.house = {"fs":files,"cwd":…,"done":[room ids],"steps":[step ids done in this room],"hints":{room:n}}. */
async function escape(me){
  const { ROOMS } = HOUSE, W = HOUSE.wordsFor(me.username), main = $('main'), saved = h('span', { class:'es', role:'status' });
  const AS = AUTOSAVE.learn(me.username, { status:AUTOSAVE.show(saved) }); let closed = false;
  try { closed = (await AS.load()).closed.includes(KEY); } catch(e){ AUTOSAVE.loadFail(main); return; }
  let st = {}; try { st = JSON.parse(AS.data.code[KEY]) || {}; } catch(e){}
  let done = ROOMS.filter(R => (Array.isArray(st.done) ? st.done : []).includes(R.id)).map(R => R.id), at = ROOMS.findIndex(R => !done.includes(R.id)); if(at < 0) at = ROOMS.length;
  let steps = new Set(Array.isArray(st.steps) ? st.steps : []), used = st.hints || {}, hint = 0, said = '', wasOut = false, last = AS.data.code[KEY] || '', T;
  const card = h('section', { class:'card mis', 'aria-live':'polite' }), map = h('ul', { class:'map' });
  const drawMap = sh => map.replaceChildren(...mapRows(sh)), room = () => ROOMS[at], top = () => Math.min(at, ROOMS.length - 1);
  const build = () => HOUSE.build(T.sh, at, W);
  const save = () => { if(closed) return; const t = JSON.stringify({ fs:T.sh.pack(), cwd:T.sh.cwd, done, steps:[...steps], hints:used }); if(t !== last){ last = t; AS.code(KEY, t); } };
  const tell = (en, es, cls) => { T.write(en + '\n', cls); T.write(es + '\n', 'tip'); };
  function opened(){
    const R = room(); done.push(R.id); at++; steps = new Set(); hint = 0; said = ''; build(); const next = room();
    if(!next) tell('🎉 The door opens. You escaped!', '🎉 La puerta se abre. ¡Escapaste!', 'win');
    else { if(at > 1) tell('✉️ You found a letter: letter.txt', '✉️ Encontraste una letra: letter.txt', 'win'); tell('🔓 A new room is open: ' + next.id, '🔓 Se abrió un cuarto nuevo: ' + next.id, 'win'); }
  }
  T = terminal(me, { fs:st.fs || HOUSE.START, cwd:st.cwd }, sh => { drawMap(sh); if(T) save(); }, (r, sh) => {
    SUP.progress(); if(!r.cmds.length) return;
    const back = build(); if(back.length) tell('The house put back ' + back.join(', ') + '.', 'La casa regresó ' + back.join(', ') + '.', 'err');
    const out = !(sh.cwd + '/').startsWith(sh.home + '/');
    if(out && !wasOut) tell('🌳 You went too far back and left the house! Type cd to go back in.', '🌳 ¡Saliste de la casa! Escribe cd para volver a entrar.', 'err');
    wasOut = out;
    const R = room();
    if(R){
      const was = steps.size; let oops = R.fix && !steps.has('do') ? R.fix(sh, W) : null;
      for(const s of R.steps) if(!steps.has(s.id) && s.ok(r, sh, W)) steps.add(s.id);
      if(steps.size > was){ hint = 0; said = ''; }
      if(steps.size === R.steps.length) opened();
      else if(steps.size > was) tell('✓ ' + R.steps.filter(s => steps.has(s.id)).length + ' / ' + R.steps.length, '', 'win');
      if(!oops && room() === R && !steps.has('do') && R.wrong){ const x = R.wrong(sh, W); if(x && x[0] !== said){ said = x[0]; oops = x; } }
      if(oops) tell('🤔 ' + oops[1], oops[2], 'err');
    }
    draw(); drawMap(sh); save();
  });
  function draw(){
    const R = room(), n = done.length, code = x => h('div', {}, h('code', { class:'cmd' }, x));
    if(closed) saved.textContent = '🔒 Closed: you can play, it does not save · Cerrado: no se guarda';
    const nav = [h('div', { class:'rooms', role:'img', 'aria-label':n + ' of ' + ROOMS.length + ' rooms done' }, ...ROOMS.map((x, i) => h('span', { class:i < at ? 'ok' : i === at ? 'on' : '' }, i <= at ? x.icon : '🔒'))), h('div', { class:'row' }, h('span', { class:'es' }, n + ' / ' + ROOMS.length), h('span', { class:'grow' }), saved)];
    card.className = 'card mis' + (R ? '' : ' did');
    if(!R) return card.replaceChildren(h('div', { class:'do' }, '🎉 You escaped the house!'), h('div', { class:'es' }, '¡Escapaste de la casa!'), h('div', { class:'row' }, 'Want more? Build your own room: a folder with a note.txt in it.'), h('div', { class:'es' }, '¿Quieres más? Crea tu propio cuarto: una carpeta con un note.txt.'), ...nav);
    const now = R.steps.find(s => !steps.has(s.id)), en = 'Room ' + (at + 1) + ': ' + R.t[0], list = now.cmds(T.sh, W);
    card.replaceChildren(h('h2', {}, en + ' · ' + R.t[1]), h('ol', { class:'steps' }, ...R.steps.map(s => h('li', { class:steps.has(s.id) ? 'ok' : s === now ? 'on' : null }, h('span', { 'aria-hidden':'true' }, steps.has(s.id) ? '✓' : s === now ? '▶' : '○'), h('div', {}, s === now ? SUP.gloss(h('span', {}, s.t[0])) : s.t[0], h('div', { class:'es' }, s.t[1]), s === now ? SUP.sayBtns(s.t[0], s.t[1]) || '' : '')))),
      ...(now.show ? list.map(code) : []),
      hint > 0 ? h('div', { style:'margin-top:10px' }, h('div', {}, '💡 ' + now.idea[0]), h('div', { class:'es' }, now.idea[1])) : '', ...(hint > 1 && !now.show ? list.map(code) : []),
      h('div', { class:'row' }, hint < (now.show ? 1 : 2) ? h('button', { class:'btn', type:'button', onclick:() => { hint++; used[R.id] = (used[R.id] || 0) + 1; save(); draw(); T.focus(); } }, hint ? '💡 Show the commands · Ver los comandos' : '💡 Hint · Pista') : null), ...nav);
  }
  const btn = (label, fn) => h('button', { class:'btn', type:'button', onclick:() => { if(T.busy) return; fn(); draw(); drawMap(T.sh); save(); T.refresh(); T.focus(); } }, label);
  const tools = h('div', { class:'row' }, btn('↻ Reset this room · Reiniciar cuarto', () => { if(!room()) return; HOUSE.reset(T.sh, at, W); steps = new Set(); hint = 0; said = ''; }),
    btn('⏮ Start over · Empezar de nuevo', () => { if(!confirm('Start the whole house over? · ¿Empezar toda la casa de nuevo?')) return; done = []; at = 0; steps = new Set(); used = {}; hint = 0; said = ''; T.sh.load(HOUSE.START); }),
    me.role === 'teacher' ? btn('⏭ Skip room (teacher)', () => { if(room()) opened(); }) : null);
  main.append(T.box, h('div', { class:'side' }, card, h('section', { class:'card more' }, h('h3', {}, '🗺 House map · Mapa de la casa'), map, tools), commandList(T.sh)));
  build(); T.write(at ? '🏚️ You are still in the house… · Sigues en la casa…\n' : '🏚️ You walk into an old house. SLAM! The door locks.\n', 'win'); if(!at) T.write('Entras a una casa vieja. ¡PUM! La puerta se cierra.\n', 'tip');
  draw(); drawMap(T.sh); T.focus();
}

/* ------------------------------------------------------------ Command Line Class: learn a little, do it, answer a question
   Saved as py.code.cmdline = {"fs":files,"cwd":…,"done":[step ids],"lessons":[lesson ids finished],"goals":[project goals],
   "tries":{question:wrong answers},"hints":{lesson:n}}. */
async function lessons(me){
  const { LESSONS:LS, STEPS, START, need } = LESSONSET, main = $('main'), saved = h('span', { class:'es', role:'status' }); main.className = 'cls';
  const AS = AUTOSAVE.learn(me.username, { status:AUTOSAVE.show(saved) }); let closed = false;
  try { closed = (await AS.load()).closed.includes(KEY); } catch(e){ AUTOSAVE.loadFail(main); return; }
  let st = {}; try { st = JSON.parse(AS.data.code[KEY]) || {}; } catch(e){}
  const only = (l, ids) => (Array.isArray(l) ? l : []).filter(x => ids.includes(x)), teacher = me.role === 'teacher';
  const done = new Set(only(st.done, STEPS.map(s => s.id))), goals = new Set(only(st.goals, (STEPS.at(-1).goals || []).map(g => g.id))), tries = st.tries || {}, hints = st.hints || {};
  const open = () => { const i = STEPS.findIndex(s => !done.has(s.id)); return i < 0 ? STEPS.length : i; }, first = i => STEPS.findIndex(s => s.lesson === i);
  const finished = i => STEPS.every(s => s.lesson !== i || done.has(s.id)), me_ = t => t.replaceAll('{user}', T.sh.user);
  let at = open(), hint = 0, runs = 0, wrong = new Set(), right = false, last = AS.data.code[KEY] || '', T, shownGoal = '', relist = () => {};
  const card = h('section', { class:'card mis', 'aria-live':'polite' }), map = h('ul', { class:'map' }), mapCard = h('section', { class:'card more' }), drawMap = sh => map.replaceChildren(...mapRows(sh, (STEPS[at] || {}).to));
  const save = () => { if(closed) return; const t = JSON.stringify({ fs:T.sh.pack(), cwd:T.sh.cwd, done:[...done], lessons:LS.filter((L, i) => finished(i)).map(L => L.id), goals:[...goals], tries, hints }); if(t !== last){ last = t; AS.code(KEY, t); } };
  const tell = (en, es, cls) => { T.write(en + '\n', cls); if(es) T.write(es + '\n', 'tip'); };
  const used = () => { const id = LS[STEPS[at].lesson].id; hints[id] = (hints[id] || 0) + 1; };
  function show(i, focus){ at = i; hint = 0; runs = 0; wrong = new Set(); right = false; shownGoal = ''; const s = STEPS[at]; if(s && s.use) need(T.sh, s.use); relist(); draw(); drawMap(T.sh); save();
    if(!s || s.k === 'do' || s.k === 'project') T.focus(); else if(focus) card.querySelector('.btn.go, .opt')?.focus({ preventScroll:true }); }
  function pass(focus){ const s = STEPS[at], was = finished(s.lesson); done.add(s.id); if(!was && finished(s.lesson)) tell('🎉 ' + (LAB ? 'Part ' : 'Lesson ') + (s.lesson + 1) + ' done!', (LAB ? '¡Parte ' : '¡Lección ') + (s.lesson + 1) + ' terminada!', 'win'); show(at + 1, focus); }

  T = terminal(me, { fs:st.fs || START(), cwd:st.cwd, extra:LAB ? { unlock:LABSET.unlock(me.username, () => STEPS[at]) } : undefined }, sh => { drawMap(sh); if(T) save(); }, (r, sh) => {
    SUP.progress(); const s = STEPS[at]; if(!s || !r.cmds.length) return;
    const oops = s.fix && s.fix(sh, r);
    if(oops) tell('🤔 ' + oops[0], oops[1], 'err');
    else if(s.k === 'do' && s.ok(r, sh)){ tell('✓ Yes! · ¡Sí!', '', 'win'); return pass(); }
    else if(s.k === 'project'){
      const n = goals.size; for(const g of s.goals) if(!goals.has(g.id) && g.ok(r, sh)) goals.add(g.id);
      if(goals.size > n) tell('✓ ' + goals.size + ' / ' + s.goals.length, '', 'win');
      if(goals.size === s.goals.length) return pass();
    }
    else if(!LAB && s.k === 'do' && ++runs === 5 && !hint) tell('Need help? Press 💡 Hint.', '¿Necesitas ayuda? Presiona 💡 Pista.', 'tip');
    draw(); drawMap(sh); save();
  });

  function draw(){
    const s = STEPS[at], code = x => h('div', {}, h('code', { class:'cmd' }, x)), n = STEPS.filter(x => done.has(x.id)).length;
    if(closed) saved.textContent = '🔒 Closed: you can play, it does not save · Cerrado: no se guarda';
    const dots = h('div', { class:'rooms' }, ...LS.map((L, i) => h('button', { type:'button', class:finished(i) ? 'ok' : s && i === s.lesson ? 'on' : '', 'aria-current':s && i === s.lesson ? 'step' : null, disabled:!teacher && first(i) > open(),
      title:(i + 1) + '. ' + L.t[0] + ' · ' + L.t[1], 'aria-label':'Lesson ' + (i + 1) + ': ' + L.t[0], onclick:() => { if(!T.busy) show(first(i), true); } }, !teacher && first(i) > open() ? '🔒' : L.icon)));
    const canNext = s && at < STEPS.length && (teacher || done.has(s.id));
    const nav = [LAB ? '' : dots, h('div', { class:'row' }, h('button', { class:'btn', type:'button', disabled:at <= 0, 'aria-label':'Step before', onclick:() => { if(!T.busy) show(at - 1, true); } }, '◀'),
      h('span', { class:'es' }, Math.round(100 * n / STEPS.length) + '%'), h('button', { class:'btn', type:'button', disabled:!canNext, 'aria-label':'Next step', onclick:() => { if(!T.busy) show(at + 1, true); } }, '▶'), h('span', { class:'grow' }), saved)];
    card.className = 'card mis' + (!s ? ' did' : s.k === 'learn' ? ' learn' : s.k === 'ask' ? ' ask' : '');
    if(!s) return card.replaceChildren(...(([a, b, c, d]) => [h('div', { class:'do' }, a), h('div', { class:'es' }, b), h('div', { class:'row' }, c), h('div', { class:'es' }, d)])(LESSONSET.DONE || ['🏆 You can use the command line!', '¡Ya sabes usar la línea de comandos!', 'Keep building your game folder. It saves by itself.', 'Sigue construyendo la carpeta de tu juego. Se guarda sola.']), ...nav);
    const L = LS[s.lesson], mine = STEPS.filter(x => x.lesson === s.lesson), kind = { learn:'📖 Learn · Aprende', do:'⌨️ Do it · Hazlo', ask:'🤔 Think · Piensa', project:'🏆 Project · Proyecto' }[s.k], num = mine.findIndex(x => x.id === s.id) + 1;
    const top = [h('h2', {}, L.icon + ' ' + (s.lesson + 1) + '. ' + L.t[0] + ' · ' + L.t[1]), h('div', { class:'meter', role:'img', 'aria-label':'Step ' + (mine.findIndex(x => x.id === s.id) + 1) + ' of ' + mine.length }, h('i', { style:'width:' + 100 * mine.filter(x => done.has(x.id)).length / mine.length + '%' })),
      h('span', { class:'kind' }, LAB ? '🎯 ' + num + ' / ' + mine.length : kind, done.has(s.id) ? ' ✓' : ''), SUP.gloss(h('div', { class:'do' }, me_(s.en))), h('div', { class:'es' }, me_(s.es)), SUP.sayBtns(me_(s.en), me_(s.es)) || ''];
    const away = s.at && T.sh.cwd !== T.sh.abs(s.at), place = p => p === '~' ? '🏠 ~' : p.slice(2);
    const where = away && s.at && !(done.has(s.id)) && (s.lesson || LAB) ? h('div', { class:'where' }, '📍 You are in ' + T.sh.short(T.sh.cwd) + '. Go to ' + place(s.at) + '.', h('div', { class:'es' }, 'Estás en ' + T.sh.short(T.sh.cwd) + '. Ve a ' + place(s.at) + '.')) : '';
    const help = (x, shown) => {        // 💡 an idea first, then the commands (not in the lab: tasks only)
      if(LAB) return [];
      const list = [...(x.to ? CMDLAB.way(T.sh, x.to) : []), ...(x.at && T.sh.cwd !== T.sh.abs(x.at) ? ['cd ' + x.at] : []), ...x.cmds], two = x.idea && !shown;
      return [two && hint > 0 ? h('div', { class:'idea' }, '💡 ' + x.idea[0], h('div', { class:'es' }, x.idea[1])) : '', ...(hint > (two ? 1 : 0) ? [...(shown && list.length === x.cmds.length ? [] : list.map(code)), ...(x.type ? [h('div', { class:'es' }, 'In nano · En nano:'), h('pre', { class:'ex' }, x.type)] : [])] : []),
        hint < (two ? 2 : shown && !x.type && list.length === x.cmds.length ? 0 : 1) ? h('div', { class:'row' }, h('button', { class:'btn', type:'button', onclick:() => { hint++; used(); save(); draw(); T.focus(); } }, hint ? '💡 Show the commands · Ver los comandos' : '💡 Hint · Pista')) : '']; };

    if(s.k === 'learn') return card.replaceChildren(...top, s.code ? h('pre', { class:'ex' }, h('span', { class:'u' }, '$ '), me_(s.code), s.out ? h('span', { class:'o' }, '\n' + me_(s.out)) : '') : '',
      h('div', { class:'row' }, h('button', { class:'btn go', type:'button', onclick:() => { if(!T.busy) pass(true); } }, 'Got it · Entendido ▶')), ...nav);

    if(s.k === 'ask'){
      const opts = h('div', { class:'opts', role:'group' }, ...s.options.map((o, i) => { const two = Array.isArray(o);
        return h('button', { type:'button', class:'opt' + (wrong.has(i) ? ' no' : right && i === s.right ? ' yes' : ''), disabled:right || wrong.has(i), onclick:() => {
          SUP.progress(); if(i === s.right) right = true; else { wrong.add(i); if(!done.has(s.id)) tries[s.id] = (tries[s.id] || 0) + 1; } save(); draw(); card.querySelector(right ? '.btn.go' : '.opt:not(:disabled)')?.focus({ preventScroll:true }); } },
          wrong.has(i) ? '✗ ' : right && i === s.right ? '✓ ' : '', two ? o[0] : h('code', {}, me_(o)), two ? h('div', { class:'es' }, o[1]) : ''); }));
      return card.replaceChildren(...top, s.code ? h('pre', { class:'ex' }, s.code) : '', opts,
        right ? h('div', { class:'good', role:'status' }, '✓ ' + s.why[0], h('div', { class:'es' }, s.why[1])) : wrong.size ? h('div', { class:'where', role:'status' }, 'Not that one. Try again!', h('div', { class:'es' }, 'Esa no es. ¡Intenta otra vez!')) : '',
        ...(s.cmds && !right ? help(s) : []), right ? h('div', { class:'row' }, h('button', { class:'btn go', type:'button', onclick:() => { if(!T.busy) pass(true); } }, 'Next · Siguiente ▶')) : '', ...nav);
    }
    if(s.k === 'project') return card.replaceChildren(...top, h('ol', { class:'steps' }, ...s.goals.map(g => { const ok = goals.has(g.id), on = shownGoal === g.id;
      return h('li', { class:ok ? 'ok' : 'todo' }, h('span', { 'aria-hidden':'true' }, ok ? '✓' : '○'), h('div', {}, g.en, h('div', { class:'es' }, g.es), ok ? '' : on ? [...g.cmds.map(code), g.type ? h('div', { class:'es' }, 'Write your own words in nano! · ¡Escribe tus propias palabras en nano!') : ''] : h('button', { class:'mini', type:'button', 'aria-label':'Hint: ' + g.en, onclick:() => { shownGoal = g.id; used(); save(); draw(); T.focus(); } }, '💡'))); })), ...nav);

    card.replaceChildren(...top, where, ...(s.show ? s.cmds.map(code) : []), s.code ? h('div', { class:'es', style:'margin-top:8px' }, 'In nano · En nano:') : '', s.code ? h('pre', { class:'ex' }, s.code) : '', ...help(s.code ? { ...s, type:null } : s, s.show), ...nav);
  }
  const startOver = h('button', { class:'btn', type:'button', onclick:() => { if(T.busy || !confirm('New files? Your finished work stays done. Files you made will be gone. · ¿Archivos nuevos? Lo que terminaste se queda. Los archivos que hiciste se borran.')) return; T.sh.load(START()); show(Math.min(at, STEPS.length)); T.refresh(); T.focus(); } }, '↻ New files · Archivos nuevos');
  let list = commandList(T.sh, LAB ? LABSET.commands(0) : LESSONSET.COMMANDS), part = 0;      // in the lab the list is under the terminal, always in sight
  relist = () => { const p = (STEPS[at] || STEPS.at(-1)).lesson; if(!LAB || LABSET.commands(p) === LABSET.commands(part)) return; const l = commandList(T.sh, LABSET.commands(part = p)); list.replaceWith(l); list = l; };
  mapCard.append(h('h3', {}, '🗺 Map · Mapa'), map, h('div', { class:'row' }, startOver));
  main.append(LAB ? h('div', { class:'lab' }, T.box, list) : T.box, h('div', { class:'side' }, card, mapCard, LAB ? '' : list));
  show(at, true);
}

/* ------------------------------------------------------------ Command Line Quiz (/cmdquiz): questions from cmd-quiz.js, one at a time */
async function exam(me){
  const main = $('main'), saved = h('span', { class:'es', role:'status' }); main.className = 'quiz';
  // until the teacher shows it to the class, only the test account can open it
  if(me.username !== 'student2'){
    let shown = false; try { const r = await fetch('/api/room/' + encodeURIComponent(me.period), { credentials:'same-origin' }); shown = r.ok && ((((await r.json()).work || {}).pycmdquiz || {}).hidden === false); } catch(e){}
    if(!shown) return main.append(h('div', { class:'card login' }, '🔒 Not open yet. · Todavía no está abierto.'));
  }
  const AS = AUTOSAVE.learn(me.username, { status:AUTOSAVE.show(saved) }); let closed = false;
  try { closed = (await AS.load()).closed.includes(KEY); } catch(e){ AUTOSAVE.loadFail(main); return; }
  if(AS.data.in[KEY]) return main.append(h('div', { class:'card login' }, '✅ Submitted! · ¡Entregado!'));
  if(closed) return main.append(h('div', { class:'card login' }, '🔒 This quiz is locked. · Este examen está cerrado.'));
  let a = {}; try { a = JSON.parse(AS.data.code[KEY]) || {}; } catch(e){}
  a.mc = a.mc || {}; a.act = a.act || {};
  const Q = CMDQUIZ.quiz(me.username), ALL = [...Q.mc.map(q => ({ ...q, k:'mc' })), ...Q.act.map(q => ({ ...q, k:'act' }))];
  let at = 0, T = null; const isDone = q => q.k === 'mc' ? !!a.mc[q.id] : !!(a.act[q.id] && a.act[q.id].cmds.length);
  const save = () => AS.code(KEY, JSON.stringify(a)), card = h('section', { class:'card mis' }), dots = h('div', { class:'qdots' });
  const keep = (sh, line) => { const q = ALL[at]; if(q.k !== 'act') return; const was = a.act[q.id] || { cmds:[] }; a.act[q.id] = { ...was, fs:sh.pack(), cwd:sh.cwd, cmds:line ? [...was.cmds, line.slice(0, 120)].slice(-40) : was.cmds }; };
  T = terminal(me, { fs:Q.act[0].files, extra:{ unlock:CMDQUIZ.unlock }, only:() => CMDQUIZ.ONLY, quiet:true }, () => {}, (r, sh) => {
    SUP.progress(); const q = ALL[at]; if(q.k !== 'act' || !r.line.trim()) return;
    keep(sh, r.line); Object.assign(a.act[q.id], CMDQUIZ.note(q, r, sh, a.act[q.id].x)); save(); draw();
  });
  const fresh = q => { T.sh.load(q.files); T.clear(); T.refresh(); };
  function open(i, focus){
    if(T.busy) return; at = i; const q = ALL[at], was = a.act[q.id]; T.box.hidden = q.k !== 'act'; main.classList.toggle('one', q.k !== 'act'); if(list) list.hidden = q.k !== 'act';
    if(q.k === 'act'){ T.sh.load(was ? was.fs : q.files, was && was.cwd); T.clear(); T.refresh(); }
    draw(); SUP.progress(); if(q.k === 'act') T.focus(); else if(focus) card.querySelector('.opt')?.focus({ preventScroll:true });
  }
  async function submit(){
    if(T.busy) return; const left = ALL.filter(q => !isDone(q)).length;
    if(!confirm((left ? left + ' blank · ' + left + ' sin contestar\n\n' : '') + 'Submit? · ¿Entregar?')) return;
    if(await AS.put({ code:{ [KEY]:JSON.stringify(a) }, in:{ [KEY]:true } })) main.replaceChildren(h('div', { class:'card login' }, '✅ Submitted! · ¡Entregado!'));
  }
  function draw(){
    const q = ALL[at], end = at === ALL.length - 1;
    dots.replaceChildren(...ALL.map((x, i) => h('button', { type:'button', class:(isDone(x) ? 'fill' : '') + (i === at ? ' now' : ''), 'aria-label':'Question ' + (i + 1) + (isDone(x) ? ', answered' : ''), 'aria-current':i === at ? 'step' : null, onclick:() => open(i, true) }, String(i + 1))));
    card.replaceChildren(dots, SUP.gloss(h('div', { class:'do' }, q.en)) || h('div', { class:'do' }, q.en), h('div', { class:'es' }, q.es), SUP.sayBtns(q.en, q.es) || '', q.code ? h('pre', { class:'ex' }, q.code) : '',
      q.k === 'mc' ? h('div', { class:'opts', role:'group' }, ...q.options.map(o => h('button', { type:'button', class:'opt' + (a.mc[q.id] === o ? ' pick' : ''), 'aria-pressed':String(a.mc[q.id] === o), onclick:() => { a.mc[q.id] = o; save(); draw(); } }, h('code', {}, o))))
        : h('div', { class:'row' }, h('button', { class:'btn', type:'button', onclick:() => { if(T.busy) return; delete a.act[q.id]; fresh(q); save(); draw(); T.focus(); } }, '↻ Start over · Otra vez')),
      h('div', { class:'row' }, h('button', { class:'btn', type:'button', disabled:!at, 'aria-label':'Back', onclick:() => open(at - 1, true) }, '◀'), h('span', { class:'grow' }), saved,
        end ? h('button', { class:'btn go', type:'button', onclick:submit }, '📤 Submit · Entregar') : h('button', { class:'btn go', type:'button', onclick:() => open(at + 1, true) }, isDone(q) ? 'Next · Siguiente ▶' : 'Skip · Saltar ⏭')));
  }
  // the command list is an accommodation here: only for students whose supports have the cheat sheet
  const list = me.supports && me.supports.cheat ? commandList(T.sh, CMDLAB.COMMANDS) : null;
  main.append(h('div', { class:'side' }, card, list || ''), T.box);
  open(Math.max(0, ALL.findIndex(q => !isDone(q))), true);
}
/* the teacher: scores by period; click a student for their answers */
async function examScores(){
  const main = $('main'); main.className = 'list'; let rows = [];
  try { const r = await fetch('/api/admin/learn', { credentials:'same-origin' }); if(!r.ok) throw 0; rows = (await r.json()).filter(x => !x.disabled); } catch(e){ main.append(h('div', { class:'card login' }, 'Could not load the students.')); return; }
  const periods = [...new Set(rows.map(r => r.period).filter(Boolean))].sort(); let period = periods[0];
  const of = r => { const py = r.py || {}; let a = null; try { a = JSON.parse((py.code || {})[KEY]); } catch(e){} return { a, at:(py.in || {})[KEY] || null, g:a ? CMDQUIZ.grade(r.username, a) : null }; };
  const one = r => { const { a, g, at } = of(r), Q = CMDQUIZ.quiz(r.username), b = a || {}; scrollTo(0, 0);
    const row = (n, q, ok, mine, right) => h('section', { class:'card mis' + (ok ? ' did' : ''), style:'margin-top:12px' }, h('b', {}, n + '. ' + q.en + ' ' + (ok ? '✓' : '✗')), q.code ? h('pre', { class:'ex' }, q.code) : '', h('pre', { class:'made' }, mine || '(blank)'), ok ? '' : h('div', { class:'es' }, 'Right answer: ' + right));
    main.replaceChildren(h('div', { class:'row' }, h('button', { class:'btn', type:'button', onclick:draw }, '◀ Period ' + period), h('b', {}, r.name), a ? g.total + ' / ' + CMDQUIZ.TOTAL + ' · Score ' + g.level : 'Not started', a && !at ? '(still working)' : ''),
      ...Q.mc.map((q, i) => row(i + 1, q, (b.mc || {})[q.id] === q.right, (b.mc || {})[q.id], q.right)), ...Q.act.map((q, i) => { const w = (b.act || {})[q.id] || {}; return row(i + 6, q, w.ok, (w.cmds || []).map(c => '$ ' + c).join('\n'), q.cmds.join('  then  ')); })); };
  const draw = () => main.replaceChildren(h('div', { class:'row' }, ...periods.map(p => h('button', { class:'btn' + (p === period ? ' go' : ''), type:'button', onclick:() => { period = p; draw(); } }, 'Period ' + p))),
    h('table', {}, h('tr', {}, ...['Student', 'Status', 'Choice', 'Terminal', 'Total', 'Score'].map(t => h('th', {}, t))), ...rows.filter(r => r.period === period).sort((x, y) => x.name.localeCompare(y.name)).map(r => { const { a, at, g } = of(r);
      return h('tr', {}, h('td', {}, h('button', { class:'mini', type:'button', onclick:() => one(r) }, r.name)), h('td', {}, at ? '✅ ' + String(at).slice(5, 10) : a ? 'Working' : '—'), ...(a ? [g.mc + ' / 5', g.act + ' / 10', g.total + ' / ' + CMDQUIZ.TOTAL, h('b', {}, String(g.level))] : ['—', '—', '—', '—']).map(t => h('td', {}, t))); })),
    h('p', { class:'es' }, '5 choice (1 point) + 5 terminal (2 points) = 15. Score: 4 = 14–15 · 3 = 11–13 · 2 = 8–10 · 1 = below 8. Students do not see this.'));
  draw();
}

/* ------------------------------------------------------------ the teacher: who did what */
// what a student made in the house (not the notes, books and letters that come with it)
function filesOf(fs, ours = HOUSE.ours){
  const rows = [], go = (n, p) => (n.d || []).forEach(([k, v]) => { if(v.d){ rows.push('📁 ' + p + k); go(v, p + k + '/'); } else if(!ours.has(k)) rows.push('📄 ' + p + k + (v.f.trim() ? '\n' + v.f.trimEnd().replace(/^/gm, '      ') : '  (empty)')); }); go(fs, '');
  return rows.length ? h('details', {}, h('summary', {}, 'Files'), h('pre', { class:'made' }, rows.join('\n'))) : null;
}
// Command Line Class: questions answered right the first time, of the ones answered
const firstTry = x => { const q = LESSONSET.STEPS.filter(s => s.k === 'ask' && (x.done || []).includes(s.id)); return q.length ? q.filter(s => !(x.tries || {})[s.id]).length + ' / ' + q.length : '—'; };
async function progress(){
  const main = $('main'); main.className = 'list'; let rows = [];
  try { const r = await fetch('/api/admin/learn', { credentials:'same-origin' }); if(!r.ok) throw 0; rows = (await r.json()).filter(x => !x.disabled); } catch(e){ main.append(h('div', { class:'card login' }, 'Could not load the students.')); return; }
  const periods = [...new Set(rows.map(r => r.period).filter(Boolean))].sort(); let period = periods[0]; const ALL = CLASS ? LESSONSET.LESSONS.map(L => ({ id:L.id, icon:L.icon, en:L.t[0] })) : HUNTING ? LEVELS : ESCAPING ? HOUSE.ROOMS.map(R => ({ id:R.id, icon:R.icon, en:R.t[0] })) : MISSIONS;
  const draw = () => main.replaceChildren(h('div', { class:'row' }, ...periods.map(p => h('button', { class:'btn' + (p === period ? ' go' : ''), type:'button', onclick:() => { period = p; draw(); } }, 'Period ' + p))),
    h('table', {}, h('tr', {}, h('th', {}, 'Student'), h('th', {}, LAB ? 'Parts' : CLASS ? 'Lessons' : HUNTING ? 'Levels' : ESCAPING ? 'Rooms' : 'Missions'), h('th', {}, CLASS ? 'Now on' : 'Next one'), CLASS && !LAB ? h('th', { title:'Questions right on the first try' }, 'Questions, 1st try') : null, ESCAPING || (CLASS && !LAB) ? h('th', {}, 'Hints') : null), ...rows.filter(r => r.period === period).sort((a, b) => a.name.localeCompare(b.name)).map(r => {
      const raw = ((r.py || {}).code || {})[KEY]; let d = []; try { d = JSON.parse(raw).done || []; } catch(e){}
      if(CLASS) try { d = JSON.parse(raw).lessons || []; } catch(e){}
      let x = {}; if(ESCAPING || CLASS) try { x = JSON.parse(raw) || {}; } catch(e){}
      const n = ALL.filter(m => d.includes(m.id)).length, next = ALL.find(m => !d.includes(m.id));
      return h('tr', {}, h('td', {}, h('b', {}, r.name), x.fs ? filesOf(x.fs, CLASS ? LESSONSET.ours : undefined) : null), h('td', {}, n + ' / ' + ALL.length, h('div', { class:'meter', style:'margin-top:4px' }, h('i', { style:'width:' + 100 * n / ALL.length + '%' }))),
        h('td', {}, !raw ? '— Not started' : next ? (next.icon || next.chapter.icon) + ' ' + next.en : '🎉 Done'), CLASS && !LAB ? h('td', {}, firstTry(x)) : null, ESCAPING || (CLASS && !LAB) ? h('td', {}, String(Object.values(x.hints || {}).reduce((a, b) => a + b, 0) || '—')) : null); })));
  draw();
}

if(HUNTING){ document.title = 'Password Hunt'; document.querySelector('header h1').textContent = '🔐 Password Hunt · Caza de contraseñas'; }
if(CLASS){ document.title = 'Command Line Class'; document.querySelector('header h1').textContent = '💻 Command Line Class · Clase de la línea de comandos'; }
if(LAB){ const name = LAB2 ? 'Command Line 2' : 'Command Line Lab'; document.title = name; document.querySelector('header h1').textContent = '💻 ' + name; }
if(EXAM){ document.title = 'Command Line Quiz'; document.querySelector('header h1').textContent = '📝 Command Line Quiz'; }
if(ESCAPING){ document.title = 'Escape the House'; document.querySelector('header h1').textContent = '🏚️ Escape the House · Escapa de la casa'; }
(async () => {
  let me = null;
  try { const r = await fetch('/api/me', { credentials:'same-origin' }); me = await r.json(); me = me && (me.user || me); } catch(e){}
  if(!me || !me.username){
    $('main').append(h('div', { class:'card login' }, '🔑 ', h('a', { href:'/' }, 'Log in from the Classroom'), ' to start. ', h('span', { class:'es' }, 'Inicia sesión en el Classroom para empezar.')));
    return;
  }
  $('who').textContent = me.name || me.username;
  if(EXAM){ SUP.init(me, KEY); return me.role === 'teacher' ? examScores() : exam(me); }
  const list = me.role === 'teacher' && location.hash === '#progress';
  if(me.role === 'teacher'){ $('tools').append(h('a', { href:list ? location.pathname : '#progress' }, list ? (CLASS ? '💻 Lesson' : HUNTING ? '🔐 Play' : ESCAPING ? '🏚️ Play' : '⌨️ Terminal') : '👥 Progress')); addEventListener('hashchange', () => location.reload()); }
  SUP.init(me, KEY);
  if(list) progress(); else if(CLASS) lessons(me); else if(HUNTING) hunt(me); else if(ESCAPING) escape(me); else play(me);
})();
})();
