/* =====================================================================
   COMMAND LINE LAB — /commands, on the Terminal page (terminal.js).
   Three parts, and only these commands:
     1. Look around               pwd  ls  cd FOLDER  cd ..  cat  (+ unlock)
     2. Folders and text files    mkdir  touch  echo >  echo >>  nano
     3. The castle                the same commands, no map: four hunts in a row, about 10 minutes
                                  (see castle() below; only those commands work there, and no * )
   Tasks only, no walk-through: "Go to Music. Read song.txt." The map marks the
   folder with a target, the command list stays open, and there are no hints. Keep the words few.
   Each part ends with a lock from Password Hunt (hunt-levels.js): find the
   password in a file, then unlock it. Every student has their own passwords.
   Every step is a 'do' step like in cmd-lessons.js, with  to  = the folder to do it
   in, and sometimes  lock:n  = the hunt level that  unlock  opens on that step.
   Saved as ids. classwork.js has the count of parts (CMD_LAB_PARTS).
   ===================================================================== */
(function(root){
  const HUNT = typeof module !== 'undefined' && module.exports ? require('./hunt-levels.js') : root.HUNT;
  // a task: go to the folder  to  and do something there. cmds = what to type there (the way there comes from way())
  const task = (id, to, en, es, cmds, ok, o) => ({ k:'do', id, to, en, es, cmds:[].concat(cmds), ok, ...o });
  const did = (r, name, test) => r.cmds.some(c => c.name === name && !c.code && (!test || test(c)));
  const text = (sh, p) => { const n = sh.node(p); return n && !n.d ? n.f : null; };
  const isDir = (sh, p) => { const n = sh.node(p); return !!(n && n.d); };
  const here = (sh, p) => sh.cwd === sh.abs(p);
  const has = (sh, w) => (text(sh, PLAN) || '').toLowerCase().split('\n').some(l => l.trim() === w);
  const PLAN = '~/robots/plan.txt', LOCKS = ['readme', 'open this file'];
  const pwOf = (user, n) => typeof n === 'number' ? HUNT.level(user, n).pw : castle(user)[n];

  /* Part 3, the castle: 4 towers with 6 rooms each, different for every student (made from the user name).
     num    a number in each tower, never in the first or last room of the list. Password: the 4 numbers
     notes  8 notes, each one says where the next one is. The last one has the password
     card   3 names in the cave (3 tunnels deep), to write in a new folder
     real   12 boxes with a password in each. The clue says which one is real
     files[n] = what stage n adds; it is put there only when the student gets to it */
  const TOWERS = ['north', 'south', 'east', 'west'], WHO = ['king', 'queen', 'dragon'];
  const ROOMS = ['attic', 'bath', 'bedroom', 'closet', 'garden', 'gym', 'hall', 'kitchen', 'lab', 'library', 'office', 'pool', 'school', 'shop', 'store', 'studio'];
  const THINGS = ['apple', 'ball', 'bed', 'book', 'chair', 'clock', 'cup', 'desk', 'door', 'hat', 'lamp', 'shoe', 'sock', 'spoon', 'table', 'window'];
  const COLORS = ['black', 'blue', 'gold', 'green', 'pink', 'red', 'silver', 'white'], ANIMALS = ['eagle', 'horse', 'lion', 'panda', 'rabbit', 'shark', 'snake', 'tiger', 'whale', 'wolf'];
  const NAMES = [['Leo', 'Max', 'Omar', 'Hugo', 'Ivan'], ['Ana', 'Luna', 'Sofia', 'Rosa', 'Maya'], ['Spike', 'Fuego', 'Rocky', 'Smoky', 'Draco']];
  const made = {};
  function castle(user){
    if(made[user]) return made[user];
    let a = 2166136261; for(const c of 'castle:' + user) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const n = k => Math.floor(r() * k), pick = l => l[n(l.length)], mix = l => { l = [...l]; for(let i = l.length - 1; i > 0; i--){ const j = n(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    const files = [{}, {}, {}, {}], rooms = {}, nums = [];
    for(const t of TOWERS){
      rooms[t] = mix(ROOMS).slice(0, 6).sort();
      for(const x of rooms[t]){ const thing = pick(THINGS); files[0][t + '/' + x + '/' + thing + '.txt'] = 'A ' + pick(COLORS) + ' ' + thing + '.\n'; }
      nums.push(10 + n(90)); files[0][t + '/' + rooms[t][2 + n(2)] + '/number.txt'] = t + ': ' + nums.at(-1) + '\n';
    }
    // the notes: every step goes to another tower
    const hops = []; let last = ''; const free = Object.fromEntries(TOWERS.map(t => [t, mix(rooms[t])]));
    mix(COLORS).forEach(c => { const most = Math.max(...TOWERS.filter(t => t !== last).map(t => free[t].length)); last = pick(TOWERS.filter(t => t !== last && free[t].length === most)); hops.push([last + '/' + free[last].pop(), c + ' note']); });
    const word = (c, d) => (c || pick(COLORS)) + '-' + pick(ANIMALS) + '-' + (10 + n(90)) + (d == null ? n(10) : d), to = ([where, name]) => 'Go to: ' + where + '\nRead: ' + name + '\n', notes = word();
    files[1]['start.txt'] = to(hops[0]); hops.forEach(([where, name], i) => files[1][where + '/' + name] = i < hops.length - 1 ? to(hops[i + 1]) : 'The password is ' + notes + '\n');
    // the cave: left and right, 3 times
    const ends = ['left', 'right'].flatMap(x => ['left', 'right'].flatMap(y => ['left', 'right'].map(z => [x, y, z].join('/')))), names = NAMES.map(pick);
    const spots = mix([ends[2 + n(2)], ends[4 + n(2)], pick([ends[1], ends[6]])]);
    ends.forEach(e => { const i = spots.indexOf(e); files[2]['cave/' + e + '/' + (i < 0 ? 'rock' : WHO[i]) + '.txt'] = i < 0 ? 'A rock.\n' : WHO[i] + ': ' + names[i] + '\n'; });
    // the boxes: the same color or the same last number, but only one has both
    const color = pick(COLORS), digit = n(10), real = word(color, digit), at = 5 + n(3);
    files[3]['clue.txt'] = 'The real password is ' + color + '. It ends in ' + digit + '.\n';
    for(let i = 0; i < 12; i++) files[3]['boxes/box ' + (i + 1)] = (i === at ? real : i % 2 ? word(color, (digit + 1 + n(9)) % 10) : word(pick(COLORS.filter(c => c !== color)), digit)) + '\n';
    return made[user] = { num:nums.join('-'), notes, real, names, files };
  }
  const cardOk = (sh, t) => { const l = (t || '').toLowerCase(); return castle(sh.user).names.every(n => l.includes(n.toLowerCase())); };

  const FILES = { 'Documents/homework.txt':'Math: page 12\nCoding: learn the command line!\n', 'Documents/shopping.txt':'milk\nbread\napples\n', 'Music/song.txt':'la la la\n' };
  const START = () => { const top = { d:[] }; for(const [p, f] of Object.entries(FILES)){ const [d, name] = p.split('/'); let e = top.d.find(k => k[0] === d); if(!e) top.d.push(e = [d, { d:[] }]); e[1].d.push([name, { f }]); } return top; };
  // files a step needs, put back if they are gone. 'lock:0' = the file with that password, always as it should be
  const MADE = { 'robots/plan.txt':'Hi\n' };
  function need(sh, use){
    for(const p of use || []){
      if(p.startsWith('castle:')){                      // everything up to this stage, as it should be; what the student made stays
        for(const [k, t] of castle(sh.user).files.slice(0, +p.slice(7) + 1).flatMap(Object.entries)){
          const at = ('~/castle/' + k).split('/'); at.slice(1, -1).forEach((x, i) => { const up = at.slice(0, i + 2).join('/'); if(!isDir(sh, up)){ if(sh.node(up)) sh.node(at.slice(0, i + 1).join('/')).d.delete(x); sh.need(up); } });
          const path = at.join('/'); if(text(sh, path) !== t){ sh.node(at.slice(0, -1).join('/')).d.delete(at.at(-1)); sh.write('', path, t); }
        }
        continue;
      }
      if(p.startsWith('lock:')){ const n = +p.slice(5), t = 'The password is ' + pwOf(sh.user, n) + '\n'; if(text(sh, '~/' + LOCKS[n]) !== t){ if(sh.node('~/' + LOCKS[n])) sh.homeNode.d.delete(LOCKS[n]); sh.write('', '~/' + LOCKS[n], t); } continue; }
      const up = p.split('/')[0]; if(!isDir(sh, '~/' + up)){ if(sh.node('~/' + up)) sh.homeNode.d.delete(up); sh.need('~/' + up); }
      if(!p.endsWith('/') && !text(sh, '~/' + p)){ if(isDir(sh, '~/' + p)) sh.node('~/' + up).d.delete(p.split('/')[1]); sh.write('', '~/' + p, FILES[p] || MADE[p] || ''); }
    }
  }

  // the cd commands from where they are to the folder of the task, one folder at a time: cd ..  cd Music
  function way(sh, to){
    const home = sh.abs('~'), a = sh.cwd, b = sh.abs(to); if(a === b) return [];
    if(a !== home && !a.startsWith(home + '/')) return ['cd', ...(b === home ? [] : b.slice(home.length + 1).split('/').map(x => 'cd ' + x))];
    const A = a.split('/'), B = b.split('/'); let i = 0; while(i < A.length && A[i] === B[i]) i++;
    return [...A.slice(i).map(() => 'cd ..'), ...B.slice(i).map(x => 'cd ' + (/\s/.test(x) ? '"' + x + '"' : x))];
  }
  const readPlan = r => did(r, 'cat', c => c.args.some(a => /plan\.txt$/.test(a)));

  const LESSONS = [
    { id:'look', icon:'🧭', t:['Look around', 'Mira alrededor'], steps:[
      task('t-pwd', null, 'Where are you?', '¿Dónde estás?', 'pwd', r => did(r, 'pwd')),
      task('t-docs', '~/Documents', 'Go to Documents. List the files.', 'Ve a Documents. Lista los archivos.', 'ls', (r, sh) => here(sh, '~/Documents') && did(r, 'ls', c => c.out.includes('homework.txt')), { use:['Documents/homework.txt'] }),
      task('t-read', '~/Documents', 'Read homework.txt.', 'Lee homework.txt.', 'cat homework.txt', r => did(r, 'cat', c => c.out.includes('Math: page 12')), { use:['Documents/homework.txt'] }),
      task('t-music', '~/Music', 'Go to Music. Read song.txt.', 'Ve a Music. Lee song.txt.', 'cat song.txt', (r, sh) => here(sh, '~/Music') && did(r, 'cat', c => c.out.includes('la la la')), { use:['Music/song.txt'] }),
      task('t-home', '~', 'Go home 🏠. List the files.', 'Ve a casa 🏠. Lista los archivos.', 'ls', (r, sh) => here(sh, '~') && did(r, 'ls'), { use:['Documents/', 'Music/'] }),
      task('hunt1', '~', '🔐 Read readme. Unlock the password.', '🔐 Lee readme. Abre la contraseña.', ['cat readme', 'unlock PASSWORD'], r => did(r, 'unlock'), { lock:0, use:['lock:0'] }) ] },

    { id:'files', icon:'📝', t:['Folders and text files', 'Carpetas y archivos de texto'], steps:[
      task('t-mkdir', '~', 'Make a folder: robots', 'Crea una carpeta: robots', 'mkdir robots', (r, sh) => isDir(sh, '~/robots')),
      task('t-touch', '~/robots', 'Go to robots. Make a file: plan.txt', 'Ve a robots. Crea un archivo: plan.txt', 'touch plan.txt', (r, sh) => text(sh, PLAN) != null, { use:['robots/'] }),
      task('t-echo', '~/robots', 'Write Hi in plan.txt. Read it.', 'Escribe Hi en plan.txt. Léelo.', ['echo "Hi" > plan.txt', 'cat plan.txt'], (r, sh) => has(sh, 'hi') && readPlan(r), { use:['robots/'] }),
      task('t-add', '~/robots', 'Add Bye to plan.txt. Read it.', 'Agrega Bye a plan.txt. Léelo.', ['echo "Bye" >> plan.txt', 'cat plan.txt'], (r, sh) => has(sh, 'hi') && has(sh, 'bye') && readPlan(r), { use:['robots/plan.txt'],
        fix:sh => { if(!isDir(sh, '~/robots') || has(sh, 'hi')) return null; sh.write('', PLAN, 'Hi\n'); return ['> erased Hi. Use >>', '> borró Hi. Usa >>']; } }),
      task('t-nano', '~/robots', 'Open plan.txt in nano. Add 2 lines about your robot.', 'Abre plan.txt en nano. Agrega 2 líneas sobre tu robot.', 'nano plan.txt', (r, sh) => did(r, 'nano') && (text(sh, PLAN) || '').split('\n').filter(l => l.trim() && !/^\s*(hi|bye)\s*$/i.test(l)).length >= 2, { use:['robots/plan.txt'], type:'Hi\nBye\nMy robot is blue.\nMy robot can dance.' }),
      task('t-fav', '~/Music', 'Go to Music. Make favorite.txt. Write a song name in it.', 'Ve a Music. Crea favorite.txt. Escribe el nombre de una canción.', 'echo "Happy Birthday" > favorite.txt', (r, sh) => !!(text(sh, '~/Music/favorite.txt') || '').trim(), { use:['Music/'] }),
      task('hunt2', '~', '🔐 Read "open this file". Unlock the password.', '🔐 Lee "open this file". Abre la contraseña.', ['cat "open this file"', 'unlock PASSWORD'], r => did(r, 'unlock'), { lock:1, use:['lock:1'] }) ] },

    { id:'castle', icon:'🏰', nomap:true, t:['The castle', 'El castillo'], steps:[
      task('c-num', '~/castle', '🔐 Go to castle. Find 4 numbers. Unlock them: north-south-east-west.', '🔐 Ve a castle. Encuentra 4 números. Ábrelos: north-south-east-west.', 'unlock PASSWORD', r => did(r, 'unlock'), { lock:'num', use:['castle:0'] }),
      task('c-notes', '~/castle', '🔐 Read start.txt in castle. Follow the notes. Unlock the password.', '🔐 Lee start.txt en castle. Sigue las notas. Abre la contraseña.', 'unlock PASSWORD', r => did(r, 'unlock'), { lock:'notes', use:['castle:1'] }),
      task('c-card', '~/castle', 'Go to castle/cave. Find 3 names. Write them in castle/gift/card.txt.', 'Ve a castle/cave. Encuentra 3 nombres. Escríbelos en castle/gift/card.txt.', ['mkdir gift', 'echo "NAMES" > gift/card.txt'], (r, sh) => cardOk(sh, text(sh, '~/castle/gift/card.txt')), { use:['castle:2'] }),
      task('c-real', '~/castle', '🔐 Read clue.txt in castle. Look in boxes. Unlock the real password.', '🔐 Lee clue.txt en castle. Mira en boxes. Abre la contraseña real.', 'unlock PASSWORD', r => did(r, 'unlock'), { lock:'real', use:['castle:3'] }) ] }
  ];
  const STEPS = LESSONS.flatMap((L, i) => L.steps.map(s => ({ ...s, lesson:i })));
  const ours = new Set([...Object.keys(FILES).map(p => p.split('/')[1]), ...LOCKS]);
  // unlock PASSWORD: step() = the step they are on, user = whose password
  const unlock = (user, step) => ({ doc:['unlock password', 'open a lock with the password you found', 'abre un candado con la contraseña que encontraste', 'unlock red-tiger-123'], run(args, io){
    const s = step(), say = (en, cls) => { io.write(en + '\n', cls); return 1; };
    if(!s || s.lock == null) return say('There is no lock on this step. · No hay candado en este paso.', 'tip');
    if(!args.length) return say('Type the password too. · Escribe también la contraseña: unlock red-tiger-123', 'tip');
    if(args.join('-').toLowerCase().replace(/-+/g, '-') !== pwOf(user, s.lock)) return say('🔒 Wrong password. Keep looking! · Contraseña incorrecta. ¡Sigue buscando!', 'err');
    io.write('🔓 Unlocked! · ¡Abierto!\n', 'win'); return 0; } });
  // the list at the side: [what to type, English, Spanish]
  const COMMANDS = [
    ['pwd', 'where am I?', '¿dónde estoy?'], ['ls', 'list files', 'listar archivos'], ['cd NAME', 'go in', 'entrar'], ['cd ..', 'go back', 'regresar'],
    ['cat FILE', 'read', 'leer'], ['cat "FILE NAME"', 'name with spaces', 'nombre con espacios'], ['unlock PASSWORD', 'open a lock', 'abrir un candado'],
    ['mkdir NAME', 'new folder', 'carpeta nueva'], ['touch FILE', 'new file', 'archivo nuevo'], ['echo "WORDS" > FILE', 'write', 'escribir'],
    ['echo "WORDS" >> FILE', 'add', 'agregar'], ['nano FILE', 'edit', 'editar']
  ].map(([c, en, es]) => ['', en, es, c]);
  const DONE = ['🏆 You did it!', '¡Lo lograste!', '', ''];
  // in the castle only these work, so nobody can jump over the hunt with grep, find, tree or *
  const ONLY = ['pwd', 'ls', 'cd', 'cat', 'unlock', 'mkdir', 'touch', 'echo', 'nano', 'clear', 'help', 'man'];
  const only = s => s && LESSONS[s.lesson].nomap ? ONLY : null;
  const API = { castle, only, LESSONS, STEPS, way, START, need, ours, FILES, unlock, pwOf, COMMANDS, DONE };
  if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.CMDLAB = API;
})(typeof window !== 'undefined' ? window : this);
