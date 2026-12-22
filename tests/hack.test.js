/* Escape Room Hackathon: the rooms and the game, run by the Python of this computer */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const HACK = require('../public/js/hack.js');
function play(rooms, answers, only){
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'hack-'));
  try { for(const [k, t] of Object.entries(HACK.files(rooms, only))) fs.writeFileSync(path.join(d, k), t);
    const r = require('child_process').spawnSync('python3', ['-I', 'main.py'], { cwd:d, input:answers.map(a => a + '\n').join(''), encoding:'utf8', timeout:10000, env:{ ...process.env, PYTHONIOENCODING:'utf-8' } }); if(r.error) throw r.error; return r;
  } finally { fs.rmSync(d, { recursive:true, force:true }); }
}
const EX = HACK.ROOMS.map(r => r.example);
test('the sample game can be won, and room 4 knows the name from room 1', () => {
  const r = play(EX, HACK.ROOMS.flatMap(x => x.win)); assert.strictEqual(r.status, 0, r.stderr); assert.match(r.stdout, /You are free, Ana/); assert.match(r.stdout, /You escaped!/); assert.strictEqual(r.stdout.match(/The door opens/g).length, 4);
});
test('the examples meet their goals; the starters meet none and do not stop the game', () => {
  HACK.ROOMS.forEach((_, i) => { assert.deepStrictEqual(HACK.goals(i, EX[i]).got, [true, true, true], i); const s = HACK.starter(i); assert.deepStrictEqual(HACK.goals(i, s), { got:[false, false, false], star:false }); assert.ok(!HACK.started(i, s)); });
  const r = play([EX[0], HACK.starter(1), null, EX[3]], ['Ana', 'piano', 'white', 'boo']); assert.strictEqual(r.status, 0); assert.match(r.stdout, /Room 2\n🚧/); assert.ok(!/Room 3/.test(r.stdout)); assert.match(r.stdout, /You escaped/);
});
test('a wrong answer asks again, and nobody is stuck forever', () => {
  assert.match(play(EX, ['7'].flatMap(() => ['1', '7'])  , 1).stdout, /Wrong code\.\n🔒 Try again!\n[\s\S]*The door opens/); assert.match(play(EX, Array(5).fill('0'), 1).stdout, /The door falls down/);
});
test('an error names the room and the line, and one room alone still has a name', () => {
  let r = play([EX[0], 'x = 1\nprint(y)\n', null, null], ['Ana', 'piano']); assert.strictEqual(r.status, 1); assert.match(r.stderr, /File "room2\.py", line 2/); assert.ok(!/main\.py/.test(r.stderr));
  r = play([null, null, 'if 1 == 1\n    print("a")\n', null], []); assert.match(r.stderr, /File "room3\.py", line 1/); assert.match(r.stderr, /SyntaxError/); assert.match(play(EX, ['white', 'boo'], 3).stdout, /You are free, Player/);
});
test('stars', () => {
  assert.ok(HACK.goals(0, EX[0].replace('else:', 'elif answer == "a piano":\n    print("Close")\nelse:')).star); assert.ok(HACK.goals(3, 'def end():\n    print("Bye", name)\n' + EX[3].replace('print("You are free,", name)', 'end()')).star); assert.ok(!HACK.goals(3, EX[3]).star);
});
