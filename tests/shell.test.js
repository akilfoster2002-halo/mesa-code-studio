/* the Terminal page: the pretend computer (shell.js) and its missions */
const test = require('node:test'), assert = require('node:assert');
const Shell = require('../public/js/shell.js'), { MISSIONS } = require('../public/js/shell-missions.js');

function make(o = {}){
  const seen = []; const host = { write:(t, c) => seen.push([t, c]), clear:() => { seen.length = 0; }, nano:async p => o.nano && o.nano(sh, p), python:async j => { (o.python || (() => {}))(sh, j); return 0; } };
  const sh = new Shell({ user:'ana', host, files:o.files, cwd:o.cwd });
  const go = async line => { seen.length = 0; const r = await sh.run(line); return { r, out:seen.filter(x => x[1] !== 'err' && x[1] !== 'tip').map(x => x[0]).join(''), err:seen.filter(x => x[1] === 'err').map(x => x[0]).join(''), tip:seen.filter(x => x[1] === 'tip').map(x => x[0]).join('') }; };
  return { sh, go };
}

test('move around: pwd, ls, cd', async () => {
  const { sh, go } = make();
  assert.strictEqual((await go('pwd')).out, '/home/ana\n');
  assert.strictEqual((await go('ls')).out, 'Documents   Games   Pictures   readme.txt\n');
  await go('cd Documents'); assert.strictEqual(sh.prompt.join(''), 'ana@mesa:~/Documents$ ');
  await go('cd ../Games/..'); assert.strictEqual(sh.cwd, '/home/ana');
  await go('cd /'); assert.strictEqual((await go('ls')).out, 'bin   home   tmp\n');
  await go('cd -'); assert.strictEqual(sh.cwd, '/home/ana');
  assert.match((await go('cd nope')).err, /cd: nope: No such file or directory/);
  assert.match((await go('cd readme.txt')).err, /Not a directory/);
  assert.strictEqual(sh.cwd, '/home/ana');
});

test('make, copy, rename, delete', async () => {
  const { sh, go } = make();
  await go('mkdir robots && cd robots && echo "I build robots" > plan.txt');
  assert.strictEqual((await go('cat plan.txt')).out, 'I build robots\n');
  await go('echo more >> plan.txt'); assert.strictEqual((await go('wc -l < plan.txt')).out, '2\n');
  await go('cp plan.txt b.txt; mv b.txt c.txt'); assert.strictEqual((await go('ls')).out, 'c.txt   plan.txt\n');
  await go('cd ..'); assert.match((await go('rm robots')).err, /Is a directory/);
  await go('cp -r robots bots'); assert.strictEqual((await go('ls bots')).out, 'c.txt   plan.txt\n');
  await go('echo x >> bots/plan.txt'); assert.strictEqual((await go('cat robots/plan.txt')).out, 'I build robots\nmore\n', 'a copy is its own file');
  assert.match((await go('mv robots robots/in')).err, /inside itself/); assert.ok(sh.node('robots'));
  await go('mv robots bots'); assert.ok(sh.node('bots/robots/plan.txt'));
  await go('cd bots/robots'); await go('rm -r ../../bots'); assert.strictEqual(sh.cwd, '/home/ana', 'the folder you were in is gone');
  assert.match((await go('mv readme.txt readme.txt')).err, /same file/); assert.ok(sh.node('readme.txt'));
});

test('quotes, *, $names, pipes, && and ||', async () => {
  const { go } = make();
  await go('mkdir "my stuff"; touch "my stuff/a b.txt"'); assert.strictEqual((await go('ls my\\ stuff')).out, 'a b.txt\n');
  assert.strictEqual((await go('echo *.txt "*.txt" D*/h*')).out, 'readme.txt *.txt Documents/homework.txt\n');
  assert.strictEqual((await go('echo *.zip')).out, '*.zip\n');
  assert.strictEqual((await go(`name="Ana B"; echo "Hi $name" 'no $name' $HOME`)).out, 'Hi Ana B no $name /home/ana\n');
  assert.strictEqual((await go('cat Games/scores.txt | sort | head -n 1')).out, 'Ana 88\n');
  assert.strictEqual((await go('grep -r -n robot Documents')).out, 'Documents/story.txt:1:A robot woke up in a dark room.\n');
  assert.strictEqual((await go('find . -name "*.txt" -type f | wc -l')).out, '5\n');
  assert.strictEqual((await go('cat nope && echo yes || echo no')).out, 'no\n');
  assert.match((await go('echo "hi')).err, /missing closing "/);
  assert.match((await go('ls |')).err, /syntax error/);
  assert.strictEqual((await go('')).r.cmds.length, 0);
});

test('mistakes get a tip; only the home folder can change', async () => {
  const { sh, go } = make();
  assert.match((await go('LS')).tip, /Did you mean: ls/); assert.match((await go('sl')).tip, /Did you mean: ls/); assert.match((await go('cd..')).tip, /cd \.\./);
  assert.match((await go('constructor')).err, /command not found/);
  for(const x of ['rm -rf /', 'rm -rf ~', 'rm -rf /home', 'touch /tmp/x', 'mkdir /x', 'echo a > /bin/ls', 'mv /bin ~']) assert.match((await go(x)).err, /Permission denied/, x);
  assert.ok(sh.node('/bin/ls') && sh.node('~/readme.txt'));
  await go('mkdir __proto__ constructor; touch __proto__/a'); assert.strictEqual((await go('ls __proto__')).out, 'a\n');
});

test('saved and loaded the same; a full computer says so and changes nothing', async () => {
  const { sh, go } = make(); await go('mkdir a; echo "ñ 🙂" > a/b; cd a');
  const again = make({ files:JSON.parse(JSON.stringify(sh.pack())), cwd:sh.cwd });
  assert.strictEqual((await again.go('cat b')).out, 'ñ 🙂\n'); assert.strictEqual(again.sh.cwd, '/home/ana/a');
  assert.strictEqual(make({ files:sh.pack(), cwd:'/home/ana/gone' }).sh.cwd, '/home/ana');
  sh.save('~/big', 'x'.repeat(9000)); assert.match((await go('cp ~/big ~/big2')).err, /No space left/);
  assert.ok(!sh.node('~/big2') && sh.node('~/big')); assert.ok(sh.size() <= Shell.MAX);
  assert.throws(() => sh.save('~/big3', 'x'.repeat(9000)), /No space/);
});

test('Tab fills in names', () => {
  const { sh } = make();
  assert.strictEqual(sh.complete('cd Doc').text, 'cd Documents/'); assert.strictEqual(sh.complete('cat Documents/h').text, 'cat Documents/homework.txt ');
  assert.strictEqual(sh.complete('pw').text, 'pwd '); assert.deepStrictEqual(sh.complete('cd r').options, []);
  sh.need('~/my stuff'); assert.strictEqual(sh.complete('cd my').text, 'cd my\\ stuff/');
  sh.need('~/Docs'); const c = sh.complete('cd D'); assert.strictEqual(c.text, 'cd Doc'); assert.deepStrictEqual(c.options, ['Docs/', 'Documents/']);
});

test('what Python leaves is put back in the files', () => {
  const { sh } = make(), f = sh.flat(); f['new.txt'] = 'hi'; f['out/'] = null; f['out/a.txt'] = '1'; delete f['readme.txt']; f['Games/scores.txt'] = 'Z'; sh.sync(f);
  assert.strictEqual(sh.node('~/new.txt').f, 'hi'); assert.strictEqual(sh.node('~/out/a.txt').f, '1'); assert.ok(!sh.node('~/readme.txt')); assert.strictEqual(sh.node('~/Games/scores.txt').f, 'Z'); assert.deepStrictEqual(sh.flat(), f);
});

test('every mission: its own command finishes it, and not before', async () => {
  const { sh, go } = make({ nano:(s, p) => s.save(p, 'name = input("Name? ")\nprint("Hi " + name)\n') });
  for(const m of MISSIONS){
    assert.ok(m.en && m.es && m.cmd, m.id);
    if(m.need) m.need(sh);
    const idle = await go('date'); assert.ok(!m.ok(idle.r, sh), m.id + ' is not done yet');
    if(m.at && sh.short(sh.cwd) !== m.at) await go('cd ' + m.at);
    let x = await go(m.cmd.replace('THE-CODE', 'BLUE-FOX-42')); if(m.id === 'input') x = await go('python hello.py');
    assert.ok(m.ok(x.r, sh), m.id + ': ' + x.err);
  }
});

test('missions put back what was deleted', async () => {
  for(const m of MISSIONS.filter(m => m.id !== 'input')){
    const { sh, go } = make({ nano:(s, p) => s.save(p, 'print("Hello")') }); await go('rm -rf *'); if(m.need) m.need(sh);
    if(m.at && m.at !== '~') await go('cd ' + m.at);
    assert.ok(m.ok((await go(m.cmd.replace('THE-CODE', 'BLUE-FOX-42'))).r, sh), m.id);
  }
});

test('Classwork knows how many missions there are', () => {
  const C = require('../public/js/classwork.js'), it = C.ITEMS.find(i => i.id === 'pycommands'), LAB = require('../public/js/cmd-lab.js');
  assert.strictEqual(C.TERMINAL_MISSIONS, MISSIONS.length); assert.strictEqual(new Set(MISSIONS.map(m => m.id)).size, MISSIONS.length);
  const at = done => C.status(it, C.studentData({ py:{ code:{ commands:JSON.stringify({ lessons:done }) } } }, null, []));
  assert.strictEqual(C.CMD_LAB_PARTS, LAB.LESSONS.length); for(const old of ['pycmdline', 'pyterminal', 'pyhouse', 'pyhunt']) assert.ok(!C.ITEMS.some(i => i.id === old), old);
  assert.deepStrictEqual([at([]).state, at(['look']).text, at(['look', 'files', 'python', 'fixit']).state], ['started', '1 / 4', 'done']);
});

test('Password Hunt: every level opens with its own hint, the password is different for each student', async () => {
  const { LEVELS, level } = require('../public/js/hunt-levels.js'), C = require('../public/js/classwork.js');
  assert.strictEqual(C.HUNT_LEVELS, LEVELS.length);
  for(const user of ['ana', 'leo', 'maya', 'sam', 'zoe', 'kim']) for(let i = 0; i < LEVELS.length; i++){
    const l = LEVELS[i], x = level(user, i); assert.deepStrictEqual(level(user, i), x, 'the same each time');
    const { sh, go } = make({ files:x.files }); assert.ok(sh.size() < Shell.MAX / 1.2, l.id + ' fits'); let out = '';
    for(const c of l.cmds){
      if(c === 'cat THE-FILE'){ assert.strictEqual(out.trim().split('\n').length, 1, 'one file has that size'); out = (await go('cat ' + out.trim())).out; }
      else if(l.id === 'type' && c.startsWith('cat')){ const t = out.split('\n').filter(y => y.includes('ASCII text')); assert.strictEqual(t.length, 1); out = (await go('cat ' + t[0].split(':')[0])).out; }
      else { const r = await go(c); assert.strictEqual(r.err, '', c); out = r.out; }
    }
    assert.ok(out.includes(x.pw), user + ' ' + l.id); assert.ok(out.length < 120, l.id + ': only the password is left');
  }
  assert.ok(new Set(['ana', 'leo', 'maya', 'sam', 'zoe', 'kim'].map(u => level(u, 0).pw)).size > 4);
});

test('file, base64, uniq -u, find -size, names with a dash', async () => {
  const { go } = make(); await go('echo hi > ./-x; touch empty');
  assert.match((await go('cat -x')).err, /invalid option/); assert.match((await go('cat -xyz')).tip, /\.\/-xyz/); assert.strictEqual((await go('cat ./-x')).out, 'hi\n');
  assert.strictEqual((await go('file empty Games ./-x')).out, 'empty: empty\nGames: directory\n./-x:  ASCII text\n');
  assert.strictEqual((await go('echo "ñ hola" | base64 | base64 -d')).out, 'ñ hola\n'); assert.match((await go('echo "%%" | base64 -d')).err, /invalid input/);
  assert.strictEqual((await go('find . -size 3c')).out, './-x\n'); assert.strictEqual((await go('cat -n ./-x')).out, '     1  hi\n');
});

test('Escape the House: the commands on the cards and in the hints get everyone out', async () => {
  const H = require('../public/js/house-rooms.js'), C = require('../public/js/classwork.js'); assert.strictEqual(C.HOUSE_ROOMS, H.ROOMS.length);
  assert.ok(new Set(['ana', 'leo', 'maya', 'sam', 'zoe', 'kim', 'teo', 'lia'].map(u => H.wordsFor(u).word)).size > 3); for(const x of H.WORDS) assert.strictEqual(x.length, 6);
  for(const user of ['ana', 'leo', 'sam']){
    const w = H.wordsFor(user), { sh, go } = make({ files:H.START, nano:(s, p) => s.save(p, 'The door is OPEN\nName: Ana\n') }); H.build(sh, 0, w);
    for(let i = 0; i < H.ROOMS.length; i++){
      const R = H.ROOMS[i], seen = new Set(); let turns = 0;
      while(seen.size < R.steps.length){
        assert.ok(turns++ < 12, R.id + ' is stuck');
        const s = R.steps.find(x => !seen.has(x.id)); let list = s.cmds(sh, w);
        if(s.id === 'find') list = [...list, 'cat green-book.txt'];
        for(const c of list){
          const r = await go(c.replace('"PASSWORD"', w.pass).replace('"TOOL"', 'ladder').replace('"WORD"', w.word)); assert.strictEqual(r.err, '', R.id + ': ' + c);
          assert.deepStrictEqual(H.build(sh, i, w), []); if(R.fix) assert.strictEqual(R.fix(sh, w), null);
          for(const x of R.steps) if(!seen.has(x.id) && x.ok(r.r, sh, w)) seen.add(x.id);
        }
        assert.ok(seen.has(s.id), R.id + ': ' + s.id);
      }
      if(i < 7) H.build(sh, i + 1, w);
    }
    let word = ''; for(const R of H.ROOMS.slice(1, 7)) word += (await go('cat ~/' + R.id + '/letter.txt')).out.trim().slice(-1);
    assert.strictEqual(word, w.word); assert.ok(sh.size() < Shell.MAX / 2);
  }
});

test('Escape the House: mistakes get help and nothing a student needs can be lost', async () => {
  const H = require('../public/js/house-rooms.js'), w = H.wordsFor('ana'), { sh, go } = make({ files:H.START }); H.build(sh, 7, w); const R = id => H.ROOMS.find(x => x.id === id);
  await go('mkdir backpack'); assert.match(R('bedroom').wrong(sh, w)[1], /not in the bedroom/);
  await go('cd library; echo nope > door.txt'); assert.match(R('library').wrong(sh, w)[1], /not the password/); await go('cd ..');
  await go('echo ladder > basement/list.txt'); assert.match(R('basement').fix(sh, w)[1], /erased/); assert.strictEqual((await go('cat basement/list.txt')).out, 'rope\ntape\n'); assert.strictEqual(R('basement').wrong(sh, w), null);
  await go('echo start > garage/keys.txt'); assert.match(R('garage').wrong(sh, w)[1], /not in the car/);
  await go('rm note.txt; echo hi > kitchen/letter.txt; rm -r attic'); assert.deepStrictEqual(H.build(sh, 7, w), ['letter.txt']); assert.match((await go('cat note.txt attic/sign.txt')).out, /locked[^]*CLOSED/);
  await go('mkdir kitchen/flashlight.txt'); H.reset(sh, 2, w); assert.strictEqual(sh.node('~/kitchen/flashlight.txt'), null); assert.ok(sh.node('~/kitchen/note.txt'));
});

/* Command Line Class (/cmdline): the hour-long lesson */
const CMD = require('../public/js/cmd-lessons.js');
test('Command Line Class: every step can be done with the commands in its hint, in order', async () => {
  assert.strictEqual(CMD.LESSONS.length, require('../public/js/classwork.js').CMD_LESSONS);
  const ids = CMD.STEPS.map(s => s.id); assert.strictEqual(new Set(ids).size, ids.length);
  let type = ''; const host = { write(){}, clear(){},
    nano:async p => sh.save(p, type + '\n'),
    // enough Python for the answers: print("text") and points
    python:async job => { const src = sh.node(job.path).f; if((src.match(/"/g) || []).length % 2) return 1;
      for(const l of src.split('\n')){ const m = /^print\((.*)\)$/.exec(l); if(m) job.write((m[1] === 'points + 5' ? '15' : JSON.parse(m[1])) + '\n'); } return 0; } };
  const sh = new Shell({ user:'ana', files:CMD.START(), host });
  const run = async (cmds, s, ok) => { type = s.type || ''; let good = false; for(const c of cmds){ const r = await sh.run(c); if(ok(r, sh)) good = true; } return good; };
  for(const s of CMD.STEPS){
    assert.ok(s.en && s.es, s.id); CMD.need(sh, s.use);
    if(s.k === 'ask'){ assert.ok(s.options.length === 3 && s.options[s.right] && s.why[0] && s.why[1], s.id); if(s.cmds){ await sh.run('cd ' + (s.at || '~')); for(const c of s.cmds) assert.strictEqual((await sh.run(c)).cmds[0].code, 0, c); } }
    if(s.k === 'do'){
      assert.ok(s.show || s.idea, s.id + ' has no hint'); assert.ok(!s.ok({ cmds:[] }, sh) || s.show, s.id + ' is done before it starts');
      if(s.at && sh.cwd !== sh.abs(s.at)) await sh.run('cd ' + s.at);
      assert.ok(await run(s.cmds, s, s.ok), s.id + ' cannot be done with its own commands');
      if(s.fix) assert.ok(!s.fix(sh), s.id);
    }
    if(s.k === 'project') for(const g of s.goals){ assert.ok(g.en && g.es); assert.ok(!g.ok({ cmds:[] }, sh), g.id); assert.ok(await run(g.cmds, g, g.ok), g.id); }
  }
  assert.ok(JSON.stringify({ fs:sh.pack(), done:ids }).length < 12000);
});
test('Command Line Class: erasing a file by mistake is put right, and lost files come back', async () => {
  const sh = new Shell({ user:'ana', files:CMD.START(), host:{ write(){}, clear(){} } }), step = id => CMD.STEPS.find(s => s.id === id);
  CMD.need(sh, step('fish').use); await sh.run('echo "fish" > ideas/pet.txt');
  assert.ok(step('fish').fix(sh)); assert.strictEqual(sh.node('~/ideas/pet.txt').f, 'dog\n');
  await sh.run('echo "Sam 100" > scores.txt'); assert.ok(!step('sam').ok({ cmds:[] }, sh)); assert.ok(step('sam').fix(sh)); assert.match(sh.node('~/scores.txt').f, /Maya/);
  await sh.run('rm -r levels art'); CMD.need(sh, step('q-key').use); assert.match(sh.node('~/levels/hard/level9.txt').f, /KEY/);
});

/* Command Line Lab (/commands): four parts, all but the third end with a password to unlock */
const LAB = require('../public/js/cmd-lab.js');
// the student's files in a folder of their own, run by the Python of this computer
const realPython = answers => async function(job){
  const fs = require('fs'), path = require('path'), d = fs.mkdtempSync(path.join(require('os').tmpdir(), 'lab-'));
  try {
    for(const [k, t] of Object.entries(this.sh.flat())){ const p = path.join(d, k); if(t == null) fs.mkdirSync(p, { recursive:true }); else { fs.mkdirSync(path.dirname(p), { recursive:true }); fs.writeFileSync(p, t); } }
    const r = require('child_process').spawnSync('python3', ['-I', path.join(d, job.path)], { input:(answers() || []).map(x => x + '\n').join(''), encoding:'utf8', timeout:10000 }); if(r.error) throw r.error;
    job.write(r.stdout); return r.status;
  } finally { fs.rmSync(d, { recursive:true, force:true }); }
};
test('Command Line Lab: every step can be done with its own commands, from the start or with every file gone', async () => {
  const ids = LAB.STEPS.map(s => s.id); assert.strictEqual(new Set(ids).size, ids.length);
  for(const wiped of [false, true]){
    let type = '', step = null; const host = { write(){}, clear(){}, nano:async p => sh.save(p, type + '\n'), python:realPython(() => step.answers) };
    const sh = host.sh = new Shell({ user:'ana', files:LAB.START(), host, extra:{ unlock:LAB.unlock('ana', () => step) } });
    for(const s of LAB.STEPS){
      step = s; assert.ok(s.en && s.es, s.id);
      if(wiped){ step = null; await sh.run('cd'); await sh.run('rm -rf *'); step = s; }
      LAB.need(sh, s.use);
      assert.ok(s.k === 'do' && !s.show && s.cmds.length && s.en.split(' ').length <= 12, s.id + ': a short task'); type = typeof s.type === 'function' ? s.type('ana') : s.type || '';
      if(s.to){ for(const c of LAB.way(sh, s.to)) assert.strictEqual((await sh.run(c)).cmds[0].code, 0, s.id + ' ' + c); assert.strictEqual(sh.cwd, sh.abs(s.to)); }
      let good = false; for(const c of s.cmds){ const r = await sh.run(c.replace('PASSWORD', LAB.pwOf('ana', s.lock || 0))); if(s.ok(r, sh)) good = true; }
      assert.ok(good, s.id + (wiped ? ' (files gone)' : '')); if(s.fix) assert.ok(!s.fix(sh), s.id);
    }
  }
});
test('Command Line Lab: a wrong password stays locked, and one > in place of two is put right', async () => {
  let step = LAB.STEPS.find(s => s.id === 'hunt2'); const sh = new Shell({ user:'ana', files:LAB.START(), host:{ write(){}, clear(){} }, extra:{ unlock:LAB.unlock('ana', () => step) } });
  LAB.need(sh, step.use); const code = async l => (await sh.run(l)).cmds[0].code;
  assert.strictEqual(await code('unlock ' + LAB.pwOf('ana', 0)), 1); assert.strictEqual(await code('unlock'), 1); assert.notStrictEqual(await code('cat open this file'), 0);
  assert.strictEqual(await code('unlock ' + LAB.pwOf('ana', 1)), 0); assert.notStrictEqual(LAB.pwOf('ana', 1), LAB.pwOf('leo', 1));
  step = LAB.STEPS.find(s => s.id === 't-add'); LAB.need(sh, step.use); await sh.run('echo "Bye" > robots/plan.txt');
  assert.ok(step.fix(sh)); assert.strictEqual(sh.node('~/robots/plan.txt').f, 'Hi\n');
});
test('Command Line Lab, Python: half-done work does not pass, and the broken program hides a password that is different for each student', async () => {
  const one = async (id, files, line, answers) => { const s = LAB.STEPS.find(x => x.id === id), sh = new Shell({ user:'ana', files:LAB.START(), host:{ write(){}, clear(){}, nano:async () => {}, python:realPython(() => answers) } }); sh.host.sh = sh; LAB.need(sh, s.use); for(const [k, t] of Object.entries(files)) sh.write('', '~/' + k, t); return !!s.ok(await sh.run(line), sh); };
  assert.ok(await one('p-var', { 'hello.py':'name = "Leo"\nprint(f"Hi {name}")\n' }, 'python hello.py') && await one('p-var', { 'hello.py':'name = "Leo"\nprint("Hi", name)\n' }, 'python3 hello.py'));
  assert.ok(!await one('p-var', { 'hello.py':'name = "Leo"\nprint("name")\n' }, 'python hello.py')); assert.ok(!await one('p-two', { 'hello.py':'print("a")\nprint("b)\n' }, 'python hello.py'));
  assert.ok(!await one('p-pass', { 'password.py':'print("Locked")\n' }, 'python password.py')); assert.ok(!await one('p-open', {}, 'python password.py', ['lion'])); assert.ok(!await one('p-fix', { 'bug.py':'print("Level 1")\n' }, 'python bug.py'));
  assert.ok(await one('p-err', {}, 'python bug.py')); assert.ok(!await one('p-hunt', {}, 'python secret.py'));
  assert.ok(new Set(Array.from({ length:100 }, (_, i) => LAB.code('kid' + i).pw)).size > 97);
});

/* Command Line 2 (/commands2): five parts, each ending with a password to unlock */
const LAB2 = require('../public/js/cmd-lab2.js');
const lab2 = (user = 'ana', id) => { let step = null; const host = { out:'', write(t){ host.out += t; }, clear(){} }, sh = new Shell({ user, files:LAB2.START(), host, extra:{ unlock:LAB2.unlock(user, () => step) } });
  const go = i => { step = LAB2.STEPS.find(s => s.id === i); LAB2.need(sh, step.use); return step; }; if(id) go(id);
  return { sh, host, go, try:async l => { const r = await sh.run(l), oops = step.fix(sh, r); return { r, oops, ok:!oops && !!step.ok(r, sh) }; } }; };
test('Command Line 2: every step can be done with its own commands, from the start, with every file gone, and after a save', async () => {
  const ids = LAB2.STEPS.map(s => s.id); assert.strictEqual(new Set(ids).size, ids.length); assert.strictEqual(require('../public/js/classwork.js').CMD_LAB2_PARTS, LAB2.LESSONS.length);
  for(const user of ['ana', 'leo', 'student2', 'maya7']) for(const wiped of [false, true]){
    const L = lab2(user); let { sh } = L;
    for(const s of LAB2.STEPS){
      if(wiped){ await sh.run('cd'); await sh.run('rm -rf * .cat.txt'); }
      L.go(s.id); assert.ok(s.es && s.en.replace(/^🔐 | Unlock the password\.$/g, '').split(' ').length <= 12, s.id + ': a short task'); assert.ok(sh.size() < 14000, s.id + ' ' + sh.size());
      sh.load(JSON.parse(JSON.stringify(sh.pack())), sh.cwd);
      assert.ok(!s.ok({ line:'pwd', cmds:[{ name:'pwd', args:[], code:0, out:'' }] }, sh), s.id + ' is not done before it starts');
      for(const c of LAB2.way(sh, s.to)) assert.strictEqual((await sh.run(c)).cmds[0].code, 0, s.id + ' ' + c); assert.strictEqual(sh.cwd, sh.abs(s.to));
      let good = false, found = '';
      for(const c of s.cmds){ if(c.startsWith('unlock')) assert.ok(L.host.out.includes(LAB2.pwOf(user, s.lock)), s.id + ' shows the password'); L.host.out = '';
        const x = await L.try(c.replace('PASSWORD', LAB2.pwOf(user, s.lock ?? 0)).replace('FOUND', found)); found = x.r.cmds.at(-1).out.trim(); if(c.startsWith('find')) assert.ok(/\.txt/.test(found) && (!/size/.test(c) || !found.includes('\n')), c + ' ' + found); assert.ok(!x.oops, s.id + ' ' + x.oops); if(x.ok) good = true; }
      assert.ok(good, s.id + (wiped ? ' (files gone)' : ''));
    }
  }
});
test('Command Line 2: a file that is lost comes back, and the wrong way does not pass', async () => {
  let L = lab2('ana', 'c-cp'); await L.sh.run('cd robots'); let x = await L.try('mv plan.txt backup.txt'); assert.ok(x.oops[0].includes('plan.txt is back. Use cp.')); x = await L.try('cp plan.txt backup.txt'); assert.ok(x.ok);
  L = lab2('ana', 'c-rmdir'); x = await L.try('rm -r boxes'); assert.ok(x.oops[0].includes('Use rmdir')); assert.ok((await L.try('rmdir boxes')).ok);
  L = lab2('ana', 'm-444'); await L.sh.run('cd Private'); assert.ok(!(await L.try('chmod 644 diary.txt')).ok); assert.ok(!(await L.try('chmod -w diary.txt')).ok); assert.ok((await L.try('chmod 444 diary.txt')).ok);
  L = lab2('ana', 'm-hunt'); assert.ok(!(await L.try('unlock red-tiger-123')).ok); await L.try('cat vault.txt'); assert.ok(!L.host.out.includes(LAB2.pwOf('ana', 'vault'))); assert.ok(L.host.out.includes('Permission denied'));
  L = lab2('ana', 'p-pipe'); await L.sh.run('cd Documents'); assert.ok(!(await L.try('sort names.txt')).ok); assert.ok(!(await L.try('uniq names.txt')).ok);
  L.go('p-uniq'); assert.ok(!(await L.try('uniq -u names.txt')).ok); L.go('p-data'); L.go('p-code'); assert.strictEqual(L.sh.node('~/data.txt'), null);
  assert.notStrictEqual(LAB2.pwOf('ana', 'vault'), LAB2.pwOf('leo', 'vault'));
});
test('chmod: permissions are shown, kept, and obeyed', async () => {
  let out = ''; const sh = new Shell({ user:'ana', files:{ d:[['a.txt', { f:'hi\n' }]] }, host:{ write(t){ out += t; }, clear(){}, nano:async () => {} } });
  const run = async l => { out = ''; return (await sh.run(l)).cmds.at(-1).code; }, perm = async () => { await run('ls -l a.txt'); return out.slice(0, 10); };
  assert.strictEqual(await perm(), '-rw-r--r--');
  for(const [m, want] of [['-r', '--w-------'], ['+r', '-rw-r--r--'], ['+x', '-rwxr-xr-x'], ['600', '-rw-------'], ['go+r', '-rw-r--r--'], ['a=r', '-r--r--r--'], ['+w', '-rw-r--r--'], ['755', '-rwxr-xr-x'], ['000', '----------']]){ assert.strictEqual(await run('chmod ' + m + ' a.txt'), 0, m); assert.strictEqual(await perm(), want, m); }
  for(const c of ['cat a.txt', 'cp a.txt b.txt', 'grep hi a.txt', 'sort a.txt', 'nano a.txt', 'echo x > a.txt', 'chmod 999 a.txt', 'chmod 644', 'chmod 644 nope']) assert.notStrictEqual(await run(c), 0, c);
  assert.ok(!('a.txt' in sh.flat())); await run('mv a.txt c.txt'); assert.strictEqual(new Shell({ user:'ana', files:JSON.parse(JSON.stringify(sh.pack())) }).node('~/c.txt').p, 0);
  await run('chmod 444 c.txt'); assert.strictEqual(await run('cat c.txt'), 0); assert.throws(() => sh.save('~/c.txt', 'no'), /Permission denied/); assert.strictEqual(sh.node('~/c.txt').f, 'hi\n');
  await run('chmod 755 c.txt'); await run('echo yo >> c.txt'); assert.strictEqual(sh.node('~/c.txt').p, 0o755); assert.strictEqual(await run('rm c.txt'), 0);
});

/* Command Line Quiz (/cmdquiz) */
const QUIZ = require('../public/js/cmd-quiz.js');
test('Command Line Quiz: everyone has their own, the right commands get full points, nothing gets none', async () => {
  const seen = new Set();
  for(let i = 0; i < 150; i++){
    const u = 'kid' + i, Q = QUIZ.quiz(u), a = { mc:{}, act:{} }; assert.strictEqual(Q.mc.length + Q.act.length, 10); seen.add(JSON.stringify([Q.mc, Q.act]));
    for(const q of Q.mc){ assert.ok(new Set(q.options).size === 3 && q.options.includes(q.right), q.id); a.mc[q.id] = q.right; }
    for(const q of Q.act){
      const sh = new Shell({ user:u, files:q.files, host:{ write(){}, clear(){} }, extra:{ unlock:QUIZ.unlock }, only:() => QUIZ.ONLY }); let w = QUIZ.note(q, await sh.run('pwd'), sh); assert.ok(!w.ok, q.id);
      for(const c of q.cmds){ const r = await sh.run(c); assert.ok(!r.cmds[0].code, c); w = QUIZ.note(q, r, sh, w.x); } assert.ok(w.ok, q.id); a.act[q.id] = w;
    }
    assert.deepStrictEqual(QUIZ.grade(u, a), { mc:5, act:10, total:15, level:4 }); assert.deepStrictEqual(QUIZ.grade(u, {}), { mc:0, act:0, total:0, level:1 });
  }
  assert.strictEqual(seen.size, 150);
});
test('Command Line Quiz: common mistakes are wrong', async () => {
  const Q = QUIZ.quiz('ana'), go = async (id, ...l) => { const q = Q.act.find(x => x.id === id), sh = new Shell({ user:'ana', files:q.files, host:{ write(){}, clear(){} }, extra:{ unlock:QUIZ.unlock }, only:() => QUIZ.ONLY }); let w; for(const c of l) w = QUIZ.note(q, await sh.run(c), sh, w && w.x); return w.ok; }, cmd = id => Q.act.find(x => x.id === id).cmds;
  assert.ok(!await go('a-go', 'ls')); assert.ok(!await go('a-pin', 'unlock 1')); assert.ok(!await go('a-make', cmd('a-make')[0], cmd('a-make')[2]));
  assert.ok(!await go('a-add', cmd('a-add')[0].replace('>>', '>'))); assert.ok(!await go('a-write', cmd('a-write')[0].split(' >')[0]));
});
