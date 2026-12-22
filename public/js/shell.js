/* =====================================================================
   SHELL — a small pretend Linux computer for the Terminal page (/terminal).
   Nothing here touches the real computer: the files are Maps in memory,
   saved as JSON with the student's work. Runs in the page and in Node.

   const sh = new Shell({ user, files, cwd, host })
     host.write(text, cls)      show text (cls: '', 'err', 'tip', 'dir')
     host.clear()               clear the screen
     host.nano(path)            → Promise, open the editor
     extra: { name:{ doc, run(args, io) } }   commands only this page has
     only: () => null | [command names]       while it gives a list, just those work, and * and ? are plain letters
     host.python({ path, args, stdin, write }) → Promise<exit code>
   await sh.run(line)           run what was typed; → { line, cmds:[{ name, args, code, out }] }
   sh.complete(text)            Tab: { text, options }
   sh.pack() / Shell files      the home folder as plain JSON
   ===================================================================== */
(function(root){
  const MAX = 16000;                         // the home folder, saved, in characters (the server keeps 20000)
  const now = () => Math.floor(Date.now() / 1000);
  const dir = (kids, m) => ({ d:new Map(kids || []), m:m || now() });
  const file = (text, m) => ({ f:text, m:m || now() });
  const isDir = n => !!(n && n.d);
  // who can use a file: 9 bits, like chmod. Only a file changed with chmod has its own (n.p). r = 4, w = 2, x = 1
  const modeOf = n => isDir(n) ? 0o755 : n.p == null ? 0o644 : n.p;
  const rwx = n => (isDir(n) ? 'd' : '-') + [...'rwxrwxrwx'].map((c, i) => modeOf(n) & (256 >> i) ? c : '-').join('');
  const denied = (who, p) => new ShErr(`${who}: ${p}: Permission denied`, TIP.perm);

  /* what went wrong, in the computer's own words, and a tip in easy words */
  class ShErr extends Error { constructor(msg, tip){ super(msg); this.tip = tip; } }
  const TIP = {
    none:'Type ls to see the names that are here. · Escribe ls para ver los nombres que hay aquí.',
    isDir:'That is a folder. Use cd to go in. · Eso es una carpeta. Usa cd para entrar.',
    notDir:'That is a file, not a folder. Use cat to read it. · Eso es un archivo. Usa cat para leerlo.',
    home:'You can only change things in your home folder. Type cd to go there. · Solo puedes cambiar cosas en tu carpeta personal. Escribe cd para ir.',
    help:'Type help to see the commands. · Escribe help para ver los comandos.',
    r:'To use a whole folder, add -r. · Para usar toda una carpeta, agrega -r.',
    perm:'Type ls -l to see who can read and write it. · Escribe ls -l para ver quién puede leerlo y escribirlo.',
    quote:'A quote is open but not closed. · Falta cerrar una comilla.'
  };
  const noSuch = (who, p) => new ShErr(`${who}: ${p}: No such file or directory`, TIP.none);

  /* ---------------------------------------------------------- commands: what help and man say */
  const DOCS = {
    pwd:['pwd', 'show which folder you are in', 'muestra en qué carpeta estás', 'pwd'],
    ls:['ls [-a] [-l] [folder]', 'list what is in a folder', 'lista lo que hay en una carpeta', 'ls -a'],
    cd:['cd folder', 'go into a folder (cd .. goes back)', 'entra a una carpeta (cd .. regresa)', 'cd Documents'],
    tree:['tree [folder]', 'draw the folders as a tree', 'dibuja las carpetas como un árbol', 'tree'],
    cat:['cat file', 'show what is in a file', 'muestra lo que hay en un archivo', 'cat readme.txt'],
    mkdir:['mkdir [-p] name', 'make a new folder', 'crea una carpeta nueva', 'mkdir robots'],
    touch:['touch name', 'make a new empty file', 'crea un archivo vacío', 'touch notes.txt'],
    echo:['echo words', 'print words (> puts them in a file)', 'imprime palabras (> las pone en un archivo)', 'echo "Hi" > notes.txt'],
    nano:['nano file', 'open a file to write in it', 'abre un archivo para escribir', 'nano hello.py'],
    cp:['cp [-r] old new', 'copy a file', 'copia un archivo', 'cp notes.txt copy.txt'],
    mv:['mv old new', 'move or rename a file', 'mueve o cambia el nombre', 'mv old.txt new.txt'],
    rm:['rm [-r] file', 'delete a file (there is no trash!)', 'borra un archivo (¡no hay papelera!)', 'rm old.txt'],
    rmdir:['rmdir folder', 'delete an empty folder', 'borra una carpeta vacía', 'rmdir robots'],
    chmod:['chmod +r|-r|+w|-w|644 file', 'choose who can read and write a file', 'elige quién puede leer y escribir un archivo', 'chmod 644 notes.txt'],
    python:['python file.py', 'run a Python program', 'corre un programa de Python', 'python hello.py'],
    grep:['grep [-i] [-n] [-r] word file', 'find the lines that have a word', 'busca las líneas que tienen una palabra', 'grep robot notes.txt'],
    find:['find [folder] [-name "x"] [-type f|d] [-size 20c]', 'find files by name or size', 'busca archivos por nombre o tamaño', 'find . -name "*.txt"'],
    head:['head [-n 10] file', 'show the first lines', 'muestra las primeras líneas', 'head -n 2 readme.txt'],
    tail:['tail [-n 10] file', 'show the last lines', 'muestra las últimas líneas', 'tail -n 2 readme.txt'],
    wc:['wc [-l] [-w] [-c] file', 'count lines, words and characters', 'cuenta líneas, palabras y caracteres', 'wc readme.txt'],
    sort:['sort [-r] [-n] file', 'put the lines in order', 'ordena las líneas', 'sort names.txt'],
    uniq:['uniq [-u] [-d] [-c] file', 'drop repeated lines (-u: only lines with no copy)', 'quita líneas repetidas (-u: solo las que no tienen copia)', 'sort names.txt | uniq'],
    file:['file name', 'say what kind of file it is', 'dice qué tipo de archivo es', 'file readme.txt'],
    base64:['base64 [-d] file', 'turn text into base64 (-d: decode, turn it back)', 'convierte texto a base64 (-d: decodifica, lo regresa)', 'base64 -d code.txt'],
    whoami:['whoami', 'show your user name', 'muestra tu usuario', 'whoami'],
    date:['date', 'show the date and time', 'muestra la fecha y la hora', 'date'],
    history:['history', 'list what you typed before', 'lista lo que escribiste antes', 'history'],
    clear:['clear', 'clear the screen', 'limpia la pantalla', 'clear'],
    man:['man command', 'explain one command', 'explica un comando', 'man ls'],
    help:['help', 'list the commands', 'lista los comandos', 'help']
  };
  const ALIAS = { python3:'python', cls:'clear', dir:'ls' };

  /* ---------------------------------------------------------- reading the line */
  // → [{ op }] and [{ chars:[[char, quoted]] }]; a quoted * or ? is only a character
  function tokens(line, vars){
    const out = []; let cur = null, i = 0;
    const add = (s, q) => { cur = cur || []; for(const c of s) cur.push([c, q]); };
    const end = () => { if(cur) out.push({ chars:cur }); cur = null; };
    const variable = q => {
      const m = /^\$(?:\{(\w+)\}|([A-Za-z_]\w*|\?))/.exec(line.slice(i));
      if(!m){ add('$', q); i++; return; }
      const v = vars.get(m[1] || m[2]); i += m[0].length;
      if(q) add(v == null ? '' : v, true);
      else if(v) String(v).split(/(\s+)/).forEach(w => { if(/^\s+$/.test(w)) end(); else if(w) add(w, false); });
    };
    while(i < line.length){
      const c = line[i];
      if(/\s/.test(c)){ end(); i++; }
      else if(c === '#' && !cur) break;
      else if(c === '\\'){ if(i + 1 < line.length) add(line[i + 1], true); i += 2; }
      else if(c === "'"){ const j = line.indexOf("'", i + 1); if(j < 0) throw new ShErr("bash: missing closing '", TIP.quote); cur = cur || []; add(line.slice(i + 1, j), true); i = j + 1; }
      else if(c === '"'){
        cur = cur || []; i++;
        while(i < line.length && line[i] !== '"'){
          if(line[i] === '\\' && /["\\$]/.test(line[i + 1] || '')){ add(line[i + 1], true); i += 2; }
          else if(line[i] === '$') variable(true);
          else add(line[i++], true);
        }
        if(i >= line.length) throw new ShErr('bash: missing closing "', TIP.quote);
        i++;
      }
      else if(c === '$') variable(false);
      else {
        const op = ['&&', '||', '>>', '|', ';', '>', '<', '&'].find(o => line.startsWith(o, i));
        if(op){ end(); out.push({ op }); i += op.length; }
        else { add(c, false); i++; }
      }
    }
    end();
    return out;
  }
  const text = w => w.chars.map(c => c[0]).join('');
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const globRe = pat => new RegExp('^' + [...pat].map(c => c === '*' ? '.*' : c === '?' ? '.' : escRe(c)).join('') + '$');
  const near = (a, b) => {                   // how many typing mistakes apart two words are
    const d = Array.from({ length:a.length + 1 }, (_, i) => [i]);
    for(let j = 1; j <= b.length; j++) d[0][j] = j;
    for(let i = 1; i <= a.length; i++) for(let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1),
        i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1] ? d[i-2][j-2] + 1 : 99);
    return d[a.length][b.length];
  };

  /* ---------------------------------------------------------- files as JSON: a file is its text, a folder an object */
  const toJSON = n => isDir(n) ? { m:n.m, d:[...n.d].map(([k, v]) => [k, toJSON(v)]) } : { m:n.m, f:n.f, ...(n.p == null ? {} : { p:n.p }) };
  function fromJSON(o){
    if(o && Array.isArray(o.d)) return dir(o.d.filter(x => Array.isArray(x) && typeof x[0] === 'string' && x[0] && !x[0].includes('/')).map(([k, v]) => [k, fromJSON(v)]), o.m);
    const n = file(String((o && o.f) || ''), o && o.m); if(o && Number.isInteger(o.p)) n.p = o.p & 0o777; return n;
  }
  const START = () => dir([
    ['Documents', dir([
      ['homework.txt', file('Math: page 12\nScience: draw a plant cell\nCoding: learn the terminal!\n')],
      ['story.txt', file('A robot woke up in a dark room.\nIt saw one green light.\nIt typed: help\n')] ])],
    ['Games', dir([ ['scores.txt', file('Maya 90\nLeo 75\nAna 88\nSam 60\n')] ])],
    ['Pictures', dir()],
    ['readme.txt', file('Welcome to your computer!\nThere are no buttons here. You type commands.\nType help to see them.\n')]
  ]);

  class Shell {
    constructor(o = {}){
      this.user = (o.user || 'student').replace(/[^a-z0-9_-]/gi, '') || 'student';
      this.home = '/home/' + this.user;
      this.only = o.only || (() => null); this.extra = o.extra || {}; this.docs = { ...DOCS, ...Object.fromEntries(Object.entries(this.extra).map(([k, x]) => [k, x.doc])) };
      this.host = o.host || { write(){}, clear(){} };
      this.history = [];
      this.vars = new Map([['HOME', this.home], ['USER', this.user], ['?', '0']]);
      this.load(o.files, o.cwd);
    }
    load(files, cwd){
      const h = files ? fromJSON(files) : START();
      this.homeNode = isDir(h) ? h : START();
      this.root = dir([ ['bin', dir(Object.keys(this.docs).map(k => [k, file('')]))], ['home', dir([[this.user, this.homeNode]])], ['tmp', dir()] ]);
      this.cwd = this.home; this.old = this.home;
      if(cwd && isDir(this.node(cwd))) this.cwd = cwd;
    }
    pack(){ return toJSON(this.homeNode); }
    size(){ return JSON.stringify(this.pack()).length; }

    /* ------------------------------------------------ paths */
    abs(p){
      if(p === '~' || p.startsWith('~/')) p = this.home + p.slice(1);
      const out = []; for(const s of (p.startsWith('/') ? p : this.cwd + '/' + p).split('/')) if(s === '..') out.pop(); else if(s && s !== '.') out.push(s);
      return '/' + out.join('/');
    }
    node(p){ let n = this.root; for(const s of this.abs(p).split('/').filter(Boolean)){ if(!isDir(n) || !n.d.has(s)) return null; n = n.d.get(s); } return n; }
    short(p){ return p === this.home ? '~' : p.startsWith(this.home + '/') ? '~' + p.slice(this.home.length) : p; }
    get prompt(){ return [this.user + '@mesa', ':', this.short(this.cwd), '$ ']; }
    // the folder a new name goes in, if this student may write there
    parent(who, p){
      const a = this.abs(p), cut = a.lastIndexOf('/'), up = a.slice(0, cut) || '/', name = a.slice(cut + 1), n = this.node(up);
      if(!n) throw noSuch(who, p);
      if(!isDir(n)) throw new ShErr(`${who}: ${p}: Not a directory`, TIP.notDir);
      if(!a.startsWith(this.home + '/')) throw new ShErr(`${who}: ${p}: Permission denied`, TIP.home);
      return { n, name, a };
    }
    read(who, p){ const n = this.node(p); if(!n) throw noSuch(who, p); if(isDir(n)) throw new ShErr(`${who}: ${p}: Is a directory`, TIP.isDir); if(!(modeOf(n) & 0o400)) throw denied(who, p); return n.f; }
    write(who, p, body, more){               // who '' = the page putting a file back: always allowed, and it starts with the usual permissions
      const old = this.node(p); if(isDir(old)) throw new ShErr(`${who}: ${p}: Is a directory`, TIP.isDir);
      const { n, name } = this.parent(who, p);
      if(/\/$/.test(p)) throw new ShErr(`${who}: ${p}: Is a directory`, TIP.isDir);
      if(old && who && !(modeOf(old) & 0o200)) throw denied(who, p);
      const next = file((more && old ? old.f : '') + body); if(old && who && old.p != null) next.p = old.p; n.d.set(name, next); n.m = now();
    }
    // the editor and Python save through here: nothing changes if it does not fit
    save(p, body){ return this.guard(() => this.write('nano', p, body)); }
    guard(fn){
      const before = this.pack(), cwd = this.cwd, after = r => { if(this.size() > MAX){ this.restore(before, cwd); throw new ShErr('No space left on device', 'Your computer is full. Delete some files with rm. · Tu computadora está llena. Borra archivos con rm.'); } this.settle(); return r; };
      const r = fn(); return r && r.then ? r.then(after) : after(r);
    }
    restore(files, cwd){ this.homeNode = fromJSON(files); this.root.d.get('home').d.set(this.user, this.homeNode); this.cwd = cwd; this.settle(); }
    settle(){ while(!isDir(this.node(this.cwd))) this.cwd = this.abs(this.cwd + '/..'); }   // the folder you were in is gone
    // make sure something a mission needs is there
    need(p, body){
      const parts = this.abs(p).slice(this.home.length + 1).split('/'); let n = this.homeNode;
      parts.forEach((s, i) => { const last = i === parts.length - 1;
        if(!n.d.has(s) || (!last && !isDir(n.d.get(s)))) n.d.set(s, last && body != null ? file(body) : dir()); n = n.d.get(s); });
    }
    // what Python gets, and what it leaves
    flat(){ const out = {}, go = (n, p) => n.d.forEach((v, k) => isDir(v) ? (out[p + k + '/'] = null, go(v, p + k + '/')) : modeOf(v) & 0o400 && (out[p + k] = v.f)); go(this.homeNode, ''); return out; }
    sync(files){
      this.guard(() => { const was = this.flat();
        for(const k of Object.keys(was)) if(!(k in files)){ const { n, name } = this.parent('python', '~/' + k.replace(/\/$/, '')); n.d.delete(name); }
        for(const k of Object.keys(files).sort()) if(files[k] !== was[k]) this.need('~/' + k.replace(/\/$/, ''), files[k] == null ? null : ''), files[k] != null && this.write('python', '~/' + k, files[k]); });
    }

    /* ------------------------------------------------ words: ~ and * */
    expand(w){
      let cs = w.chars; const t = text(w);
      if(cs.length && cs[0][0] === '~' && !cs[0][1] && (cs.length === 1 || cs[1][0] === '/')) cs = [...this.home].map(c => [c, true]).concat(cs.slice(1));
      if(this.only() || !cs.some(([c, q]) => !q && (c === '*' || c === '?'))) return [cs.map(c => c[0]).join('')];
      const segs = [[]]; cs.forEach(c => c[0] === '/' ? segs.push([]) : segs[segs.length - 1].push(c));
      let found = [segs[0].length ? '' : '/']; if(!segs[0].length) segs.shift();
      segs.forEach((s, i) => {
        const wild = s.some(([c, q]) => !q && (c === '*' || c === '?')), lit = s.map(c => c[0]).join('');
        const re = wild && new RegExp('^' + s.map(([c, q]) => !q && c === '*' ? '.*' : !q && c === '?' ? '.' : escRe(c)).join('') + '$');
        const tail = i < segs.length - 1 ? '/' : '';
        found = found.flatMap(b => { const n = this.node(b || '.'); if(!isDir(n)) return [];
          if(!wild) return !lit ? [b] : /^\.\.?$/.test(lit) || n.d.has(lit) ? [b + lit + tail] : [];
          return [...n.d.keys()].filter(k => re.test(k) && (lit[0] === '.' || k[0] !== '.') && (!tail || isDir(n.d.get(k)))).sort().map(k => b + k + tail); });
      });
      return found.length ? found : [t];
    }

    /* ------------------------------------------------ running */
    async run(line){
      const rec = { line, cmds:[] };
      if(!line.trim()) return rec;
      this.history.push(line); if(this.history.length > 200) this.history.shift();
      this.stopped = false;
      try {
        const steps = [{ pipe:[{ words:[], to:null, from:null }], join:';' }];
        const bad = op => new ShErr(`bash: syntax error near unexpected token '${op}'`, TIP.help);
        const toks = tokens(line, { get:k => '\u0001' + k + '\u0002' });
        for(let i = 0; i < toks.length; i++){
          const t = toks[i], step = steps[steps.length - 1], cmd = step.pipe[step.pipe.length - 1];
          if(!t.op) cmd.words.push(t);
          else if(t.op === '>' || t.op === '>>' || t.op === '<'){ const f = toks[++i]; if(!f || f.op) throw bad(f ? f.op : 'newline'); if(t.op === '<') cmd.from = f; else cmd.to = { f, more:t.op === '>>' }; }
          else if(t.op === '&') throw bad('&');
          else {
            if(!cmd.words.length && !cmd.to) throw bad(t.op);
            if(t.op === '|') step.pipe.push({ words:[], to:null, from:null });
            else steps.push({ pipe:[{ words:[], to:null, from:null }], join:t.op });
          }
        }
        const last = steps[steps.length - 1], lastCmd = last.pipe[last.pipe.length - 1];
        if(!lastCmd.words.length && !lastCmd.to){ if(last.join === ';' && last.pipe.length === 1){ if(steps.length === 1) return rec; steps.pop(); } else throw bad('newline'); }
        let code = 0;
        for(const s of steps){
          if(this.stopped) break;
          if((s.join === '&&' && code) || (s.join === '||' && !code)) continue;
          code = await this.pipe(s.pipe, rec);
          this.vars.set('?', String(code));
        }
      } catch(e){ this.fail(e); this.vars.set('?', '2'); rec.cmds.push({ name:'', args:[], code:2, out:'' }); }
      return rec;
    }
    fail(e){
      if(!(e instanceof ShErr)) console.error(e);
      this.host.write(e.message + '\n', 'err'); if(e.tip) this.host.write('💡 ' + e.tip + '\n', 'tip');
    }
    // the words of a command, with $names filled in now (so name=Ana; echo $name works)
    words(ws){
      const get = k => this.vars.has(k) ? this.vars.get(k) : '';
      return ws.flatMap(w => {
        const out = [[]]; let any = false, dropped = false;
        for(let i = 0; i < w.chars.length; i++){
          const [c, q] = w.chars[i];
          if(c !== '\u0001'){ out[out.length - 1].push([c, q]); any = true; continue; }
          let k = ''; while(w.chars[++i][0] !== '\u0002') k += w.chars[i][0];
          const v = get(k);
          if(q){ any = true; for(const x of v) out[out.length - 1].push([x, true]); }
          else { if(!v) dropped = true; v.split(/\s+/).forEach((p, j) => { if(j) out.push([]); for(const x of p) out[out.length - 1].push([x, false]); }); }
        }
        if(dropped && !any) return [];
        return out.filter((x, i) => x.length || (out.length === 1 && i === 0)).flatMap(chars => this.expand({ chars }));
      });
    }
    async pipe(cmds, rec){
      let stdin = null, code = 0;
      for(let i = 0; i < cmds.length; i++){
        const c = cmds[i], tty = i === cmds.length - 1 && !c.to; let out = '';
        const r = { name:'', args:[], code:0, out:'' }; rec.cmds.push(r);
        const write = (t, cls) => { if(out.length < 200000) out += t; if(tty) this.host.write(t, cls || ''); };
        try {
          const to = c.to && { p:this.words([c.to.f])[0] || '', more:c.to.more };
          if(to) this.guard(() => this.write('bash', to.p, '', to.more));       // the file is there even if the command fails
          if(c.from) stdin = this.read('bash', this.words([c.from])[0] || '');
          const [name, ...args] = this.words(c.words); r.name = ALIAS[name] || name || ''; r.args = args;
          if(name != null) r.code = await this.command(name, args, { stdin, tty, write }) || 0;
          if(to) this.guard(() => this.write('bash', to.p, out, true));
        } catch(e){ r.code = e.code || 1; this.fail(e); }
        r.out = out; stdin = out; code = r.code;
      }
      return code;
    }
    command(name, args, io){
      const set = /^([A-Za-z_]\w*)=(.*)$/s.exec(name);
      if(set && !args.length){ this.vars.set(set[1], set[2]); return 0; }
      const id = ALIAS[name] || name, only = this.only();
      if(only && !only.includes(id) && Object.prototype.hasOwnProperty.call(this.docs, id)) throw new ShErr(`${name}: not in this part`, 'Use the command list. · Usa la lista de comandos.');
      if(Object.prototype.hasOwnProperty.call(this.extra, id)) return this.extra[id].run(args, io);
      if(Object.prototype.hasOwnProperty.call(CMDS, id)) return this.guard(() => CMDS[id].call(this, args, io));
      if(name.startsWith('./') || name.includes('/')){
        if(/\.py$/.test(name) && this.node(name)) throw Object.assign(new ShErr(`bash: ${name}: Permission denied`, `Type python ${name.replace(/^\.\//, '')} · Escribe python ${name.replace(/^\.\//, '')}`), { code:126 });
        throw Object.assign(noSuch('bash', name), { code:127 });
      }
      const low = name.toLowerCase(), known = Object.keys(this.docs);
      const like = low === 'cd..' ? 'cd ..' : /\.py$/.test(low) && this.node(name) ? 'python ' + name : known.includes(low) ? low
        : known.map(k => [near(low, k), k]).filter(([d, k]) => d === 1 && k.length > 1).map(x => x[1])[0];
      throw Object.assign(new ShErr(`bash: ${name}: command not found`, like ? `Did you mean: ${like} · ¿Quisiste decir: ${like}` : TIP.help), { code:127 });
    }

    /* ------------------------------------------------ Tab */
    complete(line){
      const m = /(?:[^\s\\|;&<>]|\\.)*$/.exec(line), word = m[0], before = line.slice(0, m.index), first = !before.trim() || /[|;&]\s*$/.test(before);
      const raw = word.replace(/\\(.)/g, '$1'), cut = raw.lastIndexOf('/') + 1, base = raw.slice(0, cut), part = raw.slice(cut);
      let opts;
      if(first && !cut) opts = Object.keys(this.docs).filter(k => k.startsWith(part)).map(k => [k, ' ']);
      else {
        const n = this.node(base || '.'); if(!isDir(n)) return { text:line, options:[] };
        const only = /(^|[|;&]\s*)(cd|rmdir)\s+$/.test(before);
        opts = [...n.d].filter(([k, v]) => k.startsWith(part) && (part[0] === '.' || k[0] !== '.') && (!only || isDir(v))).map(([k, v]) => [k, isDir(v) ? '/' : ' ']).sort();
      }
      if(!opts.length) return { text:line, options:[] };
      let same = opts[0][0]; for(const [k] of opts) while(!k.startsWith(same)) same = same.slice(0, -1);
      const esc = s => s.replace(/([\s\\'"$*?|;&<>#])/g, '\\$1');
      return { text:before + esc(base + same) + (opts.length === 1 ? opts[0][1] : ''), options:opts.length > 1 ? opts.map(([k, e]) => k + (e === '/' ? '/' : '')) : [] };
    }
  }

  /* ---------------------------------------------------------- the commands (this = the shell) */
  // -la → { l, a }; letters in `take` are followed by a value (-n 5, -n5)
  function flags(who, args, ok, take = ''){
    const f = {}, rest = [];
    for(let i = 0; i < args.length; i++){
      const a = args[i];
      if(a === '--'){ rest.push(...args.slice(i + 1)); break; }
      if(take.includes('n') && /^-\d+$/.test(a)){ f.n = a.slice(1); continue; }
      if(!/^-[A-Za-z0-9]/.test(a)){ rest.push(a); continue; }
      for(let j = 1; j < a.length; j++){
        const c = a[j];
        if(take.includes(c)){ f[c] = a.slice(j + 1) || args[++i]; if(f[c] == null) throw new ShErr(`${who}: option requires an argument -- '${c}'`, `man ${who}`); break; }
        if(!ok.includes(c)) throw new ShErr(`${who}: invalid option -- '${c}'`, args[i].length > 2 ? `Is it a file name? Put ./ in front: ./${a} · ¿Es un archivo? Pon ./ antes: ./${a}` : `Type man ${who} · Escribe man ${who}`);
        f[c] = true;
      }
    }
    return { f, rest };
  }
  const needs = (who, n, rest) => { if(rest.length < n) throw new ShErr(rest.length ? `${who}: missing destination after '${rest[0]}'` : `${who}: missing operand`, `Example: ${DOCS[who][3]} · Ejemplo: ${DOCS[who][3]}`); };
  const each = (sh, list, fn) => { let code = 0; for(const x of list) try { fn(x); } catch(e){ if(!(e instanceof ShErr)) throw e; sh.fail(e); code = 1; } return code; };
  const linesOf = t => { const l = t.split('\n'); if(l[l.length - 1] === '') l.pop(); return l; };
  const inputs = (sh, who, names, io) => {
    if(names.length) return names.map(p => [p, sh.read(who, p)]);
    if(io.stdin == null) throw new ShErr(`${who}: which file?`, `Example: ${DOCS[who][3]} · Ejemplo: ${DOCS[who][3]}`);
    return [['', io.stdin]];
  };
  const byName = (a, b) => a.replace(/^\./, '').localeCompare(b.replace(/^\./, ''), 'en') || (a < b ? -1 : 1);
  const when = m => { const d = new Date(m * 1000); return d.toLocaleString('en-US', { month:'short' }) + ' ' + String(d.getDate()).padStart(2) + ' ' + d.toTimeString().slice(0, 5); };
  // a copy goes in the folder, if the new name is a folder that is there
  const target = (sh, from, to) => isDir(sh.node(to)) ? to.replace(/\/*$/, '/') + sh.abs(from).split('/').pop() : to;
  function slice(who, last){ return function(args, io){
    const { f, rest } = flags(who, args, '', 'n'), n = f.n == null ? 10 : Number(f.n);
    if(!Number.isInteger(n) || n < 0) throw new ShErr(`${who}: invalid number of lines: '${f.n}'`, `Example: ${DOCS[who][3]}`);
    inputs(this, who, rest, io).forEach(([p, t], i, all) => { const l = linesOf(t);
      if(all.length > 1) io.write((i ? '\n' : '') + `==> ${p} <==\n`);
      io.write((last ? l.slice(Math.max(0, l.length - n)) : l.slice(0, n)).map(x => x + '\n').join('')); });
  }; }

  const CMDS = {
    pwd(args, io){ io.write(this.cwd + '\n'); },
    whoami(args, io){ io.write(this.user + '\n'); },
    date(args, io){ io.write(new Date().toString().replace(/ GMT.*/, '') + '\n'); },
    clear(args, io){ if(io.tty) this.host.clear(); },
    history(args, io){ io.write(this.history.map((x, i) => String(i + 1).padStart(5) + '  ' + x + '\n').join('')); },
    echo(args, io){ const n = args[0] === '-n'; io.write((n ? args.slice(1) : args).join(' ') + (n ? '' : '\n')); },
    cd(args, io){
      if(args.length > 1) throw new ShErr('bash: cd: too many arguments', 'If the name has a space, use quotes. · Si el nombre tiene un espacio, usa comillas.');
      const back = args[0] === '-', to = back ? this.old : this.abs(args[0] || '~'), n = this.node(to);
      if(!n) throw noSuch('bash: cd', args[0]);
      if(!isDir(n)) throw new ShErr(`bash: cd: ${args[0]}: Not a directory`, TIP.notDir);
      this.old = this.cwd; this.cwd = to; if(back) io.write(this.short(to) + '\n');
    },
    ls(args, io){
      const { f, rest } = flags('ls', args, 'alhA1'), names = rest.length ? rest : ['.'], dirs = [], files = [];
      const code = each(this, names, p => { const n = this.node(p); if(!n) throw new ShErr(`ls: cannot access '${p}': No such file or directory`, TIP.none); (isDir(n) ? dirs : files).push([p, n]); });
      const show = list => {
        if(f.l) list.forEach(([k, n]) => { io.write(`${rwx(n)} ${this.user} ${String(isDir(n) ? 4096 : n.f.length).padStart(5)} ${when(n.m)} `); io.write(k, isDir(n) ? 'dir' : ''); io.write('\n'); });
        else if(io.tty && !f['1']) list.forEach(([k, n], i) => { io.write(k, isDir(n) ? 'dir' : ''); io.write(i < list.length - 1 ? '   ' : '\n'); });
        else list.forEach(([k]) => io.write(k + '\n'));
      };
      show(files);
      dirs.forEach(([p, n], i) => {
        if(names.length > 1) io.write((i || files.length ? '\n' : '') + p + ':\n');
        show([...(f.a ? [['.', n], ['..', this.node(p.replace(/\/*$/, '/..')) || n]] : []), ...[...n.d].filter(([k]) => f.a || f.A || k[0] !== '.').sort((a, b) => byName(a[0], b[0]))]);
      });
      return code;
    },
    tree(args, io){
      const { f, rest } = flags('tree', args, 'a'), p = rest[0] || '.', top = this.node(p); let d = 0, n = 0;
      if(!top) throw noSuch('tree', p);
      io.write(p + '\n', 'dir');
      const go = (x, pre) => { const l = [...x.d].filter(([k]) => f.a || k[0] !== '.').sort((a, b) => byName(a[0], b[0]));
        l.forEach(([k, v], i) => { const end = i === l.length - 1; io.write(pre + (end ? '└── ' : '├── ')); io.write(k, isDir(v) ? 'dir' : ''); io.write('\n');
          if(isDir(v)){ d++; go(v, pre + (end ? '    ' : '│   ')); } else n++; }); };
      if(isDir(top)) go(top, '');
      io.write(`\n${d} folders, ${n} files\n`);
    },
    cat(args, io){
      const { f, rest } = flags('cat', args, 'n'); if(!rest.length) return void inputs(this, 'cat', [], io).forEach(([, t]) => io.write(t)); let n = 0;
      return each(this, rest, p => { let t = this.read('cat', p); if(f.n) t = linesOf(t).map(x => String(++n).padStart(6) + '  ' + x + '\n').join(''); io.write(t + (io.tty && t && !t.endsWith('\n') ? '\n' : '')); });
    },
    mkdir(args){
      const { f, rest } = flags('mkdir', args, 'p'); needs('mkdir', 1, rest);
      return each(this, rest, p => {
        if(f.p){ this.parentsOf(p); return; }
        if(this.node(p)) throw new ShErr(`mkdir: cannot create directory '${p}': File exists`, 'That name is already used. Pick a new one. · Ese nombre ya existe. Elige otro.');
        const { n, name } = this.parent('mkdir', p.replace(/(.)\/+$/, '$1')); n.d.set(name, dir()); n.m = now();
      });
    },
    touch(args){
      needs('touch', 1, args);
      return each(this, args, p => { const n = this.node(p); if(n){ this.parent('touch', p); n.m = now(); } else this.write('touch', p, ''); });
    },
    rmdir(args){
      needs('rmdir', 1, args);
      return each(this, args, p => { const x = this.node(p); if(!x) throw noSuch('rmdir', p); if(!isDir(x)) throw new ShErr(`rmdir: ${p}: Not a directory`, 'To delete a file, use rm. · Para borrar un archivo, usa rm.');
        if(x.d.size) throw new ShErr(`rmdir: ${p}: Directory not empty`, 'To delete a folder and everything in it: rm -r · Para borrar una carpeta con todo: rm -r');
        const { n, name } = this.parent('rmdir', p); n.d.delete(name); });
    },
    rm(args){
      const { f, rest } = flags('rm', args, 'rRf'); if(!f.f) needs('rm', 1, rest);
      return each(this, rest, p => { const x = this.node(p); if(!x){ if(f.f) return; throw noSuch('rm', p); }
        if(/(^|\/)\.\.?\/*$/.test(p)) throw new ShErr(`rm: refusing to remove '.' or '..'`, 'Go out of the folder first with cd .. · Primero sal de la carpeta con cd ..');
        const { n, name } = this.parent('rm', p);
        if(isDir(x) && !f.r && !f.R) throw new ShErr(`rm: cannot remove '${p}': Is a directory`, TIP.r);
        n.d.delete(name); n.m = now(); });
    },
    cp(args){
      const { f, rest } = flags('cp', args, 'rRa'); needs('cp', 2, rest); const to = rest.pop();
      if(rest.length > 1 && !isDir(this.node(to))) throw new ShErr(`cp: target '${to}' is not a directory`, TIP.none);
      return each(this, rest, p => { const x = this.node(p); if(!x) throw noSuch('cp', p);
        if(isDir(x) && !f.r && !f.R && !f.a) throw new ShErr(`cp: -r not specified; omitting directory '${p}'`, TIP.r);
        if(!isDir(x)) this.read('cp', p);
        this.place('cp', p, target(this, p, to), fromJSON(toJSON(x))); });
    },
    mv(args){
      const { rest } = flags('mv', args, 'f'); needs('mv', 2, rest); const to = rest.pop();
      if(rest.length > 1 && !isDir(this.node(to))) throw new ShErr(`mv: target '${to}' is not a directory`, TIP.none);
      return each(this, rest, p => { const x = this.node(p); if(!x) throw noSuch('mv', p);
        const from = this.parent('mv', p); this.place('mv', p, target(this, p, to), x); from.n.d.delete(from.name); });
    },
    chmod(args){
      const [how, ...rest] = args, usual = `Example: ${DOCS.chmod[3]} · Ejemplo: ${DOCS.chmod[3]}`; if(how == null || !rest.length) throw new ShErr(how == null ? 'chmod: missing operand' : `chmod: missing operand after '${how}'`, usual);
      const m = /^([ugoa]*)([+=-])([rwx]*)$/.exec(how); if(!m && !/^[0-7]{1,4}$/.test(how)) throw new ShErr(`chmod: invalid mode: '${how}'`, usual);
      return each(this, rest, p => {
        const n = this.node(p); if(!n) throw new ShErr(`chmod: cannot access '${p}': No such file or directory`, TIP.none); this.parent('chmod', p);
        if(isDir(n)) throw new ShErr(`chmod: ${p}: is a folder`, 'Here chmod is only for files. · Aquí chmod es solo para archivos.');
        if(!m){ n.p = parseInt(how, 8) & 0o777; return; }
        const who = !m[1] || m[1].includes('a') ? 'ugo' : m[1]; let bits = 0, all = 0;
        for(const w of who){ const k = { u:6, g:3, o:0 }[w]; all |= 7 << k; for(const c of m[3]) bits |= { r:4, w:2, x:1 }[c] << k; }
        if(!m[1]) bits &= ~0o022;                                    // with no name, w is only for you (the umask)
        n.p = m[2] === '+' ? modeOf(n) | bits : m[2] === '-' ? modeOf(n) & ~bits : (modeOf(n) & ~all) | bits;
      });
    },
    head:slice('head'), tail:slice('tail', true),
    wc(args, io){
      const { f, rest } = flags('wc', args, 'lwc'), all = !f.l && !f.w && !f.c, sum = [0, 0, 0];
      const row = (c, p) => io.write(c.filter((_, i) => all || f['lwc'[i]]).map(x => String(x).padStart(all ? 4 : 1)).join(' ') + (p ? ' ' + p : '') + '\n');
      const ls = inputs(this, 'wc', rest, io); ls.forEach(([p, t]) => { const c = [(t.match(/\n/g) || []).length, (t.match(/\S+/g) || []).length, t.length]; c.forEach((x, i) => sum[i] += x); row(c, p); });
      if(ls.length > 1) row(sum, 'total');
    },
    sort(args, io){
      const { f, rest } = flags('sort', args, 'rnu'); let l = inputs(this, 'sort', rest, io).flatMap(([, t]) => linesOf(t));
      l.sort(f.n ? (a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0) : (a, b) => a.localeCompare(b, 'en')); if(f.r) l.reverse(); if(f.u) l = [...new Set(l)];
      io.write(l.map(x => x + '\n').join(''));
    },
    uniq(args, io){
      const { f, rest } = flags('uniq', args, 'cud'), out = [];
      inputs(this, 'uniq', rest, io).flatMap(([, t]) => linesOf(t)).forEach(x => { const e = out[out.length - 1]; if(e && e[0] === x) e[1]++; else out.push([x, 1]); });
      io.write(out.filter(([, n]) => (!f.u || n === 1) && (!f.d || n > 1)).map(([x, n]) => (f.c ? String(n).padStart(7) + ' ' : '') + x + '\n').join(''));
    },
    file(args, io){
      const { rest } = flags('file', args, ''); needs('file', 1, rest); const w = Math.max(...rest.map(p => p.length)) + 2;
      return each(this, rest, p => { const n = this.node(p); if(!n) throw noSuch('file', p);
        io.write((p + ':').padEnd(w) + (isDir(n) ? 'directory' : !(modeOf(n) & 0o400) ? 'regular file, no read permission' : !n.f ? 'empty' : /[\u0000-\u0008\ufffd]/.test(n.f) ? 'data' : /\.py$/.test(p) ? 'Python script, ASCII text' : /[^\u0000-\u007f]/.test(n.f) ? 'UTF-8 text' : 'ASCII text') + '\n'); });
    },
    base64(args, io){
      const { f, rest } = flags('base64', args, 'dD'), t = inputs(this, 'base64', rest, io).map(x => x[1]).join('');
      if(!f.d && !f.D) return io.write(btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/(.{76})(?=.)/g, '$1\n') + '\n');
      let b; try { b = atob(t.replace(/\s/g, '')); } catch(e){ throw new ShErr('base64: invalid input', 'This text is not base64. · Este texto no es base64.'); }
      io.write(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))));
    },
    grep(args, io){
      const { f, rest } = flags('grep', args, 'inrRvcl'), pat = rest.shift(); if(pat == null) needs('grep', 1, []);
      let re; try { re = new RegExp(pat, f.i ? 'i' : ''); } catch(e){ re = new RegExp(escRe(pat), f.i ? 'i' : ''); }
      const deep = f.r || f.R, list = []; let hit = false, code = 0;
      if(!rest.length && !deep) list.push(...inputs(this, 'grep', [], io));
      const add = (p, n) => isDir(n) ? [...n.d].sort((a, b) => byName(a[0], b[0])).forEach(([k, v]) => add(p.replace(/\/*$/, '/') + k, v)) : modeOf(n) & 0o400 ? list.push([p, n.f]) : this.fail(denied('grep', p));
      code = each(this, rest.length || !deep ? rest : ['.'], p => { const n = this.node(p); if(!n) throw noSuch('grep', p); if(isDir(n) && !deep) throw new ShErr(`grep: ${p}: Is a directory`, TIP.r); if(!isDir(n)) this.read('grep', p); add(p, n); });
      const tag = deep || rest.length > 1;
      for(const [p, t] of list){ let n = 0;
        linesOf(t).forEach((x, i) => { if(re.test(x) === !!f.v) return; n++; if(!f.c && !f.l){ if(tag) io.write(p + ':', 'dir'); io.write((f.n ? (i + 1) + ':' : '') + x + '\n'); } });
        if(n) hit = true; if(f.l && n) io.write(p + '\n'); if(f.c) io.write((tag ? p + ':' : '') + n + '\n'); }
      return code ? 2 : hit ? 0 : 1;
    },
    find(args, io){
      const at = []; let i = 0, re = null, type = null, size = null; while(i < args.length && !args[i].startsWith('-')) at.push(args[i++]);
      for(; i < args.length; i += 2){ const v = args[i + 1];
        if(v != null && /^-i?name$/.test(args[i])) re = new RegExp(globRe(v).source, args[i] === '-iname' ? 'i' : ''); else if(args[i] === '-type' && /^[fd]$/.test(v || '')) type = v; else if(args[i] === '-size' && /^[+-]?\d+c$/.test(v || '')) size = v;
        else throw new ShErr(`find: cannot use '${args.slice(i).join(' ')}'`, `Example: ${DOCS.find[3]} · Ejemplo: ${DOCS.find[3]}`); }
      const fits = n => { const k = isDir(n) ? 4096 : n.f.length, s = Math.abs(parseInt(size, 10)); return size[0] === '+' ? k > s : size[0] === '-' ? k < s : k === s; };
      const go = (p, n, name) => { if((!re || re.test(name)) && (!type || (type === 'd') === isDir(n)) && (!size || fits(n))) io.write(p + '\n'); if(isDir(n)) [...n.d].sort((a, b) => byName(a[0], b[0])).forEach(([k, v]) => go(p.replace(/\/*$/, '/') + k, v, k)); };
      return each(this, at.length ? at : ['.'], p => { const n = this.node(p); if(!n) throw noSuch('find', p); go(p, n, p.split('/').pop()); });
    },
    help(args, io){
      if(args[0]) return CMDS.man.call(this, args, io);
      for(const [k, d] of Object.entries(this.docs)){ io.write(k.padEnd(9), 'dir'); io.write(d[1] + '\n'); io.write(' '.repeat(9) + d[2] + '\n', 'tip'); }
    },
    man(args, io){
      if(!args[0]) throw new ShErr('What manual page do you want?', 'Example: man ls · Ejemplo: man ls');
      const k = ALIAS[args[0]] || args[0], d = Object.prototype.hasOwnProperty.call(this.docs, k) && this.docs[k]; if(!d) throw new ShErr(`No manual entry for ${args[0]}`, TIP.help);
      io.write(k + '\n', 'dir'); io.write(`  ${d[1]}\n`); io.write(`  ${d[2]}\n`, 'tip'); io.write(`  use:     ${d[0]}\n  example: ${d[3]}\n`);
    },
    async nano(args, io){
      if(!args[0]) throw new ShErr('nano: give the file a name', 'Example: nano hello.py · Ejemplo: nano hello.py');
      const n = this.node(args[0]); if(isDir(n)) throw new ShErr(`nano: ${args[0]}: Is a directory`, TIP.isDir);
      this.parent('nano', args[0]); if(n) this.read('nano', args[0]);
      if(!io.tty || !this.host.nano) throw new ShErr('nano: needs the screen');
      await this.host.nano(this.abs(args[0]));
    },
    async python(args, io){
      if(/^(-V|--version)$/.test(args[0])){ io.write('Python 3.12.7\n'); return; }
      if(!args[0] || args[0][0] === '-') throw new ShErr('python: which file?', 'Example: python hello.py · Ejemplo: python hello.py');
      const n = this.node(args[0]);
      if(!n) throw new ShErr(`python: can't open file '${args[0]}': [Errno 2] No such file or directory`, TIP.none);
      if(isDir(n)) throw new ShErr(`python: ${args[0]}: Is a directory`, TIP.isDir);
      if(!this.abs(args[0]).startsWith(this.home + '/')) throw new ShErr(`python: ${args[0]}: Permission denied`, TIP.home);
      this.read('python', args[0]);
      if(!this.host.python) throw new ShErr('python: not here');
      return this.host.python({ path:args[0], args, stdin:io.stdin, write:io.write });
    },
    sudo(){ throw new ShErr(`${this.user} is not in the sudoers file. This incident will be reported.`, 'sudo is only for the boss of the computer. · sudo es solo para el jefe de la computadora.'); }
  };
  Shell.prototype.parentsOf = function(p){         // mkdir -p
    const a = this.abs(p).split('/').filter(Boolean); let at = '';
    for(const s of a){ at += '/' + s; const n = this.node(at); if(n && !isDir(n)) throw new ShErr(`mkdir: ${at}: Not a directory`, TIP.notDir); if(!n){ const x = this.parent('mkdir', at); x.n.d.set(x.name, dir()); } }
  };
  Shell.prototype.place = function(who, from, to, node){
    const a = this.abs(from), b = this.abs(to), old = this.node(to);
    if(a === b) throw new ShErr(`${who}: '${from}' and '${to}' are the same file`, 'Give it a different name. · Ponle otro nombre.');
    if(isDir(node) && b.startsWith(a + '/')) throw new ShErr(`${who}: cannot put '${from}' inside itself`);
    if(old && a.startsWith(b + '/')) throw new ShErr(`${who}: cannot overwrite '${to}'`);
    if(old && isDir(old) !== isDir(node)) throw new ShErr(`${who}: cannot overwrite '${to}'`, 'A folder and a file cannot trade places. · Una carpeta y un archivo no se pueden cambiar.');
    if(isDir(old) && old.d.size) throw new ShErr(`${who}: '${to}': Directory not empty`);
    if(!isDir(node) && /\/$/.test(to)) throw noSuch(who, to);
    const { n, name } = this.parent(who, to.replace(/(.)\/+$/, '$1')); node.m = now(); n.d.set(name, node); n.m = now();
  };

  Shell.modeOf = modeOf; Shell.DOCS = DOCS; Shell.MAX = MAX; Shell.isDir = isDir;
  if(typeof module !== 'undefined' && module.exports) module.exports = Shell; else root.Shell = Shell;
})(typeof window !== 'undefined' ? window : this);
