/* Intro to HTML: every activity has fair questions, and the server keeps
   the best score per activity. */
const test = require('node:test');
const assert = require('node:assert');
const H = require('../public/js/html-lessons.js');

test('seven activities, about 30 minutes', () => {
  assert.strictEqual(H.ACTS.length, 7);
  const min = H.ACTS.reduce((n, a) => n + a.min, 0);
  assert.ok(min >= 25 && min <= 35, min + ' minutes');
  for(const a of H.ACTS) assert.match(a.id, /^[a-z]{2,12}$/);
});

test('every flash card and fix round has English and Spanish', () => {
  for(const c of H.CARDS) assert.ok(c.code && c.en && c.es, c.code);
  for(const f of H.FIX){ assert.ok(f.why.en && f.why.es); assert.ok(!f.bad.includes(f.good)); assert.strictEqual(new Set(f.bad).size, 2); }
});

test('build rounds have no two lines alike, and open/close tags balance', () => {
  for(const page of H.BUILD){
    const lines = page.map(l => l[1]);
    assert.strictEqual(new Set(lines).size, lines.length);
    const html = lines.join('');
    for(const tag of html.match(/<(\w+)>/g).map(s => s.slice(1, -1)))
      assert.strictEqual(html.split('<' + tag + '>').length, html.split('</' + tag + '>').length, tag);
  }
});

test('typing lines can be typed on a keyboard and close their tags', () => {
  for(const s of H.TYPE){
    assert.match(s, /^[\x20-\x7e]+$/);
    for(const tag of (s.match(/<(\w+)[ >]/g) || []).map(x => x.slice(1, -1)).filter(t => t !== 'br'))
      assert.ok(s.includes('</' + tag + '>'), s);
  }
});

test('the first page starts with goals left to do, and a full page meets them all', () => {
  assert.ok(H.GOALS.some(g => !g.test(H.PAGE_START)));
  const full = '<h1>Me</h1><p>Hi</p><p>I am <b>Ana</b></p><ul><li>a</li><li>b</li><li>c</li></ul><img src="star.png">';
  for(const g of H.GOALS) assert.ok(g.test(full), g.id);
});

test('Classwork: Game Design (the block game) and Game Feedback are the built-in assignments', () => {
  const C = require('../public/js/classwork.js');
  assert.strictEqual(new Set(C.ITEMS.map(i => i.id)).size, C.ITEMS.length);
  for(const it of C.ITEMS){ assert.ok((it.href || it.site) && it.title.en && it.title.es && it.line.en && it.line.es, it.id); assert.match(it.id, /^[a-z0-9-]{1,30}$/); }
  const empty = C.studentData(null, null, []);
  for(const a of C.ASSIGNMENTS) assert.strictEqual(C.status(a, empty).state, 'none', a.id);
  assert.deepStrictEqual(C.ASSIGNMENTS.map(a => a.id), ['game', 'feedback', 'html', 'webthink', 'wiki', 'gameweb', 'site', 'pytrycalc', 'pymycalc', 'pyhack', 'pycmdquiz', 'pycommands2', 'pycommands', 'pyshop', 'pyquiz', 'pyquiz2', 'pymadlib', 'pymymadlib', 'pyadventure', 'pyfunctions', 'pyadvfuncs', 'pyadvfuncs2', 'pybasics', 'pygraph']);   // block game, feedback, HTML Practice, Website Presentation, Game Website, My Resume, Snack Shop
  const fb = n => C.status(C.ITEMS.find(i => i.id === 'feedback'), C.studentData(null, null, [], {}, false, Array(n).fill({})));
  assert.deepStrictEqual([fb(0).state, fb(3).state, fb(4).state, fb(1).text], ['none', 'started', 'done', '1 / 4 💬']);
  const by = d => C.status(C.ITEMS.find(i => i.id === 'game'), d);
  assert.strictEqual(by(C.studentData(null, null, [])).state, 'none');
  const d = C.studentData(null, null, [{ stats:{ blocks:40 } }, { stats:{ blocks:12 } }]);
  assert.deepStrictEqual([by(d).state, by(d).text], ['started', '40 🧩']);
  const t = C.studentData(null, null, [{ stats:{ blocks:40 } }], {}, true);
  assert.deepStrictEqual([by(t).state, by(t).pct], ['done', 100]);     // turned in = locked
});

test('Classwork: a graded assignment shows the grade out of its points', () => {
  const C = require('../public/js/classwork.js');
  const it = C.custom({ id:'a-x', title:'Page', points:20 });
  const st = C.status(it, { subs:{ 'a-x':{ turnedIn:true, at:'2026-11-01T10:00:00Z', files:1, grade:15 } } });
  assert.deepStrictEqual([st.state, st.graded, st.text, st.pct], ['done', true, '15 / 20', 75]);
  assert.strictEqual(C.status(C.custom({ id:'a-y', title:'Old' }), { subs:{ 'a-y':{ grade:90 } } }).text, '90 / 100');
});

test('HTML Class 1: 15 minutes in 8 rounds, from the slides; ids the server keeps; the exit h1 check', () => {
  assert.strictEqual(H.C1_ACTS.reduce((n, a) => n + a.min, 0), 15);
  for(const a of H.C1_ACTS){ assert.match(a.id, /^[a-z]{2,12}$/); assert.ok(a.title.en && a.title.es && a.line.en && a.line.es, a.id); }
  assert.ok(!H.C1_ACTS.some(a => H.ACTS.some(b => b.id === a.id)), 'no clash with the practice activities');
  // the 10 words for today, in the slide's order
  assert.deepStrictEqual(H.C1_WORDS.map(x => x.q), ['website', 'browser', 'HTML', 'CSS', 'tag', 'opening tag', 'closing tag', 'element', 'head', 'body']);
  for(const x of [...H.C1_WORDS, ...H.C1_JOBS]) assert.ok((x.a || x.job).en && (x.a || x.job).es);
  // the pages to put in order are real pages: every tag opened is closed, in order
  for(const pg of [H.C1_PAGE, ...H.C1_ORDER]){
    const stack = [];
    for(const [, l] of pg) for(const m of l.matchAll(/<(\/?)([a-z0-9]+)[^>]*>/g)){ if(m[1]) assert.strictEqual(stack.pop(), m[2]); else stack.push(m[2]); }
    assert.deepStrictEqual(stack, []);
  }
  for(const ok of ['<h1>Pizza</h1>', ' <h1> Tacos al pastor </h1> ']) assert.ok(H.C1_H1(ok), ok);
  for(const no of ['<h1></h1>', '<h1>Pizza<h1>', 'Pizza', '<h2>Pizza</h2>', '<h1>Pizza</h1><p>x</p>']) assert.ok(!H.C1_H1(no), no);
});

test('My Resume: the skeleton parts it has; done once it is turned in', () => {
  const C = require('../public/js/classwork.js');
  const page = '<!DOCTYPE html>\n<html>\n<head>\n<title>[Your Name] - Resume</title>\n<style>\n</style>\n</head>\n<body>\n<h1>[Your Name]</h1>\n'
    + '<p><em>[One-line headline]</em></p>\n<h2>About Me</h2>\n<p>[About Me: 2-3 sentences]</p>\n<h2>Contact</h2>\n<p>Email: [your school email]<br>\nSchool: [School Name]</p>\n</body>\n</html>';
  const parts12 = H.SITE_PARTS.filter(p => p.group <= 2).map(p => p.id);
  assert.deepStrictEqual(H.siteInfo(page).has, parts12);                            // parts 1 and 2: the HTML
  // parts 3 to 5: every section, as in the example page, then the CSS that styles it
  const styled = '<!DOCTYPE html>\n<html>\n<head>\n<title>[Your Name] - Resume</title>\n<style>\n'
    + ' body { background-color: lavender; color: black; font-family: Verdana, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }\n'
    + ' h1 { color: purple; font-size: 44px; text-align: center; }\n h2 { color: teal; }\n li { font-size: 18px; }\n img { width: 150px; border: 5px solid purple; border-radius: 50%; }\n'
    + ' section { background-color: white; padding: 20px; margin: 20px 0; border-radius: 12px; }\n header, footer { text-align: center; }\n</style>\n</head>\n<body>\n'
    + '<header>\n<h1>[Your Name]</h1>\n<img src="avatar.png" alt="Pixel art avatar of me">\n<p><em>[One-line headline]</em></p>\n</header>\n'
    + '<section>\n<h2>About Me</h2>\n<p>[About Me: 2-3 sentences]</p>\n</section>\n<section>\n<h2>Contact</h2>\n<p>Email: [your school email]<br>\nSchool: [School Name]</p>\n</section>\n'
    + '<section>\n<h2>Education</h2>\n<ul>\n<li>[School] – [grade]</li>\n</ul>\n</section>\n<section>\n<h2>Skills</h2>\n<ul>\n<li>HTML</li>\n<li>Teamwork</li>\n<li>Problem solving</li>\n</ul>\n</section>\n'
    + '<section>\n<h2>Activities and Experience</h2>\n<ul>\n<li>[Club] – 2025</li>\n</ul>\n</section>\n<section>\n<h2>Projects</h2>\n<ol>\n<li>My first web page</li>\n</ol>\n</section>\n'
    + '<section>\n<h2>Languages</h2>\n<ul>\n<li>English</li>\n</ul>\n</section>\n<footer>\n<p>[Your Name] · 2026</p>\n</footer>\n</body>\n</html>';
  assert.deepStrictEqual(H.siteInfo(styled), { len:styled.length, has:H.SITE_PARTS.map(p => p.id), ok:true });
  const later = x => H.siteInfo(x).has.filter(id => !parts12.includes(id));
  assert.deepStrictEqual(later(page), []);
  assert.ok(!later(styled.replace('<li>Teamwork</li>\n', '')).includes('skills'));                   // Skills needs 3 <li>
  assert.ok(!later(styled.replace('<ol>\n<li>My first', '<ul>\n<li>My first').replace('</li>\n</ol>', '</li>\n</ul>')).includes('projects'));   // Projects is an <ol>
  assert.ok(!later(styled.replace('alt="Pixel art avatar of me"', 'alt=""')).includes('avatar'));    // the alt words describe it
  assert.ok(!later(styled.replace(/<footer>[\s\S]*<\/footer>/, '')).includes('footer'));
  assert.ok(!later(styled.replace('<section>\n<h2>Languages</h2>', '<h2>Languages</h2>').replace('</ul>\n</section>\n<footer>', '</ul>\n<footer>')).includes('sections'));
  const cssHas = later;
  assert.ok(!cssHas(styled.replace('background-color: lavender; ', '')).includes('cssbg'));  // background-color is not color
  assert.ok(cssHas(styled.replace('background-color: lavender; ', '')).includes('csscolor'));
  assert.ok(!cssHas(styled.replace('border-radius: 50%', 'border-radius: 10px')).includes('cssround'));
  assert.ok(!cssHas(styled.replace('h2 { color: teal; }', '/* h2 { color: teal; } */')).includes('cssh2'));   // a comment does not count
  assert.ok(H.SITE_PARTS.every(p => H.SITE_GROUPS.some(g => g.n === p.group)));
  const has = x => H.siteInfo(x).has;
  assert.ok(!has(page.replace('<br>', '')).includes('br'));                        // Email and School on one line
  assert.ok(!has(page.replace('[your school email]', 'ana@school.org')).includes('brackets'));   // no real information yet
  assert.ok(!has(page.replace('<h2>Contact</h2>', '<h1>Contact</h1>')).includes('oneh1'));
  assert.deepStrictEqual(H.siteInfo('<h1>Me</h1>').has, []);                        // an h1 has to be in the body
  assert.strictEqual(H.siteInfo(page.replace('</h1>', '')).ok, false);              // the #1 bug: a missing closing tag
  const st = (text, siteIn) => C.status(C.ITEMS.find(i => i.id === 'site'), C.studentData({ html:{ site:text, siteIn } }, null, []));
  assert.deepStrictEqual([st('').state, st('<html><body></body></html>').state, st(page).state], ['none', 'started', 'started']);
  assert.deepStrictEqual([st(page, '2026-11-10T15:00:00Z').state, st(page, '2026-11-10T15:00:00Z').late], ['done', false]);   // done = turned in
  assert.strictEqual(st(page, '2026-11-12T15:00:00Z').late, true);                  // after Wednesday, November 11
});

test('Website Presentation: starts as the Mario page; ticked off as it becomes the student’s character', () => {
  const C = require('../public/js/classwork.js');
  const start = H.WIKI_START;
  // the Mario page already has the encyclopedia parts (part 2), none of part 1
  assert.deepStrictEqual(H.wikiInfo(start).has, H.WIKI_PARTS.filter(p => p.group === 2).map(p => p.id));
  assert.ok(H.WIKI_PARTS.every(p => H.WIKI_GROUPS.some(g => g.n === p.group)));
  const elsa = start.replace(/Mario/g, 'Elsa').replace(/Luigi|Mushroom Kingdom|Nintendo|Miyamoto|Bowser|Peach|Jumpman|Donkey Kong/g, 'x')
    .replace('src="mario.svg"', 'src="elsa.png"').replace('src="mushroom.svg"', 'src="https://example.com/castle.png"');   // a file in the folder, a link
  assert.strictEqual(H.wikiInfo(elsa, 'Elsa').ok, true);
  assert.strictEqual(H.wikiInfo(elsa, '').ok, true);                                   // no character given yet: any name
  const has = (x, who) => H.wikiInfo(x, who).has;
  assert.ok(!has(elsa, 'Pikachu').includes('name'));                                  // the page is about someone else
  assert.ok(!has(elsa.replace('x (brother)', 'Luigi (brother)'), 'Elsa').includes('nomario'));
  assert.ok(has(start.replace(/Mario/g, 'Luigi'), 'Luigi').includes('nomario') === false); // the rest of Mario is still there
  assert.ok(!has(elsa.replace('<title>Elsa', '<title>Page'), 'Elsa').includes('title'));
  assert.ok(!has(elsa.replace('<b>Elsa</b>', 'Elsa'), 'Elsa').includes('bold'));
  assert.ok(!has(elsa.replace('https://example.com/castle.png', 'mushroom.svg'), 'Elsa').includes('img'));   // a Mario picture is left
  assert.deepStrictEqual([H.fileName('My Elsa (1).PNG', {}), H.fileName('image.png', { 'image.png':1 }), H.fileName('x.exe', {})], ['my-elsa-1.png', 'image-2.png', 'x.png']);
  const files = H.filesOf(H.SITES.wiki, { wikiFiles:{ 'elsa.png':'ab'.repeat(32) } });
  assert.strictEqual(H.withFiles('<img src="elsa.png"><img src="mario.svg"><img src="gone.png">', files, 'https://x'),
    '<img src="https://x/api/assets/' + 'ab'.repeat(32) + '"><img src="https://x/img/wiki/mario.svg"><img src="gone.png">');
  assert.ok(!has(elsa.replace(/<figure[\s\S]*<\/figure>/, ''), 'Elsa').includes('img'));                             // only one picture
  assert.deepStrictEqual(H.wikiInfo('').has, []);
  assert.ok(!has('<body><!-- <h1>Elsa</h1> --></body>', 'Elsa').includes('name'));   // a tag in a comment is not on the page
  assert.ok(!has(elsa.replace(/<h2>Games, in order<\/h2>\s*<ol>[\s\S]*?<\/ol>/, ''), 'Elsa').includes('ol'));   // the numbered list
  const uploaded = elsa.replace('https://example.com/elsa.png', '/api/assets/' + 'ab'.repeat(32));   // 🖼 Add picture
  assert.ok(has(uploaded, 'Elsa').includes('img'));
  const st = (text, wikiIn) => C.status(C.ITEMS.find(i => i.id === 'wiki'), C.studentData({ html:{ wiki:text, wikiIn, wikiChar:'Elsa' } }, null, []));
  assert.deepStrictEqual([st('').state, st(start).state, st(start).text, st(elsa).pct], ['none', 'started', '6 / 11 🏷', 100]);
  assert.strictEqual(st(elsa, '2026-11-10T15:00:00Z').state, 'done');                  // done = turned in
  assert.strictEqual(H.sitesOf({ wikiChar:'Elsa' }).wiki.who, 'Elsa');
});

test('Merge: two people’s changes to one page are both kept', () => {
  const M = require('../public/js/merge.js');
  const base = H.WIKI_START;
  const a = base.replace('<h1>Mario</h1>', '<h1>Elsa</h1>'), b = base.replace('helps his friends.', 'helps his friends. He likes pizza.');
  const m = M.merge3(base, a, b);
  assert.ok(m.includes('<h1>Elsa</h1>') && m.includes('He likes pizza.'));
  assert.strictEqual(M.merge3(base, a, a), a);
  assert.strictEqual(M.merge3('the red cat sat', 'the blue cat sat', 'the red dog sat'), 'the blue dog sat');
  assert.strictEqual(M.merge3('ab', 'aXb', 'aYb'), 'aYXb');                         // both typed in the same place
  for(let t = 0; t < 500; t++){                                                    // changes apart from each other
    const s = Array.from({ length:40 }, () => 'abc\n'[Math.random() * 4 | 0]).join(''), i = Math.random() * 15 | 0, j = 20 + (Math.random() * 15 | 0);
    assert.strictEqual(M.merge3(s, s.slice(0, i) + 'MM' + s.slice(i + 2), s.slice(0, j) + 'T' + s.slice(j + 1)), s.slice(0, i) + 'MM' + s.slice(i + 2, j) + 'T' + s.slice(j + 1));
  }
  const h = M.hunks('hello world', 'hello brave world');
  assert.deepStrictEqual([h, M.mapPoint(8, h), M.apply('hello world', h)], [[{ at:6, del:0, ins:'brave ' }], 14, 'hello brave world']);
});

test('HTML Typing Practice: Classwork has the right number of lines, every tag opened is closed', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../public/typehtml.html'), 'utf8');
  const PROGS = new Function(src.slice(src.indexOf('const PROGS = ['), src.indexOf('const codeOf')) + 'return PROGS;')();
  const n = PROGS.reduce((a, p) => a + p.lines.length, 0), C = require('../public/js/classwork.js'), it = C.ITEMS.find(i => i.id === 'webtype');
  assert.strictEqual(C.status(it, C.studentData({ py:{ code:{ typehtml:String(n / 2) } } }, null, [])).pct, 50);
  for(const p of PROGS){ const open = []; for(const [, end, tag] of p.lines.map(l => l[0]).join('\n').matchAll(/<(\/?)([a-z][a-z0-9]*)[^>]*>/g)) if(tag !== 'hr'){ if(end) assert.strictEqual(open.pop(), tag, p.t); else open.push(tag); }
    assert.deepStrictEqual(open, [], p.t); for(const l of p.lines) assert.ok(l[1] && l[2] && /^[\x20-\x7e]+$/.test(l[0]), l[0]); }
});

test('HTML Figure It Out: goals are well-formed, starts are not the answer, tag trouble is found', () => {
  const { PUZZLES, tagTrouble:T } = require('../public/js/html-puzzles.js'), C = require('../public/js/classwork.js');
  for(const p of PUZZLES){ assert.strictEqual(T(p.goal || p.example), null, p.id); assert.notStrictEqual(p.start, p.goal); assert.ok(p.t[1] && p.say[1] && p.hints.length === 2 && p.hints.every(x => x[0] && x[1]), p.id);
    for(const x of p.hints) if(x[2] && p.goal) assert.ok(x[2] !== p.goal, p.id + ': a hint is not the answer'); }
  assert.match(T('<h1>a<h1>').en, /two <h1>/); assert.match(T('<h1>a</p>').en, /must match/); assert.match(T('<p>a').en, /Close it/); assert.match(T('a</p>').en, /nothing opened/); assert.match(T('<p>a</p').en, /missing its >/); assert.match(T('<p style="x>a</p>').en, /quote/);
  assert.strictEqual(T('<hr>\n<p>a</p>'), null); assert.strictEqual(T(''), null);
  assert.ok(C.status(C.ITEMS.find(i => i.id === 'webthink'), C.studentData({ py:{ code:{ htmlthink:JSON.stringify({ done:PUZZLES.map(p => p.id) }) } } }, null, [])).text.startsWith(PUZZLES.length + ' / ' + PUZZLES.length));
});
