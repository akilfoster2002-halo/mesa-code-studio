/* =====================================================================
   ESCAPE THE HOUSE — the lab for /house, on the Terminal page (terminal.js).
   The house is the home folder: ~ is the hall, each room is a folder with a
   note.txt. Do what the note says: the next room's folder appears, and a
   letter.txt in this one. The letters make the word that opens the front door.
   Commands: pwd ls cat cd · mkdir touch echo > >> nano (Lessons 1 and 2).
   Room: { id, icon, t:[en, es], note, files, steps, letter }
     step: { id, t:[en, es], show, cmds(sh, w), idea:[en, es], ok(r, sh, w) }
       show  the command is on the card; else it is behind 💡 (first idea, then cmds)
     wrong(sh, w) → [what, en, es] for a common mistake; fix(sh, w) puts things back
   w = { word, pass }: this student's own escape word and library password.
   Saved as ids. classwork.js has the count of rooms.
   ===================================================================== */
(function(root){
  const WORDS = ['DRAGON', 'PLANET', 'ROCKET', 'SILVER', 'BRIDGE', 'WINTER', 'GUITAR', 'MONKEY', 'CASTLE', 'ORANGE'], PASSES = ['moon', 'river', 'tiger', 'piano', 'cloud', 'lemon', 'storm', 'maple'];
  const num = s => { let a = 2166136261; for(const c of s) a = Math.imul(a ^ c.charCodeAt(0), 16777619); a ^= a >>> 15; return (Math.imul(a, 2246822507) >>> 0); };
  const wordsFor = user => ({ word:WORDS[num('house:' + user) % WORDS.length], pass:PASSES[num('library:' + user) % PASSES.length] });

  const text = (sh, p) => { const n = sh.node(p); return n && !n.d ? n.f : null; };
  const isDir = (sh, p) => { const n = sh.node(p); return !!(n && n.d); };
  const did = (r, name, test) => r.cmds.some(c => c.name === name && !c.code && (!test || test(c)));
  const low = s => (s || '').toLowerCase();
  const inRoom = (sh, id) => (sh.cwd + '/').startsWith(sh.home + '/' + id + '/');
  // how to get to a room from where you are
  const way = (sh, id) => { if(id === 'hall') return sh.cwd === sh.home ? [] : ['cd']; if(sh.cwd === sh.home + '/' + id) return [];
    const deep = sh.cwd.startsWith(sh.home + '/') ? sh.cwd.slice(sh.home.length + 1).split('/').length : sh.cwd === sh.home ? 0 : 9;
    return [...(deep === 0 ? [] : deep === 1 ? ['cd ..'] : ['cd']), 'cd ' + id]; };
  // the same name, made in another folder
  const elsewhere = (sh, name, room) => { const k = Object.keys(sh.flat()).find(k => k.replace(/\/$/, '').split('/').pop() === name); return k && k.replace(/\/$/, '') !== room + '/' + name ? k : null; };
  const misplaced = (sh, name, room) => { const k = elsewhere(sh, name, room); return k ? [k, `You made ${name}, but not in the ${room} folder. Go in ${room} and make it there.`, `Hiciste ${name}, pero no en la carpeta ${room}. Entra a ${room} y hazlo ahí.`] : null; };

  const go = (id, en, es, show) => ({ id:'go', t:[`Go in the ${en}.`, `Entra ${es}.`], show, cmds:sh => way(sh, id), idea:['Go back to the hall first. Then go in the new room.', 'Primero regresa al pasillo. Luego entra al cuarto nuevo.'], ok:(r, sh) => inRoom(sh, id) });
  const note = (id, first, show) => ({ id:'note', t:['Read the note.', 'Lee la nota.'], show, cmds:sh => [...way(sh, id), 'cat note.txt'], idea:['One command shows what is in a file.', 'Un comando muestra lo que hay en un archivo.'], ok:r => r.cmds.some(c => !c.code && c.out.includes(first)) });
  const task = (id, show, cmds, idea, ok) => ({ id:'do', t:['Do what the note says.', 'Haz lo que dice la nota.'], show, cmds:(sh, w) => [...way(sh, id), ...cmds(w)], idea, ok });

  const ROOMS = [
    { id:'hall', icon:'🚪', t:['The hall', 'El pasillo'],
      note:'The front door is locked. You are stuck in this house!\nYou need a secret word to get out.\nEach room hides one letter.\n\nLa puerta está cerrada. ¡No puedes salir de esta casa!\nNecesitas una palabra secreta para salir.\nCada cuarto esconde una letra.\n',
      steps:[
        { id:'pwd', t:['Where are you?', '¿Dónde estás?'], show:true, cmds:() => ['pwd'], idea:['Three letters: print working directory.', 'Tres letras: muestra la carpeta donde estás.'], ok:r => did(r, 'pwd') },
        { id:'ls', t:['Look around.', 'Mira alrededor.'], show:true, cmds:() => ['ls'], idea:['Two letters: list.', 'Dos letras: lista.'], ok:r => did(r, 'ls') },
        note('hall', 'The front door is locked.', true) ] },
    { id:'bedroom', icon:'🛏️', t:['The bedroom', 'El cuarto'],
      note:'You need something to carry your things.\nMake a folder called backpack in this room.\n\nNecesitas algo para llevar tus cosas.\nCrea una carpeta llamada backpack en este cuarto.\n',
      steps:[ go('bedroom', 'bedroom', 'al cuarto', true), note('bedroom', 'You need something to carry', true),
        task('bedroom', true, () => ['mkdir backpack'], ['mk is make. dir is directory, another word for folder.', 'mk es make (crear). dir es directory, otra palabra para carpeta.'], (r, sh) => isDir(sh, '~/bedroom/backpack')) ],
      wrong:sh => text(sh, '~/bedroom/backpack') != null ? ['file', 'backpack is a file. You need a folder.', 'backpack es un archivo. Necesitas una carpeta.'] : misplaced(sh, 'backpack', 'bedroom') },
    { id:'kitchen', icon:'🍳', t:['The kitchen', 'La cocina'],
      note:'It is dark in here!\nMake an empty file called flashlight.txt in this room.\n\n¡Está oscuro aquí!\nCrea un archivo vacío llamado flashlight.txt en este cuarto.\n',
      steps:[ { id:'back', t:['Go back to the hall.', 'Regresa al pasillo.'], show:true, cmds:sh => sh.cwd === sh.home ? ['cd kitchen'] : way(sh, 'bedroom').length > 1 && way(sh, 'bedroom')[0] === 'cd' ? ['cd'] : ['cd ..'], idea:['Two dots mean: one folder back.', 'Dos puntos significan: una carpeta atrás.'], ok:(r, sh) => sh.cwd === sh.home || inRoom(sh, 'kitchen') },
        go('kitchen', 'kitchen', 'a la cocina', true), note('kitchen', 'It is dark in here!'),
        task('kitchen', true, () => ['touch flashlight.txt'], ['touch makes an empty file.', 'touch crea un archivo vacío.'], (r, sh) => text(sh, '~/kitchen/flashlight.txt') != null) ],
      wrong:sh => isDir(sh, '~/kitchen/flashlight.txt') ? ['dir', 'flashlight.txt is a folder. You need a file: reset the room and try touch.', 'flashlight.txt es una carpeta. Necesitas un archivo: reinicia el cuarto y usa touch.']
        : text(sh, '~/kitchen/flashlight') != null ? ['txt', 'Almost! The name needs .txt at the end.', '¡Casi! El nombre necesita .txt al final.'] : misplaced(sh, 'flashlight.txt', 'kitchen') },
    { id:'library', icon:'📚', t:['The library', 'La biblioteca'],
      note:'The next door wants a password.\nIt is in one of these books.\nWrite the password in a new file called door.txt in this room.\n\nLa siguiente puerta pide una contraseña.\nEstá en uno de estos libros.\nEscribe la contraseña en un archivo nuevo llamado door.txt en este cuarto.\n',
      files:w => ({ 'red-book.txt':'How to bake bread.\nMix, wait, bake.\n', 'blue-book.txt':'All about sharks.\nSharks have many teeth.\n', 'green-book.txt':`You found it!\nThe password is ${w.pass}\n`, 'old-book.txt':'This book is very old.\nThe words are gone.\n' }),
      steps:[ go('library', 'library', 'a la biblioteca'), note('library', 'The next door wants a password.'),
        { id:'find', t:['Find the password in the books.', 'Encuentra la contraseña en los libros.'], cmds:sh => [...way(sh, 'library'), 'ls', 'cat red-book.txt'], idea:['See the names of the books. Then read them one at a time.', 'Mira los nombres de los libros. Luego léelos uno por uno.'], ok:(r, sh, w) => r.cmds.some(c => !c.code && c.out.includes('The password is ' + w.pass)) },
        task('library', true, () => ['echo "PASSWORD" > door.txt'], ['Change PASSWORD to the word you found. The > puts the words in the file.', 'Cambia PASSWORD por la palabra que encontraste. El > pone las palabras en el archivo.'], (r, sh, w) => low(text(sh, '~/library/door.txt')).includes(w.pass)) ],
      wrong:(sh, w) => { const t = text(sh, '~/library/door.txt'); return t == null ? misplaced(sh, 'door.txt', 'library') : ['no:' + t, 'door.txt is there, but that is not the password. Try again.', 'door.txt está ahí, pero esa no es la contraseña. Intenta otra vez.']; } },
    { id:'basement', icon:'🧰', t:['The basement', 'El sótano'],
      note:'list.txt has the tools you need. One is missing: ladder.\nAdd ladder to the end of list.txt.\nDo not erase the list!\n\nlist.txt tiene las herramientas que necesitas. Falta una: ladder.\nAgrega ladder al final de list.txt.\n¡No borres la lista!\n',
      loose:() => ({ 'list.txt':'rope\ntape\n' }),
      steps:[ go('basement', 'basement', 'al sótano'), note('basement', 'list.txt has the tools'),
        task('basement', true, () => ['echo "TOOL" >> list.txt'], ['One > erases the file first. Two >> add to the end.', 'Un > borra el archivo primero. Dos >> agregan al final.'], (r, sh) => ['rope', 'tape', 'ladder'].every(x => low(text(sh, '~/basement/list.txt')).split('\n').some(l => l.trim() === x))),
        { id:'check', t:['Read list.txt to check it.', 'Lee list.txt para revisarlo.'], cmds:sh => [...way(sh, 'basement'), 'cat list.txt'], idea:['Use the command that shows a file.', 'Usa el comando que muestra un archivo.'], ok:r => did(r, 'cat', c => ['rope', 'tape', 'ladder'].every(x => low(c.out).includes(x))) } ],
      fix:sh => { const t = low(text(sh, '~/basement/list.txt')); if(t.includes('rope') && t.includes('tape')) return null; sh.write('', '~/basement/list.txt', 'rope\ntape\n');
        return ['', 'Oops, the list was erased! One > replaces everything. Two >> add to the end. The list is back: try again.', '¡Ups, se borró la lista! Un > reemplaza todo. Dos >> agregan al final. La lista está de regreso: intenta otra vez.']; },
      wrong:sh => { const t = text(sh, '~/basement/list.txt') || ''; return t === 'rope\ntape\n' ? null : ['no:' + t, 'list.txt changed, but ladder is not on its own line yet.', 'list.txt cambió, pero ladder todavía no está en su propia línea.']; } },
    { id:'attic', icon:'🕸️', t:['The attic', 'El ático'],
      note:'Fix sign.txt:\n1. Change CLOSED to OPEN.\n2. Write your name after Name:\n\nArregla sign.txt:\n1. Cambia CLOSED por OPEN.\n2. Escribe tu nombre después de Name:\n',
      loose:() => ({ 'sign.txt':'The door is CLOSED\nName:\n' }),
      steps:[ go('attic', 'attic', 'al ático'), note('attic', 'Fix sign.txt:'),
        task('attic', true, () => ['nano sign.txt'], ['Open the file, change the words, save with Ctrl+S, then leave with Ctrl+X.', 'Abre el archivo, cambia las palabras, guarda con Ctrl+S y sal con Ctrl+X.'], (r, sh) => { const t = text(sh, '~/attic/sign.txt') || ''; return /\bopen\b/i.test(t) && !/closed/i.test(t) && /name:[ \t]*\S/i.test(t); }) ],
      wrong:sh => { const t = text(sh, '~/attic/sign.txt') || ''; if(/^The door is CLOSED\s+Name:\s*$/.test(t)) return null;
        return /closed/i.test(t) ? ['closed:' + t, 'The sign still says CLOSED.', 'El letrero todavía dice CLOSED.'] : !/\bopen\b/i.test(t) ? ['open:' + t, 'The sign needs the word OPEN.', 'El letrero necesita la palabra OPEN.'] : ['name:' + t, 'Write your name on the same line as Name:', 'Escribe tu nombre en la misma línea que Name:']; } },
    { id:'garage', icon:'🚗', t:['The garage', 'El garaje'], own:true,
      note:'Build a car:\n1. Make a folder called car in this room.\n2. In car, make a file called keys.txt.\n3. Write start in keys.txt.\n\nConstruye un carro:\n1. Crea una carpeta llamada car en este cuarto.\n2. En car, crea un archivo llamado keys.txt.\n3. Escribe start en keys.txt.\n',
      steps:[ go('garage', 'garage', 'al garaje'), note('garage', 'Build a car:'),
        { id:'car', t:['Make the car folder.', 'Crea la carpeta car.'], cmds:sh => [...way(sh, 'garage'), 'mkdir car'], idea:['You made a folder in the bedroom. Do it the same way.', 'Hiciste una carpeta en el cuarto. Hazlo igual.'], ok:(r, sh) => isDir(sh, '~/garage/car') },
        { id:'do', t:['Put the keys in the car.', 'Pon las llaves en el carro.'], cmds:sh => [...(sh.cwd === sh.home + '/garage/car' ? [] : [...way(sh, 'garage'), 'cd car']), 'echo "start" > keys.txt'], idea:['Go in the car folder. Then write in a new file, like you did in the library.', 'Entra a la carpeta car. Luego escribe en un archivo nuevo, como en la biblioteca.'], ok:(r, sh) => /\bstart\b/i.test(text(sh, '~/garage/car/keys.txt') || '') } ],
      wrong:sh => { const t = text(sh, '~/garage/car/keys.txt'); return t != null ? ['no:' + t, 'keys.txt is in the car, but it does not say start.', 'keys.txt está en el carro, pero no dice start.'] : text(sh, '~/garage/keys.txt') != null ? ['out', 'keys.txt is in the garage, not in the car folder.', 'keys.txt está en el garaje, no en la carpeta car.'] : isDir(sh, '~/garage/car') ? null : misplaced(sh, 'car', 'garage'); } },
    { id:'porch', icon:'🌙', t:['The front door', 'La puerta principal'], own:true, letter:false,
      note:'This is the way out!\nSix rooms have a letter.txt. Read them in this order:\nbedroom, kitchen, library, basement, attic, garage\nWrite the secret word in a file called escape.txt in this room.\n\n¡Esta es la salida!\nSeis cuartos tienen un letter.txt. Léelos en este orden:\nbedroom, kitchen, library, basement, attic, garage\nEscribe la palabra secreta en un archivo llamado escape.txt en este cuarto.\n',
      steps:[ go('porch', 'porch folder', 'a la carpeta porch'), note('porch', 'This is the way out!'),
        { id:'do', t:['Find the 6 letters and write the word.', 'Encuentra las 6 letras y escribe la palabra.'], cmds:sh => [...(sh.cwd === sh.home ? [] : ['cd']), 'cat bedroom/letter.txt', 'cd porch', 'echo "WORD" > escape.txt'], idea:['Go to each room and read letter.txt. Write the letters on paper.', 'Ve a cada cuarto y lee letter.txt. Escribe las letras en papel.'], ok:(r, sh, w) => low(text(sh, '~/porch/escape.txt')).replace(/[^a-z]/g, '') === low(w.word) } ],
      wrong:sh => { const t = text(sh, '~/porch/escape.txt'); return t == null ? misplaced(sh, 'escape.txt', 'porch') : ['no:' + t, 'The door is still locked. Check the letters and their order.', 'La puerta sigue cerrada. Revisa las letras y su orden.']; } }
  ];
  const at = (id, name) => '~/' + (id === 'hall' ? '' : id + '/') + name;
  const letterOf = (i, w) => i >= 1 && i <= 6 ? w.word[i - 1] : null;

  /* the house with rooms 0…n open (n = the room they are on). Notes, books and letters always go back
     to how they were; the files a student changes only come back if they are gone. → the names put back */
  function build(sh, n, w){
    const back = [];
    ROOMS.slice(0, n + 1).forEach((R, i) => {
      if(i && !isDir(sh, '~/' + R.id)) sh.need('~/' + R.id);
      const keep = { 'note.txt':R.note, ...(R.files ? R.files(w) : {}) }, l = letterOf(i, w); if(l && i < n) keep['letter.txt'] = `Your letter is ${l}\n`;
      for(const [k, t] of Object.entries(keep)) if(text(sh, at(R.id, k)) !== t){ const p = at(R.id, k), old = sh.node(p); if(old && old.d) sh.parent('', p).n.d.delete(k); if(old) back.push(k); sh.write('', p, t); }
      for(const [k, t] of Object.entries(R.loose ? R.loose(w) : {})) if(text(sh, at(R.id, k)) == null) sh.write('', at(R.id, k), t);
    });
    return back;
  }
  // a room as it was at the start; the hall has nothing of its own to clear
  function reset(sh, i, w){ if(i && ROOMS[i]){ sh.homeNode.d.delete(ROOMS[i].id); sh.settle(); } build(sh, i, w); }
  const ours = new Set(['note.txt', 'letter.txt', 'red-book.txt', 'blue-book.txt', 'green-book.txt', 'old-book.txt']);
  const API = { ROOMS, WORDS, PASSES, wordsFor, build, reset, START:{ d:[['note.txt', { f:ROOMS[0].note }]] }, ours };
  if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.HOUSE = API;
})(typeof window !== 'undefined' ? window : this);
