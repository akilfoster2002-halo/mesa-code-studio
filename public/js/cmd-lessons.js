/* =====================================================================
   COMMAND LINE CLASS — the hour-long lesson at /cmdline, on the Terminal page
   (terminal.js). 8 lessons and a project. A lesson is a list of steps, one on
   the card at a time:
     learn(id, en, es, code, out)   a little teaching: text and an example
     go(id, en, es, cmds, o)        a job to do in the terminal
         o.show  the commands are on the card; else behind 💡 (first o.idea, then cmds)
         o.at    the folder to be in      o.use  files it needs (put back if gone)
         o.ok(r, sh)  is it done? r = what sh.run() gave back
         o.fix(sh)    puts right a mistake that would stop the step → [en, es]
         o.type       what to write in nano (in the hint; the test types it too)
     ask(id, en, es, options, right, why, o)   a question; o.code = an example
     project(id, goals)             a list of goals, done in any order
   {user} in a text is the student's user name. Saved as ids.
   classwork.js has the count of lessons.
   ===================================================================== */
(function(root){
  const learn = (id, en, es, code, out) => ({ k:'learn', id, en, es, code, out });
  const go = (id, en, es, cmds, o) => ({ k:'do', id, en, es, cmds:[].concat(cmds), ...o });
  const ask = (id, en, es, options, right, why, o) => ({ k:'ask', id, en, es, options, right, why, ...o });

  const did = (r, name, test) => r.cmds.some(c => c.name === name && !c.code && (!test || test(c)));
  const saw = (r, words) => r.cmds.some(c => !c.code && c.out.includes(words));
  const text = (sh, p) => { const n = sh.node(p); return n && !n.d ? n.f : null; };
  const isDir = (sh, p) => { const n = sh.node(p); return !!(n && n.d); };
  const lines = (sh, p) => (text(sh, p) || '').split('\n').filter(l => l.trim()).length;
  const here = (sh, p) => sh.cwd === sh.abs(p);

  /* the studio's computer */
  const FILES = {
    'welcome.txt':'Welcome to the game studio!\nThis computer has no mouse.\nYou type commands.\n\n¡Bienvenido al estudio de juegos!\nEsta computadora no tiene mouse.\nTú escribes comandos.\n',
    'scores.txt':'Maya 90\nLeo 75\nAna 88\nSam 60\nKai 97\nZoe 81\n',
    'art/dragon.txt':'      __====-_  _-====__\n    _--^^^#####//  \\\\#####^^^--_\n   /##########//(  )\\\\##########\\\n        THE DRAGON  ^..^\n',
    'art/hero.txt':'   O\n  /|\\---->\n  / \\\nTHE HERO\n',
    'art/sign.txt':'GAEM OVER\n',
    'music/song1.txt':'la la la\n', 'music/song2.txt':'boom boom clap\n',
    'levels/easy/level1.txt':'A green field. There is nothing here.\n',
    'levels/easy/level2.txt':'A small river. There is a fish.\n',
    'levels/hard/level9.txt':'A dark castle. There is a KEY on the floor.\n',
    'bug.py':'print("Level 1")\nprint("Level 2)\n',
    'oldgame/broken.txt':'This game does not work.\n'
  };
  const START = () => { const top = { d:[] }; for(const [p, f] of Object.entries(FILES)){ const s = p.split('/'), name = s.pop(); let n = top;
    for(const x of s){ let e = n.d.find(k => k[0] === x); if(!e) n.d.push(e = [x, { d:[] }]); n = e[1]; } n.d.push([name, { f }]); } return top; };
  // things from earlier lessons a later step needs, if they are gone
  const MADE = { 'ideas/boss.txt':'The boss is a dragon\n', 'ideas/pet.txt':'dog\n', 'ideas/hero.txt':'My hero is fast.\nMy hero can fly.\n', 'ideas/hero-copy.txt':'My hero is fast.\n', 'ideas/villain.txt':'My hero is fast.\n', 'hello.py':'print("Hello")\n' };
  function need(sh, use){ for(const p of use || []) if(p.endsWith('/')){ if(!isDir(sh, '~/' + p.slice(0, -1))) sh.need('~/' + p.slice(0, -1)); }
    else if(text(sh, '~/' + p) == null && !isDir(sh, '~/' + p)){ const up = p.split('/').slice(0, -1).join('/'); if(up && !isDir(sh, '~/' + up)) sh.need('~/' + up); sh.need('~/' + p, ''); sh.write('', '~/' + p, FILES[p] || MADE[p] || ''); } }

  const LESSONS = [
    { id:'talk', icon:'👋', t:['Talk to the computer', 'Habla con la computadora'], steps:[
      learn('l-term', 'You work at a game studio now. This computer has no mouse. You type a command and the computer does it.', 'Ahora trabajas en un estudio de juegos. Esta computadora no tiene mouse. Tú escribes un comando y la computadora lo hace.'),
      learn('l-enter', 'Type after the $. Then press Enter.', 'Escribe después del $. Luego presiona Enter.', 'whoami', '{user}'),
      go('whoami', 'Ask the computer who you are.', 'Pregúntale a la computadora quién eres.', 'whoami', { show:true, ok:r => did(r, 'whoami') }),
      learn('l-pwd', 'You are always inside a folder. pwd tells you which one.', 'Siempre estás dentro de una carpeta. pwd te dice cuál.', 'pwd', '/home/{user}'),
      go('pwd', 'Find out where you are.', 'Descubre dónde estás.', 'pwd', { show:true, ok:r => did(r, 'pwd') }),
      learn('l-ls', 'ls means list. It shows the names of what is in the folder.', 'ls significa lista. Muestra los nombres de lo que hay en la carpeta.', 'ls', 'art   music   welcome.txt'),
      go('ls', 'Look at what is here.', 'Mira lo que hay aquí.', 'ls', { show:true, ok:r => did(r, 'ls') }),
      ask('q-ls', 'Which command shows the names of your files?', '¿Qué comando muestra los nombres de tus archivos?', ['pwd', 'ls', 'whoami'], 1, ['ls lists the files. pwd tells you where you are.', 'ls hace una lista de los archivos. pwd te dice dónde estás.']),
      go('oops', 'Make a mistake on purpose! Type hello.', '¡Haz un error a propósito! Escribe hello.', 'hello', { show:true, ok:r => r.cmds.some(c => c.code === 127) }),
      ask('q-oops', 'The computer said "command not found". What does that mean?', 'La computadora dijo "command not found". ¿Qué significa?', [['The computer is broken.', 'La computadora está rota.'], ['My file is gone.', 'Mi archivo ya no está.'], ['That word is not a command.', 'Esa palabra no es un comando.']], 2, ['Check the spelling and try again. Mistakes do not break anything.', 'Revisa cómo lo escribiste e intenta otra vez. Los errores no rompen nada.']),
      go('clear', 'The screen is full. Clean it.', 'La pantalla está llena. Límpiala.', 'clear', { show:true, ok:r => did(r, 'clear') }),
      go('ls2', 'Show the names of the files again.', 'Muestra los nombres de los archivos otra vez.', 'ls', { idea:['It means list. Two letters.', 'Significa lista. Dos letras.'], ok:r => did(r, 'ls') }) ] },

    { id:'move', icon:'🚶', t:['Move around', 'Muévete'], steps:[
      learn('l-cd', 'cd means change directory. A directory is a folder. Use it to go in.', 'cd significa cambiar de directorio. Un directorio es una carpeta. Úsalo para entrar.', 'cd art', ''),
      go('cd', 'Go in the art folder. Watch the map.', 'Entra a la carpeta art. Mira el mapa.', 'cd art', { show:true, at:'~', use:['art/'], ok:(r, sh) => here(sh, '~/art') }),
      go('lsart', 'See what is in art.', 'Mira qué hay en art.', 'ls', { at:'~/art', use:['art/dragon.txt', 'art/hero.txt'], idea:['Use the command that lists names.', 'Usa el comando que hace una lista de nombres.'], ok:r => did(r, 'ls') && saw(r, 'dragon.txt') }),
      ask('q-pwd', 'You are in art. You type pwd. What does the computer say?', 'Estás en art. Escribes pwd. ¿Qué dice la computadora?', ['/home/{user}', '/home/{user}/art', 'dragon.txt'], 1, ['pwd shows the whole path: every folder you went through.', 'pwd muestra la ruta completa: cada carpeta por la que pasaste.']),
      learn('l-up', 'Two dots mean one folder back. Put a space after cd.', 'Dos puntos significan una carpeta atrás. Pon un espacio después de cd.', 'cd ..', ''),
      go('up', 'Go back one folder.', 'Regresa una carpeta.', 'cd ..', { show:true, at:'~/art', use:['art/'], ok:(r, sh) => did(r, 'cd') && here(sh, '~') }),
      go('hard', 'Go in levels. Then go in hard.', 'Entra a levels. Luego entra a hard.', ['cd levels', 'cd hard'], { at:'~', use:['levels/hard/level9.txt'], idea:['Use cd two times.', 'Usa cd dos veces.'], ok:(r, sh) => here(sh, '~/levels/hard') }),
      learn('l-home', 'cd with nothing after it takes you home, from anywhere.', 'cd sin nada más te lleva a casa, desde cualquier lugar.', 'cd', ''),
      go('home', 'Go home with one command.', 'Regresa a casa con un solo comando.', 'cd', { show:true, at:'~/levels/hard', use:['levels/hard/level9.txt'], ok:(r, sh) => did(r, 'cd') && here(sh, '~') }),
      learn('l-path', 'You can go through two folders at once. Put a / between the names.', 'Puedes pasar por dos carpetas a la vez. Pon una / entre los nombres.', 'cd levels/hard', ''),
      go('path', 'Go from home to easy, inside levels. Use only ONE command.', 'Ve de casa a easy, dentro de levels. Usa solo UN comando.', 'cd levels/easy', { at:'~', use:['levels/easy/level1.txt', 'levels/easy/level2.txt'], idea:['Write both names with a / between them.', 'Escribe los dos nombres con una / entre ellos.'], ok:(r, sh) => here(sh, '~/levels/easy') && did(r, 'cd', c => /levels\/easy/.test(c.args.join(' '))) }),
      ask('q-up', 'You are in levels/easy. Where does cd .. take you?', 'Estás en levels/easy. ¿A dónde te lleva cd ..?', ['art', 'levels', 'hard'], 1, ['One folder back from easy is levels.', 'Una carpeta atrás de easy es levels.']),
      learn('l-tab', 'Press Tab and the computer finishes the name. Press ↑ to get your last command back.', 'Presiona Tab y la computadora termina el nombre. Presiona ↑ para ver tu último comando.', 'cd mu  + Tab', 'cd music/'),
      go('tab', 'Go home. Then go in music. Try Tab!', 'Ve a casa. Luego entra a music. ¡Prueba Tab!', ['cd', 'cd music'], { use:['music/song1.txt'], idea:['First cd. Then type cd mu and press Tab.', 'Primero cd. Luego escribe cd mu y presiona Tab.'], ok:(r, sh) => here(sh, '~/music') }) ] },

    { id:'read', icon:'📖', t:['Read files', 'Lee archivos'], steps:[
      learn('l-cat', 'cat shows what is inside a file.', 'cat muestra lo que hay dentro de un archivo.', 'cat song1.txt', 'la la la'),
      go('cat', 'Go home and read welcome.txt.', 'Ve a casa y lee welcome.txt.', ['cd', 'cat welcome.txt'], { show:true, use:['welcome.txt'], ok:r => saw(r, 'no mouse') }),
      go('dragon', 'There is a dragon in the art folder. Look at it!', 'Hay un dragón en la carpeta art. ¡Míralo!', ['cd art', 'cat dragon.txt'], { at:'~', use:['art/dragon.txt'], idea:['Go in art. Then use cat with dragon.txt.', 'Entra a art. Luego usa cat con dragon.txt.'], ok:r => saw(r, 'THE DRAGON') }),
      ask('q-catdir', 'You are home. You type cat art and get an error. Why?', 'Estás en casa. Escribes cat art y sale un error. ¿Por qué?', [['art is a folder, not a file.', 'art es una carpeta, no un archivo.'], ['cat is not a command.', 'cat no es un comando.'], ['The name is too short.', 'El nombre es muy corto.']], 0, ['cat is for files. cd and ls are for folders.', 'cat es para archivos. cd y ls son para carpetas.']),
      learn('l-case', 'Big and small letters are different. Dragon.txt is not dragon.txt.', 'Las letras grandes y pequeñas son diferentes. Dragon.txt no es dragon.txt.', 'cat Dragon.txt', 'No such file or directory'),
      ask('q-case', 'The file is called hero.txt. Which command works?', 'El archivo se llama hero.txt. ¿Qué comando funciona?', ['CAT hero.txt', 'cat Hero.txt', 'cat hero.txt'], 2, ['Type the command and the name in small letters, just like ls shows it.', 'Escribe el comando y el nombre en letras pequeñas, igual que en ls.']),
      learn('l-head', 'Is the file long? head shows the first lines. tail shows the last lines.', '¿El archivo es largo? head muestra las primeras líneas. tail muestra las últimas.', 'head -n 2 scores.txt', 'Maya 90\nLeo 75'),
      go('head', 'Show the first 3 lines of scores.txt.', 'Muestra las primeras 3 líneas de scores.txt.', 'head -n 3 scores.txt', { show:true, at:'~', use:['scores.txt'], ok:r => did(r, 'head', c => c.out.split('\n').filter(Boolean).length === 3) }),
      go('tail', 'Now show only the LAST line of scores.txt.', 'Ahora muestra solo la ÚLTIMA línea de scores.txt.', 'tail -n 1 scores.txt', { at:'~', use:['scores.txt'], idea:['Use tail. The number is how many lines.', 'Usa tail. El número es cuántas líneas.'], ok:r => did(r, 'tail', c => c.out.split('\n').filter(Boolean).length === 1) }),
      ask('q-score', 'Read scores.txt. Who has the most points?', 'Lee scores.txt. ¿Quién tiene más puntos?', ['Maya', 'Ana', 'Kai'], 2, ['Kai has 97 points.', 'Kai tiene 97 puntos.'], { use:['scores.txt'], at:'~', cmds:['cat scores.txt'] }),
      ask('q-key', 'One level has a KEY. Look in levels and read the files. Which one?', 'Un nivel tiene una LLAVE (KEY). Busca en levels y lee los archivos. ¿Cuál es?', ['level1.txt', 'level2.txt', 'level9.txt'], 2, ['You looked in folders and read files to find it. That is what programmers do!', 'Buscaste en carpetas y leíste archivos. ¡Eso hacen los programadores!'], { use:['levels/easy/level1.txt', 'levels/easy/level2.txt', 'levels/hard/level9.txt'], at:'~', cmds:['cat levels/easy/level1.txt', 'cat levels/easy/level2.txt', 'cat levels/hard/level9.txt'] }) ] },

    { id:'make', icon:'🔨', t:['Make folders and files', 'Crea carpetas y archivos'], steps:[
      learn('l-mkdir', 'mkdir means make directory. It makes a new folder.', 'mkdir significa crear directorio. Crea una carpeta nueva.', 'mkdir robots', ''),
      go('mkdir', 'At home, make a folder called ideas.', 'En casa, crea una carpeta llamada ideas.', 'mkdir ideas', { show:true, at:'~', ok:(r, sh) => isDir(sh, '~/ideas') }),
      go('cdideas', 'Go in your new folder.', 'Entra a tu carpeta nueva.', 'cd ideas', { at:'~', use:['ideas/'], idea:['Use cd and the name.', 'Usa cd y el nombre.'], ok:(r, sh) => here(sh, '~/ideas') }),
      learn('l-touch', 'touch makes a new empty file. .txt means it is a text file.', 'touch crea un archivo nuevo y vacío. .txt significa que es un archivo de texto.', 'touch plan.txt', ''),
      go('touch', 'In ideas, make an empty file called boss.txt.', 'En ideas, crea un archivo vacío llamado boss.txt.', 'touch boss.txt', { show:true, at:'~/ideas', use:['ideas/'], ok:(r, sh) => text(sh, '~/ideas/boss.txt') != null }),
      go('touch2', 'Make one more empty file. Call it hero.txt.', 'Crea otro archivo vacío. Llámalo hero.txt.', 'touch hero.txt', { at:'~/ideas', use:['ideas/'], idea:['Do the same as before, with a new name.', 'Haz lo mismo, con un nombre nuevo.'], ok:(r, sh) => text(sh, '~/ideas/hero.txt') != null }),
      go('lsideas', 'Check: are both files there?', 'Revisa: ¿están los dos archivos?', 'ls', { at:'~/ideas', use:['ideas/boss.txt', 'ideas/hero.txt'], idea:['List the names.', 'Haz una lista de los nombres.'], ok:r => did(r, 'ls') && saw(r, 'boss.txt') }),
      ask('q-space', 'What do you think mkdir my game will make?', '¿Qué crees que va a crear mkdir my game?', [['One folder called "my game"', 'Una carpeta llamada "my game"'], ['Two folders: my and game', 'Dos carpetas: my y game'], ['Nothing. It is an error.', 'Nada. Es un error.']], 1, ['A space means a new name starts. So it makes two. Now try it!', 'Un espacio significa que empieza otro nombre. Por eso crea dos. ¡Ahora pruébalo!']),
      go('space', 'Try it in ideas. Then look at the map.', 'Pruébalo en ideas. Luego mira el mapa.', 'mkdir my game', { show:true, at:'~/ideas', use:['ideas/'], ok:(r, sh) => isDir(sh, '~/ideas/my') && isDir(sh, '~/ideas/game') }),
      learn('l-names', 'Do not use spaces in names. Use a - to join the words.', 'No uses espacios en los nombres. Usa un - para unir las palabras.', 'mkdir my-game', ''),
      go('three', 'Make 3 folders with ONE command: red, blue and green.', 'Crea 3 carpetas con UN comando: red, blue y green.', 'mkdir red blue green', { at:'~/ideas', use:['ideas/'], idea:['A space starts a new name. Use that!', 'Un espacio empieza otro nombre. ¡Úsalo!'], ok:(r, sh) => ['red', 'blue', 'green'].every(x => isDir(sh, '~/ideas/' + x)) }),
      ask('q-make', 'You need a new FILE. Which command do you use?', 'Necesitas un ARCHIVO nuevo. ¿Qué comando usas?', ['touch', 'mkdir', 'cd'], 0, ['touch makes a file. mkdir makes a folder.', 'touch crea un archivo. mkdir crea una carpeta.']) ] },

    { id:'write', icon:'✍️', t:['Write in files', 'Escribe en archivos'], steps:[
      learn('l-echo', 'echo says your words back to you.', 'echo repite tus palabras.', 'echo "Hello"', 'Hello'),
      go('echo', 'Make the computer say your favorite game.', 'Haz que la computadora diga tu juego favorito.', 'echo "I like Mario"', { show:true, ok:r => did(r, 'echo', c => c.out.trim()) }),
      learn('l-to', '> puts the words in a file, not on the screen.', '> pone las palabras en un archivo, no en la pantalla.', 'echo "Hello" > hi.txt', ''),
      go('to', 'In ideas, write about the boss in boss.txt.', 'En ideas, escribe sobre el jefe en boss.txt.', 'echo "The boss is a dragon" > boss.txt', { show:true, at:'~/ideas', use:['ideas/'], ok:(r, sh) => lines(sh, '~/ideas/boss.txt') >= 1 }),
      go('catboss', 'Check it. Read boss.txt.', 'Revísalo. Lee boss.txt.', 'cat boss.txt', { at:'~/ideas', use:['ideas/boss.txt'], idea:['Which command shows what is inside a file?', '¿Qué comando muestra lo que hay en un archivo?'], ok:r => did(r, 'cat', c => c.args.some(a => /boss\.txt$/.test(a))) }),
      learn('l-more', '>> adds to the end. It keeps what was there.', '>> agrega al final. Guarda lo que ya estaba.', 'echo "It is big" >> boss.txt', ''),
      go('more', 'Add one more line to boss.txt.', 'Agrega una línea más a boss.txt.', 'echo "It breathes fire" >> boss.txt', { show:true, at:'~/ideas', use:['ideas/boss.txt'], ok:(r, sh) => lines(sh, '~/ideas/boss.txt') >= 2 }),
      ask('q-over', 'You run these two commands. What is in pet.txt now?', 'Usas estos dos comandos. ¿Qué hay en pet.txt ahora?', ['cat', 'dog', 'cat, dog'], 1, ['One > erases the old words first. Now try it!', 'Un solo > borra primero lo que había. ¡Ahora pruébalo!'], { code:'echo "cat" > pet.txt\necho "dog" > pet.txt' }),
      go('over', 'Try it in ideas. Then read pet.txt.', 'Pruébalo en ideas. Luego lee pet.txt.', ['echo "cat" > pet.txt', 'echo "dog" > pet.txt', 'cat pet.txt'], { show:true, at:'~/ideas', use:['ideas/'], ok:(r, sh) => did(r, 'cat', c => c.out.trim() === 'dog') }),
      go('fish', 'Now add fish to pet.txt. Do not erase dog!', 'Ahora agrega fish a pet.txt. ¡No borres dog!', 'echo "fish" >> pet.txt', { at:'~/ideas', use:['ideas/pet.txt'], idea:['One > erases. Two >> add.', 'Un > borra. Dos >> agregan.'],
        ok:(r, sh) => /dog/i.test(text(sh, '~/ideas/pet.txt') || '') && /fish/i.test(text(sh, '~/ideas/pet.txt') || ''),
        fix:sh => { const t = text(sh, '~/ideas/pet.txt'); if(t != null && !/dog/i.test(t)){ sh.write('', '~/ideas/pet.txt', 'dog\n'); return ['Oops, dog was erased! One > erases everything. dog is back: try again.', '¡Ups, se borró dog! Un > borra todo. dog está de regreso: intenta otra vez.']; } } }),
      go('powers', 'Your turn! Make powers.txt with 3 powers for your hero. Put each one on its own line.', '¡Te toca! Crea powers.txt con 3 poderes para tu héroe. Pon cada uno en su propia línea.', ['echo "fly" > powers.txt', 'echo "run fast" >> powers.txt', 'echo "jump high" >> powers.txt'], { at:'~/ideas', use:['ideas/'], idea:['Use echo 3 times: > the first time, >> after that.', 'Usa echo 3 veces: > la primera vez y >> después.'], ok:(r, sh) => lines(sh, '~/ideas/powers.txt') >= 3 }) ] },

    { id:'nano', icon:'📝', t:['Edit with nano', 'Edita con nano'], steps:[
      learn('l-nano', 'nano opens a file so you can write in it. Ctrl+S saves. Ctrl+X goes back.', 'nano abre un archivo para escribir. Ctrl+S guarda. Ctrl+X regresa.', 'nano hero.txt', ''),
      go('nano', 'In ideas, open hero.txt. Write 2 lines about your hero. Save and exit.', 'En ideas, abre hero.txt. Escribe 2 líneas sobre tu héroe. Guarda y sal.', 'nano hero.txt', { show:true, at:'~/ideas', use:['ideas/'], type:'My hero is fast.\nMy hero can fly.', ok:(r, sh) => lines(sh, '~/ideas/hero.txt') >= 2 }),
      go('cathero', 'Read hero.txt to see if it saved.', 'Lee hero.txt para ver si se guardó.', 'cat hero.txt', { at:'~/ideas', use:['ideas/hero.txt'], idea:['Use cat.', 'Usa cat.'], ok:r => did(r, 'cat', c => c.args.some(a => /hero\.txt$/.test(a))) }),
      go('sign', 'In art, sign.txt has a spelling mistake. Read it. Then fix it with nano.', 'En art, sign.txt tiene un error. Léelo. Luego corrígelo con nano.', ['cat sign.txt', 'nano sign.txt'], { at:'~/art', use:['art/sign.txt'], type:'GAME OVER', idea:['Look at the first word. How do you spell game?', 'Mira la primera palabra. ¿Cómo se escribe game?'], ok:(r, sh) => /game over/i.test(text(sh, '~/art/sign.txt') || '') }),
      ask('q-nano', 'You want to change ONE word in the middle of a file. What is the best way?', 'Quieres cambiar UNA palabra en medio de un archivo. ¿Cuál es la mejor manera?', ['echo "word" > file.txt', 'nano file.txt', 'cat file.txt'], 1, ['nano lets you change one part. echo with > would erase the file.', 'nano te deja cambiar una parte. echo con > borraría el archivo.']),
      go('sam', 'Sam played again and got 100! Change it in scores.txt. Keep the other players.', '¡Sam jugó otra vez y sacó 100! Cámbialo en scores.txt. Deja a los otros jugadores.', 'nano scores.txt', { at:'~', use:['scores.txt'], type:'Maya 90\nLeo 75\nAna 88\nSam 100\nKai 97\nZoe 81', idea:['Open it with nano. Change only the number next to Sam.', 'Ábrelo con nano. Cambia solo el número de Sam.'],
        ok:(r, sh) => { const t = text(sh, '~/scores.txt') || ''; return /sam +100\b/i.test(t) && ['Maya', 'Leo', 'Ana', 'Kai', 'Zoe'].every(n => t.includes(n)); },
        fix:sh => { const t = text(sh, '~/scores.txt'); if(t != null && !['Maya', 'Leo', 'Ana', 'Kai', 'Zoe'].every(n => t.includes(n))){ sh.write('', '~/scores.txt', FILES['scores.txt']); return ['Some players were erased! They are back. Change only the number next to Sam.', '¡Se borraron jugadores! Ya regresaron. Cambia solo el número de Sam.']; } } }) ] },

    { id:'tidy', icon:'📦', t:['Copy, move, delete', 'Copia, mueve, borra'], steps:[
      learn('l-cp', 'cp means copy. First the old name, then the new name.', 'cp significa copiar. Primero el nombre viejo, luego el nuevo.', 'cp old.txt new.txt', ''),
      go('cp', 'In ideas, copy hero.txt. Call the copy hero-copy.txt.', 'En ideas, copia hero.txt. Llama a la copia hero-copy.txt.', 'cp hero.txt hero-copy.txt', { show:true, at:'~/ideas', use:['ideas/hero.txt'], ok:(r, sh) => text(sh, '~/ideas/hero-copy.txt') != null && text(sh, '~/ideas/hero.txt') != null }),
      learn('l-mv', 'mv means move. It can give a file a new name.', 'mv significa mover. Puede darle un nombre nuevo a un archivo.', 'mv cat.txt dog.txt', ''),
      go('mv', 'Change the name of hero-copy.txt to villain.txt.', 'Cambia el nombre de hero-copy.txt a villain.txt.', 'mv hero-copy.txt villain.txt', { show:true, at:'~/ideas', use:['ideas/hero-copy.txt'], ok:(r, sh) => text(sh, '~/ideas/villain.txt') != null && !sh.node('~/ideas/hero-copy.txt') }),
      ask('q-mv', 'You have one file, a.txt. You type mv a.txt b.txt. How many files do you have now?', 'Tienes un archivo, a.txt. Escribes mv a.txt b.txt. ¿Cuántos archivos tienes ahora?', ['1', '2', '0'], 0, ['mv only changes the name. cp would make 2.', 'mv solo cambia el nombre. cp haría 2.']),
      learn('l-mv2', 'mv can also put a file in another folder. Write the folder at the end.', 'mv también puede poner un archivo en otra carpeta. Escribe la carpeta al final.', 'mv song.txt music', ''),
      go('mv2', 'From home, move villain.txt to the art folder.', 'Desde casa, mueve villain.txt a la carpeta art.', 'mv ideas/villain.txt art', { show:true, at:'~', use:['ideas/villain.txt', 'art/'], ok:(r, sh) => text(sh, '~/art/villain.txt') != null && !sh.node('~/ideas/villain.txt') }),
      learn('l-rm', 'rm deletes a file. Be careful: there is no trash can!', 'rm borra un archivo. Cuidado: ¡no hay papelera!', 'rm old.txt', ''),
      go('rm', 'In ideas, delete pet.txt.', 'En ideas, borra pet.txt.', 'rm pet.txt', { show:true, at:'~/ideas', use:['ideas/pet.txt'], ok:(r, sh) => isDir(sh, '~/ideas') && !sh.node('~/ideas/pet.txt') }),
      ask('q-rm', 'You used rm on the wrong file. How do you get it back?', 'Usaste rm con el archivo equivocado. ¿Cómo lo recuperas?', [['Look in the trash.', 'Busco en la papelera.'], ['Type cd ..', 'Escribo cd ..'], ['You cannot. It is gone.', 'No se puede. Ya no está.']], 2, ['Read the name two times before you press Enter.', 'Lee el nombre dos veces antes de presionar Enter.']),
      learn('l-rmdir', 'rmdir deletes a folder, but only if it is empty.', 'rmdir borra una carpeta, pero solo si está vacía.', 'rmdir robots', ''),
      go('rmdir', 'Remember my and game? Delete those two folders from ideas.', '¿Recuerdas my y game? Borra esas dos carpetas de ideas.', 'rmdir my game', { at:'~/ideas', use:['ideas/my/', 'ideas/game/'], idea:['Use rmdir with the two names.', 'Usa rmdir con los dos nombres.'], ok:(r, sh) => isDir(sh, '~/ideas') && !sh.node('~/ideas/my') && !sh.node('~/ideas/game') }),
      go('backup', 'At home, keep scores.txt safe: make a copy called backup.txt.', 'En casa, protege scores.txt: haz una copia llamada backup.txt.', 'cp scores.txt backup.txt', { at:'~', use:['scores.txt'], idea:['Copy, not move. Old name, then new name.', 'Copia, no muevas. Nombre viejo, luego nombre nuevo.'], ok:(r, sh) => text(sh, '~/backup.txt') != null && text(sh, '~/scores.txt') != null }) ] },

    { id:'python', icon:'🐍', t:['Make a Python file', 'Crea un archivo de Python'], steps:[
      learn('l-py', 'A Python file ends in .py. Write it with nano. Run it with python.', 'Un archivo de Python termina en .py. Escríbelo con nano. Córrelo con python.', 'python hello.py', 'Hello'),
      go('py', 'At home, make hello.py with nano. Write one print line. Save and exit.', 'En casa, crea hello.py con nano. Escribe una línea con print. Guarda y sal.', 'nano hello.py', { show:true, at:'~', type:'print("Hello")', code:'print("Hello")', ok:(r, sh) => /print\s*\(/.test(text(sh, '~/hello.py') || '') }),
      go('run', 'Run your program.', 'Corre tu programa.', 'python hello.py', { show:true, at:'~', use:['hello.py'], ok:r => did(r, 'python', c => /hello\.py$/.test(c.args[0]) && c.out.trim()) }),
      ask('q-py', 'Which command RUNS the program?', '¿Qué comando CORRE el programa?', ['nano hello.py', 'cat hello.py', 'python hello.py'], 2, ['nano opens it to write. cat shows the code. python runs it.', 'nano lo abre para escribir. cat muestra el código. python lo corre.']),
      go('py2', 'Add a second print line to hello.py. Save it. Then run it again.', 'Agrega otra línea con print a hello.py. Guárdalo. Luego córrelo otra vez.', ['nano hello.py', 'python hello.py'], { at:'~', use:['hello.py'], type:'print("Hello")\nprint("I am a hero")', idea:['Open it with nano. After you save, use python.', 'Ábrelo con nano. Después de guardar, usa python.'], ok:r => did(r, 'python', c => /hello\.py$/.test(c.args[0]) && c.out.trim().split('\n').length >= 2) }),
      go('points', 'Make points.py. Make a variable called points and set it to 10. Print points + 5. Run it.', 'Crea points.py. Haz una variable llamada points con 10. Imprime points + 5. Córrelo.', ['nano points.py', 'python points.py'], { at:'~', type:'points = 10\nprint(points + 5)', idea:['Write 2 lines in nano. The answer should be 15.', 'Escribe 2 líneas en nano. La respuesta debe ser 15.'], ok:r => did(r, 'python', c => /points\.py$/.test(c.args[0]) && /\b15\b/.test(c.out)) }),
      go('bug', 'bug.py has a mistake. Run it and read the error.', 'bug.py tiene un error. Córrelo y lee el mensaje.', 'python bug.py', { show:true, at:'~', use:['bug.py'], ok:r => r.cmds.some(c => c.name === 'python' && /bug\.py$/.test(c.args[0] || '') && c.code && c.code !== 130) }),
      ask('q-bug', 'What is missing in line 2?', '¿Qué falta en la línea 2?', [['A quote "', 'Una comilla "'], ['A number', 'Un número'], ['The word print', 'La palabra print']], 0, ['Text needs a quote at the start AND at the end.', 'El texto necesita una comilla al principio Y al final.'], { code:'print("Level 1")\nprint("Level 2)', use:['bug.py'] }),
      go('fix', 'Fix bug.py. Run it until there is no error.', 'Corrige bug.py. Córrelo hasta que no haya error.', ['nano bug.py', 'python bug.py'], { at:'~', use:['bug.py'], type:'print("Level 1")\nprint("Level 2")', idea:['Open it with nano. Add the quote. Save. Run it.', 'Ábrelo con nano. Agrega la comilla. Guarda. Córrelo.'], ok:r => did(r, 'python', c => /bug\.py$/.test(c.args[0]) && /Level 2/.test(c.out)) }) ] },

    { id:'project', icon:'🏆', t:['Project: start your own game', 'Proyecto: empieza tu propio juego'], steps:[
      { k:'project', id:'project', en:'Set up the folder for your own game. Do the list in any order.', es:'Prepara la carpeta de tu propio juego. Haz la lista en cualquier orden.', use:['oldgame/broken.txt'], goals:[
        { id:'g-dir', en:'At home, make a folder called mygame.', es:'En casa, crea una carpeta llamada mygame.', cmds:['cd', 'mkdir mygame'], ok:(r, sh) => isDir(sh, '~/mygame') },
        { id:'g-sub', en:'In mygame, make 2 folders: art and code.', es:'En mygame, crea 2 carpetas: art y code.', cmds:['cd ~/mygame', 'mkdir art code'], ok:(r, sh) => isDir(sh, '~/mygame/art') && isDir(sh, '~/mygame/code') },
        { id:'g-read', en:'In mygame, write readme.txt: the name of your game, and what you do in it. 3 lines or more.', es:'En mygame, escribe readme.txt: el nombre de tu juego y qué se hace en él. 3 líneas o más.', cmds:['cd ~/mygame', 'nano readme.txt'], type:'Space Cats\nYou are a cat in space.\nCatch all the fish.', ok:(r, sh) => lines(sh, '~/mygame/readme.txt') >= 3 },
        { id:'g-art', en:'In mygame/art, make a picture with letters: hero.txt. 2 lines or more.', es:'En mygame/art, haz un dibujo con letras: hero.txt. 2 líneas o más.', cmds:['cd ~/mygame/art', 'nano hero.txt'], type:' /\\_/\\\n( o.o )', ok:(r, sh) => lines(sh, '~/mygame/art/hero.txt') >= 2 },
        { id:'g-py', en:'In mygame/code, make game.py. It prints the name of your game and a welcome. Run it.', es:'En mygame/code, crea game.py. Imprime el nombre de tu juego y una bienvenida. Córrelo.', cmds:['cd ~/mygame/code', 'nano game.py', 'python game.py'], type:'print("Space Cats")\nprint("Welcome, player!")', ok:(r, sh) => text(sh, '~/mygame/code/game.py') != null && did(r, 'python', c => /game\.py$/.test(c.args[0]) && c.out.trim().split('\n').length >= 2) },
        { id:'g-copy', en:'Make a copy of readme.txt called backup.txt, in mygame.', es:'Haz una copia de readme.txt llamada backup.txt, en mygame.', cmds:['cd ~/mygame', 'cp readme.txt backup.txt'], ok:(r, sh) => lines(sh, '~/mygame/backup.txt') >= 1 && text(sh, '~/mygame/readme.txt') != null },
        { id:'g-old', en:'At home, delete the oldgame folder and what is in it.', es:'En casa, borra la carpeta oldgame y lo que tiene adentro.', cmds:['cd', 'rm oldgame/broken.txt', 'rmdir oldgame'], ok:(r, sh) => !sh.node('~/oldgame') } ] } ] }
  ];
  const STEPS = LESSONS.flatMap((L, i) => L.steps.map(s => ({ ...s, lesson:i })));
  const ours = new Set(Object.keys(FILES).map(p => p.split('/').pop()).filter(n => !['hero.txt', 'sign.txt', 'scores.txt', 'bug.py'].includes(n)));
  const API = { LESSONS, STEPS, START, need, ours, FILES };
  if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.CMDCLASS = API;
})(typeof window !== 'undefined' ? window : this);
