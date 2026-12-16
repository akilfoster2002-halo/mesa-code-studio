/* =====================================================================
   HTML: FIGURE IT OUT — puzzles for /htmlthink, after HTML Typing Practice.
   Make your page match the goal page. Only tags from /typehtml.
   { id, t:[en, es], say:[en, es], start, goal, hints:[[en, es, code?], …] }
     goal    an answer: the goal page is made from it, and the check compares
             what the two pages are, not how the code is typed
   The last one (own) has no goal: a page of their own with a checklist.
   Runs in the page and in Node.
   ===================================================================== */
(function(root){
  const PUZZLES = [
    { id:'word', t:['🐶 Change One Word', 'Cambia una palabra'], say:['Make your page match the goal.', 'Haz que tu página sea igual a la meta.'],
      start:'<h1>My Cat</h1>\n<p>I love my pet.</p>', goal:'<h1>My Dog</h1>\n<p>I love my pet.</p>',
      hints:[['Look at the big title. Which word is different?', 'Mira el título grande. ¿Qué palabra es diferente?'], ['Change only the word between the tags. Leave <h1> and </h1> alone.', 'Cambia solo la palabra entre las etiquetas. No toques <h1> ni </h1>.']] },
    { id:'size', t:['🔠 Too Small', 'Muy pequeño'], say:['The title is too small. Make it big.', 'El título es muy pequeño. Hazlo grande.'],
      start:'<p>Pizza Party</p>\n<p>Come at 5!</p>', goal:'<h1>Pizza Party</h1>\n<p>Come at 5!</p>',
      hints:[['Which tag makes the biggest title?', '¿Qué etiqueta hace el título más grande?'], ['Change both tags: the one that opens and the one that closes.', 'Cambia las dos etiquetas: la que abre y la que cierra.', '<h1>Hello!</h1>']] },
    { id:'bold', t:['💪 Dark Word', 'Palabra oscura'], say:['One word in the goal is darker. Make yours match.', 'Una palabra de la meta es más oscura. Haz que la tuya sea igual.'],
      start:'<h1>Pizza</h1>\n<p>The pizza is hot today.</p>', goal:'<h1>Pizza</h1>\n<p>The pizza is <b>hot</b> today.</p>',
      hints:[['Find the dark word. The tags go around that word only.', 'Busca la palabra oscura. Las etiquetas van solo alrededor de esa palabra.'], ['Here is another one. Yours has a different word.', 'Aquí hay otro ejemplo. El tuyo tiene otra palabra.', '<p>My dog is <b>big</b>.</p>']] },
    { id:'item', t:['🍿 One Is Missing', 'Falta uno'], say:['Something is missing from the list. Add it.', 'Falta algo en la lista. Agrégalo.'],
      start:'<h2>My Snacks</h2>\n<ul>\n  <li>Chips</li>\n  <li>Candy</li>\n</ul>', goal:'<h2>My Snacks</h2>\n<ul>\n  <li>Chips</li>\n  <li>Candy</li>\n  <li>Soda</li>\n</ul>',
      hints:[['Count the dots in the goal. What does it have that yours does not?', 'Cuenta los puntos de la meta. ¿Qué tiene que la tuya no?'], ['Add a new li line. It goes before </ul>.', 'Agrega una línea li nueva. Va antes de </ul>.', '<li>Candy</li>']] },
    { id:'order', t:['🥇 Dots or Numbers?', '¿Puntos o números?'], say:['The goal has numbers. Yours has dots. Change the list.', 'La meta tiene números. La tuya tiene puntos. Cambia la lista.'],
      start:'<h2>Brush Your Teeth</h2>\n<ul>\n  <li>Get the toothbrush</li>\n  <li>Add toothpaste</li>\n  <li>Brush!</li>\n</ul>', goal:'<h2>Brush Your Teeth</h2>\n<ol>\n  <li>Get the toothbrush</li>\n  <li>Add toothpaste</li>\n  <li>Brush!</li>\n</ol>',
      hints:[['You do not need to change the li lines. What is around them?', 'No tienes que cambiar las líneas li. ¿Qué hay alrededor?'], ['ul makes dots. The other list tag makes numbers. Change it at the top and at the bottom.', 'ul hace puntos. La otra etiqueta de lista hace números. Cámbiala arriba y abajo.', '<ol>  </ol>']] },
    { id:'bug', t:['🐞 Find the Mistake', 'Encuentra el error'], say:['All the words got big! One tag is wrong. Find it.', '¡Todas las palabras se hicieron grandes! Una etiqueta está mal. Encuéntrala.'],
      start:'<h1>Game Night<h1>\n<p>Bring a game.</p>\n<p>Bring a friend.</p>', goal:'<h1>Game Night</h1>\n<p>Bring a game.</p>\n<p>Bring a friend.</p>',
      hints:[['Look at line 1. There are two h1 tags. Are they both right?', 'Mira la línea 1. Hay dos etiquetas h1. ¿Están bien las dos?'], ['A closing tag needs one more thing. Look at how the p lines end.', 'Una etiqueta de cierre necesita algo más. Mira cómo terminan las líneas p.']] },
    { id:'color', t:['🎨 New Colors', 'Colores nuevos'], say:['Two colors are different. Fix them both.', 'Dos colores son diferentes. Arregla los dos.'],
      start:'<h1 style="color: red">Frog Facts</h1>\n<p style="background: yellow">Frogs can jump far.</p>', goal:'<h1 style="color: green">Frog Facts</h1>\n<p style="background: pink">Frogs can jump far.</p>',
      hints:[['What color is the goal title? What color is the box?', '¿De qué color es el título de la meta? ¿De qué color es la caja?'], ['The color name is inside the " ". Change only the color name.', 'El nombre del color está dentro de las " ". Cambia solo el nombre del color.', 'style="color: blue"']] },
    { id:'mixed', t:['🔀 Wrong Order', 'Orden equivocado'], say:['The lines are mixed up. Put them in the right order.', 'Las líneas están mezcladas. Ponlas en el orden correcto.'],
      start:'<p>The End.</p>\n<hr>\n<p>A robot found a cat.</p>\n<h1>Robot Story</h1>', goal:'<h1>Robot Story</h1>\n<p>A robot found a cat.</p>\n<hr>\n<p>The End.</p>',
      hints:[['Which line is at the top of the goal? That one goes first.', '¿Qué línea está arriba en la meta? Esa va primero.'], ['hr is the line across the page. What is above it? What is below it?', 'hr es la línea que cruza la página. ¿Qué hay arriba? ¿Qué hay abajo?']] },
    { id:'lines', t:['✍️ Write Two Lines', 'Escribe dos líneas'], say:['Two lines are missing. Write them under the title.', 'Faltan dos líneas. Escríbelas debajo del título.'],
      start:'<h1>All About Me</h1>\n', goal:'<h1>All About Me</h1>\n<p>I like music.</p>\n<p>I can <i>draw</i>.</p>',
      hints:[['Both are normal words. Which tag makes a paragraph? One word leans over.', 'Las dos son palabras normales. ¿Qué etiqueta hace un párrafo? Una palabra está inclinada.'], ['Here is another one. Yours has different words.', 'Aquí hay otro ejemplo. El tuyo tiene otras palabras.', '<p>It smells <i>good</i>.</p>']] },
    { id:'build', t:['🏗 Build It All', 'Constrúyelo todo'], say:['Now you write the whole page. Make it match the goal.', 'Ahora tú escribes toda la página. Haz que sea igual a la meta.'],
      start:'', goal:'<h2>Pets</h2>\n<ul>\n  <li>Dog</li>\n  <li>Fish</li>\n</ul>\n<p>Pets are fun.</p>',
      hints:[['Start at the top: a title, then a list with dots, then a paragraph.', 'Empieza arriba: un título, luego una lista con puntos, luego un párrafo.'], ['A list looks like this. Yours has different words.', 'Una lista se ve así. La tuya tiene otras palabras.', '<h2>My Snacks</h2>\n<ul>\n  <li>Chips</li>\n  <li>Candy</li>\n</ul>']] },
    { id:'own', own:true, t:['⭐ Your Own Page', 'Tu propia página'], say:['Make a page about something you like. You pick the words!', 'Haz una página sobre algo que te gusta. ¡Tú eliges las palabras!'],
      start:'', example:'<h1>Sharks</h1>\n<p>Sharks are <b>fast</b>.</p>\n<ul>\n  <li>Big teeth</li>\n  <li>Live in the sea</li>\n</ul>',
      hints:[['Think of a thing: a game, a food, an animal, a song. That is your title.', 'Piensa en algo: un juego, una comida, un animal, una canción. Ese es tu título.'], ['Here is a page about sharks. Make yours about something else.', 'Aquí hay una página sobre tiburones. Haz la tuya sobre otra cosa.', '<h1>Sharks</h1>\n<p>Sharks are <b>fast</b>.</p>\n<ul>\n  <li>Big teeth</li>\n  <li>Live in the sea</li>\n</ul>']] }
  ];

  /* a tag that is open and never closed, closed but never opened, or not finished: { en, es }, or null */
  function tagTrouble(code){
    const say = (en, es) => ({ en, es }), open = [];
    const bare = code.replace(/<!--[^]*?-->/g, '').replace(/<!doctype[^>]*>/gi, '');
    if(((bare.match(/"/g) || []).length) % 2) return say('A quote " is missing.', 'Falta una comilla ".');
    if(/<[^>]*(<|$)/.test(bare)) return say('A tag is missing its >', 'A una etiqueta le falta su >');
    for(const m of bare.matchAll(/<(\/?)\s*([a-z][a-z0-9]*)[^>]*>/gi)){
      const t = m[2].toLowerCase(); if(['hr', 'br', 'img', 'input', 'meta', 'link'].includes(t)) continue;
      if(!m[1]){ if(open[open.length - 1] === t && !['ul', 'ol', 'div'].includes(t)) return say(`There are two <${t}> tags. One should close: what is missing?`, `Hay dos etiquetas <${t}>. Una debe cerrar: ¿qué falta?`); open.push(t); }
      else if(open[open.length - 1] === t) open.pop();
      else return open.length ? say(`<${open[open.length - 1]}> opens, but </${t}> closes. They must match.`, `<${open[open.length - 1]}> abre, pero </${t}> cierra. Deben ser iguales.`)
        : say(`</${t}> closes, but nothing opened it.`, `</${t}> cierra, pero nada la abrió.`);
    }
    return open.length ? say(`<${open[open.length - 1]}> is open. Close it.`, `<${open[open.length - 1]}> está abierta. Ciérrala.`) : null;
  }
  const API = { PUZZLES, tagTrouble };
  if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.HTMLPUZZLES = API;
})(typeof window !== 'undefined' ? window : this);
