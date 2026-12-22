/* =====================================================================
   COMMAND LINE QUIZ — /cmdquiz, on the Terminal page (terminal.js: exam()).
   10 questions, about 10 minutes for the slowest student:
     5 multiple choice (1 point each) + 5 to do in the terminal (2 points each) = 15.
   Every student has their own names, words and order (made from the user name),
   and the same ones each time. Nobody is told right or wrong before the teacher.
     quiz(user) → { mc:[{ id, en, es, code, options, right }], act:[{ id, en, es, files, cmds, ok(sh, x), stay }] }
   A  do  question has its own small computer (files), so one mistake does not
   hurt the next question. x = { at:[folders where they ran ls], said:the last unlock }.
   Saved as py.code.cmdquiz = { mc:{ id:option text }, act:{ id:{ fs, cwd, cmds, x, ok } } }; py.in.cmdquiz = turned in.
   ===================================================================== */
(function(root){
  const made = {};
  const PLACES = ['Music', 'Games', 'Photos', 'School', 'Sports', 'Movies', 'Recipes', 'Trips'], PETS = ['dog', 'cat', 'fish', 'bird', 'frog', 'duck', 'bear', 'lion'],
    FOODS = ['milk', 'bread', 'rice', 'eggs', 'corn', 'beans', 'soup', 'cake'], NEW = ['robots', 'dragons', 'planets', 'rockets', 'castles', 'pirates', 'monsters', 'trucks'], FILES = ['plan', 'rules', 'ideas', 'names', 'steps', 'goals'],
    HELLO = ['Hello', 'Welcome', 'Hooray', 'Thanks', 'Goodbye', 'Awesome'];
  const DOES = [['pwd', 'shows the folder you are in', 'muestra la carpeta en la que estás'], ['ls', 'lists the files', 'lista los archivos'], ['cat', 'reads a file', 'lee un archivo'],
    ['mkdir', 'makes a folder', 'crea una carpeta'], ['touch', 'makes an empty file', 'crea un archivo vacío'], ['cd', 'goes into a folder', 'entra a una carpeta']];
  const node = (sh, p) => sh.node(p), text = (sh, p) => { const n = node(sh, p); return n && !n.d ? n.f : null; }, isDir = (sh, p) => { const n = node(sh, p); return !!(n && n.d); };
  const lines = t => (t || '').toLowerCase().split('\n').map(l => l.trim()).filter(Boolean);
  const tree = o => ({ d:Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? { f:v } : tree(v)]) });

  function quiz(user){
    if(made[user]) return made[user];
    let a = 2166136261; for(const c of 'cmdquiz:' + user) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const mix = l => { l = [...l]; for(let i = l.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    const P = mix(PLACES), A = mix(PETS), F = mix(FOODS), N = mix(NEW), T = mix(FILES), D = mix(DOES), H = mix(HELLO), pin = String(1000 + Math.floor(r() * 9000));
    const mc = (id, en, es, right, wrong, code) => ({ id, en, es, code, right, options:mix([right, ...wrong]) });
    const MC = mix([
      mc('m-does', 'Which command ' + D[0][1] + '?', '¿Qué comando ' + D[0][2] + '?', D[0][0], [D[1][0], D[2][0]]),
      mc('m-where', 'Which folder are you in?', '¿En qué carpeta estás?', P[0], [P[1], 'home'], '~/' + P[1] + '/' + P[0] + '$'),
      mc('m-back', 'You are in ' + P[2] + '. Go back one folder.', 'Estás en ' + P[2] + '. Regresa una carpeta.', 'cd ..', ['cd ' + P[2], 'ls ..']),
      mc('m-space', 'Read the file: my ' + A[0], 'Lee el archivo: my ' + A[0], 'cat "my ' + A[0] + '"', ['cat my ' + A[0], 'cd "my ' + A[0] + '"']),
      mc('m-over', 'pet.txt says ' + A[1] + '. You type this. What does pet.txt say now?', 'pet.txt dice ' + A[1] + '. Escribes esto. ¿Qué dice pet.txt ahora?', A[2], [A[1], A[1] + ' ' + A[2]], 'echo "' + A[2] + '" > pet.txt') ]);
    const file = T[0] + '.txt', list = T[1] + '.txt', word = H[0];
    const ACT = [
      { id:'a-go', en:'Go to ' + P[3] + '. List the files.', es:'Ve a ' + P[3] + '. Lista los archivos.', files:{ [P[3]]:{ 'one.txt':'1\n', 'two.txt':'2\n' }, [P[4]]:{ 'three.txt':'3\n' } },
        cmds:['cd ' + P[3], 'ls'], ok:(sh, x) => x.at.includes('~/' + P[3]) },
      { id:'a-pin', en:'🔐 Read "my ' + A[3] + '". Unlock the number.', es:'🔐 Lee "my ' + A[3] + '". Abre el número.', files:{ ['my ' + A[3]]:'The number is ' + pin + '\n', ['my ' + A[4]]:'No number here.\n' },
        cmds:['cat "my ' + A[3] + '"', 'unlock ' + pin], ok:(sh, x) => x.said === pin },
      { id:'a-make', en:'Make a folder: ' + N[0] + '. In it, make a file: ' + file, es:'Crea una carpeta: ' + N[0] + '. Adentro, crea un archivo: ' + file, files:{ [P[5]]:{} },
        cmds:['mkdir ' + N[0], 'cd ' + N[0], 'touch ' + file], ok:sh => isDir(sh, '~/' + N[0]) && text(sh, '~/' + N[0] + '/' + file) != null },
      { id:'a-write', en:'Write ' + word + ' in a file: ' + A[5] + '.txt', es:'Escribe ' + word + ' en un archivo: ' + A[5] + '.txt', files:{ [P[6]]:{} },
        cmds:['echo "' + word + '" > ' + A[5] + '.txt'], ok:sh => lines(text(sh, '~/' + A[5] + '.txt')).join() === word.toLowerCase() },
      { id:'a-add', en:'Add ' + F[1] + ' to ' + list + '. Keep ' + F[0] + '.', es:'Agrega ' + F[1] + ' a ' + list + '. Deja ' + F[0] + '.', files:{ [list]:F[0] + '\n' },
        cmds:['echo "' + F[1] + '" >> ' + list], ok:sh => { const l = lines(text(sh, '~/' + list)).join(' ').split(/[\s,]+/); return l.includes(F[0]) && l.includes(F[1]); } }
    ].map(q => ({ ...q, files:tree(q.files) }));
    return made[user] = { mc:MC, act:ACT };
  }
  // after each line typed: what a question needs to remember, and whether the work is right now
  function note(q, rec, sh, x){
    x = { at:[...((x && x.at) || [])], said:(x && x.said) || '' };
    for(const c of rec.cmds){
      if(c.name === 'ls' && !c.code){ const to = c.args.filter(a => a[0] !== '-'); if(!to.length){ const p = sh.short(sh.cwd); if(!x.at.includes(p)) x.at.push(p); } }
      if(c.name === 'unlock' && c.args.length) x.said = c.args.join(' ');
    }
    x.at = x.at.slice(-12); return { x, ok:!!q.ok(sh, x) };
  }
  const MCP = 1, ACTP = 2, TOTAL = 5 * MCP + 5 * ACTP;
  function grade(user, a){
    const Q = quiz(user), mc = Q.mc.filter(q => (a.mc || {})[q.id] === q.right).length * MCP, act = Q.act.filter(q => ((a.act || {})[q.id] || {}).ok).length * ACTP, total = mc + act;
    return { mc, act, total, level:total >= 14 ? 4 : total >= 11 ? 3 : total >= 8 ? 2 : 1 };
  }
  // unlock takes any number and does not say if it is right
  const unlock = { doc:['unlock number', 'hand in the number', 'entrega el número', 'unlock 1234'], run(args, io){ if(!args.length){ io.write('unlock: which number? · ¿qué número?\n', 'err'); return 1; } io.write('Answer saved · Respuesta guardada\n'); return 0; } };
  const ONLY = ['pwd', 'ls', 'cd', 'cat', 'unlock', 'mkdir', 'touch', 'echo', 'nano', 'clear'];
  const API = { quiz, note, grade, unlock, ONLY, TOTAL };
  if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.CMDQUIZ = API;
})(typeof window !== 'undefined' ? window : this);
