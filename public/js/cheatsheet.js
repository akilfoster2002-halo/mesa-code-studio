/* =====================================================================
   CHEAT SHEET: a panel at the side that turns the words in the instructions
   into code. Call CHEAT.show(rows) with [words, code, english note, spanish note]
   and, if wanted, what the thing is: [..., english definition, spanish definition].
   Wide screens: open at the right. Narrow screens: a 📋 button opens it.
   ===================================================================== */
(function(){
  const C = window.CHEAT = {};
  const css = `.cs-panel{position:fixed;top:64px;right:12px;width:290px;max-height:calc(100vh - 140px);overflow:auto;z-index:20;background:#fff;border-radius:12px;
  border-left:6px solid #3776ab;box-shadow:0 4px 18px rgba(29,43,79,.18);padding:10px 12px;font:15px/1.35 system-ui,sans-serif;color:#1d2b4f}
.cs-panel h3{margin:0 0 6px;font-size:17px;display:flex;align-items:center;gap:6px}.cs-panel h3 button{margin-left:auto;border:0;background:#e6ebf5;border-radius:8px;padding:2px 8px;cursor:pointer;font:700 14px system-ui}
.cs-row{padding:7px 0;border-top:1px solid #eef1f7}.cs-w{font-weight:700;cursor:pointer;list-style:none;display:flex;align-items:center;gap:6px}.cs-w::-webkit-details-marker{display:none}.cs-w::before{content:'▸';color:#3776ab;transition:transform .15s}.cs-row[open] .cs-w::before{transform:rotate(90deg)}.cs-w:hover{color:#3776ab}.cs-row[open]{background:#f6f8fc;border-radius:8px;padding:7px 6px}.cs-c{display:inline-block;margin:3px 0;background:#1e2433;color:#ffd43b;border-radius:6px;padding:1px 8px;font:600 15px "Ubuntu Mono",ui-monospace,Menlo,monospace;white-space:pre}
.cs-d{margin-top:4px}
.cs-n{color:#5b6b8c;font-size:13px}
.cs-open{position:fixed;top:64px;right:12px;z-index:20;border:0;border-radius:20px;padding:8px 14px;font:700 15px system-ui;background:#3776ab;color:#fff;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.2)}
@media (min-width:1400px){ body.cs-wide main{ margin-right:320px; margin-left:auto; } }`;
  C.show = rows => {
    const st = document.createElement('style'); st.textContent = css; document.head.append(st);
    const panel = document.createElement('aside'); panel.className = 'cs-panel';
    const head = document.createElement('h3'); head.textContent = '📋 Cheat sheet · Guía';
    const x = document.createElement('button'); x.textContent = '✕'; x.title = 'Hide · Ocultar'; head.append(x); panel.append(head);
    const sub = document.createElement('div'); sub.className = 'cs-n'; sub.textContent = rows.some(r => r[4]) ? 'Tap a term to see what it means and the code · Toca un término para ver qué significa y el código' : 'Tap a term to see the code · Toca un término para ver el código'; panel.append(sub);
    for(const [w, code, en, es, def, defEs] of rows){
      const r = document.createElement('details'); r.className = 'cs-row';   // tap the term, the code drops down
      const a = document.createElement('summary'); a.className = 'cs-w'; a.textContent = w;
      const c = document.createElement('div'); c.className = 'cs-c'; c.textContent = code;
      const n = document.createElement('div'); n.className = 'cs-n'; n.textContent = en + ' · ' + es;
      r.append(a);
      if(def){ const d = document.createElement('div'); d.className = 'cs-d'; d.textContent = '📖 ' + def;
        const e = document.createElement('div'); e.className = 'cs-n'; e.textContent = defEs; r.append(d, e); }
      r.append(c, n); panel.append(r);
    }
    const open = document.createElement('button'); open.className = 'cs-open'; open.textContent = '📋 Cheat sheet · Guía';
    const set = on => { panel.hidden = !on; open.hidden = on; document.body.classList.toggle('cs-wide', on); try { localStorage.cheat = on ? '1' : '0'; } catch(e){} };
    x.onclick = () => set(false); open.onclick = () => set(true);
    document.body.append(panel, open);
    let saved = null; try { saved = localStorage.cheat; } catch(e){}
    set(saved ? saved === '1' : innerWidth >= 1400);
  };
  C.FUNCS = [
    ['Make a variable', 'x = 5', 'the name, then =, then the value', 'el nombre, luego =, luego el valor', 'A variable is a name that keeps a value so you can use it later.', 'Una variable es un nombre que guarda un valor para usarlo después.'],
    ['Make a function', 'def f():', 'def, the name, ( ), then a colon :', 'def, el nombre, ( ), luego dos puntos :', 'A function is a group of code with a name. It runs when you call it.', 'Una función es un grupo de código con un nombre. Corre cuando la llamas.'],
    ['It takes … (an input)', 'def f(x):', 'the input name goes inside the ( )', 'el nombre de la entrada va dentro de los ( )', 'An input is a value you give to a function. It is also called a parameter.', 'Una entrada es un valor que le das a una función. También se llama parámetro.'],
    ['It takes a and b (2 inputs)', 'def f(a, b):', 'put a comma between the inputs', 'pon una coma entre las entradas', 'A function can take more than one input.', 'Una función puede recibir más de una entrada.'],
    ['Inside the function', 'def f():\n    print("…")', 'start the line with 4 spaces', 'empieza la línea con 4 espacios', 'Inside means the line belongs to the function.', 'Dentro significa que la línea pertenece a la función.'],
    ['Outside the function', 'f()', 'start at the left edge, no spaces', 'empieza en el borde izquierdo, sin espacios', 'Outside means the line does not belong to the function.', 'Fuera significa que la línea no pertenece a la función.'],
    ['Return', '    return n + 1', 'return, then the answer', 'return, luego la respuesta', 'Return means the function gives an answer back. It does not show it on the screen.', 'Return significa que la función devuelve una respuesta. No la muestra en la pantalla.'],
    ['Call a function', 'f()      f("Maya")', 'the name, then ( ) with the inputs', 'el nombre, luego ( ) con las entradas', 'To call a function means to make it run.', 'Llamar a una función significa hacer que corra.'],
    ['Print', 'print("Hi")\nprint(x)', 'text has quotes, a variable does not', 'el texto lleva comillas, una variable no', 'Print means show it on the screen.', 'Print significa mostrarlo en la pantalla.'],
    ['Call it and print the answer', 'print(f(5))', 'put the call inside print( )', 'pon la llamada dentro de print( )', 'The function gives back an answer, and print shows it.', 'La función devuelve una respuesta y print la muestra.'],
    ['Ask the user', 'x = input("Your name? ")', 'keep the answer in a variable', 'guarda la respuesta en una variable', 'input() asks a question and waits for the answer. The answer is text.', 'input() hace una pregunta y espera la respuesta. La respuesta es texto.'],
    ['Integer (int)', 'x = int(input("Age? "))', 'int( ) turns text into a whole number', 'int( ) convierte texto en número entero', 'An integer is a whole number, like 5.', 'Un entero es un número sin decimales, como 5.'],
    ['Float', 'x = float(input("Cm? "))', 'float( ) turns text into a decimal number', 'float( ) convierte texto en número decimal', 'A float is a number with a decimal, like 2.5.', 'Un float es un número con decimales, como 2.5.'],
    ['String', '"Maya"', 'a string goes inside quotes', 'un string va entre comillas', 'A string is text.', 'Un string es texto.'],
    ['Glue with +', '"Hi " + name', '+ between each part', '+ entre cada parte', '+ joins strings to make one longer string.', '+ une textos para hacer uno más largo.'],
    ['Plus, times, divided by', 'a + b    a * b    a / b', '+ adds, * multiplies, / divides', '+ suma, * multiplica, / divide', 'These are operators. They do math with numbers.', 'Estos son operadores. Hacen matemáticas con números.'],
    ['Greater than >', 'n > 3', 'the answer is True or False', 'la respuesta es True o False', '> asks: is the left number bigger than the right number?', '> pregunta: ¿el número de la izquierda es mayor que el de la derecha?']
  ];
  /* the rows both labs share */
  C.BASIC = [
    ['Print …', 'print( )', 'shows it on the screen', 'lo muestra en la pantalla'],
    ['the text "…"', '"Hi "', 'words go inside quotes', 'las palabras van entre comillas'],
    ['… then …', '"Hi " + name', '"then" means glue them with a plus sign + to make one longer string', '"then" significa unirlos con + para hacer un texto más largo'],
    ['Make a variable called x', 'x = ', 'the name on the left, then =', 'el nombre a la izquierda, luego ='],
    ['Use input() to ask "…"', 'x = input("Your name? ")', 'asks the player and keeps the answer in x', 'le pregunta al jugador y guarda la respuesta en x'],
    ['the variable x', 'x', 'no quotes around a variable', 'una variable no lleva comillas'],
    ['a number (float or int)', 'float(input("…"))', 'turns the answer into a number', 'convierte la respuesta en número'],
    ['put a number in a sentence', 'str(number)', 'turns a number back into text so + works', 'convierte el número en texto para usar +']
  ];
  C.DECIDE = [
    ['if … is equal to …', 'if door == "left":', 'two equal signs == compare; end with a colon :', 'dos signos == comparan; termina con :'],
    ['is NOT equal to', 'if answer != "yes":', '!= means not equal; True when they are different', '!= significa no es igual; True cuando son diferentes'],
    ['is greater than / less than', 'keys > 3      keys < 3', '> bigger · < smaller', '> mayor · < menor'],
    ['another choice (elif)', 'elif door == "right":', 'checked only if the if before was not true', 'solo se revisa si el if de antes no fue verdad'],
    ['anything else', 'else:', 'no comparison, just a colon', 'sin comparación, solo dos puntos'],
    ['this happens if… (inside)', '    print("…")', '4 spaces in: it belongs to the if above', '4 espacios: pertenece al if de arriba']
  ];
})();
