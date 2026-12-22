/* The page of the Escape Room Hackathon (/hackathon). Rooms, goals and the game itself: hack.js */
(async function(){
  const $ = id => document.getElementById(id), main = $('main'), KEY = 'hack', { ROOMS } = HACK;
  function h(tag, attrs, ...kids){ const el = document.createElement(tag);
    for(const [k, v] of Object.entries(attrs || {})){ if(v == null || v === false) continue; if(k.startsWith('on')) el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
    el.append(...kids.flat().filter(k => k != null && k !== false)); return el; }
  const both = (en, es) => [en + ' ', h('span', { class:'es' }, es)];
  const api = async (path, method, body) => { const r = await fetch('/api' + path, { method:method || 'GET', credentials:'same-origin', ...(body ? { body:JSON.stringify(body), headers:{ 'Content-Type':'application/json' } } : {}) }); if(!r.ok) throw Object.assign(new Error(r.status), { status:r.status }); return r.json(); };
  const note = (en, es) => main.replaceChildren(h('div', { class:'card' }, h('h2', {}, en), h('div', { class:'es' }, es)));
  const EXAMPLE = ROOMS.map(r => r.example);

  /* ------------------------------------------------------------ running Python. input() stops the program, which runs again with the answers so far */
  const FUNCS = new Set('print input float int str len round range'.split(' ')), KWS = new Set('if elif else while for in and or not True False None def return import from'.split(' '));
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const color = src => src.replace(/(#[^\n]*)|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)|(\b\d+(?:\.\d+)?\b)|([\p{L}_][\p{L}\p{N}_]*)|([=+\-*/<>!%]+)/gu,
    (m, c, str, num, word, op) => { const k = c ? 'c' : str ? 's' : num ? 'n' : op ? 'o' : FUNCS.has(word) ? 'f' : KWS.has(word) ? 'k' : ''; return '\u0001' + k + '\u0002' + m + '\u0003'; });
  const paint = src => esc(color(src)).replace(/\u0001(\w*)\u0002/g, '<span class="$1">').replace(/\u0003/g, '</span>') + '\n';
  let kill = null, runs = 0;
  function screen(){
    const out = h('div', { class:'out', role:'log', 'aria-label':'The game' }), stopB = h('button', { class:'btn stop', type:'button', hidden:true, onclick:() => kill && kill() }, '■ Stop');
    const write = (t, cls) => { if(t) out.append(h('span', { class:cls || null }, t)); out.scrollTop = out.scrollHeight; };
    function play(files, onErr){
      if(kill) kill(); const id = ++runs, answers = [], seed = Math.floor(Math.random() * 1e9); let skip = 0, shown = 0, errs = '', over = false, box = null;
      out.replaceChildren(); stopB.hidden = false; const wait = h('span', { class:'tip' }, '⏳ Python is starting… · Python está empezando…\n'); if(!PY.ready) out.append(wait);
      const end = () => { if(over) return; over = true; wait.remove(); if(box) box.remove(); kill = null; PY.listen(null); stopB.hidden = true; };
      kill = () => { PY.stop(); end(); write('\n■ Stopped · Parado\n', 'tip'); };
      const start = () => PY.send({ id, home:'/home/student', cwd:'/home/student', files, path:'main.py', args:['main.py'], answers:[...answers], piped:false, seed, skip });
      PY.listen(m => { if(over) return;
        if(m.k === 'noload'){ end(); return write('⚠️ Python could not load. Check the internet. · Revisa el internet.\n', 'err'); }
        if(m.id !== id) return;
        if(m.k === 'out'){ wait.remove(); write(m.t, m.err ? 'err' : ''); if(m.err) errs += m.t; shown += m.t.length; if(shown > 20000){ PY.stop(); end(); write('\nToo much to print. · Demasiado texto.\n', 'err'); } }
        else if(m.k === 'need'){ wait.remove(); skip = m.seen; box = h('input', { autocomplete:'off', spellcheck:'false', maxlength:200, 'aria-label':'Your answer · Tu respuesta' }); out.append(box); box.focus(); out.scrollTop = out.scrollHeight;
          box.addEventListener('keydown', e => { if(e.key !== 'Enter' || !box) return; const v = box.value; box.remove(); box = null; write(v + '\n', 'ans'); answers.push(v); start(); }); }
        else if(m.k === 'end'){ end(); const last = [...errs.matchAll(/File "[^"]*room(\d)\.py", line (\d+)/g)].pop(); if(last && onErr) onErr(+last[1] - 1, +last[2]); } });
      start();
    }
    return { out, stopB, play };
  }
  function editor(value, readonly, changed, run){
    const pre = h('pre', { 'aria-hidden':'true' }), nums = h('div', { class:'nums', 'aria-hidden':'true' }), ta = h('textarea', { spellcheck:'false', autocapitalize:'off', autocomplete:'off', maxlength:12000, 'aria-label':'Python code', readonly });
    const scroll = () => { pre.scrollTop = nums.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; };
    const draw = () => { pre.innerHTML = paint(ta.value); const n = ta.value.split('\n').length; nums.replaceChildren(...Array.from({ length:n }, (_, i) => h('i', {}, i + 1))); scroll(); };
    const put = t => { if(!document.execCommand('insertText', false, t)){ ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } };
    ta.value = value; ta.addEventListener('scroll', scroll); ta.addEventListener('input', () => { draw(); changed(ta.value); });
    ta.addEventListener('keydown', e => {
      if(e.key === 'Enter' && (e.ctrlKey || e.metaKey)){ e.preventDefault(); return run(); } if(readonly || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const a = ta.selectionStart, before = ta.value.slice(ta.value.lastIndexOf('\n', a - 1) + 1, a);
      if(e.key === 'Escape') ta.blur(); else if(e.key === 'Tab' && !e.shiftKey){ e.preventDefault(); put('    '); }
      else if(e.key === 'Enter'){ e.preventDefault(); put('\n' + /^ */.exec(before)[0] + (/:\s*(#.*)?$/.test(before) ? '    ' : '')); }
      else if(e.key === 'Backspace' && a === ta.selectionEnd && before && /^ +$/.test(before)){ e.preventDefault(); ta.setSelectionRange(a - ((before.length - 1) % 4 + 1), a); document.execCommand('delete'); } });
    draw(); return { el:h('div', { class:'ed' }, nums, h('div', { class:'code' }, pre, ta)), ta, set(v){ if(ta.value !== v){ ta.value = v; draw(); } }, mark(n){ [...nums.children].forEach((x, i) => x.classList.toggle('bad', i + 1 === n)); } };
  }
  const dots = (n, code) => { const x = HACK.goals(n, code); return h('span', { class:'dots', 'aria-label':x.got.filter(Boolean).length + ' of 3 goals' }, x.got.map(o => o ? '🟢' : '⚪').join('') + (x.star ? '⭐' : '')); };
  const sample = scr => h('button', { class:'btn go', type:'button', onclick:() => scr.play(HACK.files(EXAMPLE)) }, '▶ Sample game · Juego de ejemplo');

  /* ------------------------------------------------------------ student */
  async function student(me){
    let D; try { D = await api('/hack'); } catch(e){ return e.status === 403 ? note('🔒 Not open yet.', 'Todavía no está abierto.') : AUTOSAVE.loadFail(main); }
    if(!D.team) return note('👋 Ask your teacher for a team.', 'Pide un equipo a tu maestro.');
    const saved = h('span', { class:'es', role:'status' }), AS = AUTOSAVE.learn(me.username, { status:AUTOSAVE.show(saved) });
    try { await AS.load(); } catch(e){ return AUTOSAVE.loadFail(main); }
    let my = D.team.me, phase = D.phase, tab = my, code = AS.data.code[KEY] || HACK.starter(my), scr = screen(), ed = null, marks = null, cards = null;
    const rooms = () => D.team.rooms.map((r, i) => !r ? null : i === my ? code : r.code || HACK.starter(i));
    const roomCard = (i, onclick) => { const r = D.team.rooms[i], R = ROOMS[i]; return h(onclick && r ? 'button' : 'div', { class:'room' + (i === my ? ' me' : '') + (onclick && i === tab ? ' on' : '') + (r ? '' : ' off'), type:onclick && r ? 'button' : null, onclick:r ? onclick : null },
      h('b', {}, R.icon + ' ' + (i + 1) + '. ' + (r ? r.name : '—')), R.en, h('div', { class:'es' }, R.es), r ? dots(i, i === my ? code : r.code) : ''); };
    function drawCards(){ if(cards) cards.replaceChildren(...ROOMS.map((_, i) => roomCard(i, phase === 'code' ? () => { tab = i; draw(); } : null))); }
    function drawGoals(){ if(!marks) return; const R = ROOMS[tab], src = rooms()[tab], x = HACK.goals(tab, src);
      marks.replaceChildren(...[...R.goals, R.star].map((o, i) => { const ok = i < 3 ? x.got[i] : x.star; return h('li', { class:ok ? 'ok' : null }, (ok ? '✅ ' : i < 3 ? '⬜ ' : '⭐ ') + o.en, h('div', { class:'es' }, o.es)); })); }
    function draw(){
      if(kill) kill(); ed = null; marks = null; cards = h('div', { class:'rooms' }); scr = screen(); drawCards();
      const demo = D.demo ? h('div', { class:'row', style:'margin-bottom:12px' }, h('span', { class:'es' }, 'Test account:'), ...['plan', 'code', 'play'].map(p => h('button', { class:'btn' + (p === phase ? ' on' : ''), type:'button', onclick:() => { phase = p; draw(); } }, p))) : '';
      const title = D.team.name || 'Team ' + D.team.n;
      if(phase === 'plan'){
        const inp = h('input', { class:'name', maxlength:30, value:D.team.name || '', 'aria-label':'Team name · Nombre del equipo', placeholder:'Team name · Nombre' }), say = h('span', { class:'es', role:'status' });
        const send = async () => { try { D.team.name = (await api('/hack', 'PUT', { name:inp.value })).name; say.textContent = '✓ Saved · Guardado'; } catch(e){ say.textContent = '⚠️ Not saved · Sin guardar'; } };
        inp.addEventListener('keydown', e => { if(e.key === 'Enter') send(); });
        return main.replaceChildren(demo, h('div', { class:'card' }, h('h2', {}, ...both('Team ' + D.team.n, 'Equipo ' + D.team.n)), cards, h('div', { class:'row' }, inp, h('button', { class:'btn on', type:'button', onclick:send }, 'Save · Guardar'), say)),
          h('div', { class:'card' }, h('div', { class:'row', style:'margin-bottom:10px' }, sample(scr), scr.stopB), scr.out));
      }
      if(phase === 'play'){
        const games = D.games || [{ n:D.team.n, name:D.team.name, rooms:rooms() }], now = h('h2', {}, ...both('Pick a game', 'Elige un juego'));
        return main.replaceChildren(demo, h('div', { class:'work' }, h('div', { class:'card' }, now, ...games.map(x => h('button', { class:'btn', type:'button', style:'display:block;width:100%;text-align:left;margin-top:8px', onclick:() => { now.textContent = '▶ ' + (x.name || 'Team ' + x.n); scr.play(HACK.files(x.rooms)); } }, '🗝️ ' + (x.name || 'Team ' + x.n)))),
          h('div', { class:'card' }, scr.out, h('div', { class:'row', style:'margin-top:10px' }, scr.stopB))));
      }
      const mine = tab === my, R = ROOMS[tab], onErr = (room, line) => { if(room !== tab){ tab = room; const old = scr.out; draw(); scr.out.replaceChildren(...old.childNodes); } ed.mark(line); };
      const runMine = () => { ed.mark(0); scr.play(HACK.files(rooms(), tab), onErr); };
      marks = h('ul', { class:'goals' }); ed = editor(rooms()[tab], !mine, v => { code = v; AS.code(KEY, v); ed.mark(0); drawGoals(); drawCards(); SUP.progress(); }, runMine);
      const ex = h('pre', { class:'ex', hidden:true }); ex.innerHTML = paint(R.example);
      main.replaceChildren(demo, h('div', { class:'row', style:'margin-bottom:10px' }, h('b', { class:'grow' }, '🗝️ ' + title), saved), cards, h('div', { class:'work' },
        h('div', { class:'card' }, h('h2', {}, R.icon + ' ' + (mine ? 'My room' : (D.team.rooms[tab].name + "'s room")) + ' ', h('span', { class:'es' }, mine ? 'Mi cuarto' : 'Solo leer')), marks, SUP.sayBtns(R.goals.map(x => x.en).join('. '), R.goals.map(x => x.es).join('. ')) || '',
          h('div', {}, '🚪 ', h('code', {}, 'door = "open"'), ' ', ...both('opens your room', 'abre tu cuarto')), ed.el,
          h('div', { class:'row' }, h('button', { class:'btn go', type:'button', onclick:runMine }, mine ? '▶ Run my room · Correr' : '▶ Run this room · Correr'), h('button', { class:'btn', type:'button', onclick:() => { ex.hidden = !ex.hidden; } }, '👀 Example · Ejemplo')), ex),
        h('div', { class:'card' }, h('div', { class:'row', style:'margin-bottom:10px' }, h('button', { class:'btn on', type:'button', onclick:async () => { await poll(); ed.mark(0); scr.play(HACK.files(rooms()), onErr); } }, '🎮 Play the team game · Jugar'), scr.stopB), scr.out)));
      drawGoals();
    }
    // teammates' rooms and what the teacher opened, every 10 seconds
    async function poll(){ let n; try { n = await api('/hack'); } catch(e){ return; } if(!n.team){ if(D.team) location.reload(); return; }
      const moved = n.team.me !== my || n.team.n !== D.team.n, next = !D.demo && n.phase !== phase, late = phase === 'play' && !kill && JSON.stringify(n.games) !== JSON.stringify(D.games); D = n;
      if(moved){ my = n.team.me; tab = my; if(!HACK.started(0, code)) code = HACK.starter(my); } if(next) phase = n.phase;
      if(moved || next || late) return draw(); drawCards(); if(phase === 'code' && tab !== my && ed && D.team.rooms[tab]){ ed.set(rooms()[tab]); drawGoals(); } }
    setInterval(() => { if(!document.hidden) poll(); }, 10000); draw();
  }

  /* ------------------------------------------------------------ teacher */
  async function teacher(){
    let periods = []; try { periods = await api('/room'); } catch(e){ return note('Could not load the classes.', ''); }
    let period = periods[0], D = null, sel = null; const scr = screen(), msg = h('span', { class:'es', role:'status' }), box = h('div', {}), playing = h('h2', {}, 'Game');
    const load = async () => { const p = period, d = await api('/hack/' + p); if(p === period) D = d; };
    const save = async b => { try { D = await api('/hack/' + period, 'PUT', b); msg.textContent = '✓ Saved'; } catch(e){ msg.textContent = '⚠️ Not saved. Try again.'; await load().catch(() => {}); } draw(); };
    const name = u => (D.students.find(s => s.username === u) || { name:u }).name;
    function pick(t, i){          // t: a team's number, or -1 for the bench (i = username)
      if(!sel){ if(t >= 0 && !D.teams[t].slots[i] || false){ sel = { t, i }; } else sel = { t, i }; return draw(); }
      const a = sel, teams = D.teams.map(x => [...x.slots]); sel = null; if(a.t === t && a.i === i || a.t < 0 && t < 0) return draw();
      const get = (t, i) => t < 0 ? i : teams[t][i], A = get(a.t, a.i), B = get(t, i); if(a.t >= 0) teams[a.t][a.i] = B; if(t >= 0) teams[t][i] = A; save({ teams });
    }
    function draw(){
      const used = new Set(D.teams.flatMap(t => t.slots)), bench = D.students.filter(s => !used.has(s.username)), same = (t, i) => sel && sel.t === t && sel.i === i, slots = () => D.teams.map(t => [...t.slots]);
      box.replaceChildren(h('div', { class:'row', style:'margin-bottom:12px' }, ...periods.map(p => h('button', { class:'btn' + (p === period ? ' on' : ''), type:'button', onclick:async () => { period = p; sel = null; msg.textContent = ''; try { await load(); draw(); } catch(e){ msg.textContent = '⚠️ Could not load.'; } } }, 'Period ' + p)), h('span', { class:'grow' }), msg),
        h('div', { class:'card row' }, h('b', {}, 'Students see:'), ...[['plan', '1. Plan'], ['code', '2. Code'], ['play', '3. Play every game']].map(([k, t]) => h('button', { class:'btn' + (D.phase === k ? ' on' : ''), type:'button', onclick:() => save({ phase:k }) }, t)), h('span', { class:'es' }, D.open ? 'Open for this class' : '🔒 Hidden. Show it in Classwork.')),
        h('p', { class:'es' }, 'To move someone: click them, then click the place they go. 🟢 = goals done.'),
        h('div', { class:'teams' }, ...D.teams.map((t, n) => h('div', { class:'card' }, h('div', { class:'row' }, h('b', { class:'grow' }, 'Team ' + (n + 1) + (t.name ? ': ' + t.name : '')), h('button', { class:'btn go', type:'button', onclick:() => { playing.textContent = 'Team ' + (n + 1) + (t.name ? ': ' + t.name : ''); scr.play(HACK.files(t.slots.map((u, i) => u ? D.code[u] || HACK.starter(i) : null))); scr.out.scrollIntoView({ block:'nearest' }); }, 'aria-label':'Play team ' + (n + 1) }, '▶')),
          ...t.slots.map((u, i) => h('button', { class:'slot' + (same(n, i) ? ' sel' : ''), type:'button', onclick:() => pick(n, i) }, h('span', {}, ROOMS[i].icon), h('span', { class:'grow' }, u ? name(u) : '— empty —'), u ? dots(i, D.code[u]) : '')))),
          h('div', { class:'card' }, h('div', { class:'row' }, h('button', { class:'btn', type:'button', onclick:() => save({ teams:[...slots(), [null, null, null, null]] }) }, '＋ Team'), D.teams.length && D.teams.at(-1).slots.every(u => !u) ? h('button', { class:'btn', type:'button', onclick:() => save({ teams:slots().slice(0, -1) }) }, '－ Empty team') : ''))),
        h('div', { class:'card bench' }, h('b', {}, 'Not on a team'), h('div', {}, ...bench.map(s => h('button', { class:'slot' + (same(-1, s.username) ? ' sel' : ''), type:'button', onclick:() => pick(-1, s.username) }, s.name)), h('button', { class:'slot', type:'button', onclick:() => sel && sel.t >= 0 ? pick(-1, null) : 0 }, '⬇ Take off team'))));
    }
    main.replaceChildren(box, h('div', { class:'card' }, playing, h('div', { class:'row', style:'margin-bottom:10px' }, sample(scr), scr.stopB), scr.out));
    try { await load(); draw(); } catch(e){ note('Could not load the teams.', ''); return; }
    setInterval(async () => { if(document.hidden || sel) return; const was = JSON.stringify(D); try { await load(); } catch(e){ return; } if(!sel && JSON.stringify(D) !== was) draw(); }, 10000);
  }

  let me; try { me = await api('/me'); me = me.user || me; } catch(e){ return note('Log in first.', 'Entra primero.'); }
  $('who').textContent = me.name; SUP.init(me, KEY); PY.open();
  if(me.role === 'teacher') teacher(); else student(me);
})();
