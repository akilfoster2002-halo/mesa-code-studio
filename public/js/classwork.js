/* =====================================================================
   CLASSWORK — what is in the Classroom, by topic, and how far a student
   has got with each piece (worked out from what the tools already save).

   An item is an assignment (it has progress and shows in Grades) or a
   material (a place to go: My Projects, a free coding site…). The
   teacher can hide an item or give it a due date, per period.

   status(item, d) → { state:'none'|'started'|'done', pct, text } where d is
   one student's { learn:{ levels, words, html }, design:{ done, approved, turnedIn },
   projects, blocks, locked (the game is turned in), slips (finished feedback), subs }. Runs in the page and in Node.
   ===================================================================== */
(function(root){
  /* the one built-in assignment: Game Design, the game the student builds in
     blocks. Turning it in is the editor lock: they can still open and play it,
     not change it, until the teacher gives it back. The tools (Blocks, Learn,
     Design, HTML) stay in the top bar; the teacher's own assignments go beside it. */
  const HL = root.HTMLLESSONS || require('./html-lessons.js');
  const prog = (n, of, text) => ({ state:n >= of ? 'done' : n > 0 ? 'started' : 'none', pct:of ? Math.round(100 * Math.min(n, of) / of) : 0, text });
  const FEEDBACK_SLIPS = 4;
  const TERMINAL_MISSIONS = 21;         // how many are in shell-missions.js
  const CMD_LAB_PARTS = 4;              // how many are in cmd-lab.js
  const CMD_LAB2_PARTS = 5;             // how many are in cmd-lab2.js
  const CMD_LESSONS = 9;                // how many are in cmd-lessons.js
  const HOUSE_ROOMS = 8;                // how many are in house-rooms.js
  const HUNT_LEVELS = 9;                // how many are in hunt-levels.js
  // a page typed in the editor (My Resume, Website Presentation): done = turned in (as in Google Classroom);
  // its checklist shows how far the page is
  const siteStatus = (key, due) => d => { const x = (d.learn && d.learn[key]) || { len:0, has:[], ok:false }, of = HL.SITES[key].parts.length;
    const late = !!(due && x.in && x.in.slice(0, 10) > due);
    return { state:x.in ? 'done' : x.len ? 'started' : 'none', late, pct:Math.round(100 * x.has.length / of), text:x.has.length + ' / ' + of + ' 🏷' }; };
  const RESUME_DUE = '2026-11-11';      // My Resume: Wednesday, November 11 (a class can set its own)           // Game Feedback: finished slips on this many classmates' games
  // `at`: when it was posted, for its place in the Stream (newest first)
  const TOPICS = [
    { id:'design', icon:'🎨', title:{ en:'Game design', es:'Diseño de juegos' }, items:[
      { id:'game', kind:'assignment', at:'2026-10-29T13:26:00Z', turnin:true, games:true, icon:'🕹', title:{ en:'Game Design', es:'Diseño de juegos' }, href:'/studio#/',
        line:{ en:'Build your game in blocks, then turn it in', es:'Construye tu juego con bloques y luego entrégalo' },
        status:d => {
          const n = d.blocks || 0, txt = n + ' 🧩';
          if(d.locked) return { state:'done', pct:100, text:txt + ' · 🔒' };
          return { state:n > 0 ? 'started' : 'none', pct:n > 0 ? 50 : 0, text:txt };
        } },
      { id:'feedback', kind:'assignment', at:'2026-10-29T13:33:00Z', slips:FEEDBACK_SLIPS, icon:'💬', title:{ en:'Game Feedback', es:'Comentarios de juegos' }, href:'/studio#/class',
        line:{ en:'Play ' + FEEDBACK_SLIPS + ' classmates’ games and fill out a feedback slip for each', es:'Juega ' + FEEDBACK_SLIPS + ' juegos de tus compañeros y llena una tarjeta para cada uno' },
        status:d => { const n = (d.slips || []).length;
          return { state:n >= FEEDBACK_SLIPS ? 'done' : n > 0 ? 'started' : 'none', pct:Math.round(100 * Math.min(n, FEEDBACK_SLIPS) / FEEDBACK_SLIPS), text:n + ' / ' + FEEDBACK_SLIPS + ' 💬' }; } }
    ] },
    { id:'web', icon:'</>', title:{ en:'Web pages: HTML', es:'Páginas web: HTML' }, items:[
      { id:'html', kind:'assignment', at:'2026-10-29T14:05:00Z', icon:'🌐', title:{ en:'HTML Practice', es:'Práctica de HTML' }, href:'/html#/', frame:'/html?embed#/',
        line:{ en:'7 activities to practice the tags: flash cards, typing, closing tags, fix the bug…', es:'7 actividades para practicar las etiquetas: tarjetas, escribir, cerrar etiquetas, arreglar errores…' },
        status:d => { const acts = (d.learn && d.learn.html) || {}, n = HL.ACTS.filter(a => acts[a.id]).length; return prog(n, HL.ACTS.length, n + ' / ' + HL.ACTS.length); } },
      // Intro to HTML: Typing Practice: copy 8 small web pages line by line, like Code Typing Practice. Only for the students in "only".
      { id:'webtype', kind:'material', only:['nickolasr'], at:'2026-12-16T15:00:00Z', icon:'⌨️', title:{ en:'Intro to HTML: Typing Practice', es:'Introducción a HTML: práctica de escribir' },
        href:'/typehtml',
        line:{ en:'Type each line of HTML exactly as you see it and watch your web page grow.', es:'Escribe cada línea de HTML igualita y mira crecer tu página web.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, n = parseInt((x.code || {}).typehtml, 10) || 0;
          if((x.in || {}).typehtml) return { state:'done', pct:100, text:'✓' };
          return n ? { state:'started', pct:Math.min(99, Math.round(n / 44 * 100)), text:'⌨️' } : { state:'none', pct:0, text:'' }; } },
      // HTML: Figure It Out: 10 puzzles (make your page match the goal), then a page of their own. Only for the students in "only".
      { id:'webthink', kind:'assignment', only:['nickolasr'], at:'2026-12-16T16:00:00Z', icon:'🧩', title:{ en:'HTML: Figure It Out', es:'HTML: Resuélvelo' },
        href:'/htmlthink',
        line:{ en:'Change the code until your page matches the goal. Then make your own page.', es:'Cambia el código hasta que tu página sea igual a la meta. Luego haz tu propia página.' },
        status:d => { const x = (d.learn && d.learn.py) || {}; if((x.in || {}).htmlthink) return { state:'done', pct:100, text:'✓' };
          let n = 0; try { n = new Set(JSON.parse((x.code || {}).htmlthink).done).size; } catch(e){}
          return (x.code || {}).htmlthink ? { state:'started', pct:Math.min(99, Math.round(n / 11 * 100)), text:n + ' / 11 🧩' } : { state:'none', pct:0, text:'' }; } },
      { id:'wiki', kind:'assignment', at:'2026-11-03T14:00:00Z', site:'wiki', icon:'🎭', title:{ en:'Website Presentation', es:'Presentación del sitio web' },
        line:{ en:'Change the Mario page into a page about your character. Then present it to the class.', es:'Cambia la página de Mario por una página sobre tu personaje. Luego preséntala a la clase.' },
        status:siteStatus('wiki') },
      { id:'gameweb', kind:'assignment', at:'2026-11-12T14:00:00Z', site:'game', icon:'🖥', title:{ en:'Game Website', es:'Sitio web del juego' },
        line:{ en:'Build a web page that advertises the game you made in Code Studio: 7 sections, your own HTML and CSS. Use your design packet, your game and your showcase feedback.',
          es:'Crea una página web que anuncie el juego que hiciste en Code Studio: 7 secciones, tu propio HTML y CSS. Usa tu paquete de diseño, tu juego y los comentarios de la exhibición.' },
        status:siteStatus('game') },
      { id:'site', kind:'assignment', at:'2026-10-29T14:10:00Z', due:RESUME_DUE, site:'site', icon:'📄', title:{ en:'My Resume', es:'Mi currículum' },
        line:{ en:'Type your resume.html in the editor. Every class you add to it.', es:'Escribe tu resume.html en el editor. Cada clase le añades algo.' },
        status:siteStatus('site', RESUME_DUE) }
    ] },
    // Python unit: the finished calculator they will build by the end. Starts hidden: the teacher shows it per period.
    { id:'python', icon:'🐍', title:{ en:'Projects: Python', es:'Proyectos: Python' }, items:[
      // Lecture slides (PDF), newest first. Open shows them in the page; ↗ opens them full screen.
      { id:'pylec2', kind:'material', at:'2026-12-02T13:00:00Z', icon:'📊', title:{ en:'Lecture: Class 2, Getting Input from the User', es:'Clase 2: Pedir datos al usuario' },
        href:'/lectures/python-2-input.pdf', frame:'/lectures/python-2-input.pdf', out:true,
        line:{ en:'input(), float() and the start of the calculator.', es:'input(), float() y el inicio de la calculadora.' } },
      { id:'pylec1', kind:'material', at:'2026-11-30T13:00:00Z', icon:'📊', title:{ en:'Lecture: Class 1, Variables', es:'Clase 1: Variables' },
        href:'/lectures/python-1-variables.pdf', frame:'/lectures/python-1-variables.pdf', out:true,
        line:{ en:'Strings, integers, booleans and print().', es:'Strings, enteros, booleanos y print().' } },
      { id:'pycalc', kind:'material', hidden:true, icon:'🧮', title:{ en:'Python Calculator', es:'Calculadora en Python' }, href:'/python', frame:'/python?embed',
        line:{ en:'The calculator we will build in Python. Run it, then click a topic to see the code for it.', es:'La calculadora que vamos a construir en Python. Córrela y haz clic en un tema para ver su código.' },
        status:() => ({ state:'none', pct:0, text:'' }) },
      // Try the Calculator: runs the same calculator but never shows its code. One finished run = done. Starts hidden: the teacher shows it per period.
      { id:'pytrycalc', kind:'assignment', hidden:true, at:'2026-12-10T16:00:00Z', icon:'🧮', title:{ en:'Try the Calculator', es:'Prueba la calculadora' },
        href:'/trycalc',
        line:{ en:'Run the calculator and try each sign. See how it works before you build your own.', es:'Corre la calculadora y prueba cada signo. Mira cómo funciona antes de hacer la tuya.' },
        status:d => ((((d.learn && d.learn.py) || {}).in || {}).trycalc ? { state:'done', pct:100, text:'✓' } : { state:'none', pct:0, text:'' }) },
      // My Calculator, the final functions project: 8 parts in the Advanced Functions Lab style; students with an IEP start each part with comments. Starts hidden.
      { id:'pymycalc', kind:'assignment', hidden:true, at:'2026-12-10T17:00:00Z', icon:'🛠️', title:{ en:'My Calculator', es:'Mi calculadora' },
        href:'/mycalc',
        line:{ en:'Build your own calculator with 6 functions, one part at a time.', es:'Haz tu propia calculadora con 6 funciones, una parte a la vez.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, at = (x.in || {}).mycalc;
          if(at) return { state:'done', pct:100, text:'✓' };
          return (x.code || {}).mycalc ? { state:'started', pct:50, text:'🛠️' } : { state:'none', pct:0, text:'' }; } },
      // Escape Room Hackathon: teams of 4, every student codes one room (js/hack.js). Starts hidden; the teacher makes the teams at /hackathon.
      { id:'pyhack', kind:'assignment', hidden:true, at:'2026-12-22T19:00:00Z', icon:'🗝️', title:{ en:'Escape Room Hackathon', es:'Hackatón: sala de escape' },
        href:'/hackathon',
        line:{ en:'Teams of 4. Code one room each.', es:'Equipos de 4. Cada quien programa un cuarto.' },
        status:d => { const c = ((((d.learn && d.learn.py) || {}).code) || {}).hack || ''; return /^\s*[^#\s]/m.test(c) ? { state:'started', pct:50, text:'🗝️' } : { state:'none', pct:0, text:'' }; } },
      // Command Line Quiz: 5 multiple choice + 5 in the terminal (js/cmd-quiz.js). Starts hidden; only the test account sees it until then.
      { id:'pycmdquiz', kind:'assignment', hidden:true, at:'2026-12-22T15:00:00Z', icon:'📝', title:{ en:'Command Line Quiz', es:'Examen de la línea de comandos' },
        href:'/cmdquiz',
        line:{ en:'10 questions. About 10 minutes.', es:'10 preguntas. Unos 10 minutos.' },
        status:d => { const x = (d.learn && d.learn.py) || {};
          if((x.in || {}).cmdquiz) return { state:'done', pct:100, text:'✓' };
          return (x.code || {}).cmdquiz ? { state:'started', pct:50, text:'📝' } : { state:'none', pct:0, text:'' }; } },
      // Command Line 2: five parts, made like the first lab (js/cmd-lab2.js). Starts hidden.
      { id:'pycommands2', kind:'assignment', hidden:true, at:'2026-12-22T14:30:00Z', icon:'💻', title:{ en:'Command Line 2', es:'Línea de comandos 2' },
        href:'/commands2',
        line:{ en:'Copy, hide, lock, search and connect. Find the passwords.', es:'Copia, esconde, bloquea, busca y conecta. Encuentra las contraseñas.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, raw = (x.code || {}).commands2; let n = 0; try { n = new Set(JSON.parse(raw).lessons).size; } catch(e){}
          return raw && !n ? { state:'started', pct:3, text:'0 / ' + CMD_LAB2_PARTS } : prog(n, CMD_LAB2_PARTS, n ? n + ' / ' + CMD_LAB2_PARTS : ''); } },
      // Command Line Lab: four parts in the pretend terminal (js/cmd-lab.js). Starts hidden.
      // Taken out of Classwork on Dec 22, 2026 (the pages and saved work are still there): /cmdline /terminal /house /hunt
      { id:'pycommands', kind:'assignment', hidden:true, at:'2026-12-22T14:00:00Z', icon:'💻', title:{ en:'Command Line Lab', es:'Laboratorio de la línea de comandos' },
        href:'/commands',
        line:{ en:'Use a computer by typing. Look around, make folders, and write and run Python.', es:'Usa una computadora escribiendo. Mira alrededor, crea carpetas, y escribe y corre Python.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, raw = (x.code || {}).commands; let n = 0; try { n = new Set(JSON.parse(raw).lessons).size; } catch(e){}
          return raw && !n ? { state:'started', pct:3, text:'0 / ' + CMD_LAB_PARTS } : prog(n, CMD_LAB_PARTS, n ? n + ' / ' + CMD_LAB_PARTS : ''); } },
      // Python Class 1 build: a Snack Shop web page that Python fills in (variables, data types, if)
      { id:'pyshop', kind:'assignment', at:'2026-11-30T14:00:00Z', icon:'🍕', title:{ en:'Snack Shop Receipt', es:'Recibo de la tienda' },
        href:'/pyshop',     // opens full screen (no frame: the editor needs the whole width)
        line:{ en:'Make a receipt: list what the customer bought in HTML, then Python adds it all up.',
          es:'Haz un recibo: escribe en HTML lo que compró el cliente y luego Python suma todo.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, code = (x.code || {}).shop || '', at = (x.in || {}).shop;
          if(at) return { state:'done', pct:100, text:'✓' };
          const n = (code.match(/<script type="py">([\s\S]*?)<\/script>/) || ['', ''])[1].trim().length;
          return n ? { state:'started', pct:50, text:'🐍' } : { state:'none', pct:0, text:'' }; } },
      // Python Quiz: 10 multiple choice + 10 write-the-code; no score for students, the teacher checks it at /quiz
      { id:'pyquiz', kind:'assignment', at:'2026-12-02T14:00:00Z', icon:'📝', title:{ en:'Python Quiz', es:'Examen de Python' },
        href:'/quiz',
        line:{ en:'10 multiple choice and 10 questions where you write the code. Answer them all, then Submit.',
          es:'10 de opción múltiple y 10 donde escribes el código. Contesta todas y luego Entrega.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, at = (x.in || {}).quiz;
          if(at) return { state:'done', pct:100, text:'✓' };
          return (x.code || {}).quiz ? { state:'started', pct:50, text:'📝' } : { state:'none', pct:0, text:'' }; } },
      // Python Quiz 2: if/elif/else, comparisons, casting with int()/float(). 15 questions. Only the Test Student for now.
      { id:'pyquiz2', kind:'assignment', at:'2026-12-07T14:00:00Z', icon:'📝', title:{ en:'Python Quiz 2', es:'Examen de Python 2' },
        href:'/quiz2',
        line:{ en:'Decisions, comparisons and casting: 10 multiple choice and 5 where you write the code.',
          es:'Decisiones, comparaciones y conversiones: 10 de opción múltiple y 5 donde escribes el código.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, at = (x.in || {}).quiz2;
          if(at) return { state:'done', pct:100, text:'✓' };
          return (x.code || {}).quiz2 ? { state:'started', pct:50, text:'📝' } : { state:'none', pct:0, text:'' }; } },
      // Input Lab: a Mad Lib that asks for words with input() and prints a story (the first step to the calculator)
      { id:'supports', kind:'material', only:[], icon:'🧩', title:{ en:'Supports & live board (teacher)', es:'Apoyos y tablero en vivo (maestro)' },
        href:'/supports',
        line:{ en:'Teacher only: who is stuck or idle right now, and each student\'s testing accommodations.', es:'Solo maestro: quién está atascado y los apoyos de cada estudiante.' } },
      { id:'pymadlibex', kind:'material', only:[], icon:'🏢', title:{ en:'MESA Mad Lib (teacher example)', es:'Mad Lib de MESA (ejemplo del maestro)' },
        href:'/madlibs?ex=1',
        line:{ en:'Teacher only: run it on the board and let the class call out the 5 words.', es:'Solo maestro: córrelo en el pizarrón y la clase dice las 5 palabras.' } },
      { id:'pymadlib', kind:'assignment', at:'2026-12-03T14:00:00Z', icon:'🎭', title:{ en:'Mad Libs: input()', es:'Mad Libs: input()' },
        href:'/madlibs',
        line:{ en:'Code your own Mad Lib: ask for 5 words with input() and print a silly story with them.',
          es:'Programa tu propio Mad Lib: pide 5 palabras con input() e imprime un cuento chistoso con ellas.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, at = (x.in || {}).madlib;
          if(at) return { state:'done', pct:100, text:'✓' };
          return (x.code || {}).madlib || (x.code || {}).madlibdraft ? { state:'started', pct:50, text:'🎭' } : { state:'none', pct:0, text:'' }; } },
      // My Own Mad Lib: low scaffolding. A blank editor and one line of directions.
      { id:'pymymadlib', kind:'assignment', at:'2026-12-03T15:00:00Z', icon:'✍️', title:{ en:'My Own Mad Lib', es:'Mi propio Mad Lib' },
        href:'/mymadlib',
        line:{ en:'Make a Mad Lib about anything you want.', es:'Haz un Mad Lib sobre lo que tú quieras.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, at = (x.in || {}).mymadlib;
          if(at) return { state:'done', pct:100, text:'✓' };
          return (x.code || {}).mymadlib ? { state:'started', pct:50, text:'✍️' } : { state:'none', pct:0, text:'' }; } },
      // Choose Your Own Adventure: if / elif / else with == and > (strings and integers), one line per screen
      { id:'pyadventure', kind:'assignment', at:'2026-12-07T14:00:00Z', icon:'🗺️', title:{ en:'Choose Your Own Adventure', es:'Elige tu propia aventura' },
        href:'/adventure',
        line:{ en:'Code a story where the player\'s answers choose what happens: if, elif, else.', es:'Programa un cuento donde las respuestas del jugador deciden qué pasa: if, elif, else.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, at = (x.in || {}).adventure;
          if(at) return { state:'done', pct:100, text:'✓' };
          return (x.code || {}).adventure || (x.code || {}).advdraft ? { state:'started', pct:50, text:'🗺️' } : { state:'none', pct:0, text:'' }; } },
      // Functions Lab: build 2 functions one line at a time, then write 6 more
      { id:'pyfunctions', kind:'assignment', at:'2026-12-10T14:00:00Z', icon:'🧩', title:{ en:'Functions Lab', es:'Laboratorio de funciones' },
        href:'/functions',
        line:{ en:'Code 2 functions one line at a time, then write 6 of your own.', es:'Programa 2 funciones una línea a la vez y luego escribe 6 tuyas.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, at = (x.in || {}).functions;
          if(at) return { state:'done', pct:100, text:'✓' };
          return (x.code || {}).functions ? { state:'started', pct:50, text:'🧩' } : { state:'none', pct:0, text:'' }; } },
      // Advanced Functions Lab: write add, subtract, multiply and divide. Starts hidden: the teacher shows it per period.
      { id:'pyadvfuncs', kind:'assignment', at:'2026-12-10T15:00:00Z', icon:'🚀', title:{ en:'Advanced Functions Lab', es:'Laboratorio avanzado de funciones' },
        href:'/advfunctions',
        line:{ en:'Practice 3 functions that return, then write add, subtract and multiply.', es:'Practica 3 funciones que devuelven, luego escribe add, subtract y multiply.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, at = (x.in || {}).advfuncs;
          if(at) return { state:'done', pct:100, text:'✓' };
          return (x.code || {}).advfuncs ? { state:'started', pct:50, text:'🚀' } : { state:'none', pct:0, text:'' }; } },
      // Advanced Functions 2: add, subtract, multiply, divide, each behind a sign check with if/else
      { id:'pyadvfuncs2', kind:'assignment', at:'2026-12-14T15:00:00Z', icon:'🧠', title:{ en:'Advanced Functions 2', es:'Funciones avanzadas 2' },
        href:'/advfunctions2',
        line:{ en:'Ask for a sign, check it with if/else, then call add, subtract, multiply and divide.', es:'Pide un signo, revísalo con if/else y luego llama a add, subtract, multiply y divide.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, at = (x.in || {}).advfuncs2;
          if(at) return { state:'done', pct:100, text:'✓' };
          return (x.code || {}).advfuncs2 ? { state:'started', pct:50, text:'🧠' } : { state:'none', pct:0, text:'' }; } },
      // Python Basics Practice: 10 small programs with an example each (print, variables, types, input, casting, if / else). Only for the students in "only".
      { id:'pybasics', kind:'assignment', only:['tatiannam'], at:'2026-12-14T14:00:00Z', icon:'🐍', title:{ en:'Python Basics Practice', es:'Práctica de Python básico' },
        href:'/basics',
        line:{ en:'10 small programs: print, variables, input, and if / else. An example comes first each time.', es:'10 programas cortos: print, variables, input e if / else. Cada vez hay un ejemplo primero.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, at = (x.in || {}).basics;
          if(at) return { state:'done', pct:100, text:'✓' };
          return (x.code || {}).basics ? { state:'started', pct:50, text:'🐍' } : { state:'none', pct:0, text:'' }; } },
      // Graphing Calculator: a Python project in plain-English steps (matplotlib draws the graph). Only for the students in "only".
      { id:'pygraph', kind:'assignment', only:['tommyh', 'student', 'student2'], at:'2026-12-08T14:00:00Z', icon:'📈', title:{ en:'Graphing Calculator in Python', es:'Calculadora gráfica en Python' },
        href:'/graphing',
        line:{ en:'Build a calculator that prints a line\'s table and draws its graph, step by step.', es:'Construye una calculadora que imprime la tabla de una línea y dibuja su gráfica, paso a paso.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, at = (x.in || {}).graphing;
          if(at) return { state:'done', pct:100, text:'✓' };
          return (x.code || {}).graphing ? { state:'started', pct:50, text:'📈' } : { state:'none', pct:0, text:'' }; } },
      // Code Typing Practice: copy Python line by line (about 30 minutes, no problem solving). Only for the students listed in "only".
      { id:'pytype', kind:'material', only:['nickolasr'], at:'2026-12-10T17:05:00Z', icon:'⌨️', title:{ en:'Code Typing Practice', es:'Práctica de escribir código' },
        href:'/typing',
        line:{ en:'Type each line of Python exactly as you see it. Green means right. Then run each program.',
          es:'Escribe cada línea de Python igualita. Verde significa correcto. Luego corre cada programa.' },
        status:d => { const x = (d.learn && d.learn.py) || {}, n = parseInt((x.code || {}).typing, 10) || 0;
          if((x.in || {}).typing) return { state:'done', pct:100, text:'✓' };
          return n ? { state:'started', pct:Math.min(99, Math.round(n / 41 * 100)), text:'⌨️' } : { state:'none', pct:0, text:'' }; } }
    ] }
  ];
  const ITEMS = TOPICS.flatMap(t => t.items.map(it => ({ ...it, topic:t })));

  /* a teacher's own assignment (from /api/room): students attach HTML files
     and turn them in; d.subs[id] = { turnedIn, at, files } */
  const ASSIGNMENTS_TOPIC = { id:'assignments', icon:'📋', title:{ en:'Assignments', es:'Tareas' } };
  const pointsOf = a => a.points == null ? 100 : a.points;
  function custom(a){
    return { id:a.id, kind:'assignment', custom:a, icon:'📄', title:a.title, line:a.text || '', topicId:a.topic || 'assignments',
      status:d => {
        const s = (d.subs || {})[a.id];
        const late = !!(s && a.due && s.at && s.at.slice(0, 10) > a.due), points = pointsOf(a);
        // graded: the grade out of the points (an ungraded assignment, 0 points, just shows ✓)
        if(s && s.grade != null) return { state:'done', graded:true, grade:s.grade, points, late,
          pct:points ? Math.min(100, Math.round(100 * s.grade / points)) : 100, text:points ? s.grade + ' / ' + points : '✓' };
        if(s && s.turnedIn) return { state:'done', pct:100, text:'✓', late };
        return s && s.files ? { state:'started', pct:50, text:s.files + ' 📄' } : { state:'none', pct:0, text:'' };
      } };
  }
  // every topic with its items, the teacher's assignments put in the topic they chose
  function topicsWith(assignments){
    const cs = (assignments || []).map(custom);
    const known = new Set(TOPICS.map(t => t.id));
    const mine = cs.filter(c => !known.has(c.topicId));
    return [...(mine.length ? [{ ...ASSIGNMENTS_TOPIC, items:mine }] : []),
      ...TOPICS.map(t => ({ ...t, items:[...cs.filter(c => c.topicId === t.id), ...t.items] }))];
  }
  const ASSIGNMENTS = ITEMS.filter(it => it.kind === 'assignment');

  /* one student's data, from what the tools save (the same shape the
     teacher's /api/room/:p/grades gives for every student) */
  function studentData(learn, design, projects, subs, locked, slips){
    const ps = Array.isArray(projects) ? projects : [];
    return { subs:subs || {}, locked:!!locked, slips:slips || [],
      learn:{ levels:(learn && learn.levels) || {}, words:(learn && learn.words) || null, html:(learn && learn.html && learn.html.acts) || {}, py:(learn && learn.py) || {},
        ...HL.sitesOf(learn && learn.html) },
      design:design ? { done:Array.isArray(design.done) ? design.done.length : 0, approved:!!design.approved, turnedIn:!!design.turnedIn } : null,
      projects:ps.length, blocks:ps.reduce((a, p) => Math.max(a, (p.stats && p.stats.blocks) || 0), 0)
    };
  }
  function status(item, d){
    if(!item.status) return null;
    return item.status({ ...d, learn:(d && d.learn) || {} });
  }

  /* labs and quizzes the teacher can lock per class, and open for one student: item -> its key in the Learn progress */
  const PYWORK = { pymadlib:'madlib', pymymadlib:'mymadlib', pyadventure:'adventure', pyfunctions:'functions', pyadvfuncs:'advfuncs', pyadvfuncs2:'advfuncs2', pymycalc:'mycalc', pyquiz:'quiz', pyquiz2:'quiz2', pygraph:'graphing', pybasics:'basics', pycommands:'commands', pycommands2:'commands2', pycmdquiz:'cmdquiz', pyhack:'hack', webthink:'htmlthink' };

  const CLASSWORK = { PYWORK, TERMINAL_MISSIONS, HUNT_LEVELS, HOUSE_ROOMS, CMD_LESSONS, CMD_LAB_PARTS, CMD_LAB2_PARTS, pointsOf, TOPICS, ITEMS, ASSIGNMENTS, ASSIGNMENTS_TOPIC, custom, topicsWith, studentData, status };
  if(typeof module !== 'undefined' && module.exports) module.exports = CLASSWORK; else root.CLASSWORK = CLASSWORK;
})(typeof window !== 'undefined' ? window : this);
