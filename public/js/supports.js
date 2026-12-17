/* =====================================================================
   SUPPORTS: testing accommodations, per student, set by the teacher at /supports.
   A page calls SUP.init(me, 'quiz') once it knows who is logged in; me.supports is
   that student's profile (only they and teachers can see it):
     iep    the student has an IEP: My Calculator starts each part with a comment per step and has the cheat sheet
     read   0 off · 1 read aloud · 2 read aloud twice ("Read again")
     auto   read each question out loud when it opens
     gloss  tap a code word to see what it means (EN/ES)
     es     Spanish first
     prompt minutes between on-task check-ins (0 = off)
     brk    minutes of work between breaks · brkLen minutes per break
     time   1 · 1.5 · 2 (extended time; also no lock at the bell)
     fmt    revised format: bigger text, one thing at a time, fewer choices
     steps  numbered steps / checklist on open tasks
     model  see an example first
     try    hints unlock after one try
   Every student gets the 🙋 I'm stuck button, and the page pings the teacher board.
   ===================================================================== */
(function(){
  const S = window.SUP = { s:{}, page:'', on:false };
  const GLOSS = {
    print:['shows something on the screen', 'muestra algo en la pantalla'],
    input:['asks the user a question and waits for them to type', 'le pregunta al usuario y espera a que escriba'],
    variable:['a name that holds a value, like a labeled box', 'un nombre que guarda un valor, como una caja con etiqueta'],
    string:['text inside quotes, like "hi"', 'texto entre comillas, como "hola"'],
    integer:['a whole number, like 7', 'un número entero, como 7'],
    float:['a number with a decimal point, like 7.5; float() turns text into a number', 'un número con punto decimal, como 7.5; float() convierte texto en número'],
    boolean:['only True or False', 'solo True o False'],
    str:['turns a number into text so you can join it with +', 'convierte un número en texto para unirlo con +'],
    prompt:['the question the user sees inside input()', 'la pregunta que ve el usuario dentro de input()'],
    'True':['the boolean value yes (capital T)', 'el valor boolean sí (T mayúscula)'],
    'False':['the boolean value no (capital F)', 'el valor boolean no (F mayúscula)']
  };
  const css = `.sup-bar{position:fixed;right:14px;bottom:14px;z-index:50;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.sup-bar button{border:0;border-radius:24px;padding:10px 16px;font:700 15px system-ui;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.2);background:#3b4560;color:#fff}
.sup-bar .stuck.on{background:#e0457b}.sup-bar .brk{background:#2fa84f}
.sup-say{border:0;border-radius:16px;padding:2px 10px;margin-left:6px;font:700 13px system-ui;cursor:pointer;background:#e6ebf5;color:#1d2b4f;vertical-align:middle}
.sup-note{position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:60;background:#fff8e1;border:3px solid #ffd43b;border-radius:12px;padding:12px 18px;font:600 17px system-ui;box-shadow:0 4px 16px rgba(0,0,0,.2);max-width:90vw}
.sup-note button{margin-left:10px;border:0;border-radius:8px;padding:6px 12px;font:700 14px system-ui;background:#3776ab;color:#fff;cursor:pointer}
.sup-g{text-decoration:underline dotted 2px #3776ab;cursor:help}
.sup-pop{position:absolute;z-index:70;background:#1d2b4f;color:#fff;border-radius:8px;padding:8px 12px;font:500 15px/1.4 system-ui;max-width:320px}
.sup-pop .es{color:#c9d3e6}
.sup-cover{position:fixed;inset:0;z-index:80;background:rgba(29,43,79,.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font:700 26px system-ui;gap:16px;text-align:center}
.sup-cover button{border:0;border-radius:10px;padding:10px 20px;font:700 18px system-ui;background:#ffd43b;color:#1d2b4f;cursor:pointer}
body.sup-fmt main{font-size:20px}body.sup-fmt .card h2{font-size:24px}body.sup-fmt pre,body.sup-fmt textarea,body.sup-fmt code{font-size:19px!important}
.sup-read{margin:6px 0;padding:8px 12px;border-radius:10px;background:#f4f7fc;font:500 18px/1.7 system-ui;color:#1d2b4f}.sup-read span{border-radius:4px;padding:1px 2px;transition:background .1s}.sup-read span.on{background:#ffd43b}.sup-say.talking{background:#ffd43b!important;color:#1d2b4f!important}
.sup-chip{display:inline-block;border-radius:20px;padding:2px 10px;font:700 13px system-ui;background:#e8f0fb;color:#1d4f86;margin:2px}`;

  let lastPing = 0;
  async function ping(extra){
    try { await fetch('/api/activity', { method:'POST', credentials:'same-origin', headers:{ 'Content-Type':'application/json' },
      body:JSON.stringify({ page:S.page, ...extra }) });
    } catch(e){}
  }
  /* the page calls this whenever the student makes progress (answers, types, runs) */
  S.progress = () => { const now = Date.now(); if(now - lastPing > 15000){ lastPing = now; ping({ progress:true }); } };

  /* read aloud: one button per language; read twice = the button says "again" after the first time */
  /* speak; if a box is given, show the words there and light up each word as it is read */
  let talking = null;   // { btn, box, timer }
  function hush(){
    if(window.speechSynthesis) speechSynthesis.cancel();
    if(talking){ clearInterval(talking.timer); if(talking.box) talking.box.querySelectorAll('.on').forEach(x => x.classList.remove('on')); if(talking.btn) talking.btn.classList.remove('talking'); talking = null; }
  }
  function speak(text, lang, btn, box){
    if(!window.speechSynthesis) return;
    hush();
    const es = lang === 'es';
    /* show the real text (with its : and ==), but say code the way a person would: "colon", "double equals", no "quote" sounds */
    const say = w => w.replace(/!=/g, es ? ' no es igual a ' : ' is not equal to ').replace(/==/g, es ? ' doble igual ' : ' double equals ').replace(/["“”]/g, '')
      .replace(/\(\)/g, '').replace(/:/g, es ? ' dos puntos ' : ' colon ').replace(/\s+/g, ' ').trim();
    const words = String(text).replace(/\s+/g, ' ').trim().split(' ');
    let clean = '', starts = [];
    words.forEach(wd => { const sp = say(wd); starts.push(clean.length); if(sp) clean += sp + ' '; });
    clean = clean.trim();
    const u = new SpeechSynthesisUtterance(clean); u.lang = es ? 'es-US' : 'en-US'; u.rate = .95;
    const v = pickVoice(es); if(v) u.voice = v;
    const me = talking = { btn, box, timer:0 };
    if(btn) btn.classList.add('talking');
    let spans = [];
    if(box){
      box.textContent = ''; box.hidden = false;
      words.forEach(wd => { const sp = document.createElement('span'); sp.textContent = wd; spans.push(sp); box.append(sp, ' '); });
    }
    let cur = -1, heard = false;
    const light = i => { if(i === cur || !spans[i]) return; if(spans[cur]) spans[cur].classList.remove('on'); cur = i; spans[i].classList.add('on'); };
    u.onboundary = e => { if(e.name && e.name !== 'word') return; heard = true; clearInterval(me.timer);
      let i = 0; while(i + 1 < starts.length && starts[i + 1] <= e.charIndex) i++; light(i); };
    /* some voices never send word events: then step through the words on a clock */
    u.onstart = () => { if(!spans.length) return; light(0);
      setTimeout(() => { if(heard || talking !== me) return; let i = 0, left = 0;
        me.timer = setInterval(() => { if(--left > 0) return; light(i); left = Math.max(3, Math.round(spans[i].textContent.length * .75)); if(++i >= spans.length) clearInterval(me.timer); }, 100); }, 500); };
    u.onend = u.onerror = () => { if(talking === me) hush(); };
    speechSynthesis.speak(u);
  }
  /* the most natural voice this computer has: Google / Natural / Enhanced / Premium voices first */
  function pickVoice(es){
    const all = speechSynthesis.getVoices().filter(v => v.lang && v.lang.toLowerCase().startsWith(es ? 'es' : 'en'));
    const score = v => (/natural|neural|premium|enhanced/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 3 : 0)
      + (/samantha|ava|allison|aria|jenny|paulina|monica|sabina/i.test(v.name) ? 2 : 0) + (/(us|mx)$/i.test(v.lang) ? 1 : 0);
    return all.sort((a, b) => score(b) - score(a))[0] || null;
  }
  if(window.speechSynthesis) speechSynthesis.getVoices();   // voices load late in Chrome
  S.say = speak;
  S.sayBtns = (en, es) => {
    if(!S.on) return null;   /* every student can listen; read:2 adds "again" */
    const mk = (t, lang, label) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'sup-say'; b.textContent = '🔊 ' + label;
      let n = 0; b.onclick = e => { e.stopPropagation();
        if(talking && talking.btn === b){ hush(); return; }   /* tap again = stop */
        speak(t, lang, b, box); n++; if(S.s.read >= 2 && n === 1) b.textContent = '🔁 ' + label; }; return b; };
    const w = document.createElement('span'), box = document.createElement('div'); box.className = 'sup-read'; box.hidden = true;
    const order = S.s.es ? [[es, 'es', 'ES'], [en, 'en', 'EN']] : [[en, 'en', 'EN'], [es, 'es', 'ES']];
    order.forEach(([t, l, lab]) => t && w.append(mk(t, l, lab)));
    w.append(box);
    return w;
  };
  /* auto read: the page calls this when a question opens */
  S.auto = (en, es) => { if(S.on && S.s.read && S.s.auto) speak(S.s.es && es ? es : en, S.s.es && es ? 'es' : 'en'); };

  /* glossary: underline code words in the text under el (not inside code, textareas or buttons) */
  S.gloss = el => {
    if(!S.on || !S.s.gloss || !el) return el;
    const words = Object.keys(GLOSS), re = new RegExp('\\b(' + words.join('|') + ')(?:\\(\\))?', 'g');
    const walk = n => {
      if(n.nodeType === 3){
        const t = n.nodeValue; re.lastIndex = 0; if(!re.test(t)) return; re.lastIndex = 0;
        const f = document.createDocumentFragment(); let at = 0, m;
        while((m = re.exec(t))){
          f.append(t.slice(at, m.index));
          const g = document.createElement('span'); g.className = 'sup-g'; g.textContent = m[0]; g.dataset.w = m[1];
          g.onclick = e => { e.stopPropagation(); pop(g); }; f.append(g); at = m.index + m[0].length;
        }
        f.append(t.slice(at)); n.replaceWith(f); return;
      }
      if(n.nodeType === 1 && !/^(PRE|CODE|TEXTAREA|BUTTON|INPUT|SCRIPT|STYLE|IFRAME|LABEL)$/.test(n.tagName) && !n.classList.contains('sup-g')) [...n.childNodes].forEach(walk);
    };
    walk(el); return el;
  };
  function pop(g){
    document.querySelectorAll('.sup-pop').forEach(p => p.remove());
    const [en, es] = GLOSS[g.dataset.w], p = document.createElement('div'); p.className = 'sup-pop';
    p.innerHTML = '<b></b><div></div><div class="es"></div>'; p.children[0].textContent = g.dataset.w;
    p.children[1].textContent = en; p.children[2].textContent = es;
    const r = g.getBoundingClientRect(); p.style.left = (r.left + scrollX) + 'px'; p.style.top = (r.bottom + scrollY + 6) + 'px';
    document.body.append(p); setTimeout(() => document.addEventListener('click', () => p.remove(), { once:true }), 0);
    if(S.s.read) speak(en, 'en');
  }

  function note(en, es, btn){
    document.querySelectorAll('.sup-note').forEach(n => n.remove());
    const n = document.createElement('div'); n.className = 'sup-note';
    n.append(en, document.createElement('br')); const e = document.createElement('span'); e.style.color = '#5b6b8c'; e.textContent = es; n.append(e);
    const ok = document.createElement('button'); ok.textContent = btn || 'OK'; ok.onclick = () => n.remove(); n.append(ok);
    document.body.append(n); if(S.s.read) speak(en, 'en');
    return n;
  }
  function takeBreak(min){
    const c = document.createElement('div'); c.className = 'sup-cover'; let left = Math.round(min * 60);
    const t = document.createElement('div'), back = document.createElement('button');
    back.textContent = '▶ Back to work · Volver al trabajo'; back.onclick = () => { clearInterval(iv); c.remove(); ping({ brk:false, progress:true }); };
    const tick = () => { t.textContent = '⏸ Break · Descanso  ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); if(left-- <= 0){ clearInterval(iv); t.textContent = '⏰ Break is over · Se acabó el descanso'; } };
    const iv = setInterval(tick, 1000); tick();
    const sv = document.createElement('div'); sv.style.font = '500 16px system-ui'; sv.textContent = 'Your work is saved. · Tu trabajo está guardado.';
    c.append(t, sv, back); document.body.append(c); ping({ brk:true });
  }

  S.init = (me, page) => {
    S.page = page; S.s = { ...((me && me.supports) || {}) }; delete S.s.es; delete S.s.auto; delete S.s.brk; delete S.s.brkLen; delete S.s.prompt;   /* English is always the main text (Spanish under it); nothing plays until the student taps 🔊 */ S.on = !!(me && me.role !== 'teacher');
    if(!S.on) return;
    const st = document.createElement('style'); st.textContent = css; document.head.append(st);
    if(S.s.fmt) document.body.classList.add('sup-fmt');
    const bar = document.createElement('div'); bar.className = 'sup-bar';
    const stuck = document.createElement('button'); stuck.className = 'stuck'; let isStuck = false;
    const label = () => { stuck.classList.toggle('on', isStuck); stuck.textContent = isStuck ? '🙋 Help is coming · Ya viene ayuda' : '🙋 I\'m stuck · Necesito ayuda'; };
    stuck.onclick = () => { isStuck = !isStuck; label(); ping({ stuck:isStuck }); }; label(); bar.append(stuck);
    if(S.s.brk){ const b = document.createElement('button'); b.className = 'brk'; b.textContent = '⏸ Break · Descanso'; b.onclick = () => takeBreak(S.s.brkLen || 3); bar.append(b); }
    document.body.append(bar);
    if(S.s.prompt) setInterval(() => note('👀 Check-in: what are you working on right now? Keep going!', 'Revisión: ¿en qué estás trabajando? ¡Sigue así!'), S.s.prompt * 60000);
    if(S.s.brk) setInterval(() => { const n = note('⏸ You have worked ' + S.s.brk + ' minutes. Time for a ' + (S.s.brkLen || 3) + '-minute break.', 'Trabajaste ' + S.s.brk + ' minutos. Toma un descanso de ' + (S.s.brkLen || 3) + ' minutos.', 'Later · Luego');
      const go = document.createElement('button'); go.textContent = '⏸ Break now · Descanso'; go.onclick = () => { n.remove(); takeBreak(S.s.brkLen || 3); }; n.append(go); }, S.s.brk * 60000);
    ping({ progress:true }); setInterval(() => ping({}), 60000);
    document.addEventListener('input', S.progress, true);
  };
  /* small chips telling the student what they have, e.g. on the quiz's first card */
  S.chips = () => {
    if(!S.on) return null; const s = S.s, out = [];
    if(s.time > 1) out.push('⏱ ' + s.time + '× time · tiempo');
    if(s.read) out.push('🔊 Read aloud · Lectura en voz alta');
    if(s.gloss) out.push('📖 Tap underlined words · Toca las palabras subrayadas');
    if(s.brk) out.push('⏸ Breaks · Descansos');
    if(!out.length) return null;
    const d = document.createElement('div'); out.forEach(t => { const c = document.createElement('span'); c.className = 'sup-chip'; c.textContent = t; d.append(c); }); return d;
  };
})();
