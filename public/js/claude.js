/* =====================================================================
   CLAUDE — 🤖 build apps by chatting. Each chat is one app, saved to the
   student's account (kind 'apps'); the app Claude writes runs beside the
   chat in a sandboxed frame. A teacher reads every student's chats and
   turns Claude on or off for a period.
   #/<id> is an app of mine; #/s/<username>/<id> a student's (teacher, read only).
   GET /api/claude, POST /api/claude/:id { q } (streamed), GET /api/apps, GET /api/apps/:owner/:id, DELETE /api/apps/:id
   ===================================================================== */
(function(){
  const { h, $ } = UI;
  const app = $('#app');
  let me = null, info = { on:false, engines:[] }, mine = [], students = [], cur = null, busy = false, find = '';
  const NAMES = { claude:'🤖 Claude', gemini:'✨ Gemini' };
  const who = e => NAMES[e] || NAMES.claude;
  let pick = localStorage.getItem('aiEngine') || '';   // the engine the student chose last
  const engine = () => (info.engines || []).includes(pick) ? pick : (cur && (info.engines || []).includes(cur.engine)) ? cur.engine : (info.engines || [])[0];
  // cur: { id, owner, name, topic, chat:[{ role, text }], code, readonly }

  async function api(path, opts={}){
    const r = await fetch('/api' + path, { credentials:'same-origin', ...opts, headers:opts.body ? { 'Content-Type':'application/json' } : {} });
    const j = (r.headers.get('content-type') || '').includes('json') ? await r.json() : null;
    if(!r.ok) throw Object.assign(new Error((j && j.error) || r.statusText), { status:r.status });
    return j;
  }
  const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const two = (en, es) => h('span', {}, en, ' ', h('em', {}, es));
  const when = s => s ? new Date(s).toLocaleString([], { month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }) : '';

  /* ------------------------------------------------------------ Claude's words: paragraphs, `code`, **bold**, code blocks folded */
  function words(text, live){
    const out = h('div', { class:'words' });
    const parts = text.split(/```([^\n`]*)\n?([\s\S]*?)(?:```|$)/);
    for(let i = 0; i < parts.length; i += 3){
      for(const para of parts[i].split(/\n{2,}/)) if(para.trim()){
        const p = h('p');
        for(const [j, bit] of para.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).entries()){
          if(j % 2 === 0) p.append(bit);
          else if(bit[0] === '`') p.append(h('code', {}, bit.slice(1, -1)));
          else p.append(h('b', {}, bit.slice(2, -2)));
        }
        out.append(p);
      }
      if(i + 2 < parts.length){
        const info = (parts[i + 1] || '').trim().split(/\s+/), code = parts[i + 2];
        const file = info[1] || (info[0] === 'html' ? 'index.html' : /\./.test(info[0]) ? info[0] : '');
        const lines = code.split('\n').length;
        out.append(file
          ? h('details', { class:'codeblock' }, h('summary', {}, (live && i + 3 >= parts.length ? '✍️ ' : '📄 ') + file + ' (' + lines + ')'), h('pre', {}, code))
          : h('pre', { class:'snippet' }, code));
      }
    }
    return out;
  }

  /* ------------------------------------------------------------ the list */
  function list(){
    const item = (n, owner, name) => h('button', { class:'item' + (cur && cur.id === n.id && cur.owner === (owner || me.username) ? ' on' : ''), type:'button',
      onclick:() => { location.hash = owner ? '#/s/' + owner + '/' + n.id : '#/' + n.id; } },
      (name ? name + ': ' : '') + (n.topic || 'New app / App nueva'), h('small', {}, when(n.updated)));
    const box = $('.list');
    if(!box) return;
    const f = find.toLowerCase(), hit = n => !f || ((n.topic || '') + ' ' + (n.name || '')).toLowerCase().includes(f);
    box.replaceChildren(...[
      me.role === 'teacher' ? null : h('button', { class:'tbtn big', type:'button', disabled:!info.on, onclick:() => { location.hash = '#/' + newId(); } }, '＋ ', two('New app', 'App nueva')),
      h('input', { class:'find', type:'search', placeholder:'Search / Buscar', value:find, 'aria-label':'Search', oninput:e => { find = e.target.value; list(); $('.find').focus(); } }),
      me.role === 'teacher' ? null : h('h2', {}, two('My apps', 'Mis apps')),
      ...(me.role === 'teacher' ? [] : mine.filter(hit).length ? mine.filter(hit).map(n => item(n)) : [h('div', { class:'none' }, 'None yet / Ninguna todavía')]),
      students.length ? h('h2', {}, two('Students', 'Estudiantes')) : null,
      ...students.filter(hit).map(n => item(n, n.owner, n.name))].filter(Boolean));
  }

  /* ------------------------------------------------------------ the page */
  function bar(){
    return h('div', { class:'bar' },
      h('a', { class:'tbtn', href:'/' }, '← ', two('Classroom', 'Clase')),
      h('b', { class:'title' }, '🤖 AI Apps / Apps con IA'),
      h('span', { class:'grow' }),
      h('span', { class:'saved', role:'status' }));
  }
  const say = (t, bad) => { const s = $('.saved'); if(s){ s.textContent = t; s.classList.toggle('bad', !!bad); } };

  function teacherBox(){
    if(me.role !== 'teacher') return null;
    const keys = h('div', { class:'note' + (info.key || info.gemini ? '' : ' bad') },
      (info.key ? '✓' : '⚠') + ' Claude ' + (info.key ? 'ready' : 'has no key (ANTHROPIC_API_KEY)') + ' · ' + (info.gemini ? '✓' : '⚠') + ' Gemini ' + (info.gemini ? 'ready' : 'has no key (GEMINI_API_KEY, free at aistudio.google.com)') + ' · keys go in Render → Environment.');
    if(!info.key && !info.gemini) return keys;
    return h('div', {}, keys, h('div', { class:'note' }, h('b', {}, 'AI is on for: '),
      ...(info.periods || []).map(x => h('label', { class:'per' }, h('input', { type:'checkbox', checked:!x.off, onchange:async e => {
        try { await api('/claude/off', { method:'POST', body:JSON.stringify({ period:x.period, off:!e.target.checked }) }); x.off = !e.target.checked; say('Saved ✓'); }
        catch(err){ e.target.checked = !e.target.checked; say('⚠ Not saved', true); } } }), ' Period ' + x.period))));
  }

  function draw(){
    const main = h('main', { class:'main' });
    app.replaceChildren(bar(), h('div', { class:'wrap' }, h('nav', { class:'list', 'aria-label':'Apps' }), main));
    list();
    if(!cur){
      main.append(teacherBox() || '', h('div', { class:'empty' }, h('div', {}, '🤖'),
        h('h1', {}, two('Build an app with AI', 'Crea una app con IA')),
        h('p', {}, two('Say what you want to make. The AI writes it, and it runs right here.', 'Di lo que quieres hacer. La IA lo escribe y funciona aquí mismo.')),
        info.on && me.role !== 'teacher' ? h('button', { class:'tbtn big', type:'button', onclick:() => { location.hash = '#/' + newId(); } }, '＋ ', two('New app', 'App nueva'))
          : me.role === 'teacher' ? null : h('p', { class:'bad' }, two('The AI is off right now.', 'La IA está apagada ahora.'))));
      return;
    }
    const log = h('div', { class:'log', 'aria-live':'polite' });
    for(const t of cur.chat) log.append(turn(t));
    if(!cur.chat.length) log.append(h('div', { class:'hello' }, h('b', {}, two('What do you want to build?', '¿Qué quieres crear?')),
      ...['A tip calculator for a restaurant bill', 'Una lista de tareas con casillas', 'A memory card game with emojis'].map(x =>
        h('button', { class:'idea', type:'button', disabled:cur.readonly, onclick:() => { ask.value = x; ask.focus(); } }, x))));
    const ask = h('textarea', { class:'ask', rows:3, maxlength:4000, placeholder:'Tell the AI what to build or change… / Dile a la IA qué crear o cambiar…', 'aria-label':'Message to the AI',
      onkeydown:e => { if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); send(); } } });
    const go = h('button', { class:'tbtn big send', type:'button', onclick:() => send() }, two('Send', 'Enviar'));
    const mic = SR ? h('button', { class:'icon', type:'button', title:'Speak / Hablar', 'aria-label':'Speak instead of typing', onclick:e => listen(e.currentTarget, ask) }, '🎤') : null;
    const frame = h('iframe', { class:'run', title:'Your app', sandbox:'allow-scripts allow-forms allow-modals', srcdoc:bundle(cur.files) });
    const head = h('div', { class:'phead' }, h('b', {}, two('Your app', 'Tu app')), h('span', { class:'grow' }),
      h('button', { class:'tbtn', type:'button', onclick:() => { frame.srcdoc = bundle(cur.files); } }, '↻ ', two('Run again', 'Otra vez')),
      h('button', { class:'tbtn', type:'button', onclick:() => frame.requestFullscreen && frame.requestFullscreen() }, '⛶'),
      h('button', { class:'tbtn', type:'button', disabled:!Object.keys(cur.files).length, onclick:download }, '⬇ .html'),
      cur.readonly ? null : h('button', { class:'tbtn', type:'button', title:'Delete / Borrar', onclick:remove }, '🗑'));
    main.append(
      h('div', { class:'top' }, h('h1', {}, cur.readonly ? cur.name + ': ' : '', cur.topic || 'New app / App nueva')),
      h('div', { class:'split' },
        h('section', { class:'chat' }, log, cur.readonly ? null : h('div', { class:'compose' }, ask, h('div', { class:'btns' }, chooser(), mic, go))),
        h('section', { class:'preview' }, head, h('div', { class:'files' }), frame)));
    fileList();
    log.scrollTop = log.scrollHeight;
    if(!cur.readonly) ask.focus();

    async function send(){
      const q = ask.value.trim();
      if(!q || busy) return;
      const e = engine(), name = who(e).slice(2).trim();
      busy = true; go.disabled = true; ask.value = ''; say(name + ' is working… / ' + name + ' está trabajando…');
      log.querySelector('.hello')?.remove();
      log.append(turn({ role:'user', text:q }));
      const out = h('div', { class:'turn claude' }, h('div', { class:'who' }, who(e)), h('div', { class:'dots' }, '…'));
      log.append(out); log.scrollTop = log.scrollHeight;
      let text = '', tail = null;
      try {
        const r = await fetch('/api/claude/' + cur.id, { method:'POST', credentials:'same-origin', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ q, engine:e }) });
        if(!r.ok){ const j = await r.json().catch(() => ({})); throw Object.assign(new Error(j.error || r.statusText), { status:r.status }); }
        const rd = r.body.getReader(), dec = new TextDecoder();
        let raw = '', last = 0;
        for(;;){
          const { done, value } = await rd.read();
          if(done) break;
          raw += dec.decode(value, { stream:true });
          const cut = raw.indexOf('\u0000');
          text = cut < 0 ? raw : raw.slice(0, cut);
          if(cut >= 0) try { tail = JSON.parse(raw.slice(cut + 1)); } catch(e){}
          if(Date.now() - last > 150){ last = Date.now(); out.replaceChildren(out.firstChild, words(text, true)); log.scrollTop = log.scrollHeight; }
        }
        if(!tail) try { tail = JSON.parse(raw.slice(raw.indexOf('\u0000') + 1)); } catch(e){}
        if(!tail || tail.error) throw new Error((tail && tail.error) || 'ai');
        out.replaceChildren(out.firstChild, words(text));
        cur.chat.push({ role:'user', text:q }, { role:'assistant', text, engine:e }); cur.engine = e;
        if(tail.code && tail.files){ cur.files = tail.files; frame.srcdoc = bundle(cur.files); head.querySelector('button[disabled]')?.removeAttribute('disabled'); fileList(); }
        if(!cur.topic) cur.topic = q.replace(/\s+/g, ' ').slice(0, 60);
        let m = mine.find(x => x.id === cur.id);
        if(!m) mine.unshift(m = { id:cur.id, topic:cur.topic });
        m.updated = new Date().toISOString(); list();
        say(tail.refused ? '⚠ ' + name + ' could not help with that / No puede ayudar con eso' : tail.cut ? '⚠ The answer was too long and got cut. Ask for a smaller change. / Muy largo' : 'Saved ✓ / Guardado ✓', tail.refused || tail.cut);
      } catch(e){
        out.remove(); log.lastChild?.remove(); ask.value = q;
        const other = (info.engines || []).length > 1 ? ' Or switch to the other AI. / O cambia a la otra IA.' : '';
        const why = { hour:'You asked a lot this hour. Try again later. / Muchas preguntas esta hora.', day:'The AI is done for today. / La IA terminó por hoy.', off:'The AI is off right now. / La IA está apagada.',
          busy:name + ' is busy. Try again in a minute. / Está ocupado.' + other, credit:name + ' is out of credit. Tell your teacher. / Avisa a tu maestro.' + other, key:name + ' is not set up. Tell your teacher. / Avisa a tu maestro.' + other,
          login:'Log in again. / Entra otra vez.' }[e.message] || 'Something went wrong. Try again. / Algo salió mal.';
        say('⚠ ' + why, true);
      }
      busy = false; go.disabled = false; ask.focus();
    }
  }
  function fileList(){
    const box = $('.files'); if(!box) return;
    const ks = Object.keys(cur.files || {}).sort();
    box.replaceChildren(...ks.map(k => h('span', { class:'file' }, '📄 ' + k)));
    box.hidden = ks.length < 2;
  }
  function turn(t){
    return t.role === 'user'
      ? h('div', { class:'turn me' }, h('div', { class:'who' }, cur.readonly ? cur.name : 'You / Tú'), h('p', {}, t.text))
      : h('div', { class:'turn claude' }, h('div', { class:'who' }, who(t.engine)), words(t.text));
  }
  /* Claude or Gemini: shown only when both have a key */
  function chooser(){
    if((info.engines || []).length < 2) return null;
    const box = h('div', { class:'engines', role:'radiogroup', 'aria-label':'Which AI / Qué IA' });
    const paint = () => { for(const b of box.children) b.setAttribute('aria-checked', String(b.dataset.e === engine())); };
    for(const e of info.engines) box.append(h('button', { type:'button', role:'radio', 'data-e':e, onclick:() => { pick = e; localStorage.setItem('aiEngine', e); paint(); } }, who(e)));
    paint();
    return box;
  }
  /* the project's files → one page the frame can run: style.css and script.js links are put inline */
  function bundle(files){
    const names = Object.keys(files || {});
    const main = files['index.html'] != null ? 'index.html' : names.find(n => /\.html?$/.test(n));
    if(!main) return names.length ? '<pre style="font:16px monospace;padding:20px">No index.html yet.\nTodavía no hay index.html.</pre>' : blank();
    const dir = main.includes('/') ? main.replace(/[^/]*$/, '') : '';
    const get = href => { const k = (dir + href).replace(/^\.\//, '').replace(/[?#].*$/, ''); return files[k] != null ? files[k] : files[href.replace(/^\.\//, '')]; };
    return files[main]
      .replace(/<link\b[^>]*href=["']([^"':]+)["'][^>]*>/gi, (all, href) => /stylesheet/i.test(all) && get(href) != null ? '<style>\n' + get(href) + '\n</style>' : all)
      .replace(/<script\b([^>]*)src=["']([^"':]+)["']([^>]*)>\s*<\/script>/gi, (all, a, href, b) => get(href) != null ? '<script' + a + b + '>\n' + get(href).replace(/<\/script/gi, '<\\/script') + '\n</script>' : all);
  }
  const blank = () => '<body style="font:18px system-ui;color:#667;display:grid;place-items:center;height:90vh;margin:0;text-align:center">Your app will show up here.<br>Tu app aparecerá aquí.</body>';
  function download(){
    const a = h('a', { href:URL.createObjectURL(new Blob([bundle(cur.files)], { type:'text/html' })), download:(cur.topic || 'app').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) + '.html' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function remove(){
    if(!confirm('Delete this app and its chat?\n¿Borrar esta app y su chat?')) return;
    try { await api('/apps/' + cur.id, { method:'DELETE' }); } catch(e){ say('⚠ Not deleted / No se borró', true); return; }
    mine = mine.filter(x => x.id !== cur.id); cur = null; location.hash = '#/';
  }

  /* ------------------------------------------------------------ voice typing */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  function listen(btn, target){
    if(rec){ rec.stop(); return; }
    rec = new SR(); rec.lang = /^es/.test(navigator.language) ? 'es-MX' : 'en-US'; rec.continuous = true;
    btn.classList.add('on'); btn.textContent = '⏺';
    rec.onresult = e => { for(let i = e.resultIndex; i < e.results.length; i++) if(e.results[i].isFinal) target.value = (target.value ? target.value.replace(/\s*$/, ' ') : '') + e.results[i][0].transcript.trim(); };
    const done = () => { btn.classList.remove('on'); btn.textContent = '🎤'; rec = null; };
    rec.onend = done; rec.onerror = done;
    try { rec.start(); } catch(e){ done(); }
  }

  /* ------------------------------------------------------------ #/<id> or #/s/<owner>/<id> */
  let step = 0;
  async function route(){
    const my = ++step;
    if(rec) rec.stop();
    const m = location.hash.match(/^#\/(?:s\/([\w.-]+)\/)?([a-f0-9]{16,32})$/);
    if(!m) cur = null;
    else {
      const owner = m[1] || me.username, id = m[2], known = owner !== me.username || mine.some(x => x.id === id);
      let d = { data:{} };
      if(known) try { d = await api('/apps/' + encodeURIComponent(owner) + '/' + id); } catch(e){ if(my !== step) return; cur = null; draw(); say('⚠ Could not open that app / No se pudo abrir', true); return; }
      if(my !== step) return;
      let chat = [], files = {}; try { chat = JSON.parse(d.data.chat || '[]'); } catch(e){}
      try { files = d.data.files ? JSON.parse(d.data.files) : d.data.code ? { 'index.html':d.data.code } : {}; } catch(e){}
      cur = { id, owner, name:d.name || '', topic:d.data.topic || '', chat, files, engine:d.data.engine || 'claude', readonly:owner !== me.username };
      if(!cur.readonly && !known && (!info.on || me.role === 'teacher')){ cur = null; history.replaceState(null, '', '#/'); }
    }
    draw();
  }

  (async () => {
    try { me = await api('/me'); } catch(e){
      app.replaceChildren(h('div', { class:'empty', style:{ margin:'60px auto', maxWidth:'500px' } }, h('div', {}, '🤖'), h('b', {}, 'Log in to the Classroom first'), h('br'), h('em', {}, 'Primero entra a la Clase'), h('br'), h('a', { class:'tbtn big', href:'/' }, 'Open the Classroom')));
      return;
    }
    try { info = await api('/claude'); const d = await api('/apps'); mine = d.mine; students = d.students || []; }
    catch(e){ app.textContent = 'Could not load your apps. Refresh to try again. / Actualiza la página.'; return; }
    if(window.SUP) SUP.init(me, 'claude');
    addEventListener('hashchange', route); route();
  })();
})();
