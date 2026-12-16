/* =====================================================================
   PASSWORD HUNT — levels for /hunt, in the spirit of OverTheWire's Bandit
   (our own levels). Each level is a computer with a password hidden in it;
   unlock PASSWORD opens the next one.
   { id, icon, en, es, idea:[en, es], cmds, files(pw, r) }
     idea   the first hint; cmds  the second hint (PW = the password they found)
     files  the home folder: text is a file, an object is a folder
   Passwords come from the user name, so every student has different ones and
   the same ones each time. classwork.js has the count.
   ===================================================================== */
(function(root){
  function random(seed){                                   // the same numbers for the same seed
    let a = 2166136261; for(const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const COLORS = ['red', 'blue', 'green', 'gold', 'pink', 'black', 'white', 'silver'], ANIMALS = ['tiger', 'shark', 'eagle', 'panda', 'wolf', 'horse', 'snake', 'rabbit', 'whale', 'lion'];
  const pick = (r, l) => l[Math.floor(r() * l.length)];
  const word = r => pick(r, COLORS) + '-' + pick(r, ANIMALS) + '-' + (100 + Math.floor(r() * 900));
  const others = (r, n, not) => { const s = new Set(); while(s.size < n){ const w = word(r); if(w !== not) s.add(w); } return [...s]; };
  const shuffle = (r, l) => { for(let i = l.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const says = pw => 'The password is ' + pw + '\n';
  const noise = r => Array.from({ length:40 }, () => r() < .6 ? String.fromCharCode(3 + Math.floor(r() * 5)) : pick(r, [...'�#%&@^~{}|xqzkw'])).join('') + '\u0003';
  const enc = s => typeof btoa === 'function' ? btoa(s) : Buffer.from(s).toString('base64');
  const SIZE = 77;

  const LEVELS = [
    { id:'readme', icon:'📄', en:'The password is in a file called readme.', es:'La contraseña está en un archivo llamado readme.',
      idea:['One command shows what is in a file.', 'Un comando muestra lo que hay en un archivo.'], cmds:['cat readme'], files:pw => ({ readme:says(pw) }) },
    { id:'spaces', icon:'␣', en:'The password is in a file with spaces in its name.', es:'La contraseña está en un archivo con espacios en su nombre.',
      idea:['The computer thinks each word is a different file. Put quotes around the whole name.', 'La computadora cree que cada palabra es otro archivo. Pon comillas al nombre completo.'], cmds:['cat "open this file"'],
      files:pw => ({ 'open this file':says(pw) }) },
    { id:'dash', icon:'➖', en:'The password is in a file that starts with a dash.', es:'La contraseña está en un archivo que empieza con un guion.',
      idea:['A dash looks like an option. ./ means "in this folder". Put it in front of the name.', 'Un guion parece una opción. ./ significa "en esta carpeta". Ponlo antes del nombre.'], cmds:['cat ./-secret'],
      files:pw => ({ '-secret':says(pw) }) },
    { id:'hidden', icon:'👻', en:'The password is in a hidden file in the closet folder.', es:'La contraseña está en un archivo escondido en la carpeta closet.',
      idea:['Hidden names start with a dot. ls needs an option to show all of them.', 'Los nombres escondidos empiezan con un punto. ls necesita una opción para mostrar todos.'], cmds:['cd closet', 'ls -a', 'cat .ghost'],
      files:pw => ({ closet:{ '.ghost':says(pw) } }) },
    { id:'type', icon:'🔣', en:'Only one file in the box folder is real text. The password is in it.', es:'Solo un archivo en la carpeta box es texto de verdad. Ahí está la contraseña.',
      idea:['The file command tells you what is in a file. * means every file. Look for "ASCII text".', 'El comando file te dice qué hay en un archivo. * significa todos. Busca "ASCII text".'], cmds:['cd box', 'file ./*', 'cat ./-file0?'],
      files:(pw, r) => { const at = 2 + Math.floor(r() * 7), box = {}; for(let i = 0; i < 10; i++) box['-file0' + i] = i === at ? says(pw) : noise(r); return { box }; } },
    { id:'size', icon:'📏', en:`Many files say they have the password. The real one is ${SIZE} bytes big.`, es:`Muchos archivos dicen tener la contraseña. El verdadero mide ${SIZE} bytes.`,
      idea:['find can look for a size. The c means bytes.', 'find puede buscar por tamaño. La c significa bytes.'], cmds:[`find . -size ${SIZE}c`, 'cat THE-FILE'],
      files:(pw, r) => { const out = {}, real = Math.floor(r() * 24), fake = others(r, 24, pw);
        for(let i = 0; i < 24; i++){ const d = 'room' + (1 + Math.floor(i / 4)); let n = SIZE; while(i !== real && n === SIZE) n = 50 + Math.floor(r() * 60);
          const t = says(i === real ? pw : fake[i]).trim(); (out[d] = out[d] || {})['note' + (i % 4 + 1) + '.txt'] = t + '.'.repeat(n - t.length - 1) + '\n'; }
        return out; } },
    { id:'grep', icon:'🔎', en:'data.txt is very long. The password is next to the word treasure.', es:'data.txt es muy largo. La contraseña está junto a la palabra treasure.',
      idea:['Do not read it all. One command finds the lines with a word.', 'No lo leas todo. Un comando encuentra las líneas con una palabra.'], cmds:['grep treasure data.txt'],
      files:(pw, r) => { const l = others(r, 220, pw).map(w => pick(r, ['river', 'window', 'pencil', 'garden', 'basket', 'rocket']) + ' ' + w); l.splice(60 + Math.floor(r() * 120), 0, 'treasure ' + pw); return { 'data.txt':l.join('\n') + '\n' }; } },
    { id:'uniq', icon:'👯', en:'Every line in data.txt is repeated, but one is there only once. That is the password.', es:'Todas las líneas de data.txt se repiten, pero una está solo una vez. Esa es la contraseña.',
      idea:['First sort the lines, so the same ones are together. Then | sends them to uniq -u, which shows lines with no copy.', 'Primero ordena las líneas, para juntar las iguales. Luego | las manda a uniq -u, que muestra las que no tienen copia.'], cmds:['sort data.txt | uniq -u'],
      files:(pw, r) => { const l = others(r, 40, pw); return { 'data.txt':shuffle(r, [pw, ...l.flatMap(w => Array(2 + Math.floor(r() * 3)).fill(w))]).join('\n') + '\n' }; } },
    { id:'base64', icon:'🧬', en:'The password in code.txt is written in base64, a way to turn text into letters and numbers.', es:'La contraseña en code.txt está escrita en base64, una forma de convertir texto en letras y números.',
      idea:['The base64 command can decode (turn it back). Read about it: man base64', 'El comando base64 puede decodificar (regresarlo). Lee: man base64'], cmds:['base64 -d code.txt'],
      files:pw => ({ 'code.txt':enc(says(pw)) + '\n' }) }
  ];
  const level = (user, i) => { const r = random('hunt:' + user + ':' + LEVELS[i].id), pw = word(r);
    const json = x => typeof x === 'string' ? { f:x } : { d:Object.entries(x).map(([k, v]) => [k, json(v)]) };
    return { pw, files:json(LEVELS[i].files(pw, r)) }; };
  const API = { LEVELS, level };
  if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.HUNT = API;
})(typeof window !== 'undefined' ? window : this);
