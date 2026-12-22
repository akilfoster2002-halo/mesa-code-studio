/* =====================================================================
   COMMAND LINE LAB — /commands, on the Terminal page (terminal.js).
   Two parts, and only these commands:
     1. Look around               pwd  ls  cd FOLDER  cd ..  cat  (+ unlock)
     2. Folders and text files    mkdir  touch  echo >  echo >>  nano
   Each part ends with a lock from Password Hunt (hunt-levels.js): find the
   password in a file, then unlock it. Every student has their own passwords.
   The steps are the ones in cmd-lessons.js (learn / go / ask); here a step can
   also have  lock:n  = the hunt level that  unlock  opens on that step.
   Saved as ids. classwork.js has the count of parts (CMD_LAB_PARTS).
   ===================================================================== */
(function(root){
  const HUNT = typeof module !== 'undefined' && module.exports ? require('./hunt-levels.js') : root.HUNT;
  const learn = (id, en, es, code, out) => ({ k:'learn', id, en, es, code, out });
  const go = (id, en, es, cmds, o) => ({ k:'do', id, en, es, cmds:[].concat(cmds), ...o });
  const ask = (id, en, es, options, right, why, o) => ({ k:'ask', id, en, es, options, right, why, ...o });
  const did = (r, name, test) => r.cmds.some(c => c.name === name && !c.code && (!test || test(c)));
  const text = (sh, p) => { const n = sh.node(p); return n && !n.d ? n.f : null; };
  const isDir = (sh, p) => { const n = sh.node(p); return !!(n && n.d); };
  const here = (sh, p) => sh.cwd === sh.abs(p);
  const has = (sh, w) => (text(sh, PLAN) || '').toLowerCase().split('\n').some(l => l.trim() === w);
  const PLAN = '~/robots/plan.txt', LOCKS = ['readme', 'open this file'];
  const pwOf = (user, n) => HUNT.level(user, n).pw;

  const FILES = { 'Documents/homework.txt':'Math: page 12\nCoding: learn the command line!\n', 'Documents/shopping.txt':'milk\nbread\napples\n', 'Music/song.txt':'la la la\n' };
  const START = () => { const top = { d:[] }; for(const [p, f] of Object.entries(FILES)){ const [d, name] = p.split('/'); let e = top.d.find(k => k[0] === d); if(!e) top.d.push(e = [d, { d:[] }]); e[1].d.push([name, { f }]); } return top; };
  // files a step needs, put back if they are gone. 'lock:0' = the file with that password, always as it should be
  const MADE = { 'robots/plan.txt':'Hi\n' };
  function need(sh, use){
    for(const p of use || []){
      if(p.startsWith('lock:')){ const n = +p.slice(5), t = 'The password is ' + pwOf(sh.user, n) + '\n'; if(text(sh, '~/' + LOCKS[n]) !== t){ if(sh.node('~/' + LOCKS[n])) sh.homeNode.d.delete(LOCKS[n]); sh.write('', '~/' + LOCKS[n], t); } continue; }
      const up = p.split('/')[0]; if(!isDir(sh, '~/' + up)){ if(sh.node('~/' + up)) sh.homeNode.d.delete(up); sh.need('~/' + up); }
      if(!p.endsWith('/') && !text(sh, '~/' + p)){ if(isDir(sh, '~/' + p)) sh.node('~/' + up).d.delete(p.split('/')[1]); sh.write('', '~/' + p, FILES[p] || MADE[p] || ''); }
    }
  }

  const LESSONS = [
    { id:'look', icon:'🧭', t:['Look around', 'Mira alrededor'], steps:[
      learn('l-start', 'The command line is a way to use a computer by typing. Type a command after the $. Then press Enter.', 'La línea de comandos es una forma de usar una computadora escribiendo. Escribe un comando después del $. Luego presiona Enter.'),
      learn('l-pwd', 'You are always in a folder. pwd shows which folder you are in.', 'Siempre estás en una carpeta. pwd muestra en qué carpeta estás.', 'pwd', '/home/{user}'),
      go('pwd', 'Find out which folder you are in.', 'Descubre en qué carpeta estás.', 'pwd', { show:true, ok:r => did(r, 'pwd') }),
      learn('l-ls', 'ls shows what is in the folder. It means list.', 'ls muestra lo que hay en la carpeta. Significa lista.', 'ls', 'Documents   Music'),
      go('ls', 'See what is in this folder.', 'Mira qué hay en esta carpeta.', 'ls', { show:true, at:'~', use:['Documents/homework.txt'], ok:r => did(r, 'ls') }),
      ask('q-ls', 'You want to see the names of your files. What do you type?', 'Quieres ver los nombres de tus archivos. ¿Qué escribes?', ['pwd', 'ls', 'cd'], 1, ['ls shows what is in the folder. pwd shows which folder you are in.', 'ls muestra lo que hay en la carpeta. pwd muestra en qué carpeta estás.']),
      learn('l-cd', 'cd goes into a folder. Type cd, a space, and the name of the folder. Capital letters matter!', 'cd entra a una carpeta. Escribe cd, un espacio y el nombre de la carpeta. ¡Las mayúsculas importan!', 'cd Documents', ''),
      go('cd', 'Go into the Documents folder.', 'Entra a la carpeta Documents.', 'cd Documents', { show:true, at:'~', use:['Documents/homework.txt'], ok:(r, sh) => here(sh, '~/Documents') }),
      go('ls2', 'See what is in Documents.', 'Mira qué hay en Documents.', 'ls', { at:'~/Documents', use:['Documents/homework.txt'], idea:['Use the command that shows what is in a folder.', 'Usa el comando que muestra lo que hay en una carpeta.'], ok:r => did(r, 'ls', c => c.out.includes('homework.txt')) }),
      learn('l-up', 'cd .. goes back one folder. Put a space before the two dots.', 'cd .. regresa una carpeta. Pon un espacio antes de los dos puntos.', 'cd ..', ''),
      go('up', 'Go back one folder.', 'Regresa una carpeta.', 'cd ..', { show:true, at:'~/Documents', use:['Documents/'], ok:(r, sh) => did(r, 'cd') && here(sh, '~') }),
      ask('q-up', 'You are in Documents. You want to go back one folder. What do you type?', 'Estás en Documents. Quieres regresar una carpeta. ¿Qué escribes?', ['cd ..', 'cd Documents', 'ls'], 0, ['Two dots mean one folder back.', 'Dos puntos significan una carpeta atrás.']),
      learn('l-cat', 'cat shows what is in a file. Type the whole name, with .txt too.', 'cat muestra lo que hay en un archivo. Escribe el nombre completo, también .txt.', 'cat homework.txt', 'Math: page 12'),
      go('cat', 'Go into Documents. Then read homework.txt.', 'Entra a Documents. Luego lee homework.txt.', ['cd Documents', 'cat homework.txt'], { use:['Documents/homework.txt'], idea:['First use cd to go in. Then use cat to read.', 'Primero usa cd para entrar. Luego usa cat para leer.'], ok:r => did(r, 'cat', c => c.out.includes('Math: page 12')) }),
      learn('l-unlock', 'Now a hunt! A password is hidden in a file. When you find it, type unlock and the password.', '¡Ahora una búsqueda! Hay una contraseña escondida en un archivo. Cuando la encuentres, escribe unlock y la contraseña.', 'unlock red-tiger-123', '🔓 Unlocked!'),
      go('hunt1', '🔐 Hunt 1: The password is in a file called readme. Find it. Then type unlock and the password.', '🔐 Búsqueda 1: La contraseña está en un archivo llamado readme. Encuéntrala. Luego escribe unlock y la contraseña.', ['cat readme', 'unlock PASSWORD'], { at:'~', lock:0, use:['lock:0'], idea:['Use the command that shows what is in a file. This file has no .txt in its name.', 'Usa el comando que muestra lo que hay en un archivo. Este archivo no tiene .txt en su nombre.'], ok:r => did(r, 'unlock') }) ] },

    { id:'files', icon:'📝', t:['Folders and text files', 'Carpetas y archivos de texto'], steps:[
      learn('l-mkdir', 'mkdir makes a folder. It means make directory. A directory is a folder.', 'mkdir crea una carpeta. Significa crear directorio. Un directorio es una carpeta.', 'mkdir robots', ''),
      go('mkdir', 'Make a folder called robots.', 'Crea una carpeta llamada robots.', 'mkdir robots', { show:true, at:'~', ok:(r, sh) => isDir(sh, '~/robots') }),
      go('cd2', 'Go into robots.', 'Entra a robots.', 'cd robots', { at:'~', use:['robots/'], idea:['Use the command that goes into a folder.', 'Usa el comando que entra a una carpeta.'], ok:(r, sh) => here(sh, '~/robots') }),
      learn('l-touch', 'touch makes an empty file. A text file ends in .txt.', 'touch crea un archivo vacío. Un archivo de texto termina en .txt.', 'touch plan.txt', ''),
      go('touch', 'Make an empty file called plan.txt.', 'Crea un archivo vacío llamado plan.txt.', 'touch plan.txt', { show:true, at:'~/robots', use:['robots/'], ok:(r, sh) => text(sh, PLAN) != null }),
      learn('l-echo', 'echo and > put words in a file. Careful: > replaces what was there.', 'echo y > ponen palabras en un archivo. Cuidado: > reemplaza lo que había.', 'echo "Hi" > plan.txt', ''),
      go('echo', 'Put the word Hi in plan.txt.', 'Pon la palabra Hi en plan.txt.', 'echo "Hi" > plan.txt', { show:true, at:'~/robots', use:['robots/'], ok:(r, sh) => has(sh, 'hi') }),
      go('cat2', 'Read plan.txt to check it.', 'Lee plan.txt para revisarlo.', 'cat plan.txt', { at:'~/robots', use:['robots/plan.txt'], idea:['Use the command that shows what is in a file.', 'Usa el comando que muestra lo que hay en un archivo.'], ok:r => did(r, 'cat', c => c.args.some(a => /plan\.txt$/.test(a))) }),
      learn('l-add', 'Two arrows >> add words to the end. The old words stay.', 'Dos flechas >> agregan palabras al final. Las palabras de antes se quedan.', 'echo "Bye" >> plan.txt', ''),
      go('add', 'Add the word Bye to the end of plan.txt. Keep Hi.', 'Agrega la palabra Bye al final de plan.txt. Deja Hi.', 'echo "Bye" >> plan.txt', { show:true, at:'~/robots', use:['robots/plan.txt'], ok:(r, sh) => has(sh, 'hi') && has(sh, 'bye'),
        fix:sh => { if(!isDir(sh, '~/robots') || has(sh, 'hi')) return null; sh.write('', PLAN, 'Hi\n'); return ['Oops, Hi is gone! One > replaces everything. Hi is back. Try again with two: >>', '¡Ups, se borró Hi! Un > reemplaza todo. Hi está de regreso. Intenta otra vez con dos: >>']; } }),
      go('cat3', 'Read plan.txt again. Do you see both words?', 'Lee plan.txt otra vez. ¿Ves las dos palabras?', 'cat plan.txt', { at:'~/robots', use:['robots/plan.txt'], idea:['Use cat and the name of the file.', 'Usa cat y el nombre del archivo.'], ok:r => did(r, 'cat', c => c.args.some(a => /plan\.txt$/.test(a))) }),
      ask('q-add', 'plan.txt has words in it. You want to ADD more and keep the old ones. What do you use?', 'plan.txt tiene palabras. Quieres AGREGAR más y dejar las de antes. ¿Qué usas?', ['>', '>>', '..'], 1, ['>> adds to the end. One > replaces everything.', '>> agrega al final. Un > reemplaza todo.']),
      learn('l-nano', 'nano opens a file so you can write in it. Ctrl+S saves. Ctrl+X goes back.', 'nano abre un archivo para escribir en él. Ctrl+S guarda. Ctrl+X regresa.', 'nano plan.txt', ''),
      go('nano', 'Open plan.txt. Add 2 lines about your robot. Save and exit.', 'Abre plan.txt. Agrega 2 líneas sobre tu robot. Guarda y sal.', 'nano plan.txt', { show:true, at:'~/robots', use:['robots/plan.txt'], type:'Hi\nBye\nMy robot is blue.\nMy robot can dance.', ok:(r, sh) => did(r, 'nano') && (text(sh, PLAN) || '').split('\n').filter(l => l.trim() && !/^\s*(hi|bye)\s*$/i.test(l)).length >= 2 }),
      go('cat4', 'Read your robot plan.', 'Lee el plan de tu robot.', 'cat plan.txt', { at:'~/robots', use:['robots/plan.txt'], idea:['Use cat and the name of the file.', 'Usa cat y el nombre del archivo.'], ok:r => did(r, 'cat', c => c.args.some(a => /plan\.txt$/.test(a))) }),
      learn('l-quotes', 'Some file names have spaces. Put quotes " " around the whole name.', 'Algunos nombres de archivo tienen espacios. Pon comillas " " alrededor del nombre completo.', 'cat "my best song"', 'la la la'),
      go('hunt2', '🔐 Hunt 2: The password is in a file called "open this file". Find it. Then type unlock and the password.', '🔐 Búsqueda 2: La contraseña está en un archivo llamado "open this file". Encuéntrala. Luego escribe unlock y la contraseña.', ['cat "open this file"', 'unlock PASSWORD'], { at:'~', lock:1, use:['lock:1'], idea:['First go back to 🏠 with cd .. Then use cat. Put quotes around the whole name.', 'Primero regresa a 🏠 con cd .. Luego usa cat. Pon comillas alrededor del nombre completo.'], ok:r => did(r, 'unlock') }) ] }
  ];
  const STEPS = LESSONS.flatMap((L, i) => L.steps.map(s => ({ ...s, lesson:i })));
  const ours = new Set([...Object.keys(FILES).map(p => p.split('/')[1]), ...LOCKS]);
  // unlock PASSWORD: step() = the step they are on, user = whose password
  const unlock = (user, step) => ({ doc:['unlock password', 'open a lock with the password you found', 'abre un candado con la contraseña que encontraste', 'unlock red-tiger-123'], run(args, io){
    const s = step(), say = (en, cls) => { io.write(en + '\n', cls); return 1; };
    if(!s || s.lock == null) return say('There is no lock on this step. · No hay candado en este paso.', 'tip');
    if(!args.length) return say('Type the password too. · Escribe también la contraseña: unlock red-tiger-123', 'tip');
    if(args.join(' ').trim().toLowerCase() !== pwOf(user, s.lock)) return say('🔒 Wrong password. Keep looking! · Contraseña incorrecta. ¡Sigue buscando!', 'err');
    io.write('🔓 Unlocked! · ¡Abierto!\n', 'win'); return 0; } });
  const COMMANDS = ['pwd', 'ls', 'cd', 'cat', 'unlock', 'mkdir', 'touch', 'echo', 'nano'];
  const DONE = ['🏆 You can use the command line!', '¡Ya sabes usar la línea de comandos!', 'Keep going: make more folders and files. They save by themselves.', 'Sigue: crea más carpetas y archivos. Se guardan solos.'];
  const API = { LESSONS, STEPS, START, need, ours, FILES, unlock, pwOf, COMMANDS, DONE };
  if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.CMDLAB = API;
})(typeof window !== 'undefined' ? window : this);
