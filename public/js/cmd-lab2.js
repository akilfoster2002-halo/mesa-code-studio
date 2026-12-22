/* =====================================================================
   COMMAND LINE 2 — /commands2, on the Terminal page (terminal.js). The second
   lab, made like the first (cmd-lab.js): tasks only, few words, no hints.
     1. Copy, rename, remove   cp  mv  rm  rmdir  rm -r
     2. Hidden things          ls -a  file ./*
     3. Permissions            ls -l  chmod -r  chmod +r  chmod 644
     4. Search                 grep  find -name  find -size
     5. Connect commands       sort  |  uniq -u  base64 -d
   Every part ends with passwords from Password Hunt (hunt-levels.js, lock:n), and
   part 3 with a file nobody may read (lock:'vault'). The files of a hunt are there only
   during its step, so the home folder stays small. If a file a task needs is deleted
   or moved, it comes back (see  back ).
   Saved as ids. classwork.js has the count of parts (CMD_LAB2_PARTS).
   ===================================================================== */
(function(root){
  const node = typeof module !== 'undefined' && module.exports;
  const HUNT = node ? require('./hunt-levels.js') : root.HUNT, LAB = node ? require('./cmd-lab.js') : root.CMDLAB, Shell = node ? require('./shell.js') : root.Shell;
  const did = (r, name, test) => r.cmds.some(c => c.name === name && !c.code && (!test || test(c)));
  const text = (sh, p) => { const n = sh.node(p); return n && !n.d ? n.f : null; };
  const here = (sh, p) => sh.cwd === sh.abs(p), gone = (sh, p) => !sh.node(p);
  const mode = (sh, p) => { const n = sh.node(p); return n && !n.d ? Shell.modeOf(n) : null; };
  const last = r => { const c = r.cmds.at(-1); return c && !c.code ? c.out : ''; };
  const piped = r => r.line.includes('|') && r.cmds.length > 1;

  /* ---------------------------------------------------------- files */
  const enc = s => btoa(s);
  const FILES = {
    'robots/plan.txt':'My robot can dance.\n', 'robots/backup.txt':'My robot can dance.\n', 'robots/old.txt':'My robot can dance.\n', 'song.txt':'la la la\n',
    'Documents/story.txt':'The robot woke up.\nThe room was dark.\nA green light turned on.\nThe robot said hello.\n',
    'Documents/names.txt':'Maya\nLeo\nZoe\nAna\nLeo\nSam\nMaya\nAna\n',
    'Pictures/.cat.txt':' /\\_/\\\n( o.o )\n > ^ <\n', 'Pictures/photo.txt':'A photo of my dog at the park.'.padEnd(49, '.') + '\n',
    'Mystery/one':'Hello!\n', 'Mystery/two':'\u0003\u0004\u0005\ufffd#%\u0003\u0006\n', 'Mystery/three.py':'print("Hi")\n',
    'Private/secret.txt':'I like math.\n', 'Private/diary.txt':'Today was fun.\n', 'message.txt':enc('You can read secret codes!\n') + '\n'
  };
  const pwOf = (user, n) => n === 'vault' ? HUNT.level('vault:' + user, 0).pw : HUNT.level(user, n).pw;
  const huntFiles = (user, n) => n === 'vault' ? [['vault.txt', { f:'The password is ' + pwOf(user, n) + '\n', p:0 }]] : HUNT.level(user, n).files.d;
  const HUNTED = ['-secret', 'closet', 'box', 'vault.txt', 'data.txt', 'code.txt', ...[1, 2, 3, 4, 5, 6].map(n => 'room' + n)];
  const START = () => ({ d:[['Documents', { d:['story.txt', 'names.txt'].map(f => [f, { f:FILES['Documents/' + f] }]) }], ['Music', { d:[] }], ['Pictures', { d:[['photo.txt', { f:FILES['Pictures/photo.txt'] }]] }], ['robots', { d:[['plan.txt', { f:FILES['robots/plan.txt'] }]] }], ['song.txt', { f:FILES['song.txt'] }]] });
  // put('~/a/b.txt', text): there, whatever was in the way
  function put(sh, p, t){
    const parts = p.split('/'); let n = sh.homeNode, at = '~';
    parts.forEach((s, i) => { at += '/' + s; const end = i === parts.length - 1, x = n.d.get(s); if(x && !!x.d !== (!end || t == null)) n.d.delete(s); if(!end || t == null){ if(!n.d.has(s)) sh.need(at); n = n.d.get(s); } else sh.write('', at, t); });
  }
  /* what a task needs: 'a/b.txt' a file, 'a/' a folder, 'a/b.txt=600' a file with those permissions, '-a/b.txt' not there yet,
     'hunt:2' the files of that hunt. The files of the other hunts go away */
  const split = u => { const [p, m] = u.split('='); return { p, m:m == null ? null : parseInt(m, 8) }; };
  function need(sh, use){
    const hunts = (use || []).filter(u => u.startsWith('hunt:')).map(u => u.slice(5)).map(n => n === 'vault' ? n : +n);
    for(const k of HUNTED) sh.homeNode.d.delete(k);
    for(const n of hunts){
      const go = (l, up) => l.forEach(([k, v]) => { put(sh, up + k, v.d ? null : v.f); if(v.d) go(v.d, up + k + '/'); else if(v.p != null) sh.node('~/' + up + k).p = v.p; });
      go(huntFiles(sh.user, n), '');
    }
    for(const u of use || []){
      if(u.startsWith('hunt:')) continue;
      if(u[0] === '-'){ const [d, f] = u.slice(1).split('/'), n = sh.node('~/' + d); if(f && n && n.d) n.d.delete(f); else if(!f) sh.homeNode.d.delete(d); continue; }
      const { p, m } = split(u), n = sh.node('~/' + p);
      if(p.endsWith('/')){ if(!n || !n.d) put(sh, p.slice(0, -1), null); continue; }
      if(!n || n.d || !n.f.trim()) put(sh, p, FILES[p]);
      const x = sh.node('~/' + p); if(m != null) x.p = m; else delete x.p;
    }
    sh.settle();
  }
  // the first thing a task needs that is not there any more
  function missing(sh, use){
    for(const u of use || []){
      if(u.startsWith('hunt:')){
        const n = u.slice(5), go = (l, up) => { for(const [k, v] of l){ if(v.d){ const x = go(v.d, up + k + '/'); if(x) return x; } else if(text(sh, '~/' + up + k) !== v.f) return up + k; } return null; };
        const x = go(huntFiles(sh.user, n === 'vault' ? n : +n), ''); if(x) return x;
      } else if(u[0] !== '-'){ const { p } = split(u), n = sh.node('~/' + p); if(!n || (p.endsWith('/') ? !n.d : n.d || !n.f.trim())) return p.replace(/\/$/, ''); }
    }
    return null;
  }

  /* ---------------------------------------------------------- tasks: like in cmd-lab.js. how = the command to use, said when the file comes back */
  function task(id, to, en, es, cmds, ok, o = {}){
    const use = o.use || [];
    const back = (sh, r) => { if(ok(r, sh)) return null; const p = missing(sh, use); if(!p) return null; need(sh, use); return [p + ' is back. ' + (o.how ? 'Use ' + o.how + '.' : 'Try again.'), p + ' está de vuelta. ' + (o.how ? 'Usa ' + o.how + '.' : 'Intenta otra vez.')]; };
    return { k:'do', id, to, en, es, cmds:[].concat(cmds), ok, ...o, use, fix:back };
  }
  const hunt = (id, to, en, es, cmds, n) => task(id, to, '🔐 ' + en + ' Unlock the password.', '🔐 ' + es + ' Abre la contraseña.', [].concat(cmds, 'unlock PASSWORD'), r => did(r, 'unlock'), { lock:n, use:['hunt:' + n] });

  const SECRET = '~/Private/secret.txt', DIARY = '~/Private/diary.txt', digits = c => /^[0-7]{3,4}$/.test(c.args[0]);
  const LESSONS = [
    { id:'copy', icon:'📦', t:['Copy, rename, remove', 'Copiar, renombrar, borrar'], steps:[
      task('c-cp', '~/robots', 'Go to robots. Copy plan.txt. Call the copy backup.txt.', 'Ve a robots. Copia plan.txt. Llama a la copia backup.txt.', 'cp plan.txt backup.txt', (r, sh) => !!text(sh, '~/robots/plan.txt') && text(sh, '~/robots/plan.txt') === text(sh, '~/robots/backup.txt'), { use:['robots/plan.txt', '-robots/backup.txt'], how:'cp' }),
      task('c-mv', '~/robots', 'Rename backup.txt to old.txt.', 'Cambia el nombre de backup.txt a old.txt.', 'mv backup.txt old.txt', (r, sh) => text(sh, '~/robots/old.txt') != null && gone(sh, '~/robots/backup.txt'), { use:['robots/backup.txt', '-robots/old.txt'], how:'mv' }),
      task('c-move', '~', 'Go home. Move song.txt into Music.', 'Ve a casa. Mueve song.txt a Music.', 'mv song.txt Music', (r, sh) => text(sh, '~/Music/song.txt') != null && gone(sh, '~/song.txt'), { use:['Music/', 'song.txt', '-Music/song.txt'], how:'mv' }),
      task('c-rm', '~/robots', 'Go to robots. Delete old.txt.', 'Ve a robots. Borra old.txt.', 'rm old.txt', (r, sh) => gone(sh, '~/robots/old.txt') && did(r, 'rm'), { use:['robots/old.txt'], how:'rm' }),
      task('c-rmdir', '~', 'Go home. Remove the empty folder: boxes', 'Ve a casa. Borra la carpeta vacía: boxes', 'rmdir boxes', (r, sh) => gone(sh, '~/boxes') && did(r, 'rmdir'), { use:['boxes/'], how:'rmdir' }),
      task('c-rmr', '~', 'Remove robots and everything in it.', 'Borra robots y todo lo que tiene.', 'rm -r robots', (r, sh) => gone(sh, '~/robots') && did(r, 'rm'), { use:['robots/plan.txt'], how:'rm -r' }),
      hunt('c-hunt', '~', 'Read -secret.', 'Lee -secret.', 'cat ./-secret', 2) ] },

    { id:'hidden', icon:'👻', t:['Hidden things', 'Cosas escondidas'], steps:[
      task('h-ls', '~/Pictures', 'Go to Pictures. Show the hidden file.', 'Ve a Pictures. Muestra el archivo escondido.', 'ls -a', (r, sh) => here(sh, '~/Pictures') && did(r, 'ls', c => c.out.includes('.cat.txt')), { use:['Pictures/.cat.txt'] }),
      task('h-cat', '~/Pictures', 'Read the hidden file.', 'Lee el archivo escondido.', 'cat .cat.txt', r => did(r, 'cat', c => c.out.includes('( o.o )')), { use:['Pictures/.cat.txt'] }),
      task('h-file', '~/Mystery', 'Go to Mystery. What kind is each file?', 'Ve a Mystery. ¿De qué tipo es cada archivo?', 'file ./*', r => did(r, 'file', c => ['one', 'two', 'three.py'].every(f => c.out.includes(f))), { use:['Mystery/one', 'Mystery/two', 'Mystery/three.py'] }),
      hunt('h-ghost', '~/closet', 'Go to closet. Read the hidden file.', 'Ve a closet. Lee el archivo escondido.', ['ls -a', 'cat .ghost'], 3),
      hunt('h-box', '~/box', 'Go to box. Read the only text file.', 'Ve a box. Lee el único archivo de texto.', ['file ./*', 'cat ./-file0?'], 4) ] },

    { id:'perms', icon:'🔐', t:['Permissions', 'Permisos'], steps:[
      task('m-ls', '~/Private', 'Go to Private. Show who can read each file.', 'Ve a Private. Muestra quién puede leer cada archivo.', 'ls -l', (r, sh) => here(sh, '~/Private') && did(r, 'ls', c => /-rw-/.test(c.out)), { use:['Private/secret.txt', 'Private/diary.txt=600'] }),
      task('m-off', '~/Private', 'Stop people from reading secret.txt.', 'Haz que nadie pueda leer secret.txt.', 'chmod -r secret.txt', (r, sh) => did(r, 'chmod') && mode(sh, SECRET) != null && !(mode(sh, SECRET) & 0o444), { use:['Private/secret.txt'] }),
      task('m-try', '~/Private', 'Try to read secret.txt.', 'Intenta leer secret.txt.', 'cat secret.txt', r => r.cmds.some(c => c.name === 'cat' && c.code && c.args.some(a => /secret\.txt$/.test(a))), { use:['Private/secret.txt=200'] }),
      task('m-on', '~/Private', 'Let people read secret.txt again. Read it.', 'Deja leer secret.txt otra vez. Léelo.', ['chmod +r secret.txt', 'cat secret.txt'], r => did(r, 'cat', c => c.out.includes('I like math.')), { use:['Private/secret.txt=200'] }),
      task('m-644', '~/Private', 'Set diary.txt to 644. Show the permissions.', 'Pon diary.txt en 644. Muestra los permisos.', ['chmod 644 diary.txt', 'ls -l'], (r, sh) => mode(sh, DIARY) === 0o644 && did(r, 'ls', c => /-rw-r--r-- .*diary\.txt/.test(c.out)), { use:['Private/diary.txt=600'] }),
      task('m-444', '~/Private', 'Use numbers. Everyone can read diary.txt. No one can write.', 'Usa números. Todos pueden leer diary.txt. Nadie puede escribir.', 'chmod 444 diary.txt', (r, sh) => mode(sh, DIARY) === 0o444 && did(r, 'chmod', digits), { use:['Private/diary.txt'] }),
      hunt('m-hunt', '~', 'Go home. Read vault.txt.', 'Ve a casa. Lee vault.txt.', ['chmod +r vault.txt', 'cat vault.txt'], 'vault') ] },

    { id:'search', icon:'🔎', t:['Search', 'Buscar'], steps:[
      task('s-grep', '~/Documents', 'Go to Documents. Find the lines with robot in story.txt.', 'Ve a Documents. Busca las líneas con robot en story.txt.', 'grep robot story.txt', r => did(r, 'grep', c => c.out.includes('The robot said hello.') && !c.out.includes('dark')), { use:['Documents/story.txt'] }),
      task('s-name', '~', 'Go home. Find all the .txt files.', 'Ve a casa. Busca todos los archivos .txt.', 'find . -name "*.txt"', r => did(r, 'find', c => c.out.includes('story.txt') && c.out.includes('photo.txt') && c.out.trim().split('\n').every(l => l.endsWith('.txt'))), { use:['Documents/story.txt', 'Documents/names.txt', 'Pictures/photo.txt'] }),
      task('s-size', '~', 'Find the file that is 50 bytes.', 'Busca el archivo que mide 50 bytes.', 'find . -size 50c', r => did(r, 'find', c => c.args.includes('50c') && c.out.includes('photo.txt')), { use:['Pictures/photo.txt'] }),
      hunt('s-room', '~', 'Find the 77-byte file. Read it.', 'Busca el archivo de 77 bytes. Léelo.', ['find . -size 77c', 'cat FOUND'], 5),
      hunt('s-data', '~', 'Find the word treasure in data.txt.', 'Busca la palabra treasure en data.txt.', 'grep treasure data.txt', 6) ] },

    { id:'pipes', icon:'🧬', t:['Connect commands', 'Conecta comandos'], steps:[
      task('p-sort', '~/Documents', 'Go to Documents. Show names.txt in order.', 'Ve a Documents. Muestra names.txt en orden.', 'sort names.txt', r => did(r, 'sort', c => c.out.startsWith('Ana\nAna\nLeo')), { use:['Documents/names.txt'] }),
      task('p-pipe', '~/Documents', 'Use | to show each name one time, in order.', 'Usa | para mostrar cada nombre una vez, en orden.', 'sort names.txt | uniq', r => piped(r) && last(r) === 'Ana\nLeo\nMaya\nSam\nZoe\n', { use:['Documents/names.txt'] }),
      task('p-uniq', '~/Documents', 'Show only the names with no copy.', 'Muestra solo los nombres que no tienen copia.', 'sort names.txt | uniq -u', r => piped(r) && last(r) === 'Sam\nZoe\n', { use:['Documents/names.txt'] }),
      task('p-b64', '~', 'Go home. Turn message.txt back into text.', 'Ve a casa. Convierte message.txt en texto otra vez.', 'base64 -d message.txt', r => did(r, 'base64', c => c.out.includes('You can read secret codes!')), { use:['message.txt'] }),
      hunt('p-data', '~', 'Find the line with no copy in data.txt.', 'Busca la línea sin copia en data.txt.', 'sort data.txt | uniq -u', 7),
      hunt('p-code', '~', 'Turn code.txt back into text.', 'Convierte code.txt en texto otra vez.', 'base64 -d code.txt', 8) ] }
  ];
  const STEPS = LESSONS.flatMap((L, i) => L.steps.map(s => ({ ...s, lesson:i })));
  // not shown to the teacher as files the student made
  const ours = new Set([...Object.keys(FILES).filter(p => !/backup|old/.test(p)).map(p => p.split('/').pop()), '-secret', '.ghost', 'vault.txt', 'data.txt', 'code.txt', ...Array.from({ length:10 }, (_, i) => '-file0' + i), ...[1, 2, 3, 4].map(n => 'note' + n + '.txt')]);

  /* ---------------------------------------------------------- the list under the terminal: the commands of the part, then the ones they know */
  const KNOWN = [['cd NAME', 'go in', 'entrar'], ['cd ..', 'go back', 'regresar'], ['cat FILE', 'read', 'leer'], ['unlock PASSWORD', 'open a lock', 'abrir un candado']];
  const LISTS = [
    [['cp FILE COPY', 'copy', 'copiar'], ['mv OLD NEW', 'rename', 'cambiar el nombre'], ['mv FILE FOLDER', 'move', 'mover'], ['rm FILE', 'delete for good', 'borrar para siempre'], ['rmdir FOLDER', 'remove an empty folder', 'borrar una carpeta vacía'], ['rm -r FOLDER', 'remove a folder and everything in it', 'borrar una carpeta y todo lo que tiene'], ['./FILE', 'a file in this folder', 'un archivo en esta carpeta']],
    [['ls -a', 'show hidden files (they start with a dot)', 'mostrar archivos escondidos (empiezan con un punto)'], ['file ./*', 'what kind is each file? (* = all)', '¿de qué tipo es cada archivo? (* = todos)'], ['cat ./FILE', 'read a file that starts with -', 'leer un archivo que empieza con -']],
    [['ls -l', 'show permissions', 'mostrar permisos'], ['chmod -r FILE', 'stop reading', 'no dejar leer'], ['chmod +r FILE', 'let people read', 'dejar leer'], ['chmod 644 FILE', 'use numbers: you, group, everyone', 'usar números: tú, grupo, todos'], ['r = 4   w = 2   x = 1', 'read, write, run. Add them: 6 = 4 + 2', 'leer, escribir, correr. Súmalos: 6 = 4 + 2']],
    [['grep WORD FILE', 'find lines with a word', 'buscar líneas con una palabra'], ['find . -name "*.py"', 'find files by name', 'buscar archivos por nombre'], ['find . -size 20c', 'find files by size (c = bytes)', 'buscar archivos por tamaño (c = bytes)']],
    [['sort FILE', 'put lines in order', 'ordenar las líneas'], ['COMMAND | COMMAND', 'send to the next command', 'mandar al siguiente comando'], ['uniq', 'show copies one time (sort first)', 'mostrar las copias una vez (primero sort)'], ['uniq -u', 'only lines with no copy (sort first)', 'solo líneas sin copia (primero sort)'], ['base64 -d FILE', 'turn a code back into text', 'convertir un código en texto']]
  ].map(l => [...l, ...KNOWN].map(([c, en, es]) => ['', en, es, c]));
  const commands = part => LISTS[part] || LISTS[0];
  const unlock = (user, step) => LAB.unlock(user, step, pwOf);
  const API = { LESSONS, STEPS, START, FILES, need, ours, unlock, pwOf, commands, COMMANDS:LISTS[0], way:LAB.way, DONE:LAB.DONE };
  if(node) module.exports = API; else root.CMDLAB2 = API;
})(typeof window !== 'undefined' ? window : this);
