/* =====================================================================
   CLASSROOM — the front page (/), set out like Google Classroom: one
   class per period, each with Stream, Classwork, People and Grades.
   The tools (block editor, Learn, Design, HTML) open from Classwork.

   Routes (after #):
     #/                  teacher: a card per class; student: their class
     #/c/<p>             Stream: the teacher's posts, and work due soon
     #/c/<p>/work        Classwork: topics, each with assignments and materials
     #/c/<p>/people      People (teacher)
     #/c/<p>/grades      Grades (teacher: everyone; student: My work)

   Old editor links (/#/p/<id>, /#/class, /#/teacher) go on to /studio.
   ===================================================================== */
(function(){
  if(/^#\/(p\/|class|teacher)/.test(location.hash)) return location.replace('/studio' + location.hash);
  const { h, $ } = UI;
  const { pointsOf, ITEMS, ASSIGNMENTS, TOPICS, custom, topicsWith, studentData, status } = CLASSWORK;
  const app = $('#app');
  let me = null, current = '', periods = [], room = null, mine = null;
  const L = o => o == null ? '' : typeof o === 'string' ? o : (I18N.lang === 'es' && o.es) || o.en;

  const W = {
    app:{ en:'MESA Code Studio', es:'MESA Code Studio' }, cls:{ en:'Computer Science', es:'Ciencias de la computación' },
    period:{ en:'Period', es:'Período' }, stream:{ en:'Stream', es:'Novedades' }, work:{ en:'Classwork', es:'Trabajo de clase' },
    people:{ en:'People', es:'Personas' }, grades:{ en:'Grades', es:'Calificaciones' }, myWork:{ en:'My work', es:'Mi trabajo' },
    upcoming:{ en:'Upcoming', es:'Próximas entregas' }, noDue:{ en:'No work due soon', es:'No hay trabajo pendiente' },
    viewAll:{ en:'View all', es:'Ver todo' }, announce:{ en:'Announce something to your class', es:'Anuncia algo a tu clase' },
    post:{ en:'Post', es:'Publicar' }, allClasses:{ en:'Post to all my classes', es:'Publicar en todas mis clases' },
    noPosts:{ en:'This is where your class talks. Posts from your teacher show up here.', es:'Aquí habla tu clase. Los anuncios de tu maestro aparecen aquí.' },
    del:{ en:'Delete', es:'Eliminar' }, sureDel:{ en:'Delete this post?', es:'¿Eliminar esta publicación?' },
    due:{ en:'Due', es:'Entrega' }, assignment:{ en:'Assignment', es:'Tarea' }, material:{ en:'Material', es:'Material' },
    open:{ en:'Open', es:'Abrir' }, progress:{ en:'Student progress', es:'Progreso de estudiantes' },
    hide:{ en:'Hide from students', es:'Ocultar a estudiantes' }, show:{ en:'Show to students', es:'Mostrar a estudiantes' },
    hidden:{ en:'Hidden', es:'Oculto' }, setDue:{ en:'Due date', es:'Fecha de entrega' }, clear:{ en:'No due date', es:'Sin fecha' },
    none:{ en:'Assigned', es:'Asignado' }, started:{ en:'Started', es:'Empezado' }, done:{ en:'Done', es:'Hecho' },
    missing:{ en:'Missing', es:'Falta' }, teachers:{ en:'Teachers', es:'Maestros' }, students:{ en:'Students', es:'Estudiantes' },
    dashboard:{ en:'Teacher dashboard', es:'Panel del maestro' }, name:{ en:'Name', es:'Nombre' },
    yourClasses:{ en:'Your classes', es:'Tus clases' }, newTab:{ en:'opens in a new tab', es:'se abre en otra pestaña' },
    lastIn:{ en:'Last login', es:'Último ingreso' }, never:{ en:'never', es:'nunca' }, avg:{ en:'Class average', es:'Promedio de la clase' },
    create:{ en:'Create assignment', es:'Crear tarea' }, title:{ en:'Title', es:'Título' }, instructions:{ en:'Instructions (optional)', es:'Instrucciones (opcional)' },
    topic:{ en:'Topic', es:'Tema' }, noTopic:{ en:'Assignments', es:'Tareas' }, assign:{ en:'Assign', es:'Asignar' }, save:{ en:'Save', es:'Guardar' },
    cancel:{ en:'Cancel', es:'Cancelar' }, toAll:{ en:'Assign to all my classes', es:'Asignar a todas mis clases' },
    viewA:{ en:'View assignment', es:'Ver tarea' }, yourWork:{ en:'Your work', es:'Tu trabajo' }, addFile:{ en:'Add HTML file', es:'Añadir archivo HTML' },
    turnIn:{ en:'Turn in', es:'Entregar' }, unsubmit:{ en:'Unsubmit', es:'Anular entrega' }, turnedIn:{ en:'Turned in', es:'Entregado' },
    giveBack:{ en:'Give back', es:'Devolver' }, giveBackT:{ en:'Unlock it so the student can change it', es:'Desbloquéalo para que el estudiante lo cambie' },
    allIn:{ en:'Turn in all', es:'Entregar todos' }, sureAllIn:{ en:'Turn in and lock every student’s game in this class?', es:'¿Entregar y bloquear el juego de cada estudiante de esta clase?' },
    sureGame:{ en:'Turn in your game? You can still play it, but not change it.', es:'¿Entregar tu juego? Todavía puedes jugarlo, pero no cambiarlo.' },
    gameLocked:{ en:'Locked. You can still play it. To change it, ask your teacher to give it back.', es:'Bloqueado. Todavía puedes jugarlo. Para cambiarlo, pide a tu maestro que te lo devuelva.' },
    noGame:{ en:'No game yet', es:'Aún no hay juego' },
    seeSite:{ en:'See it', es:'Verlo' },
    review:{ en:'Review all', es:'Revisar todo' }, reviewT:{ en:'Look through every student’s page in one tab, with their progress and the rubric level', es:'Revisa la página de cada estudiante en una pestaña, con su progreso y el nivel de la rúbrica' },
    quizMode:{ en:'Quiz mode', es:'Modo examen' }, quizOn:{ en:'On', es:'Activado' }, quizOff:{ en:'Off', es:'Desactivado' }, quizAllOn:{ en:'Turn on for all', es:'Activar para todos' }, quizAllOff:{ en:'Turn off for all', es:'Desactivar para todos' },
    quizT:{ en:'On: students can open only what you pick here. All their other work, notes and games are closed. Nothing is deleted.', es:'Activado: los estudiantes solo pueden abrir lo que elijas aquí. Todo su otro trabajo, notas y juegos están cerrados. No se borra nada.' },
    quizPy:{ en:'Python quizzes', es:'Exámenes de Python' }, quizCalc:{ en:'My Calculator', es:'Mi calculadora' },
    quizS:{ en:'Quiz time! Your other work is closed until the quiz is over.', es:'¡Hora del examen! Tu otro trabajo está cerrado hasta que termine el examen.' },
    lockEdit:{ en:'Lock editing', es:'Bloquear cambios' }, unlockEdit:{ en:'Unlock editing', es:'Desbloquear cambios' },
    lockT:{ en:'Students in this class can open their page but not change it, turn it in or unsubmit it', es:'Los estudiantes de esta clase pueden abrir su página pero no cambiarla, entregarla ni anular la entrega' },
    sureLock:{ en:'Lock this assignment for the whole class? Students can still open and read their page, but nobody can change it, turn it in or unsubmit it until you unlock it.', es:'¿Bloquear esta tarea para toda la clase? Los estudiantes pueden abrir y leer su página, pero nadie puede cambiarla, entregarla ni anular la entrega hasta que la desbloquees.' },
    sureUnlock:{ en:'Unlock this assignment? Students in this class can change their page again.', es:'¿Desbloquear esta tarea? Los estudiantes de esta clase pueden cambiar su página otra vez.' },
    lockedS:{ en:'Locked by your teacher', es:'Bloqueado por tu docente' },
    extOn:{ en:'Extension', es:'Extensión' }, extOff:{ en:'Locked', es:'Bloqueado' },
    extOnT:{ en:'Give this student an extension: they can keep working while the class is locked', es:'Dar una extensión: puede seguir trabajando aunque la clase esté bloqueada' },
    extOffT:{ en:'End the extension: lock this student’s page again', es:'Terminar la extensión: bloquear su página otra vez' },
    hintsAll:{ en:'Hints: everyone', es:'Pistas: todos' }, hintsBehind:{ en:'Hints: behind only', es:'Pistas: solo atrasados' },
    hintsBehindT:{ en:'Hints only for students with under half of Parts 1–3 ticked', es:'Pistas solo para quienes tienen menos de la mitad de las Partes 1–3' },
    sureHintsBehind:{ en:'Add ✏️ To do hints for these students (under half of Parts 1–3 done)? Old hints are replaced; their pages look the same.', es:'¿Agregar pistas ✏️ To do a estos estudiantes (menos de la mitad de las Partes 1–3)? Las pistas viejas se reemplazan; sus páginas se ven igual.' },
    hintOneT:{ en:'Add ✏️ To do hints to this student’s code', es:'Agregar pistas ✏️ To do al código de este estudiante' }, behindT:{ en:'Behind: under half of Parts 1–3', es:'Atrasado: menos de la mitad de las Partes 1–3' },
    sureHintOne:{ en:'Add ✏️ To do hints to the resume of', es:'¿Agregar pistas ✏️ To do al currículum de' }, page:{ en:'page', es:'página' }, hintsT:{ en:'Put a ✏️ To do comment in each student’s code for every box not ticked yet (Parts 1–3)', es:'Poner un comentario ✏️ To do en el código de cada estudiante por cada casilla sin marcar (Partes 1–3)' },
    sureHints:{ en:'Add ✏️ To do hints to every resume in this class that is started and not turned in? Old hints are replaced; the pages look the same.', es:'¿Agregar pistas ✏️ To do a cada currículum empezado y no entregado de esta clase? Las pistas viejas se reemplazan; las páginas se ven igual.' },
    hintsDone:{ en:'hints added to', es:'pistas agregadas a' }, pages:{ en:'pages', es:'páginas' }, openEditor:{ en:'Open in the editor', es:'Abrir en el editor' },
    needs:{ en:'Your page needs:', es:'Tu página necesita:' }, notStarted:{ en:'not started', es:'sin empezar' },
    editorHint:{ en:'Click the file to open the editor.', es:'Haz clic en el archivo para abrir el editor.' },
    character:{ en:'Your character', es:'Tu personaje' }, noCharacter:{ en:'Your teacher will give you a character.', es:'Tu maestro te dará un personaje.' },
    characterL:{ en:'Character', es:'Personaje' }, sharedMe:{ en:'Shared with you', es:'Compartido contigo' },
    sharedWith:{ en:'Shared with', es:'Compartido con' }, shareHint:{ en:'Open your page and click 👥 Share to type in it with classmates.', es:'Abre tu página y haz clic en 👥 Compartir para escribir en ella con compañeros.' },
    helping:{ en:'Typing in', es:'Escribe en' }, startHint:{ en:'It starts as a page about Mario. Change everything to your character.', es:'Empieza como una página sobre Mario. Cámbialo todo a tu personaje.' },
    addGame:{ en:'Add a game', es:'Añadir un juego' }, addFirst:{ en:'Add a classmate’s game to give feedback on.', es:'Añade el juego de un compañero para comentarlo.' },
    removeGame:{ en:'Remove', es:'Quitar' }, noGames:{ en:'No more classmates’ games.', es:'No hay más juegos de compañeros.' },
    playHint:{ en:'Press the flag to play.', es:'Presiona la bandera para jugar.' },
    slip:{ en:'Feedback slip', es:'Tarjeta de comentarios' }, levelQ:{ en:'What level is the game at?', es:'¿En qué nivel está el juego?' },
    slipMissing:{ en:'Fill out every box, pick a level, then send.', es:'Llena cada casilla, elige un nivel y envía.' },
    submitSlip:{ en:'Submit feedback', es:'Enviar comentarios' }, slipSent:{ en:'Feedback sent!', es:'¡Comentarios enviados!' },
    noSlips:{ en:'No slips yet', es:'Aún no hay tarjetas' }, seeSlip:{ en:'Read the slip', es:'Leer la tarjeta' },
    late:{ en:'late', es:'tarde' }, needFile:{ en:'Add your .html file, then turn it in.', es:'Añade tu archivo .html y luego entrégalo.' },
    tooBig:{ en:'That file is too big (400 KB at most).', es:'Ese archivo es muy grande (máximo 400 KB).' },
    notHtml:{ en:'Pick an .html file.', es:'Elige un archivo .html.' }, studentWork:{ en:'Student work', es:'Trabajo de los estudiantes' },
    edit:{ en:'Edit', es:'Editar' }, sureDelA:{ en:'Delete this assignment and the work turned in for it?', es:'¿Eliminar esta tarea y el trabajo entregado?' },
    page:{ en:'Page', es:'Página' }, code:{ en:'Code', es:'Código' }, close:{ en:'Close', es:'Cerrar' }, back:{ en:'Classwork', es:'Trabajo de clase' },
    noWork:{ en:'Nothing attached yet', es:'Nada adjunto todavía' }, openWork:{ en:'Open their work', es:'Abrir su trabajo' },
    drive:{ en:'My Drive', es:'Mi unidad' }, notes:{ en:'Notes', es:'Notas' }, forL:{ en:'For', es:'Para' }, everyone:{ en:'All students', es:'Todos los estudiantes' },
    points:{ en:'points', es:'puntos' }, pointsL:{ en:'Points', es:'Puntos' }, ungraded:{ en:'Ungraded', es:'Sin calificar' },
    grade:{ en:'Grade', es:'Calificación' }, graded:{ en:'Graded', es:'Calificado' },
    comments:{ en:'Private comments', es:'Comentarios privados' }, addComment:{ en:'Add a private comment…', es:'Añade un comentario privado…' },
    send:{ en:'Send', es:'Enviar' }, outOf:{ en:'out of', es:'de' }, avgGrade:{ en:'Average', es:'Promedio' }
  };
  const w = k => L(W[k]);
  const COLORS = ['#1e8e3e', '#1967d2', '#d93025', '#e37400', '#9334e6', '#129eaf', '#c26401', '#5f6368'];
  const color = p => COLORS[[...String(p)].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length];

  /* ---------------------------------------------------------------- api */
  async function api(path, opts={}){
    const r = await fetch('/api' + path, { credentials:'same-origin', ...opts, headers:{ ...(opts.body ? { 'Content-Type':'application/json' } : {}) } });
    if(r.status === 401 && path !== '/login'){ if(me){ me = null; current = ''; route(); } throw Object.assign(new Error('login'), { status:401 }); }
    const j = (r.headers.get('content-type') || '').includes('json') ? await r.json() : null;
    if(!r.ok) throw Object.assign(new Error((j && j.error) || r.statusText), { status:r.status });
    return j;
  }
  const put = (path, body, method='PUT') => api(path, { method, body:JSON.stringify(body) });

  /* a student's own work, from the tools' own saves and their turned-in assignments */
  async function loadMine(period){
    const [l, d, ps, cg, ...subs] = await Promise.all([api('/learn').catch(() => ({})), api('/design').catch(() => ({})), api('/projects').catch(() => []),
      api('/class/games').catch(() => ({ given:[], people:[] })),
      ...room.assignments.map(a => api('/room/' + period + '/assignments/' + a.id + '/work').catch(() => null))]);
    const by = {};
    room.assignments.forEach((a, i) => { const x = subs[i]; if(x) by[a.id] = subOf(x); });
    mine = studentData(l && l.data, d && d.data, ps, by, me.locked, cg.given || []);
    // classmates' games, to play and fill out a feedback slip for
    classmates = (cg.people || []).filter(u => u.username !== me.username)
      .flatMap(u => u.projects.filter(p => p.blocks > 0).map(p => ({ ...p, ownerName:u.name, done:(cg.given || []).includes(p.id) })));
    myGames = (Array.isArray(ps) ? ps : []).filter(p => p.stats && p.stats.blocks > 0).sort((a, b) => b.stats.blocks - a.stats.blocks);
  }
  // what status() needs from one student's work on an assignment
  let myGames = [], classmates = [];
  // a game: its picture and name; opens it in the editor (a teacher can open anyone's)
  const gameTile = (g, extra) => h('a', { class:'cr-game', href:'/studio#/p/' + g.id, title:g.name },
    g.thumb ? h('img', { src:g.thumb, alt:'' }) : h('span', { class:'cr-game-blank' }, '◆'), h('span', { class:'cr-game-n' }, g.name), extra || null);
  const subOf = x => ({ turnedIn:x.turnedIn, at:x.at, files:x.files.length, grade:x.grade });
  // every item in this class: the built-in ones and the teacher's own assignments
  // quiz mode: a student sees only the quizzes
  const inQuiz = () => !!(me && me.role !== 'teacher' && room && room.quiz), onlyQuiz = l => inQuiz() ? l.filter(it => (room.quizItems || []).includes(it.id)) : l;
  const allItems = () => onlyQuiz([...room.assignments.map(custom), ...ITEMS]);
  const allAssignments = () => onlyQuiz([...room.assignments.map(custom), ...ASSIGNMENTS]);

  /* ---------------------------------------------------------- helpers */
  const today = () => new Date().toISOString().slice(0, 10);
  const fmtDate = s => new Date(s + (s.length === 10 ? 'T12:00:00' : '')).toLocaleDateString(I18N.lang === 'es' ? 'es' : 'en', { month:'short', day:'numeric' });
  const fmtWhen = s => { const d = new Date(s); return d.toLocaleDateString(I18N.lang === 'es' ? 'es' : 'en', { month:'short', day:'numeric' }) + ', ' + d.toLocaleTimeString(I18N.lang === 'es' ? 'es' : 'en', { hour:'numeric', minute:'2-digit' }); };
  // a teacher's own assignment carries its due date; a built-in one has the class's setting, or its own default (`due` in classwork.js)
  const canLock = it => !!it.site || Object.hasOwn(CLASSWORK.PYWORK, it.id);   // typed pages, Python labs and quizzes
  const setting = it => it.custom ? { due:it.custom.due } : (room && room.work[it.id]) || { ...(it.due ? { due:it.due } : {}), ...(it.hidden ? { hidden:true } : {}) };
  // it.only: an item for just these students (the teacher sees it, with their names)
  // SEE_ALL: test accounts that see every item, hidden ones and one-student ones too (not the teacher-only items, only:[])
  const SEE_ALL = ['student2'];
  const visible = it => me.role === 'teacher' || (SEE_ALL.includes(me.username) ? !it.only || it.only.length > 0
    : (!setting(it).hidden || (it.peek || []).includes(me.username)) && (!it.only || it.only.includes(me.username)));
  // a teacher's assignment given to some students only: their names (none = the whole class)
  const forNames = a => a && Array.isArray(a.to) && a.to.length ? a.to.map(u => ((room.students || []).find(k => k.username === u) || { name:u }).name) : null;
  const isFor = (a, username) => !a || !Array.isArray(a.to) || !a.to.length || a.to.includes(username);
  const avatar = (name, c) => h('span', { class:'cr-av', style:{ background:c || '#5f6368' } }, (name || '?').trim()[0].toUpperCase());
  // post text: line breaks kept, links clickable, nothing else is HTML
  function richText(s){
    const out = h('div', { class:'cr-post-text' });
    for(const part of String(s).split(/(https?:\/\/[^\s<]+)/g))
      out.append(/^https?:\/\//.test(part) ? h('a', { href:part, target:'_blank', rel:'noopener' }, part) : part);
    return out;
  }
  function stateChip(st, it){
    const due = setting(it).due;
    if(!st) return null;
    if(st.graded) return h('span', { class:'cr-chip graded' }, st.points ? st.grade + ' / ' + st.points : '✓ ' + w('graded'));
    if(st.state === 'done') return h('span', { class:'cr-chip done' }, '✓ ' + (it.custom || it.turnin || it.site ? w('turnedIn') : w('done')) + (st.late ? ' · ' + w('late') : ''));
    if(due && due < today()) return h('span', { class:'cr-chip late' }, w('missing'));
    return h('span', { class:'cr-chip' + (st.state === 'started' ? ' started' : '') }, st.state === 'started' ? w('started') + ' · ' + st.text : w('none'));
  }
  const bar = pct => h('span', { class:'cr-bar' }, h('i', { style:{ width:pct + '%' } }));

  /* -------------------------------------------------------------- chrome */
  const langBtn = () => h('button', { class:'btn ghost lang', type:'button', title:'English / Español', onclick:() => { I18N.set(I18N.lang === 'es' ? 'en' : 'es'); route(true); } }, I18N.lang === 'es' ? 'EN' : 'ES');
  const quizNote = () => inQuiz() ? h('div', { class:'cr-quiz-s', role:'status' }, '🔒 ' + w('quizS')) : '';
  function topbar(period, tab){
    const tabs = period ? [['', w('stream')], ['work', w('work')], ...(me.role === 'teacher' ? [['people', w('people')], ['grades', w('grades')]] : [['grades', w('myWork')]])] : [];
    return h('header', { class:'cr-top' },
      h('a', { class:'cr-logo', href:'#/' }, h('span', { class:'cr-logo-mark' }, '◆'), h('span', { class:'cr-logo-t' },
        period ? [h('b', {}, w('cls')), h('small', {}, w('period') + ' ' + period)] : h('b', {}, w('app')))),
      h('nav', { class:'cr-tabs' }, ...tabs.map(([id, label]) => h('a', { class:'cr-tab' + (id === tab ? ' on' : ''), href:'#/c/' + period + (id ? '/' + id : '') }, label))),
      h('span', { class:'grow' }), ...(inQuiz() ? [] : [h('a', { class:'btn ghost cr-drive', href:'/notes' }, '📝 ' + w('notes')), h('a', { class:'btn ghost cr-drive', href:'/code' }, '🐍 Python'), h('a', { class:'btn ghost cr-drive', href:'/claude' }, '🤖 Claude')]), me.role === 'teacher' || inQuiz() ? null : h('a', { class:'btn ghost cr-drive', href:'/drive', target:'_blank', rel:'noopener' }, '☁️ ' + w('drive')), langBtn(),
      h('span', { class:'cr-me', title:me.username }, avatar(me.name, '#1967d2'), h('span', { class:'who' }, me.name)),
      h('button', { class:'btn ghost', type:'button', onclick:async () => { await fetch('/api/logout', { method:'POST' }).catch(() => {}); me = null; location.hash = '#/'; route(true); } }, t('Log out')));
  }

  /* ------------------------------------------------------------ routing */
  async function route(force){
    const hash = location.hash || '#/';
    if(hash === current && !force) return;
    current = hash;
    if(!me){ try { me = await api('/me'); } catch(e){ me = null; } }
    if(!me) return loginView();
    document.body.className = 'v-room';
    if(!periods.length) try { periods = await api('/room'); } catch(e){ periods = []; }
    const m = hash.match(/^#\/c\/([\w-]+)(?:\/(work|people|grades|a\/[\w-]+))?$/);
    if(!m){
      if(me.role !== 'teacher' && periods[0]){ location.replace('#/c/' + periods[0]); return; }
      return homeView();
    }
    const [, period, tab] = m;
    try { room = await api('/room/' + encodeURIComponent(period)); } catch(e){ room = { posts:[], work:{} }; if(e.status === 403){ location.replace('#/'); return; } }
    if(!Array.isArray(room.assignments)) room.assignments = [];
    if(me.role !== 'teacher') await loadMine(period);
    if(tab && tab.startsWith('a/')){ const it = allItems().find(x => x.id === tab.slice(2) && x.kind === 'assignment' && visible(x)); if(it) return assignmentView(period, it); }
    if(tab === 'work') return workView(period);
    if(tab === 'people' && me.role === 'teacher') return peopleView(period);
    if(tab === 'grades') return me.role === 'teacher' ? gradesView(period) : myWorkView(period);
    return streamView(period);
  }
  addEventListener('hashchange', () => route());

  function loginView(){
    document.body.className = 'v-login';
    const user = h('input', { class:'inp', autocomplete:'username', autocapitalize:'none', spellcheck:'false', required:true });
    const pass = h('input', { class:'inp', type:'password', autocomplete:'current-password', autocapitalize:'none', required:true });
    const msg = h('div', { class:'msg', role:'alert' });
    const btn = h('button', { class:'btn primary big', type:'submit' }, t('Log in'));
    const form = h('form', { class:'login-card' },
      h('div', { class:'login-top' }, h('span', { class:'logo' }, h('span', { class:'logo-mark' }, '◆'), h('span', {}, w('app'))), langBtn()),
      h('div', { class:'login-art' }, h('img', { src:LIBRARY.picURL('bit-b'), alt:'' })),
      h('label', {}, h('span', {}, '👤 ' + t('Username')), user),
      h('label', {}, h('span', {}, '🔑 ' + t('Password')), pass), msg, btn);
    form.onsubmit = async e => {
      e.preventDefault(); btn.disabled = true; msg.textContent = '';
      try {
        me = await api('/login', { method:'POST', body:JSON.stringify({ username:user.value.trim().toLowerCase(), password:pass.value.trim() }) });
        periods = []; current = ''; route(true);
      } catch(err){
        msg.textContent = err.status === 401 ? t('Wrong username or password.') : err.status === 429 ? t('Too many tries. Wait a few minutes.') : t('Could not reach the server.');
        btn.disabled = false; pass.select();
      }
    };
    app.replaceChildren(h('div', { class:'login-page' }, form)); user.focus();
  }

  /* ------------------------------------------------- the teacher's classes */
  // quiz mode, class by class
  function quizCard(){
    const box = h('section', { class:'cr-card cr-quiz' });
    const draw = (on, only) => { const set = (ps, v) => async e => { box.querySelectorAll('button').forEach(b => { b.disabled = true; });
        for(const p of ps) try { on[p] = !!(await put('/room/' + p + '/quiz', { on:v })).quiz; } catch(x){ UI.toast && UI.toast(t('Could not reach the server.')); }
        draw(on, only); };
      const pick = p => h('select', { class:'inp sm', 'aria-label':w('period') + ' ' + p, onchange:async e => { const s = e.target; s.disabled = true;
          try { only[p] = (await put('/room/' + p + '/quiz', { only:s.value || null })).quizOnly; } catch(x){ UI.toast && UI.toast(t('Could not reach the server.')); } draw(on, only); } },
        h('option', { value:'' }, w('quizPy')), h('option', { value:'mycalc', selected:only[p] === 'mycalc' ? true : null }, w('quizCalc')));
      box.replaceChildren(h('h2', {}, '🔒 ' + w('quizMode')), h('p', { class:'muted' }, w('quizT')),
        h('div', { class:'cr-quiz-row' }, ...periods.map(p => h('span', { class:'cr-quiz-p' }, h('button', { class:'btn cr-quiz-b' + (on[p] ? ' on' : ''), type:'button', 'aria-pressed':String(!!on[p]), onclick:set([p], !on[p]) }, w('period') + ' ' + p + ': ' + w(on[p] ? 'quizOn' : 'quizOff')), pick(p)))),
        h('div', { class:'cr-quiz-row' }, h('button', { class:'btn small', type:'button', onclick:set(periods, true) }, w('quizAllOn')), h('button', { class:'btn small', type:'button', onclick:set(periods, false) }, w('quizAllOff')))); };
    Promise.all(periods.map(p => api('/room/' + encodeURIComponent(p)).then(r => [p, r]))).then(l => draw(Object.fromEntries(l.map(([p, r]) => [p, !!r.quiz])), Object.fromEntries(l.map(([p, r]) => [p, r.quizOnly]))), () => {});
    return box;
  }
  function homeView(){
    app.replaceChildren(topbar(), h('main', { class:'cr-main' }, me.role === 'teacher' && periods.length ? quizCard() : null,
      h('h2', { class:'cr-h' }, w('yourClasses')),
      h('div', { class:'cr-cards' }, ...periods.map(p => h('a', { class:'cr-ccard', href:'#/c/' + p },
        h('div', { class:'cr-ccard-top', style:{ background:color(p) } }, h('b', {}, w('cls')), h('small', {}, w('period') + ' ' + p)),
        h('div', { class:'cr-ccard-body' }, h('span', {}, '📚 ' + w('work')), h('span', {}, '👥 ' + w('people'))))))));
  }

  /* ------------------------------------------------------------- stream */
  function streamView(period){
    const teacher = me.role === 'teacher';
    gradeRows = null;
    const dueSoon = allItems().filter(it => visible(it) && setting(it).due && setting(it).due >= today())
      .filter(it => teacher || !mine || (status(it, mine) || {}).state !== 'done')
      .sort((a, b) => setting(a).due.localeCompare(setting(b).due)).slice(0, 4);
    const composer = teacher ? (() => {
      const ta = h('textarea', { class:'cr-compose-in', rows:1, placeholder:w('announce'), oninput:() => { ta.rows = Math.min(8, Math.max(2, ta.value.split('\n').length)); } });
      const all = h('input', { type:'checkbox' });
      const btn = h('button', { class:'btn primary', type:'button', onclick:async () => {
        const text = ta.value.trim(); if(!text) return;
        btn.disabled = true;
        try {
          for(const p of all.checked ? periods : [period]){ const r = await put('/room/' + p + '/posts', { text }, 'POST'); if(p === period) room = r; }
          streamView(period);
        } catch(e){ btn.disabled = false; UI.toast && UI.toast(t('Could not reach the server.')); }
      } }, w('post'));
      return h('div', { class:'cr-card cr-compose' }, avatar(me.name, '#1967d2'), h('div', { class:'cr-compose-body' }, ta,
        h('div', { class:'cr-compose-foot' }, h('label', { class:'cr-check' }, all, ' ' + w('allClasses')), h('span', { class:'grow' }), btn)));
    })() : null;
    const post = x => h('article', { class:'cr-card cr-post' },
      h('div', { class:'cr-post-head' }, avatar(x.by, color(period)), h('div', {}, h('b', {}, x.by), h('small', {}, fmtWhen(x.at))),
        teacher ? h('button', { class:'cr-kebab', type:'button', title:w('del'), onclick:async () => {
          if(!confirm(w('sureDel'))) return;
          room = await put('/room/' + period + '/posts/' + x.id, {}, 'DELETE'); streamView(period);
        } }, '🗑') : null),
      richText(x.text));
    // assignments are in the stream too, as in Google Classroom, by date with the posts
    // the teacher's card lists every student in the class by name, with where their work is
    const work = it => { const st = !teacher && mine ? status(it, mine) : null, due = setting(it).due;
      const task = it.kind === 'assignment';      // a material made for a few students (it.only) opens its page
      const kids = teacher && task ? h('div', { class:'cr-work-kids' }, h('small', { class:'muted' }, t('Loading…'))) : null;
      if(kids) studentChips(period, it, kids);
      return h('div', { class:'cr-card cr-work' }, h('a', { class:'cr-work-head', href:task ? '#/c/' + period + '/a/' + it.id : it.href },
        h('span', { class:'cr-item-ico' + (it.custom ? ' own' : '') }, it.icon),
        h('div', { class:'cr-work-t' }, h('b', {}, L(it.title), teacher && it.only ? h('span', { class:'cr-chip off' }, '👤 ' + it.only.join(', ')) : null),
          h('small', {}, (it.custom ? it.custom.by + ' · ' + fmtDate(it.custom.at.slice(0, 10)) : w(task ? 'assignment' : 'material') + (it.at ? ' · ' + fmtDate(it.at.slice(0, 10)) : '')) + (due ? ' · ' + w('due') + ' ' + fmtDate(due) : ''))),
        h('span', { class:'grow' }), st ? stateChip(st, it) : null), kids); };
    const feed = [...allItems().filter(it => (it.kind === 'assignment' || (it.only && it.only.length)) && visible(it)).map(it => ({ it, at:it.custom ? it.custom.at : it.at || '' })), ...room.posts]
      .sort((a, b) => b.at.localeCompare(a.at));        // newest first
    app.replaceChildren(topbar(period, ''), quizNote(), h('main', { class:'cr-main' },
      h('div', { class:'cr-banner', style:{ background:color(period) } }, h('b', {}, w('cls')), h('span', {}, w('period') + ' ' + period)),
      h('div', { class:'cr-stream' },
        h('aside', { class:'cr-card cr-upcoming' }, h('b', {}, w('upcoming')),
          dueSoon.length ? dueSoon.map(it => h('a', { class:'cr-up', href:'#/c/' + period + (it.kind === 'assignment' ? '/a/' + it.id : '/work') }, h('small', {}, w('due') + ' ' + fmtDate(setting(it).due)), L(it.title)))
                         : h('small', { class:'muted' }, w('noDue')),
          h('a', { class:'cr-link', href:'#/c/' + period + '/work' }, w('viewAll'))),
        h('div', { class:'cr-feed' }, composer,
          ...feed.length ? feed.map(x => x.it ? work(x.it) : post(x)) : [h('div', { class:'cr-card cr-empty' }, '💬 ', w('noPosts'))]))));
  }

  // every student's name on an assignment card in the stream, with their state; a name opens the assignment
  let gradeRows = null;
  async function studentChips(period, it, box){
    try {
      let rows;
      if(it.custom) rows = (await api('/room/' + period + '/assignments/' + it.id + '/work')).map(r => ({ name:r.name, st:status(it, { subs:{ [it.id]:subOf(r) } }) }));
      else { gradeRows = gradeRows && gradeRows.period === period ? gradeRows : { period, rows:api('/room/' + period + '/grades') };
        rows = (await gradeRows.rows).map(r => ({ name:r.name, st:status(it, r) })); }
      if(it.games){                       // every student's game, its picture and their name
        const gs = await gradeRows.rows, n = gs.filter(r => r.locked).length;
        box.replaceChildren(h('small', { class:'cr-n' }, n + ' / ' + gs.length + ' ' + w('turnedIn').toLowerCase()),
          h('div', { class:'cr-games' }, ...gs.map(r => { const g = r.games[0], who = h('span', { class:'cr-game-who' }, r.name, r.locked ? ' 🔒' : '');
            return g ? gameTile(g, who) : h('div', { class:'cr-game none' }, h('span', { class:'cr-game-blank' }, '—'), h('span', { class:'cr-game-n' }, w('noGame')), who); })));
        return;
      }
      const n = rows.filter(r => r.st.state === 'done').length;
      box.replaceChildren(h('small', { class:'cr-n' }, n + ' / ' + rows.length + ' ' + (it.custom || it.turnin || it.site ? w('turnedIn') : w('done')).toLowerCase()),
        h('div', { class:'cr-kids' }, ...rows.map(r => h('a', { class:'cr-kid ' + r.st.state, href:'#/c/' + period + '/a/' + it.id, title:r.st.text },
          avatar(r.name, color(period)), h('span', {}, r.name), r.st.state === 'done' ? h('b', {}, it.turnin ? '🔒' : '✓') : null))));
    } catch(e){ box.replaceChildren(); }
  }

  /* ---------------------------------------------------------- classwork */
  let openItem = null;
  function workView(period){
    const teacher = me.role === 'teacher';
    const row = it => {
      const set = setting(it), st = !teacher && mine ? status(it, mine) : null, isOpen = openItem === it.id;
      const head = h('button', { class:'cr-item-head', type:'button', 'aria-expanded':String(isOpen), onclick:() => { openItem = isOpen ? null : it.id; workView(period); } },
        h('span', { class:'cr-item-ico' + (it.kind === 'material' ? ' mat' : '') + (it.custom ? ' own' : '') + (set.hidden ? ' off' : '') }, it.icon),
        h('span', { class:'cr-item-t' }, L(it.title), set.hidden ? h('span', { class:'cr-chip off' }, '🙈 ' + w('hidden')) : null, teacher && it.only ? h('span', { class:'cr-chip off' }, '👤 ' + (it.only.join(', ') || 'teacher only')) : null,
          teacher && forNames(it.custom) ? h('span', { class:'cr-chip' }, '👤 ' + forNames(it.custom).join(', ')) : null),
        h('span', { class:'grow' }),
        set.due ? h('small', { class:'cr-due' + (set.due < today() && (!st || st.state !== 'done') ? ' late' : '') }, w('due') + ' ' + fmtDate(set.due)) : null,
        st ? stateChip(st, it) : null);
      if(!isOpen) return h('div', { class:'cr-item' }, head);
      const view = it.kind === 'assignment' ? h('a', { class:'btn primary', href:'#/c/' + period + '/a/' + it.id }, '📋 ' + w('viewA')) : null;
      const go = it.custom ? null : h('a', { class:'btn' + (view ? '' : ' primary'), href:it.href, target:it.out ? '_blank' : null, rel:it.out ? 'noopener' : null, title:it.out ? w('newTab') : null }, it.icon + ' ' + w('open') + (it.out ? ' ↗' : ''));
      const tools = teacher && !it.custom ? [
        h('button', { class:'btn', type:'button', onclick:async () => { room = await put('/room/' + period + '/work/' + it.id, { ...set, hidden:!set.hidden }); workView(period); } },
          set.hidden ? '👁 ' + w('show') : '🙈 ' + w('hide')),
        h('label', { class:'cr-duein' }, '📅 ' + w('setDue') + ' ', h('input', { type:'date', class:'inp sm', value:set.due || '', onchange:async e => {
          room = await put('/room/' + period + '/work/' + it.id, { ...set, due:e.target.value || null }); workView(period);
        } }))] : [];
      return h('div', { class:'cr-item open' }, head,
        h('div', { class:'cr-item-body' },
          h('small', { class:'cr-kind' }, it.kind === 'assignment' ? '📋 ' + w('assignment') : '📎 ' + w('material')),
          L(it.line) ? h('p', {}, L(it.line)) : null, st ? h('div', { class:'cr-st' }, bar(st.pct), h('small', {}, st.text)) : null,
          h('div', { class:'cr-item-btns' }, view, go, ...tools)));
    };
    const form = h('div');
    app.replaceChildren(topbar(period, 'work'), quizNote(), h('main', { class:'cr-main narrow' },
      teacher ? h('div', { class:'cr-worktop' }, h('button', { class:'btn cr-create', type:'button', onclick:() => form.replaceChildren(assignmentForm(period, null, () => form.replaceChildren())) }, '＋ ' + w('create'))) : null,
      form,
      ...topicsWith(room.assignments).map(tp => ({ ...tp, items:onlyQuiz(tp.items) })).filter(tp => !inQuiz() || tp.items.length).map(tp => {
        const items = tp.items.filter(visible);
        return items.length ? h('section', { class:'cr-topic' }, h('h2', { class:'cr-topic-h' }, h('span', {}, tp.icon), L(tp.title)), ...items.map(row)) : null;
      })));
  }

  /* the teacher's form for a new assignment (or changing one: a is the assignment) */
  function assignmentForm(period, a, done){
    const title = h('input', { class:'inp cr-in-title', placeholder:w('title'), value:a ? a.title : '', maxlength:120 });
    const text = h('textarea', { class:'inp cr-in-text', rows:4, placeholder:w('instructions') });
    text.value = a ? a.text : '';
    const topic = h('select', { class:'inp' }, h('option', { value:'assignments' }, '📋 ' + w('noTopic')),
      ...TOPICS.map(t => h('option', { value:t.id, selected:a && a.topic === t.id ? true : null }, t.icon + ' ' + L(t.title))));
    const due = h('input', { type:'date', class:'inp', value:a && a.due || '' });
    const pts = h('input', { type:'number', class:'inp cr-pts', min:0, max:1000, value:a ? pointsOf(a) : 100, title:'0 = ' + w('ungraded') });
    const all = h('input', { type:'checkbox' });
    const forWho = h('select', { class:'inp', onchange:() => { all.checked = false; all.disabled = !!forWho.value; } }, h('option', { value:'' }, '👥 ' + w('everyone')),
      ...(room.students || []).map(k => h('option', { value:k.username, selected:a && Array.isArray(a.to) && a.to.length === 1 && a.to[0] === k.username ? true : null }, '👤 ' + k.name)));
    const msg = h('span', { class:'cr-err' });
    const save = h('button', { class:'btn primary', type:'button', onclick:async () => {
      const body = { title:title.value.trim(), text:text.value, topic:topic.value, due:due.value || null, points:pts.value === '' ? 0 : Number(pts.value), to:forWho.value ? [forWho.value] : [] };
      if(!body.title){ title.focus(); return; }
      save.disabled = true;
      try {
        if(a) room = await put('/room/' + period + '/assignments/' + a.id, body);
        else for(const p of all.checked ? periods : [period]){ const r = await put('/room/' + p + '/assignments', body, 'POST'); if(p === period) room = r; }
        done(); route(true);
      } catch(e){ save.disabled = false; msg.textContent = t('Could not reach the server.'); }
    } }, a ? w('save') : w('assign'));
    setTimeout(() => title.focus(), 0);
    return h('div', { class:'cr-card cr-form' }, h('b', { class:'cr-form-h' }, '📄 ' + (a ? w('edit') : w('create'))), title, text,
      h('div', { class:'cr-form-row' }, h('label', {}, w('topic') + ' ', topic), h('label', {}, '📅 ' + w('setDue') + ' ', due), h('label', {}, '💯 ' + w('pointsL') + ' ', pts),
        h('label', {}, w('forL') + ' ', forWho),
        a ? null : h('label', { class:'cr-check' }, all, ' ' + w('toAll'))),
      h('div', { class:'cr-form-row' }, msg, h('span', { class:'grow' }), h('button', { class:'btn', type:'button', onclick:done }, w('cancel')), save));
  }

  /* -------------------------------------------------------- one assignment
     Instructions on the left. A student gets "Your work" (attach .html
     files, turn in); the teacher gets every student's name with their work. */
  async function assignmentView(period, it){
    const teacher = me.role === 'teacher', a = it.custom, set = setting(it);
    const side = h('div', { class:'cr-aside' });
    const below = h('div');
    const head = h('div', { class:'cr-a-head' }, h('span', { class:'cr-item-ico big' + (a ? ' own' : '') }, it.icon),
      h('div', { class:'cr-a-t' }, h('h1', {}, L(it.title)),
        h('small', { class:'muted' }, a ? a.by + ' · ' + fmtDate(a.at.slice(0, 10)) : w('assignment')),
        a ? h('small', { class:'cr-pts-l' }, pointsOf(a) ? pointsOf(a) + ' ' + w('points') : w('ungraded')) : null,
        teacher && forNames(a) ? h('small', { class:'cr-for' }, '👤 ' + w('forL') + ': ' + forNames(a).join(', ')) : null,
        set.due ? h('small', { class:'cr-due' + (set.due < today() ? ' late' : '') }, w('due') + ' ' + fmtDate(set.due)) : null),
      teacher && a ? h('div', { class:'cr-a-tools' },
        h('button', { class:'btn', type:'button', onclick:() => below.replaceChildren(assignmentForm(period, a, () => below.replaceChildren())) }, '✏️ ' + w('edit')),
        h('button', { class:'btn', type:'button', onclick:async () => {
          if(!confirm(w('sureDelA'))) return;
          room = await put('/room/' + period + '/assignments/' + a.id, {}, 'DELETE'); location.hash = '#/c/' + period + '/work';
        } }, '🗑 ' + w('del'))) : null);
    const body = h('div', { class:'cr-a-body' }, head, below,
      L(it.line) ? (a ? richText(a.text) : h('p', {}, L(it.line))) : null,
      a || it.slips || it.frame || it.site ? null : h('div', {}, h('a', { class:'btn primary', href:it.href }, it.icon + ' ' + w('open'))));
    app.replaceChildren(topbar(period, 'work'), quizNote(), h('main', { class:'cr-main' },
      h('a', { class:'cr-back', href:'#/c/' + period + '/work' }, '◀ ' + w('back')),
      h('div', { class:'cr-a' + (teacher ? ' teacher' : '') }, body, teacher ? null : side), teacher ? h('div', { class:'cr-sw' }) : null));
    if(!teacher && it.slips) return feedbackWork(period, it, body, side);
    // HTML: the lesson runs right here, in a frame (there is no HTML tab), or the student's own website editor
    if(!teacher && (it.frame || it.site)){
      const st = status(it, mine);
      if(!it.site) side.append(h('div', { class:'cr-card cr-yours' }, h('div', { class:'cr-yours-h' }, h('b', {}, w('yourWork')), stateChip(st, it)),
        h('div', { class:'cr-st' }, bar(st.pct), h('small', {}, st.text))));
      if(it.site) return resumeWork(period, it, body, side);
      body.parentNode.after(h('iframe', { class:'cr-lesson', src:it.frame, title:L(it.title),
        onload:e => { const fr = e.target; try { const d = fr.contentDocument; new ResizeObserver(() => { fr.style.height = Math.max(560, d.body.scrollHeight + 30) + "px"; }).observe(d.body); } catch(x){} } }));
      return;
    }
    if(!teacher){
      if(a) return yourWork(period, a, side);
      const st = status(it, mine), turned = it.turnin && st.state === 'done';
      return side.append(h('div', { class:'cr-card cr-yours' }, h('div', { class:'cr-yours-h' }, h('b', {}, w('yourWork')), stateChip(st, it)),
        it.games ? (myGames.length ? h('div', { class:'cr-games mine' }, ...myGames.map(g => gameTile(g))) : h('small', { class:'muted' }, w('noGame')))
          : h('div', { class:'cr-st' }, bar(st.pct), h('small', {}, st.text)),
        turned ? h('small', { class:'muted' }, '🔒 ' + w('gameLocked')) : null,
        h('a', { class:'btn' + (turned ? '' : ' primary'), href:it.href }, it.icon + ' ' + w('open')),
        it.turnin && !turned ? h('button', { class:'btn', type:'button', disabled:it.games && !myGames.length, onclick:async e => {
          if(!confirm(w('sureGame'))) return;
          e.target.disabled = true;
          try { await put('/game/turnin', {}, 'POST'); me.locked = true; route(true); } catch(x){ e.target.disabled = false; }
        } }, '📤 ' + w('turnIn')) : null));
    }
    studentWork(period, it, $('.cr-sw'));
  }

  /* My Resume (and the Website Presentation), set out like a Google Classroom
     assignment: the instructions, and a Your work card with the student's
     file (resume.html, character.html). The file opens the editor (/resume,
     /wiki) in its own tab; coming back here shows the newest page.
     Turn in / Unsubmit as in Classroom (turned in, it cannot change). */
  function resumeWork(period, it, body, side){
    const HL = window.HTMLLESSONS, S = HL.SITES[it.site], k = S.key;
    const box = S.share ? h('div', { class:'cr-card cr-shared' }) : null;     // pages shared with me (under Your work)
    // the Website Presentation: the character the teacher gave this student
    const who = S.who ? h('div', { class:'cr-who' }) : null;
    const drawWho = () => { if(!who) return; const n = (mine.learn[k] || {}).who;
      who.replaceChildren(n ? h('span', {}, '🎭 ' + w('character') + ': ', h('b', {}, n)) : h('span', { class:'muted' }, '🎭 ' + w('noCharacter')),
        h('small', { class:'muted' }, w('startHint'))); };
    // the checklist: each part of the page, ticked off as it shows up in the file
    const checklist = h('div', { class:'cr-resume-needs' });
    const drawChecks = () => { const has = (mine.learn[k] || {}).has || [];
      checklist.replaceChildren(h('b', {}, '✅ ' + w('needs')), ...S.groups.map(g => {
        const parts = S.parts.filter(p => p.group === g.n), n = parts.filter(p => has.includes(p.id)).length;
        return h('div', { class:'cr-check-group' }, h('div', { class:'cr-check-h' }, h('span', {}, L(g)), h('small', { class:n === parts.length ? 'all' : '' }, n + ' / ' + parts.length)),
          ...parts.map(p => h('div', { class:'cr-check-row' + (has.includes(p.id) ? ' done' : '') }, h('span', { class:'cr-box' }, has.includes(p.id) ? '✓' : ''),
            h('code', {}, p.en), p.say ? h('span', { class:'cr-check-say' }, L(p.say)) : null)));
      })); };
    drawWho(); drawChecks(); if(who) body.append(who); body.append(checklist);
    const draw = (text, inAt) => {
      const st = status(it, mine);
      const thumb = h('iframe', { class:'cr-thumb-frame', sandbox:'allow-same-origin',   // no scripts; same origin so its pictures load
        tabindex:'-1', 'aria-hidden':'true', title:S.file });
      thumb.srcdoc = text || '';
      side.replaceChildren(h('div', { class:'cr-card cr-yours cr-gc' },
        h('div', { class:'cr-yours-h' }, h('b', {}, w('yourWork')), stateChip(st, it)),
        h('a', { class:'cr-attach', href:S.path, target:'_blank', rel:'noopener', title:w('openEditor') },
          h('span', { class:'cr-thumb' }, text ? thumb : h('span', { class:'cr-thumb-blank' }, '</>')),
          h('span', { class:'cr-attach-t' }, h('b', {}, S.file), h('small', {}, 'HTML · ' + (text ? (((mine.learn[k] || {}).has || []).length + ' / ' + S.parts.length + ' 🏷') : w('notStarted')))),
          h('span', { class:'cr-attach-go' }, '↗')),
        inAt ? h('small', { class:'muted' }, '🔒 ' + w('turnedIn') + ' ' + fmtWhen(inAt)) : h('small', { class:'muted' }, w('editorHint')),
        // locked by the teacher: the page can be opened and read, not changed, turned in or unsubmitted
        setting(it).locked ? h('small', { class:'cr-locked' }, '🔒 ' + w('lockedS')) :
        h('button', { class:'btn ' + (inAt ? '' : 'primary') + ' cr-gc-btn', type:'button', disabled:!inAt && !text, onclick:async e => {
          e.target.disabled = true;
          try { await put('/learn', { data:{ html:{ [k + 'In']:!inAt } } }); refreshResume(); } catch(x){ e.target.disabled = false; }
        } }, inAt ? w('unsubmit') : w('turnIn'))), box || '');
    };
    const refreshResume = async () => {
      const r = await api('/learn').catch(() => null), x = ((r && r.data) || {}).html || {};
      mine.learn[k] = HL.sitesOf(x)[k];
      draw(HL.withFiles(x[k] || '', HL.filesOf(S, x), location.origin), x[k + 'In'] || null);      // its pictures by file name
      drawWho(); drawChecks();
    };
    draw('', null); refreshResume();
    // pages shared with me (and who I share mine with): each opens in the editor to type in together
    if(box){
      api('/page/' + k + '/shared').then(r => {
        const names = Object.fromEntries(r.classmates.map(c => [c.username, c.name]));
        box.replaceChildren(h('b', {}, '👥 ' + w('sharedMe')),
          ...(r.withMe.length ? r.withMe.map(x => h('a', { class:'cr-attach', href:S.path + '?o=' + encodeURIComponent(x.owner), target:'_blank', rel:'noopener' },
            h('span', { class:'cr-attach-t' }, h('b', {}, L({ en:x.name + '’s page', es:'Página de ' + x.name })), h('small', {}, x.title || S.file)), h('span', { class:'cr-attach-go' }, '↗')))
            : [h('small', { class:'muted' }, '—')]),
          r.with.length ? h('small', { class:'muted' }, w('sharedWith') + ': ' + r.with.map(u => names[u] || u).join(', ')) : h('small', { class:'muted' }, w('shareHint')));
      }).catch(() => box.remove());
    }
    // back from the editor tab: show the newest page
    onVisible = () => { if(location.hash === '#/c/' + period + '/a/' + it.id) refreshResume(); };
  }
  let onVisible = null;
  document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible' && onVisible) onVisible(); });

  /* Game Feedback, all on the assignment page: the student adds classmates'
     games to it, plays each one here and fills out its slip beside it */
  let reviewing = null;
  function feedbackWork(period, it, body, side){
    const added = classmates.filter(g => g.reviewed), n = added.filter(g => g.done).length;
    const work = h('div', { class:'cr-fbwork' });
    body.parentNode.after(work);                  // the game and its slip get the page's full width
    const reload = async () => { await loadMine(period); assignmentView(period, it); };
    const add = () => {
      const left = classmates.filter(g => !g.reviewed);
      const back = h('div', { class:'cr-view', onclick:e => { if(e.target === back) back.remove(); } },
        h('div', { class:'cr-view-card cr-pick' }, h('div', { class:'cr-view-top' }, h('b', {}, '＋ ' + w('addGame')), h('span', { class:'grow' }),
          h('button', { class:'btn', type:'button', onclick:() => back.remove() }, '✕ ' + w('close'))),
          left.length ? h('div', { class:'cr-games' }, ...left.map(g => h('button', { class:'cr-game', type:'button', onclick:async () => {
            await put('/feedback/' + g.id, { data:{} }); back.remove(); reviewing = g.id; reload();
          } }, g.thumb ? h('img', { src:g.thumb, alt:'' }) : h('span', { class:'cr-game-blank' }, '◆'), h('span', { class:'cr-game-n' }, g.name),
            h('span', { class:'cr-game-who' }, g.ownerName)))) : h('p', { class:'muted' }, w('noGames'))));
      document.body.append(back);
    };
    side.append(h('div', { class:'cr-card cr-yours' }, h('div', { class:'cr-yours-h' }, h('b', {}, w('yourWork')), stateChip(status(it, mine), it)),
      h('div', { class:'cr-st' }, bar(status(it, mine).pct), h('small', {}, n + ' / ' + it.slips + ' 💬')),
      added.length ? h('div', { class:'cr-fblist' }, ...added.map(g => h('button', { class:'cr-fbrow' + (reviewing === g.id ? ' on' : ''), type:'button',
        onclick:() => { reviewing = g.id; assignmentView(period, it); } },
        g.thumb ? h('img', { src:g.thumb, alt:'' }) : h('span', { class:'cr-game-blank' }, '◆'),
        h('span', {}, h('b', {}, g.name), h('small', {}, g.ownerName)), h('span', { class:'grow' }), g.done ? '✅' : '✏️'))) : h('small', { class:'muted' }, w('addFirst')),
      added.length < classmates.length ? h('button', { class:'btn' + (n >= it.slips ? '' : ' primary'), type:'button', onclick:add }, '＋ ' + w('addGame')) : null));
    const g = added.find(x => x.id === reviewing) || added.find(x => !x.done);
    if(!g) return;
    reviewing = g.id;
    work.append(h('div', { class:'cr-fbhead' }, h('b', {}, '🎮 ' + g.name), h('small', { class:'muted' }, ' · ' + g.ownerName), h('span', { class:'grow' }),
        g.done ? null : h('button', { class:'btn small', type:'button', title:w('removeGame'), onclick:async () => {
          if(!confirm(w('removeGame') + '?')) return;
          await put('/feedback/' + g.id, {}, 'DELETE'); reviewing = null; reload();
        } }, '✕ ' + w('removeGame'))),
      h('div', { class:'cr-fbcols' },
        h('div', { class:'cr-play' }, h('iframe', { class:'cr-play-frame', src:'/studio?play#/p/' + g.id, title:g.name }),
          h('small', { class:'muted' }, '⚑ ' + w('playHint'))),
        slipForm(g, reload)));
  }
  // the feedback slip (the same questions as the paper one); it saves by itself
  function slipForm(g, done){
    const F = window.FEEDBACK, box = h('div', { class:'cr-slip' });
    let data = { checks:{}, ratings:{}, texts:{} };
    const state = h('small', { class:'muted' }), auto = AUTOSAVE.saver(() => AUTOSAVE.request('/feedback/' + g.id, 'PUT', { data }), { status:AUTOSAVE.show(state) }), later = auto.mark;
    const LL = o => I18N.lang === 'es' ? o.es : o.en;
    const draw = () => {
      const levels = h('div', { class:'cr-levels' }, ...F.levels.map(l => h('button', { class:'cr-level' + (data.level === l.n ? ' on' : ''), type:'button',
        onclick:() => { data.level = l.n; later(); draw(); } }, h('b', {}, String(l.n)), h('small', {}, LL(l)))));
      const msg = h('small', { class:'cr-err' });
      box.replaceChildren(h('b', { class:'cr-slip-h' }, '💬 ' + w('slip')), state,
        ...F.checks.map(c => h('label', { class:'cr-slip-q' }, h('span', {}, c.icon + ' ' + LL(c)),
          h('input', { class:'inp', value:data.checks[c.id] || '', maxlength:F.CHECK_TEXT, oninput:e => { data.checks[c.id] = e.target.value; later(); } }))),
        h('div', { class:'cr-slip-q' }, h('span', {}, '📶 ' + w('levelQ')), levels),
        ...F.texts.map(x => h('label', { class:'cr-slip-q' }, h('span', {}, x.icon + ' ' + LL(x) + (x.required ? '' : '')),
          h('textarea', { class:'inp', rows:2, maxlength:F.MAX_TEXT, oninput:e => { data.texts[x.id] = e.target.value; later(); } }, data.texts[x.id] || ''))),
        msg,
        h('button', { class:'btn primary', type:'button', onclick:async () => {
          const clean = F.clean(data);
          if(!F.complete(clean)){ msg.textContent = '⚠ ' + w('slipMissing'); return; }
          auto.mark(); if(!(await auto.flush())) return; UI.toast && UI.toast('✅ ' + w('slipSent')); reviewing = null; done();
        } }, '📤 ' + w('submitSlip')));
    };
    box.append(h('small', { class:'muted' }, t('Loading…')));
    api('/feedback/' + g.id).then(r => { if(r && r.data) data = { checks:{}, ratings:{}, texts:{}, ...r.data }; draw(); }).catch(() => { box.replaceChildren(); AUTOSAVE.loadFail(box); });
    return box;
  }

  // the teacher reads one student's slip, with the game beside it
  async function showSlip(project, reviewer){
    const F = window.FEEDBACK, LL = o => I18N.lang === 'es' ? o.es : o.en;
    const f = (await api('/admin/feedback?project=' + encodeURIComponent(project))).find(x => x.reviewer === reviewer);
    if(!f) return;
    const d = f.data || {}, lv = F.levels.find(l => l.n === d.level);
    const row = (q, a) => h('div', { class:'cr-slip-q' }, h('span', {}, q), h('div', { class:'cr-slip-a' }, a || '—'));
    const back = h('div', { class:'cr-view', onclick:e => { if(e.target === back) back.remove(); } },
      h('div', { class:'cr-view-card' }, h('div', { class:'cr-view-top' }, h('b', {}, '💬 ' + f.reviewerName + ' → ' + f.game + ' · ' + f.ownerName), h('span', { class:'grow' }),
        h('button', { class:'btn', type:'button', onclick:() => back.remove() }, '✕ ' + w('close'))),
        h('div', { class:'cr-fbcols' }, h('div', { class:'cr-play' }, h('iframe', { class:'cr-play-frame', src:'/studio?play#/p/' + project, title:f.game })),
          h('div', { class:'cr-slip' }, ...F.checks.map(c => row(c.icon + ' ' + LL(c), (d.checks || {})[c.id])),
            row('📶 ' + w('levelQ'), lv ? lv.n + ' · ' + LL(lv) : ''), ...F.texts.map(x => row(x.icon + ' ' + LL(x), (d.texts || {})[x.id]))))));
    document.body.append(back);
  }

  /* a student's card: their files, Add HTML file, Turn in / Unsubmit */
  async function yourWork(period, a, box){
    const base = '/room/' + period + '/assignments/' + a.id;
    let sub = await api(base + '/work');
    const msg = h('small', { class:'cr-err' });
    const draw = () => {
      const st = status(custom(a), { subs:{ [a.id]:subOf(sub) } });
      const pick = h('input', { type:'file', accept:'.html,.htm,text/html', multiple:true, hidden:true, onchange:async () => {
        for(const f of pick.files){
          if(!/\.html?$/i.test(f.name)){ msg.textContent = w('notHtml'); continue; }
          if(f.size > 400 * 1024){ msg.textContent = w('tooBig'); continue; }
          try { sub = await put(base + '/files', { name:f.name, html:await f.text() }, 'POST'); msg.textContent = ''; } catch(e){ msg.textContent = t('Could not reach the server.'); }
        }
        draw();
      } });
      box.replaceChildren(h('div', { class:'cr-card cr-yours' },
        h('div', { class:'cr-yours-h' }, h('b', {}, w('yourWork')), stateChip(st, custom(a))),
        sub.files.length ? h('div', { class:'cr-files' }, ...sub.files.map(f => fileChip(base + '/work/' + me.username + '/files/' + f.id, f,
          sub.turnedIn ? null : async () => { sub = await put(base + '/files/' + f.id, {}, 'DELETE'); draw(); }))) : h('small', { class:'muted' }, w('needFile')),
        sub.turnedIn ? null : [pick, h('button', { class:'btn cr-add', type:'button', onclick:() => pick.click() }, '＋ ' + w('addFile'))],
        msg,
        sub.turnedIn ? h('button', { class:'btn', type:'button', onclick:async () => { sub = await put(base + '/turnin', { on:false }, 'POST'); draw(); } }, w('unsubmit'))
          : h('button', { class:'btn primary', type:'button', disabled:!sub.files.length, onclick:async () => { sub = await put(base + '/turnin', { on:true }, 'POST'); draw(); } }, w('turnIn'))),
        h('div', { class:'cr-card cr-yours' }, comments(base + '/work/' + me.username + '/comments', sub.comments, r => { sub = r; draw(); })));
    };
    draw();
  }

  /* one attached file: its name; click to see the page it makes */
  function fileChip(url, f, remove){
    return h('div', { class:'cr-file' },
      h('button', { class:'cr-file-open', type:'button', onclick:() => showFile(url) }, h('span', { class:'cr-file-ico' }, '</>'),
        h('span', {}, h('b', {}, f.name), h('small', {}, 'HTML · ' + Math.max(1, Math.round(f.size / 1024)) + ' KB'))),
      remove ? h('button', { class:'cr-kebab', type:'button', title:w('del'), onclick:remove }, '✕') : null);
  }
  // the page in a sandboxed frame (its own origin: it cannot reach this site), or its code
  async function showFile(url){
    const f = await api(url);
    const frame = h('iframe', { class:'cr-view-frame', sandbox:'allow-scripts', title:f.name });
    frame.srcdoc = f.html;
    const code = h('pre', { class:'cr-view-code', hidden:true }, f.html);
    const tabs = [w('page'), w('code')].map((label, i) => h('button', { class:'cr-tab' + (i ? '' : ' on'), type:'button', onclick:() => {
      tabs.forEach((b, k) => b.classList.toggle('on', k === i)); frame.hidden = !!i; code.hidden = !i; } }, label));
    const back = h('div', { class:'cr-view', onclick:e => { if(e.target === back) back.remove(); } },
      h('div', { class:'cr-view-card' },
        h('div', { class:'cr-view-top' }, h('b', {}, '</> ' + f.name), h('nav', { class:'cr-tabs' }, ...tabs), h('span', { class:'grow' }),
          h('button', { class:'btn', type:'button', onclick:() => back.remove() }, '✕ ' + w('close'))), frame, code));
    document.body.append(back);
  }

  /* private comments between the teacher and one student; send(r) gets the saved work back */
  function comments(url, list, sent){
    const inp = h('textarea', { class:'inp cr-comment-in', rows:1, placeholder:w('addComment') });
    const go = async () => { const text = inp.value.trim(); if(!text) return; btn.disabled = true;
      try { sent(await put(url, { text }, 'POST')); } catch(e){ btn.disabled = false; } };
    const btn = h('button', { class:'btn primary small', type:'button', onclick:go }, w('send'));
    inp.onkeydown = e => { if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); go(); } };
    return h('div', { class:'cr-thread' }, h('b', { class:'cr-thread-h' }, '👤 ' + w('comments')),
      ...list.map(c => h('div', { class:'cr-comment' }, avatar(c.name, c.teacher ? '#1967d2' : '#5f6368'),
        h('div', {}, h('div', {}, h('b', {}, c.name), ' ', h('small', { class:'muted' }, fmtWhen(c.at))), richText(c.text)))),
      h('div', { class:'cr-comment-new' }, inp, btn));
  }

  /* the teacher's list: every student in the class, by name, with their work */
  let openThread = null;
  async function studentWork(period, it, box){
    const a = it.custom;
    if(a){
      const rows = await api('/room/' + period + '/assignments/' + a.id + '/work');
      const n = rows.filter(r => r.turnedIn).length;
      box.replaceChildren(h('section', { class:'cr-topic' }, h('h2', { class:'cr-topic-h' }, w('studentWork'),
          h('small', { class:'cr-n' }, n + ' ' + w('turnedIn').toLowerCase() + ' · ' + (rows.length - n) + ' ' + w('none').toLowerCase())),
        ...rows.map(r => {
          const st = status(it, { subs:{ [a.id]:subOf(r) } });
          const base = '/room/' + period + '/assignments/' + a.id + '/work/' + r.username;
          const thread = h('div', { class:'cr-thread-wrap', hidden:openThread !== r.username },
            openThread === r.username ? comments(base + '/comments', r.comments, x => { Object.assign(r, x); studentWork(period, it, box); }) : null);
          const grade = h('input', { type:'number', class:'inp cr-grade-in', min:0, max:1000, step:'any', value:r.grade == null ? '' : r.grade,
            placeholder:'—', 'aria-label':w('grade') + ' ' + r.name, onchange:async e => {
              const v = e.target.value;
              try { Object.assign(r, await put(base + '/grade', { grade:v === '' ? null : Number(v) })); e.target.classList.add('saved'); setTimeout(() => studentWork(period, it, box), 500); }
              catch(x){ e.target.classList.add('bad'); }
            } });
          return h('div', { class:'cr-switem' }, h('div', { class:'cr-person cr-swrow' }, avatar(r.name, color(period)), h('div', { class:'cr-sw-name' }, h('b', {}, r.name), h('div', { class:'muted' }, r.username)),
            h('div', { class:'cr-files' }, ...(r.files.length ? r.files.map(f => fileChip(base + '/files/' + f.id, f)) : [h('small', { class:'muted' }, w('noWork'))])),
            h('span', { class:'grow' }), r.at ? h('small', { class:'muted' }, fmtWhen(r.at)) : null, stateChip(st, it),
            pointsOf(a) ? h('label', { class:'cr-grade' }, grade, h('span', {}, '/ ' + pointsOf(a))) : null,
            h('button', { class:'btn small cr-cbtn' + (r.comments.length ? ' has' : ''), type:'button', title:w('comments'),
              onclick:() => { openThread = openThread === r.username ? null : r.username; studentWork(period, it, box); } }, '💬 ' + (r.comments.length || ''))), thread);
        })));
      return;
    }
    const rows = await api('/room/' + period + '/grades');
    const n = rows.filter(r => status(it, r).state === 'done').length;
    // the game: turned in = locked in the editor; the teacher gives one back, or turns in the whole class
    const turn = (path, body, ask) => async e => {
      if(ask && !confirm(ask)) return;
      e.target.disabled = true;
      try { await put('/admin/' + path, body, 'POST'); } catch(x){}
      studentWork(period, it, box);
    };
    box.replaceChildren(h('section', { class:'cr-topic' }, h('h2', { class:'cr-topic-h' }, w('studentWork'),
        h('small', { class:'cr-n' }, n + ' ' + (it.turnin ? w('turnedIn') : w('done')).toLowerCase() + ' · ' + rows.length + ' ' + w('students').toLowerCase()),
        it.turnin && n < rows.length ? h('button', { class:'btn small cr-allin', type:'button', onclick:turn('lock', { locked:true, period }, w('sureAllIn')) }, '🔒 ' + w('allIn')) : null,
        // Review: every student's page in one tab, one after another (or a grid), with progress and the rubric level
        it.site ? h('a', { class:'btn small cr-allin primary', href:'/review?p=' + encodeURIComponent(period) + '&s=' + it.site, target:'_blank', rel:'noopener', title:w('reviewT') }, '🔎 ' + w('review') + ' ↗') : null,
        // a typed page (My Resume, Website Presentation, Game Website): the teacher locks it for this class
        canLock(it) ? h('button', { class:'btn small cr-allin' + (setting(it).locked ? ' on' : ''), type:'button', title:w('lockT'), onclick:async e => {
          const set = setting(it);
          if(!confirm(set.locked ? w('sureUnlock') : w('sureLock'))) return;
          e.target.disabled = true;
          try { room = await put('/room/' + period + '/work/' + it.id, { ...set, locked:!set.locked }); } catch(x){ e.target.disabled = false; return; }
          studentWork(period, it, box);
        } }, setting(it).locked ? '🔓 ' + w('unlockEdit') : '🔒 ' + w('lockEdit')) : null,
        // My Resume: a ✏️ To do comment in a student's code for every box not ticked yet (Parts 1–3):
        // only the students who are behind, or everyone who has started
        it.site === 'site' && !setting(it).locked && behindOf(rows).length ? h('button', { class:'btn small cr-allin', type:'button', title:w('hintsBehindT'),
          onclick:hintsFor(period, it, box, behindOf(rows), w('sureHintsBehind') + '\n\n' + behindOf(rows).map(u => '• ' + rows.find(r => r.username === u).name).join('\n')) },
          '✏️ ' + w('hintsBehind') + ' (' + behindOf(rows).length + ')') : null,
        it.site === 'site' && !setting(it).locked ? h('button', { class:'btn small cr-allin', type:'button', title:w('hintsT'), onclick:hintsFor(period, it, box, null, w('sureHints')) }, '✏️ ' + w('hintsAll')) : null,
        it.site === 'site' && hintsSaid[period] ? h('small', { class:'cr-n' }, hintsSaid[period]) : null),
      ...rows.map(r => { const st = status(it, r);
        return h('div', { class:'cr-person cr-swrow' }, avatar(r.name, color(period)), h('div', { class:'cr-sw-name' }, h('b', {}, r.name), h('div', { class:'muted' }, r.username)),
          it.slips ? h('div', { class:'cr-slips' }, ...(r.slips.length ? r.slips.map(x => h('button', { class:'cr-chip', type:'button', title:w('seeSlip'), onclick:() => showSlip(x.project, r.username) }, '💬 ' + x.game + ' · ' + x.owner))
            : [h('small', { class:'muted' }, w('noSlips'))])) :
          it.site ? h('div', { class:'cr-st' }, bar(st.pct), h('small', {}, st.text), r.learn[it.site].len ? h('a', { class:'btn small', href:HTMLLESSONS.SITES[it.site].path + '?u=' + encodeURIComponent(r.username), target:'_blank', rel:'noopener' }, '👁 ' + w('seeSite') + ' ↗') : null,
            HTMLLESSONS.SITES[it.site].who ? characterInput(r) : null, HTMLLESSONS.SITES[it.site].share ? partners(r, rows, it.site) : null) :
          it.games ? h('div', { class:'cr-games row' }, ...(r.games.length ? r.games.map(g => gameTile(g, h('small', { class:'muted' }, g.blocks + ' 🧩'))) : [h('small', { class:'muted' }, w('noGame'))]))
            : h('div', { class:'cr-st' }, bar(st.pct), h('small', {}, st.text)), h('span', { class:'grow' }),
          stateChip(st, it),
          // an extension: this student keeps working while the assignment is locked for the class
          canLock(it) && setting(it).locked ? h('button', { class:'btn small cr-ext' + ((setting(it).open || []).includes(r.username) ? ' on' : ''), type:'button',
            title:(setting(it).open || []).includes(r.username) ? w('extOffT') : w('extOnT'), onclick:async e => {
              const set = setting(it), open = set.open || [], has = open.includes(r.username);
              e.target.disabled = true;
              try { room = await put('/room/' + period + '/work/' + it.id, { ...set, open:has ? open.filter(u => u !== r.username) : [...open, r.username] }); } catch(x){ e.target.disabled = false; return; }
              studentWork(period, it, box);
            } }, (setting(it).open || []).includes(r.username) ? '🔓 ' + w('extOn') : '🔒 ' + w('extOff')) : null,
          it.site === 'site' && !setting(it).locked && canHint(r) ? h('button', { class:'btn small cr-hint' + (isBehind(r) ? ' behind' : ''), type:'button', title:(isBehind(r) ? w('behindT') + ' · ' : '') + w('hintOneT'),
            onclick:hintsFor(period, it, box, [r.username], w('sureHintOne') + ' ' + r.name + '?') }, '✏️') : null,
          it.turnin ? (st.state === 'done'
            ? h('button', { class:'btn small', type:'button', title:w('giveBackT'), onclick:turn('students/' + r.username + '/lock', { locked:false }) }, '↩ ' + w('giveBack'))
            : h('button', { class:'btn small', type:'button', onclick:turn('students/' + r.username + '/lock', { locked:true }) }, '🔒 ' + w('turnIn'))) : null); })));
  }

  const hintsSaid = {};          // period → what the last ✏️ hints did
  /* My Resume hints: who can get them (started, not turned in) and who is behind (under half of Parts 1–3 ticked) */
  const canHint = r => { const x = (r.learn || {}).site || {}; return !!x.len && !x.in; };
  const isBehind = r => { const HL = HTMLLESSONS, early = HL.SITE_PARTS.filter(p => p.group <= 3).map(p => p.id);
    return canHint(r) && early.filter(id => (((r.learn || {}).site || {}).has || []).includes(id)).length < early.length / 2; };
  const behindOf = rows => rows.filter(isBehind).map(r => r.username);
  const hintsFor = (period, it, box, only, ask) => async e => {
    if(!confirm(ask)) return;
    e.target.disabled = true;
    try { const r = await put('/room/' + period + '/hints', only ? { only } : {}, 'POST');
      hintsSaid[period] = '✏️ ' + r.added.reduce((n, x) => n + x.hints, 0) + ' ' + w('hintsDone') + ' ' + r.added.length + ' ' + (r.added.length === 1 ? w('page') : w('pages')); }
    catch(x){ e.target.disabled = false; return; }
    studentWork(period, it, box);
  };

  // who a student types a shared page with: the classmates on their page, and whose pages they are on
  function partners(r, rows, key){
    const name = u => (rows.find(x => x.username === u) || {}).name || u;
    const on = rows.filter(x => ((x.learn[key] || {}).with || []).includes(r.username)).map(x => x.username);
    const mine = (r.learn[key] || {}).with || [];
    if(!mine.length && !on.length) return null;
    return h('small', { class:'cr-partners muted' }, mine.length ? '👥 ' + mine.map(name).join(', ') : null, mine.length && on.length ? ' · ' : null,
      on.length ? '✏️ ' + w('helping') + ': ' + on.map(u => name(u) + '’s').join(', ') : null);
  }

  // the Website Presentation: the teacher types the character each student's page is about
  function characterInput(r){
    return h('input', { class:'inp cr-who-in', type:'text', maxlength:60, value:r.learn.wiki.who || '', placeholder:'🎭 ' + w('characterL'),
      'aria-label':w('characterL') + ' ' + r.name, onchange:async e => {
        e.target.classList.remove('saved', 'bad');
        try { const x = await put('/admin/students/' + encodeURIComponent(r.username) + '/character', { character:e.target.value }, 'POST');
          e.target.value = r.learn.wiki.who = x.who; e.target.classList.add('saved'); }
        catch(x){ e.target.classList.add('bad'); }
      } });
  }

  /* -------------------------------------------------------------- people */
  async function peopleView(period){
    const main = h('main', { class:'cr-main narrow' });
    app.replaceChildren(topbar(period, 'people'), main);
    const rows = await api('/room/' + period + '/grades');
    main.replaceChildren(
      h('section', { class:'cr-topic' }, h('h2', { class:'cr-topic-h' }, w('teachers')),
        h('div', { class:'cr-person' }, avatar(me.name, '#1967d2'), h('b', {}, me.name), h('span', { class:'grow' }),
          h('a', { class:'btn', href:'/studio#/teacher' }, '🍎 ' + w('dashboard')))),
      h('section', { class:'cr-topic' }, h('h2', { class:'cr-topic-h' }, w('students'), h('small', { class:'cr-n' }, rows.length + ' ' + w('students').toLowerCase())),
        ...rows.map(r => h('div', { class:'cr-person' }, avatar(r.name, color(period)), h('div', {}, h('b', {}, r.name), h('div', { class:'muted' }, r.username)),
          h('span', { class:'grow' }), h('small', { class:'muted' }, w('lastIn') + ': ' + (r.last_login ? UI.ago(r.last_login) : w('never')))))));
  }

  /* ---------------------------------------------- grades (the teacher) */
  async function gradesView(period){
    const main = h('main', { class:'cr-main wide' });
    app.replaceChildren(topbar(period, 'grades'), main);
    const rows = await api('/room/' + period + '/grades');
    const cols = allAssignments().filter(visible);
    const cell = (it, r) => {
      if(!isFor(it.custom, r.username)) return h('td', { class:'cr-g' }, '');
      const st = status(it, r), due = setting(it).due;
      const late = st.state !== 'done' && due && due < today();
      return h('td', { class:'cr-g ' + st.state + (late || st.late ? ' late' : ''), title:st.text },
        it.custom ? h('a', { href:'#/c/' + period + '/a/' + it.id, title:w('grade') },          // to the assignment, to grade it
          st.state === 'none' ? (late ? w('missing') : '—') : st.graded ? st.text : st.state === 'done' ? '✓' + (st.late ? ' ' + w('late') : '') : st.text)
        : st.state === 'none' ? (late ? w('missing') : '—') : st.pct + '%');
    };
    // built-in work: average progress; a teacher's assignment: average of the grades given so far
    const avg = it => {
      if(it.custom){ const gs = rows.filter(r => isFor(it.custom, r.username)).map(r => status(it, r)).filter(s => s.graded && s.points);
        return gs.length ? Math.round(gs.reduce((n, s) => n + s.pct, 0) / gs.length) + '%' : '—'; }
      return (rows.length ? Math.round(rows.reduce((n, r) => n + status(it, r).pct, 0) / rows.length) : 0) + '%';
    };
    main.replaceChildren(h('div', { class:'twrap cr-gwrap' }, h('table', { class:'ttable cr-gtable' },
      h('thead', {}, h('tr', {}, h('th', {}, w('name')), ...cols.map(it => h('th', { title:L(it.title) },
        h('span', { class:'cr-gh-ico' }, it.icon), h('span', { class:'cr-gh-t' }, L(it.title)),
        it.custom ? h('small', { class:'muted' }, pointsOf(it.custom) ? w('outOf') + ' ' + pointsOf(it.custom) : w('ungraded')) : null, setting(it).due ? h('small', {}, w('due') + ' ' + fmtDate(setting(it).due)) : null))),
        h('tr', { class:'cr-avg' }, h('td', {}, w('avg')), ...cols.map(it => h('td', {}, avg(it))))),
      h('tbody', {}, ...rows.map(r => h('tr', {}, h('td', {}, h('b', {}, r.name), h('div', { class:'muted' }, r.username)), ...cols.map(it => cell(it, r))))))));
  }

  /* ------------------------------------------------- my work (a student) */
  function myWorkView(period){
    const items = allAssignments().filter(visible);
    app.replaceChildren(topbar(period, 'grades'), quizNote(), h('main', { class:'cr-main narrow' },
      h('section', { class:'cr-topic' }, h('h2', { class:'cr-topic-h' }, '📋 ' + w('myWork')),
        ...items.map(it => { const st = status(it, mine);
          return h('a', { class:'cr-item cr-mine', href:'#/c/' + period + '/a/' + it.id },
            h('span', { class:'cr-item-ico' }, it.icon), h('div', { class:'cr-mine-t' }, h('b', {}, L(it.title)), h('div', { class:'cr-st' }, bar(st.pct), h('small', {}, st.text))),
            h('span', { class:'grow' }), setting(it).due ? h('small', { class:'cr-due' }, w('due') + ' ' + fmtDate(setting(it).due)) : null, stateChip(st, it)); }))));
  }

  route();
})();
