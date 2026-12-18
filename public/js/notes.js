/* =====================================================================
   MY NOTES — note sheets saved to the student's account (cs_notes).
   SECTIONS is the sheet: each field has a short key (what is saved).
   #/<id> is a note of mine; #/s/<username>/<id> a student's (teacher, read only).
   GET /api/notes, GET /api/notes/:owner/:id, PUT and DELETE /api/notes/:id
   ===================================================================== */
(function(){
  const { h, $, $$ } = UI;
  const app = $('#app');
  const SECTIONS = [
    { id:'big', en:"Today's big question", es:'La pregunta grande de hoy', say:['Write the one big question this lesson answers.', 'Escribe la pregunta que contesta esta lección.'], body:() => area('big', 2) },
    { id:'key', en:'Key words & notes', es:'Palabras clave y apuntes', say:['Write the important words on the left and your notes on the right.', 'Escribe las palabras importantes a la izquierda y tus apuntes a la derecha.'],
      body:() => h('div', { class:'two' }, area('words', 8, 'Key words / Palabras clave'), area('notes', 8, 'Notes / Apuntes')) },
    { id:'defs', en:'Definitions, in my own words', es:'Definiciones, en mis propias palabras', say:['For each word, write what it means in your own words, then an example.', 'Para cada palabra, escribe qué significa en tus propias palabras y un ejemplo.'],
      body:() => [h('div', { class:'def head' }, h('span', {}), two('Word', 'Palabra'), two('In my own words', 'En mis propias palabras'), two('Example', 'Ejemplo')),
        ...[1, 2, 3, 4, 5].map(i => h('div', { class:'def' }, h('span', { class:'n' }, i), line('word' + i, 'Word ' + i), area('mean' + i, 2, '', 'Meaning ' + i), area('ex' + i, 2, '', 'Example ' + i, true)))] },
    { id:'code', en:'Code or worked example', es:'Código o ejemplo de la clase', say:['Copy the example your teacher showed.', 'Copia el ejemplo que mostró tu maestro.'], body:() => area('code', 7, '', 'Code', true, 'code') },
    { id:'tried', half:true, en:'I tried it. What happened?', es:'Lo probé. ¿Qué pasó?', say:['What happened when you tried it?', '¿Qué pasó cuando lo probaste?'], body:() => area('tried', 4) },
    { id:'confused', half:true, en:"I'm still confused about…", es:'Todavía no entiendo…', say:['Write anything you do not understand yet.', 'Escribe algo que todavía no entiendes.'], body:() => area('confused', 4) },
    { id:'quick', en:'Quick check, without looking', es:'Revisión rápida, sin mirar', say:['Answer these three without looking at your notes.', 'Contesta estas tres sin mirar tus apuntes.'],
      body:() => [1, 2, 3].map(i => h('div', { class:'q' }, h('span', { class:'n' }, i), area('quick' + i, 2, '', 'Quick check ' + i))) },
    { id:'exit', en:'Exit ticket: the lesson in two sentences', es:'Boleto de salida: la lección en dos oraciones', say:['Say the whole lesson in two sentences, then choose how well you understand it.', 'Di la lección en dos oraciones y marca cuánto entiendes.'],
      body:() => [area('exit', 3), rating()] }
  ];
  const RATE = [['4', 'I could teach it', 'Lo puedo enseñar'], ['3', 'I can do it alone', 'Lo hago solo/a'], ['2', 'I need an example', 'Necesito un ejemplo'], ['1', 'I need help', 'Necesito ayuda']];
  const two = (en, es) => h('span', {}, en, h('em', {}, es));

  let me = null, mine = [], students = [], note = null, find = '';   // note: { id, owner, name, data, readonly }
  let dirty = false, timer = 0, sending = null;
  const status = h('span', { class:'saved', role:'status' });
  const say = (text, bad) => { status.textContent = text; status.classList.toggle('bad', !!bad); };

  async function api(path, opts={}){
    const r = await fetch('/api' + path, { credentials:'same-origin', ...opts, headers:opts.body ? { 'Content-Type':'application/json' } : {} });
    const j = (r.headers.get('content-type') || '').includes('json') ? await r.json() : null;
    if(!r.ok) throw Object.assign(new Error((j && j.error) || r.statusText), { status:r.status });
    return j;
  }

  /* ------------------------------------------------------------ fields */
  function bind(el, key){
    el.value = note.data[key] || ''; el.dataset.field = key;
    if(note.readonly) el.readOnly = true;
    else el.addEventListener('input', () => { note.data[key] = el.value; changed(); });
    return el;
  }
  const line = (key, label) => bind(h('input', { class:'line', 'aria-label':label, maxlength:300 }), key);
  function area(key, rows, placeholder, label, noMic, cls){
    const t = bind(h('textarea', { rows, class:cls, maxlength:20000, placeholder:placeholder || null, 'aria-label':label || placeholder || null, spellcheck:cls === 'code' ? 'false' : null }), key);
    return noMic || note.readonly || !SR ? t : h('div', { class:'mic-row' }, t, h('button', { class:'icon mic', type:'button', title:'Speak instead of typing / Habla en vez de escribir', 'aria-label':'Speak instead of typing', onclick:e => listen(e.currentTarget, t) }, '🎤'));
  }
  function rating(){
    return h('div', { class:'rate' }, ...RATE.map(([n, en, es]) => h('button', { type:'button', disabled:note.readonly, 'aria-pressed':String(note.data.rating === n), onclick:e => {
      note.data.rating = n; $$('.rate button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); changed(); } }, h('b', {}, n), en, h('em', {}, es))));
  }

  /* ------------------------------------------------------------ saving: a second after typing stops */
  function changed(){
    dirty = true; say('Saving… / Guardando…'); clearTimeout(timer); timer = setTimeout(save, 1000);
    let m = mine.find(x => x.id === note.id);
    if(!m) mine.unshift(m = { id:note.id, ...(note.data.page ? { page:note.data.page } : {}) });
    m.topic = note.data.topic || ''; m.updated = new Date().toISOString(); list();
  }
  async function save(){
    clearTimeout(timer);
    if(sending) await sending;                              // one at a time, so an older save never lands last
    if(!dirty || !note || note.readonly) return true;
    dirty = false;
    const n = note, body = JSON.stringify({ data:n.data });
    let ok = true;
    sending = api('/notes/' + n.id, { method:'PUT', body }).then(() => { if(!dirty) say('Saved ✓ / Guardado ✓'); }, e => {
      ok = false; dirty = true;
      say(e.status === 401 ? '⚠ Not saved: log in again / Entra otra vez' : e.status === 413 ? '⚠ Not saved: too big / Muy grande' : '⚠ Not saved yet, trying again / Intentando otra vez', true);
      if(!(e.status >= 400 && e.status < 500)) timer = setTimeout(save, 4000);
    });
    await sending; sending = null;
    return ok;
  }
  addEventListener('beforeunload', e => { if(dirty || sending){ save(); e.preventDefault(); } });
  document.addEventListener('visibilitychange', () => { if(document.hidden && dirty) save(); });

  /* ------------------------------------------------------------ read aloud */
  const synth = window.speechSynthesis;
  let lang = 'en', rate = .95, queue = [];
  if(synth) synth.getVoices();
  function stop(){ queue = []; $$('.box.reading').forEach(b => b.classList.remove('reading')); if(synth) synth.cancel(); }
  function next(){
    const b = queue.shift(); if(!b) return;
    const es = lang === 'es', s = SECTIONS.find(x => x.id === b.dataset.id);
    const wrote = $$('[data-field]', b).map(x => x.value.trim()).filter(Boolean);
    const text = (s ? (es ? s.es : s.en) + '. ' + s.say[es ? 1 : 0] : b.dataset.id === 'doc' ? (es ? 'Tu página.' : 'Your page.') : es ? 'Tema.' : 'Topic.') + (wrote.length ? (es ? ' Escribiste: ' : ' You wrote: ') + wrote.join('. ') : '');
    const u = new SpeechSynthesisUtterance(text), all = synth.getVoices().filter(v => v.lang.toLowerCase().startsWith(lang));
    u.voice = all.find(v => /natural|google|samantha|m[oó]nica|paulina/i.test(v.name)) || all[0] || null; u.lang = es ? 'es-US' : 'en-US'; u.rate = rate;
    b.classList.add('reading'); b.scrollIntoView({ block:'nearest', behavior:'smooth' });
    u.onend = () => { b.classList.remove('reading'); next(); };
    u.onerror = e => { b.classList.remove('reading'); if(e.error !== 'canceled' && e.error !== 'interrupted') next(); };
    synth.speak(u);
  }
  const read = boxes => { stop(); if(!synth) return UI.toast ? UI.toast('This browser cannot read aloud.') : null; queue = boxes; setTimeout(next, 60); };

  /* ------------------------------------------------------------ voice typing */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  function listen(btn, target){
    if(rec){ rec.stop(); return; }
    rec = new SR(); rec.lang = lang === 'es' ? 'es-MX' : 'en-US'; rec.continuous = true;
    btn.classList.add('on'); btn.textContent = '⏺';
    rec.onresult = e => { for(let i = e.resultIndex; i < e.results.length; i++) if(e.results[i].isFinal){
      target.value = (target.value ? target.value.replace(/\s*$/, ' ') : '') + e.results[i][0].transcript.trim(); target.dispatchEvent(new Event('input', { bubbles:true })); } };
    const done = () => { btn.classList.remove('on'); btn.textContent = '🎤'; rec = null; };
    rec.onend = done;
    rec.onerror = e => { done(); if(e.error !== 'no-speech' && e.error !== 'aborted') say('🎤 Voice typing does not work on this computer / No funciona en esta computadora', true); };
    try { rec.start(); } catch(e){ done(); }
  }

  /* ------------------------------------------------------------ how it looks (kept on this computer) */
  const SIZES = ['17px', '20px', '24px', '28px'], THEMES = ['', 'cream', 'contrast'];
  const look = { size:0, easy:false, theme:0 };
  try { Object.assign(look, JSON.parse(localStorage.getItem('cs-notes-look') || '{}')); } catch(e){}
  function wear(){
    document.documentElement.style.setProperty('--fs', SIZES[look.size] || SIZES[0]);
    document.body.classList.toggle('easyread', !!look.easy); THEMES.forEach((c, i) => c && document.body.classList.toggle(c, look.theme === i));
    try { localStorage.setItem('cs-notes-look', JSON.stringify(look)); } catch(e){}
  }

  /* ------------------------------------------------------------ screens */
  const tool = (label, title, onclick, attrs={}) => h('button', { class:'tbtn', type:'button', title, 'aria-label':title, onclick, ...attrs }, label);
  function toolbar(){
    return h('div', { class:'bar', role:'toolbar', 'aria-label':'Notes tools' },
      h('a', { class:'tbtn', href:'/' }, '← Classroom ', h('em', {}, 'Clase')),
      ...(note ? [
        h('button', { class:'tbtn big', type:'button', onclick:() => read($$('.box')) }, '🔊 Read page ', h('em', {}, 'Leer')),
        tool('⏹ Stop', 'Stop reading', stop),
        tool(lang === 'es' ? '🌐 Español' : '🌐 English', 'Reading and voice typing language', e => { lang = lang === 'en' ? 'es' : 'en'; e.currentTarget.textContent = lang === 'es' ? '🌐 Español' : '🌐 English'; stop(); }),
        tool('🐢', 'Read slower', () => { rate = Math.max(.5, rate - .15); stop(); }), tool('🐇', 'Read faster', () => { rate = Math.min(1.6, rate + .15); stop(); })] : []),
      tool('🔡 Size', 'Text size', () => { look.size = (look.size + 1) % SIZES.length; wear(); }),
      tool('Aa Easy read', 'Easy-read font', e => { look.easy = !look.easy; e.currentTarget.setAttribute('aria-pressed', String(look.easy)); wear(); }, { 'aria-pressed':String(!!look.easy) }),
      tool('◐ Color', 'Background color', () => { look.theme = (look.theme + 1) % THEMES.length; wear(); }),
      h('span', { class:'grow' }), status);
  }
  const when = d => new Date(d).toLocaleDateString(undefined, { month:'short', day:'numeric' });
  const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
  let makeFree = false;                                   // the next new note is a blank page (data.page = 'free')
  const create = free => { makeFree = !!free; location.hash = '#/' + newId(); };
  const newBtn = () => h('div', { class:'news' }, h('button', { class:'tbtn big', type:'button', onclick:() => create(true) }, '✏️ Blank page ', h('em', {}, 'Página en blanco')),
    h('button', { class:'tbtn', type:'button', onclick:() => create(false) }, '＋ Note sheet ', h('em', {}, 'Hoja de apuntes')));

  function list(){
    const box = $('.list'); if(!box) return;
    const teacher = me.role === 'teacher', at = box.scrollTop;
    const item = (n, owner) => h('button', { class:'item' + (note && note.id === n.id && note.owner === (owner || me.username) ? ' on' : ''), type:'button', onclick:() => { location.hash = owner ? '#/s/' + owner + '/' + n.id : '#/' + n.id; } },
      (n.page === 'free' ? '✏️ ' : '') + (n.topic || 'No topic yet / Sin tema'), h('small', {}, (owner ? n.name + (n.period ? ' · P' + n.period : '') + ' · ' : '') + when(n.updated)));
    const rows = $('.rows', box) || box.appendChild(h('div', { class:'rows' }));
    const q = find.toLowerCase(), st = students.filter(n => (n.name + ' ' + (n.topic || '')).toLowerCase().includes(q));
    rows.replaceChildren(...(mine.length ? mine.map(n => item(n)) : teacher ? [] : [h('div', { class:'none' }, 'No notes yet / Todavía no hay notas')]),
      ...(teacher ? [h('h2', {}, 'Student notes (' + st.length + ')'), ...st.map(n => item(n, n.owner))] : []));
    box.scrollTop = at;
  }
  function sheet(){
    if(!note) return h('div', { class:'empty' }, h('div', {}, '📝'), h('b', {}, 'Pick a note or start a new one'), h('br'), h('em', {}, 'Elige una nota o empieza una nueva'), h('br'), newBtn());
    const box = s => h('section', { class:'box', 'data-id':s.id }, h('div', { class:'cap' }, h('h2', {}, s.en, h('em', {}, s.es)),
      h('button', { class:'icon', type:'button', title:'Read this out loud / Leer', 'aria-label':'Read this out loud', onclick:e => read([e.currentTarget.closest('.box')]) }, '🔊')), h('div', { class:'body' }, s.body()));
    const out = [h('header', { class:'box top', 'data-id':'topic' },
      h('h1', {}, h('span', {}, note.readonly ? note.name : note.data.page === 'free' ? 'Blank page' : 'Lecture Notes', h('em', {}, note.readonly ? 'Read only / Solo lectura' : note.data.page === 'free' ? 'Página en blanco' : 'Apuntes de la clase')),
        note.readonly ? null : h('button', { class:'icon', type:'button', title:'Delete this note / Borrar', 'aria-label':'Delete this note', onclick:remove }, '🗑')),
      h('label', {}, two('Topic ', 'Tema'), line('topic', 'Topic')))];
    if(note.data.page === 'free') return h('div', {}, ...out, freePage());
    for(let i = 0; i < SECTIONS.length; i++) out.push(SECTIONS[i].half ? h('div', { class:'two' }, box(SECTIONS[i]), box(SECTIONS[++i])) : box(SECTIONS[i]));
    return h('div', {}, ...out);
  }
  /* A blank page: written any way the student likes, saved as plain text with a few marks
     (# heading, - list, **bold**, *italic*, `code`, ``` around lines of code). The pi-top shows them styled. */
  function freePage(){
    const t = area('doc', 22, 'Write anything here. / Escribe lo que quieras.', 'Your page', false, 'doc');
    const ta = t.tagName === 'TEXTAREA' ? t : $('textarea', t);
    const put = (before, after = '') => { const a = ta.selectionStart, z = ta.selectionEnd, v = ta.value;
      ta.value = v.slice(0, a) + before + v.slice(a, z) + after + v.slice(z); ta.selectionStart = a + before.length; ta.selectionEnd = z + before.length;
      ta.focus(); ta.dispatchEvent(new Event('input', { bubbles:true })); };
    const lead = mark => { const a = ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1; ta.selectionStart = ta.selectionEnd = a; put(mark); };
    if(!note.readonly) ta.addEventListener('keydown', e => {
      if(e.key === 'Tab' && !e.shiftKey){ e.preventDefault(); put('    '); }
      else if((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'i')){ e.preventDefault(); const m = e.key === 'b' ? '**' : '*'; put(m, m); }
    });
    const tools = note.readonly ? null : h('div', { class:'doc-tools' },
      tool('B', 'Bold / Negrita (Ctrl+B)', () => put('**', '**')), tool('I', 'Italic / Cursiva (Ctrl+I)', () => put('*', '*')),
      tool('Heading', 'Heading / Título', () => lead('# ')), tool('• List', 'List / Lista', () => lead('- ')),
      tool('`code`', 'Code word / Código', () => put('`', '`')), tool('{ } Code block', 'Code block / Bloque de código', () => put('\n```python\n', '\n```\n')));
    return h('section', { class:'box', 'data-id':'doc' }, h('div', { class:'cap' }, h('h2', {}, 'My page', h('em', {}, 'Mi página')),
      h('button', { class:'icon', type:'button', title:'Read this out loud / Leer', 'aria-label':'Read this out loud', onclick:e => read([e.currentTarget.closest('.box')]) }, '🔊')),
      h('div', { class:'body' }, tools, t));
  }
  async function remove(){
    if(!confirm('Delete this note?\n¿Borrar esta nota?')) return;
    const n = note; clearTimeout(timer); dirty = false;
    if(sending) await sending;
    try { if(mine.some(x => x.id === n.id)) await api('/notes/' + n.id, { method:'DELETE' }); }
    catch(e){ if(e.status !== 404){ say('⚠ Not deleted. Try again. / Inténtalo otra vez.', true); return; } }
    mine = mine.filter(x => x.id !== n.id); note = null; location.hash = '#/'; say('');
  }
  function draw(){
    app.replaceChildren(toolbar(), h('main', { class:'wrap' },
      h('aside', { class:'list' }, h('h2', {}, 'My notes / Mis notas'), newBtn(),
        me.role === 'teacher' ? h('input', { class:'find', type:'search', placeholder:'Find a student or topic', 'aria-label':'Find a student or topic', value:find, oninput:e => { find = e.target.value; list(); } }) : null), sheet()));
    list();
  }

  let turn = 0;
  async function route(){
    const my = ++turn;
    stop(); if(rec) rec.stop();
    if(dirty && !(await save())){ if(!confirm('This note is not saved yet. Leave it?\nEsta nota no está guardada. ¿Salir?')){ if(my === turn) history.replaceState(null, '', '#/' + note.id); return; } dirty = false; clearTimeout(timer); }
    if(my !== turn) return;
    const m = location.hash.match(/^#\/(?:s\/([\w.-]+)\/)?([a-f0-9]{16,32})$/);
    say('');
    if(!m) note = null;
    else {
      const owner = m[1] || me.username, id = m[2], known = owner !== me.username || mine.some(x => x.id === id);
      let d = { data:makeFree ? { page:'free' } : {} }; makeFree = false;
      if(known) try { d = await api('/notes/' + encodeURIComponent(owner) + '/' + id); } catch(e){ if(my !== turn) return; note = null; draw(); say('⚠ Could not open that note / No se pudo abrir', true); return; }
      if(my !== turn) return;
      note = { id, owner, name:d.name || '', data:d.data || {}, readonly:owner !== me.username };
    }
    draw(); scrollTo(0, 0);
    if(note && !note.readonly && !note.data.topic) $('[data-field=topic]').focus();
  }

  (async () => {
    wear();
    try { me = await api('/me'); } catch(e){
      app.replaceChildren(h('div', { class:'empty', style:{ margin:'60px auto', maxWidth:'500px' } }, h('div', {}, '📝'), h('b', {}, 'Log in to the Classroom first'), h('br'), h('em', {}, 'Primero entra a la Clase'), h('br'), h('a', { class:'tbtn big', href:'/' }, 'Open the Classroom')));
      return;
    }
    try { const d = await api('/notes'); mine = d.mine; students = d.students || []; }
    catch(e){ app.textContent = 'Could not load your notes. Refresh to try again. / Actualiza la página.'; return; }
    SUP.init(me, 'notes');
    addEventListener('hashchange', route); route();
  })();
})();
