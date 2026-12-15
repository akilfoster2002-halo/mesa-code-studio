/* =====================================================================
   TERMINAL MISSIONS — one small job at a time (/terminal), in 5 chapters.
   { id, en, es, cmd, show, at, need(sh), ok(run, sh) }
     cmd    the command that does it: shown on the card if `show`, else behind 💡
     at     the folder to be in (the hint says how to get there first)
     need   puts back anything the mission uses, in case it was deleted
     ok     run = what sh.run() gave back
   Saved as ids, so missions can be added or moved. classwork.js has the count.
   ===================================================================== */
(function(root){
  const did = (r, name, test) => r.cmds.some(c => c.name === name && !c.code && (!test || test(c.args, c)));
  const files = (sh, p) => { const n = sh.node(p); return n && !n.d ? n.f : null; };
  const isDir = (sh, p) => { const n = sh.node(p); return !!(n && n.d); };
  const PLAN = 'I build robots\n', BOT = '~/robots', CODE = 'BLUE-FOX-42';
  const fill = (sh, p, text) => { if(!files(sh, p)){ sh.need(p, ''); sh.write('', p, text); } };     // there, and not empty
  const bot = sh => { if(!isDir(sh, BOT)) sh.need(BOT); }, plan = sh => { bot(sh); fill(sh, BOT + '/plan.txt', PLAN); };
  const clues = sh => { sh.need('~/.clues'); [['one.txt', 'Nothing here. Keep looking!\nNada aquí. ¡Sigue buscando!\n'], ['two.txt', 'A cat sat on the keyboard: asdfghjkl\n'], ['three.txt', `You are close.\nKEY: the code is ${CODE}\n`], ['four.txt', 'Robots like batteries.\n']].forEach(([n, t]) => sh.need('~/.clues/' + n, t)); };

  const CHAPTERS = [
    { id:'look', icon:'🧭', en:'Look around', es:'Mira alrededor', missions:[
      { id:'pwd', show:true, en:'Where are you? Ask the computer.', es:'¿Dónde estás? Pregúntale a la computadora.', cmd:'pwd', ok:r => did(r, 'pwd') },
      { id:'ls', show:true, en:'See what is in this folder.', es:'Mira qué hay en esta carpeta.', cmd:'ls', ok:r => did(r, 'ls') },
      { id:'cd', show:true, en:'Go into the Documents folder.', es:'Entra a la carpeta Documents.', cmd:'cd Documents', at:'~', need:sh => sh.need('~/Documents'), ok:(r, sh) => sh.cwd === sh.home + '/Documents' },
      { id:'ls2', en:'What is in Documents? Look.', es:'¿Qué hay en Documents? Mira.', cmd:'ls', at:'~/Documents', need:sh => sh.need('~/Documents/homework.txt', 'Math: page 12\nCoding: learn the terminal!\n'),
        ok:(r, sh) => did(r, 'ls', (a, c) => c.out.includes('homework.txt')) },
      { id:'cat', show:true, en:'Read homework.txt.', es:'Lee homework.txt.', cmd:'cat homework.txt', at:'~/Documents', need:sh => sh.need('~/Documents/homework.txt', 'Math: page 12\nCoding: learn the terminal!\n'), ok:r => did(r, 'cat', a => a.some(x => /homework\.txt$/.test(x))) },
      { id:'up', show:true, en:'Go back up one folder.', es:'Regresa una carpeta.', cmd:'cd ..', at:'~/Documents', need:sh => sh.need('~/Documents'), ok:(r, sh) => did(r, 'cd') && sh.cwd === sh.home } ] },
    { id:'make', icon:'🔨', en:'Make things', es:'Crea cosas', missions:[
      { id:'mkdir', show:true, en:'Make a new folder called robots.', es:'Crea una carpeta nueva llamada robots.', cmd:'mkdir robots', at:'~', ok:(r, sh) => isDir(sh, BOT) },
      { id:'cd2', en:'Go into robots.', es:'Entra a robots.', cmd:'cd robots', at:'~', need:bot, ok:(r, sh) => sh.cwd === sh.home + '/robots' },
      { id:'touch', show:true, en:'Make an empty file called plan.txt.', es:'Crea un archivo vacío llamado plan.txt.', cmd:'touch plan.txt', at:BOT, need:bot, ok:(r, sh) => files(sh, BOT + '/plan.txt') != null },
      { id:'echo', show:true, en:'Put words in the file. The > sends them there.', es:'Pon palabras en el archivo. El > las manda ahí.', cmd:'echo "I build robots" > plan.txt', at:BOT, need:bot, ok:(r, sh) => !!(files(sh, BOT + '/plan.txt') || '').trim() },
      { id:'cat2', en:'Read plan.txt to check it.', es:'Lee plan.txt para revisarlo.', cmd:'cat plan.txt', at:BOT, need:plan, ok:r => did(r, 'cat', a => a.some(x => /plan\.txt$/.test(x))) } ] },
    { id:'move', icon:'📦', en:'Copy, rename, delete', es:'Copia, renombra, borra', missions:[
      { id:'cp', show:true, en:'Copy plan.txt. Call the copy backup.txt.', es:'Copia plan.txt. Llama a la copia backup.txt.', cmd:'cp plan.txt backup.txt', at:BOT, need:plan, ok:(r, sh) => files(sh, BOT + '/backup.txt') != null },
      { id:'mv', show:true, en:'Rename backup.txt to old.txt.', es:'Cambia el nombre de backup.txt a old.txt.', cmd:'mv backup.txt old.txt', at:BOT, need:sh => { bot(sh); if(files(sh, BOT + '/old.txt') == null) sh.need(BOT + '/backup.txt', PLAN); },
        ok:(r, sh) => files(sh, BOT + '/old.txt') != null && files(sh, BOT + '/backup.txt') == null },
      { id:'rm', show:true, en:'Delete old.txt. Careful: there is no trash can!', es:'Borra old.txt. Cuidado: ¡no hay papelera!', cmd:'rm old.txt', at:BOT, need:sh => { bot(sh); sh.need(BOT + '/old.txt', PLAN); }, ok:(r, sh) => did(r, 'rm') && files(sh, BOT + '/old.txt') == null },
      { id:'home', en:'Go back to your home folder.', es:'Regresa a tu carpeta personal.', cmd:'cd', ok:(r, sh) => did(r, 'cd') && sh.cwd === sh.home } ] },
    { id:'code', icon:'🐍', en:'Run Python', es:'Corre Python', missions:[
      { id:'nano', show:true, en:'Open a new file, hello.py. Type print("Hello") in it and save.', es:'Abre un archivo nuevo, hello.py. Escribe print("Hello") y guarda.', cmd:'nano hello.py', at:'~', ok:(r, sh) => /print\s*\(/.test(files(sh, '~/hello.py') || '') },
      { id:'python', show:true, en:'Run your program.', es:'Corre tu programa.', cmd:'python hello.py', at:'~', need:sh => fill(sh, '~/hello.py', 'print("Hello")\n'), ok:r => did(r, 'python', a => /hello\.py$/.test(a[0])) },
      { id:'input', en:'Change hello.py so it asks for your name with input(). Run it.', es:'Cambia hello.py para que pregunte tu nombre con input(). Córrelo.', cmd:'nano hello.py', at:'~', need:sh => { if(files(sh, '~/hello.py') == null) sh.need('~/hello.py', 'print("Hello")\n'); },
        ok:(r, sh) => did(r, 'python', a => /hello\.py$/.test(a[0])) && /\binput\s*\(/.test(files(sh, '~/hello.py') || '') } ] },
    { id:'mystery', icon:'🕵️', en:'Mystery', es:'Misterio', missions:[
      { id:'hidden', en:'A hidden folder is in your home folder. Find its name.', es:'Hay una carpeta escondida en tu carpeta personal. Encuentra su nombre.', cmd:'ls -a', at:'~', need:clues, ok:r => did(r, 'ls', (a, c) => /(^|\s)\.clues(\s|$)/.test(c.out)) },
      { id:'grep', en:'One file in there has the word KEY. Find the secret code.', es:'Un archivo ahí tiene la palabra KEY. Encuentra el código secreto.', cmd:'grep KEY *', at:'~/.clues', need:clues, ok:r => r.cmds.some(c => !c.code && c.out.includes(CODE)) },
      { id:'answer', en:'Save the code in a file called answer.txt in your home folder.', es:'Guarda el código en un archivo llamado answer.txt en tu carpeta personal.', cmd:'echo THE-CODE > ~/answer.txt', need:clues, ok:(r, sh) => (files(sh, '~/answer.txt') || '').toUpperCase().includes(CODE) } ] }
  ];
  const MISSIONS = CHAPTERS.flatMap(c => c.missions.map(m => ({ ...m, chapter:c })));
  const API = { CHAPTERS, MISSIONS };
  if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.SHELLMISSIONS = API;
})(typeof window !== 'undefined' ? window : this);
