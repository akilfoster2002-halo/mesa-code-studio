/* =====================================================================
   COMMAND LINE LAB — /commands, on the Terminal page (terminal.js).
   Four parts, and only these commands:
     1. Look around               pwd  ls  cd FOLDER  cd ..  cat  (+ unlock)
     2. Folders and text files    mkdir  touch  echo >  echo >>  nano
     3. Make and run a Python file    nano  python  print   (no password: their own file)
     4. Write more code and fix it    variables, input, if/else, errors
   Tasks only, no walk-through: "Go to Music. Read song.txt." The map marks the
   folder with a target, the command list stays open, and there are no hints. Keep the words few.
   Parts 1 and 2 end with a lock from Password Hunt (hunt-levels.js): find the
   password in a file, then unlock it. Part 4 ends with a broken program that prints it. Every student has their own passwords.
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
  const pwOf = (user, n) => typeof n === 'number' ? HUNT.level(user, n).pw : code(user).pw;

  /* Part 4, different for every student (made from the user name): bug.py has one mistake,
     secret.py has three (no colon, a name typed wrong, no closing parenthesis) and prints the password once it works */
  const COLORS = ['black', 'blue', 'gold', 'green', 'pink', 'red', 'silver', 'white'], ANIMALS = ['eagle', 'horse', 'lion', 'panda', 'rabbit', 'shark', 'snake', 'tiger', 'whale', 'wolf'];
  const BUGS = ['print("Level 1")\nprint("Level 2)\n', 'print("Level 1")\nprint("Level 2"\n', 'print("Level 1")\nprnt("Level 2")\n'];
  function code(user){
    let a = 2166136261; for(const c of 'python:' + user) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    const n = k => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % k; };
    const color = COLORS[n(8)], animal = ANIMALS[n(10)], x = 12 + n(80), y = 12 + n(80);
    const src = ok => `color = "${color}"\nanimal = "${animal}"\nnumber = ${x} * ${y}\nif number > 100${ok ? ':' : ''}\n    ${ok ? 'print' : 'prnt'}("The password is")\n    print(color + "-" + animal + "-" + str(number)${ok ? ')' : ''}\n`;
    return { pw:color + '-' + animal + '-' + x * y, 'bug.py':BUGS[n(3)], 'secret.py':src(false), fixed:src(true) };
  }

  const FILES = { 'Documents/homework.txt':'Math: page 12\nCoding: learn the command line!\n', 'Documents/shopping.txt':'milk\nbread\napples\n', 'Music/song.txt':'la la la\n' };
  const START = () => { const top = { d:[] }; for(const [p, f] of Object.entries(FILES)){ const [d, name] = p.split('/'); let e = top.d.find(k => k[0] === d); if(!e) top.d.push(e = [d, { d:[] }]); e[1].d.push([name, { f }]); } return top; };
  // files a step needs, put back if they are gone. 'lock:0' = the file with that password, always as it should be
  const MADE = { 'robots/plan.txt':'Hi\n', 'hello.py':'print("Hello")\n', 'password.py':'p = input("Password? ")\nif p == "tiger":\n    print("Open")\nelse:\n    print("Locked")\n' };
  function need(sh, use){
    for(const p of use || []){
      if(p.endsWith('.py') || p.endsWith('.py!')){       // in the home folder; ! = always as it should be
        const f = p.replace('!', ''), t = MADE[f] || code(sh.user)[f]; if(isDir(sh, '~/' + f)) sh.homeNode.d.delete(f); if(f !== p || !(text(sh, '~/' + f) || '').trim()) sh.write('', '~/' + f, t); continue;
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
  // ran FILE with no error: → what it printed, or null. (input() leaves the question and the next print on one line)
  const ran = (r, f) => { const c = r.cmds.find(c => c.name === 'python' && !c.code && (c.args[0] || '').split('/').pop() === f && c.out.trim()); return c ? c.out.trim() : null; };
  const src = (sh, f) => (text(sh, '~/' + f) || '').replace(/#.*/g, '');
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

    { id:'python', icon:'🐍', t:['Make and run a Python file', 'Crea y corre un archivo de Python'], steps:[
      task('p-make', '~', 'Make hello.py with nano. Print Hello. Save and exit.', 'Crea hello.py con nano. Imprime Hello. Guarda y sal.', 'nano hello.py', (r, sh) => /print\s*\(.*hello/i.test(src(sh, 'hello.py')), { type:'print("Hello")' }),
      task('p-run', '~', 'Run hello.py.', 'Corre hello.py.', 'python hello.py', r => /hello/i.test(ran(r, 'hello.py') || ''), { use:['hello.py'] }),
      task('p-own', '~', 'Make me.py. Print your name. Run it.', 'Crea me.py. Imprime tu nombre. Córrelo.', ['nano me.py', 'python me.py'], r => !!ran(r, 'me.py'), { type:'print("Ana")' }) ] },

    { id:'fixit', icon:'🔧', t:['Write more code and fix it', 'Escribe más código y arréglalo'], steps:[
      task('p-two', '~', 'Add a second print to hello.py. Run it.', 'Agrega otro print a hello.py. Córrelo.', ['nano hello.py', 'python hello.py'], (r, sh) => (src(sh, 'hello.py').match(/print\s*\(/g) || []).length >= 2 && (ran(r, 'hello.py') || '').split('\n').length >= 2, { use:['hello.py'], type:'print("Hello")\nprint("Bye")' }),
      task('p-var', '~', 'In hello.py, make a variable: name. Print it. Run it.', 'En hello.py, crea una variable: name. Imprímela. Córrelo.', ['nano hello.py', 'python hello.py'], (r, sh) => /^\s*name\s*=[^=]/m.test(src(sh, 'hello.py')) && /print\s*\((?:.*\W)?name\W/.test(src(sh, 'hello.py').replace(/(?<![fF])"[^"]*"|(?<![fF])'[^']*'/g, '""')) && !!ran(r, 'hello.py'), { use:['hello.py'], type:'name = "Ana"\nprint("Hello")\nprint(name)' }),
      task('p-input', '~', 'In hello.py, ask for the name with input(). Run it.', 'En hello.py, pide el nombre con input(). Córrelo.', ['nano hello.py', 'python hello.py'], (r, sh) => /^\s*name\s*=\s*input\s*\(/m.test(src(sh, 'hello.py')) && !!ran(r, 'hello.py'), { use:['hello.py'], type:'name = input("Name? ")\nprint("Hello")\nprint(name)', answers:['Ana'] }),
      task('p-pass', '~', 'Make password.py. If tiger, print Open. Else, print Locked. Get Locked.', 'Crea password.py. Si es tiger, imprime Open. Si no, imprime Locked. Saca Locked.', ['nano password.py', 'python password.py'], (r, sh) => { const c = src(sh, 'password.py'); return /input\s*\(/.test(c) && /\bif\b.*:/.test(c) && /\belse\s*:/.test(c) && /locked\W*$/i.test(ran(r, 'password.py') || ''); }, { type:MADE['password.py'].trim(), answers:['lion'] }),
      task('p-open', '~', 'Run password.py again. Get Open.', 'Corre password.py otra vez. Saca Open.', 'python password.py', r => /open\W*$/i.test(ran(r, 'password.py') || ''), { use:['password.py'], answers:['tiger'] }),
      task('p-err', '~', 'Run bug.py. Read the error.', 'Corre bug.py. Lee el error.', 'python bug.py', r => r.cmds.some(c => c.name === 'python' && /bug\.py$/.test(c.args[0] || '') && c.code && c.code !== 130), { use:['bug.py!'] }),
      task('p-fix', '~', 'Fix bug.py. Run it.', 'Arregla bug.py. Córrelo.', ['nano bug.py', 'python bug.py'], r => { const o = ran(r, 'bug.py') || ''; return /level 1/i.test(o) && /level 2/i.test(o); }, { use:['bug.py'], type:'print("Level 1")\nprint("Level 2")' }),
      task('p-hunt', '~', '🔐 Fix secret.py. Run it. Unlock the password.', '🔐 Arregla secret.py. Córrelo. Abre la contraseña.', ['nano secret.py', 'python secret.py', 'unlock PASSWORD'], r => did(r, 'unlock'), { lock:'py', use:['secret.py'], type:u => code(u).fixed.trim() }) ] }
  ];
  const STEPS = LESSONS.flatMap((L, i) => L.steps.map(s => ({ ...s, lesson:i })));
  const ours = new Set([...Object.keys(FILES).map(p => p.split('/')[1]), ...LOCKS, 'bug.py', 'secret.py']);
  // unlock PASSWORD: step() = the step they are on, user = whose password
  const unlock = (user, step, pw = pwOf) => ({ doc:['unlock password', 'open a lock with the password you found', 'abre un candado con la contraseña que encontraste', 'unlock red-tiger-123'], run(args, io){
    const s = step(), say = (en, cls) => { io.write(en + '\n', cls); return 1; };
    if(!s || s.lock == null) return say('There is no lock on this step. · No hay candado en este paso.', 'tip');
    if(!args.length) return say('Type the password too. · Escribe también la contraseña: unlock red-tiger-123', 'tip');
    if(args.join('-').toLowerCase().replace(/-+/g, '-') !== pw(user, s.lock)) return say('🔒 Wrong password. Keep looking! · Contraseña incorrecta. ¡Sigue buscando!', 'err');
    io.write('🔓 Unlocked! · ¡Abierto!\n', 'win'); return 0; } });
  // the list at the side: [what to type, English, Spanish]
  const COMMANDS = [
    ['pwd', 'where am I?', '¿dónde estoy?'], ['ls', 'list files', 'listar archivos'], ['cd NAME', 'go in', 'entrar'], ['cd ..', 'go back', 'regresar'],
    ['cat FILE', 'read', 'leer'], ['cat "FILE NAME"', 'name with spaces', 'nombre con espacios'], ['unlock PASSWORD', 'open a lock', 'abrir un candado'],
    ['mkdir NAME', 'new folder', 'carpeta nueva'], ['touch FILE', 'new file', 'archivo nuevo'], ['echo "WORDS" > FILE', 'write', 'escribir'],
    ['echo "WORDS" >> FILE', 'add', 'agregar'], ['nano FILE', 'edit', 'editar']
  ].map(([c, en, es]) => ['', en, es, c]);
  // the list in parts 3 and 4
  const PYTHON = [
    ['nano FILE', 'open or make a file', 'abrir o crear un archivo'], ['Ctrl+O, Enter', 'save', 'guardar'], ['Ctrl+X', 'exit', 'salir'], ['python FILE', 'run', 'correr'],
    ['print("Hi")', 'show words', 'mostrar palabras'], ['name = "Ana"', 'variable', 'variable'], ['name = input("Name? ")', 'ask', 'preguntar'],
    ['if name == "Ana":\n    print("Hi")\nelse:\n    print("Bye")', 'decide', 'decidir'], ['unlock PASSWORD', 'open a lock', 'abrir un candado']
  ].map(([c, en, es]) => ['', en, es, c]);
  const commands = part => part >= 2 ? PYTHON : COMMANDS;
  const DONE = ['🏆 You did it!', '¡Lo lograste!', '', ''];
  const API = { code, commands, LESSONS, STEPS, way, START, need, ours, FILES, unlock, pwOf, COMMANDS, DONE };
  if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.CMDLAB = API;
})(typeof window !== 'undefined' ? window : this);
