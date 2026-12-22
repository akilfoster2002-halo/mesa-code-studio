/* The server, end to end, on a throwaway data folder: sign-in, projects,
   auto-save versions, restore, assets, and who may see what. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cs-test-'));
process.env.DATA_DIR = dir;
process.env.AI_KEY_DIR = dir;              // never the real keys in private/
delete process.env.OPENROUTER_API_KEY; delete process.env.GROQ_API_KEY;
delete process.env.DATABASE_URL;
const { server, store, ready } = require('../server/index.js');
const auth = require('../server/auth');

let base;
test.before(async () => {
  await ready;
  await store.upsertUser({ username:'ana', name:'Ana', period:'2', role:'student', ...auth.makeHash('tiger42') });
  await store.upsertUser({ username:'ben', name:'Ben', period:'2', role:'student', ...auth.makeHash('owl11') });
  await store.upsertUser({ username:'dev', name:'Dev', period:'2', role:'student', ...auth.makeHash('bear55') });
  await store.upsertUser({ username:'cara', name:'Cara', period:'3', role:'student', ...auth.makeHash('fox77') });
  await store.upsertUser({ username:'teach', name:'T', period:'', role:'teacher', ...auth.makeHash('apple-pear') });
  await new Promise(r => server.listen(0, r));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => { server.close(); store.flush(); fs.rmSync(dir, { recursive:true, force:true }); });

async function login(u, p){
  const r = await fetch(base + '/api/login', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ username:u, password:p }) });
  return { status:r.status, cookie:(r.headers.get('set-cookie') || '').split(';')[0] };
}
const call = (cookie, p, opts={}) => fetch(base + '/api' + p, { ...opts, headers:{ cookie, 'Content-Type':'application/json', ...(opts.headers || {}) } });

test('wrong password is refused, right one signs in (case-insensitive)', async () => {
  assert.strictEqual((await login('ana', 'nope')).status, 401);
  const ok = await login('ANA', 'TIGER42');
  assert.strictEqual(ok.status, 200);
  const me = await (await call(ok.cookie, '/me')).json();
  assert.strictEqual(me.username, 'ana');
});

test('signed out, the API says so', async () => {
  assert.strictEqual((await fetch(base + '/api/projects')).status, 401);
});

test('create, save, version, restore', async () => {
  const { cookie } = await login('ana', 'tiger42');
  const p = await (await call(cookie, '/projects', { method:'POST', body:JSON.stringify({ name:'Pong', data:{ v:1, n:1 } }) })).json();
  assert.ok(p.id);
  await call(cookie, '/projects/' + p.id, { method:'PUT', body:JSON.stringify({ data:{ v:1, n:2 } }) });
  await call(cookie, '/projects/' + p.id, { method:'PUT', body:JSON.stringify({ data:{ v:1, n:3 }, checkpoint:true, name:'Pong 2' }) });
  const got = await (await call(cookie, '/projects/' + p.id)).json();
  assert.deepStrictEqual(got.data, { v:1, n:3 });
  assert.strictEqual(got.name, 'Pong 2');
  const vs = await (await call(cookie, '/projects/' + p.id + '/versions')).json();
  assert.ok(vs.length >= 2, 'a checkpoint adds a version');
  const first = vs[vs.length - 1];
  await call(cookie, '/projects/' + p.id + '/restore/' + first.id, { method:'POST' });
  const back = await (await call(cookie, '/projects/' + p.id)).json();
  assert.deepStrictEqual(back.data, (await (await call(cookie, '/projects/' + p.id + '/versions/' + first.id)).json()).data);
  const after = await (await call(cookie, '/projects/' + p.id + '/versions')).json();
  assert.ok(after.some(v => v.label === 'before restore'), 'the replaced work is kept');
});

test('a student in another period cannot see or change your project; a teacher can open and fix it', async () => {
  const a = await login('ana', 'tiger42'), b = await login('cara', 'fox77'), t = await login('teach', 'apple-pear');
  const p = await (await call(a.cookie, '/projects', { method:'POST', body:JSON.stringify({ name:'Secret', data:{ s:1 } }) })).json();
  assert.strictEqual((await call(b.cookie, '/projects/' + p.id)).status, 404);
  assert.strictEqual((await call(b.cookie, '/projects/' + p.id, { method:'PUT', body:'{"data":{}}' })).status, 404);
  const seen = await (await call(t.cookie, '/projects/' + p.id)).json();
  assert.strictEqual(seen.readOnly, true);
  assert.strictEqual(seen.canEdit, true);
  assert.strictEqual(seen.ownerName, 'Ana');
  // the teacher's change saves, and the student's own work is kept in history first
  assert.strictEqual((await call(t.cookie, '/projects/' + p.id, { method:'PUT', body:JSON.stringify({ data:{ s:2 } }) })).status, 200);
  await call(t.cookie, '/projects/' + p.id, { method:'PUT', body:JSON.stringify({ data:{ s:3 } }) });
  const vs = await (await call(a.cookie, '/projects/' + p.id + '/versions')).json();
  assert.deepStrictEqual(vs.map(v => v.label).slice(0, 3), ['teacher edit', 'before teacher edit', 'created']);
  assert.deepStrictEqual((await (await call(a.cookie, '/projects/' + p.id)).json()).data, { s:3 });
  assert.strictEqual((await call(t.cookie, '/projects/' + p.id, { method:'DELETE' })).status, 403, 'only the owner deletes');
  assert.strictEqual((await call(a.cookie, '/admin/overview')).status, 403);
});

test('dashboard: progress per student, add accounts, turn one off', async () => {
  const t = await login('teach', 'apple-pear');
  const a = await login('ana', 'tiger42');
  await call(a.cookie, '/projects', { method:'POST', body:JSON.stringify({ name:'Big', data:{ targets:[{ isStage:true, scripts:[] },
    { scripts:[{ blocks:[{ op:'event_whenflagclicked' }, { op:'control_forever', body:[{ op:'motion_movesteps', inputs:{ STEPS:{ op:'operator_random' } } }] }] }] }] } }) });
  const rows = await (await call(t.cookie, '/admin/overview')).json();
  const ana = rows.find(r => r.username === 'ana');
  assert.strictEqual(ana.blocks, 4, 'blocks of the biggest project, reporters included');
  assert.ok(ana.last_login && ana.projects >= 1 && ana.recent >= 1);
  const made = await (await call(t.cookie, '/admin/users', { method:'POST', body:JSON.stringify({ name:'Ana Lopez', period:'2' }) })).json();
  assert.strictEqual(made.username, 'anal', 'ana is taken, so more of the last name');
  assert.match(made.password, /^[a-z]+\d\d$/);
  assert.strictEqual((await login('anal', made.password)).status, 200);
  const tt = await (await call(t.cookie, '/admin/users', { method:'POST', body:JSON.stringify({ name:'Emily Teach', role:'teacher' }) })).json();
  assert.strictEqual(tt.role, 'teacher');
  assert.strictEqual((await call((await login(tt.username, tt.password)).cookie, '/admin/overview')).status, 200);
  await call(t.cookie, '/admin/students/anal/disable', { method:'POST', body:'{"disabled":true}' });
  assert.strictEqual((await login('anal', made.password)).status, 403);
  await call(t.cookie, '/admin/students/anal/disable', { method:'POST', body:'{"disabled":false}' });
  assert.strictEqual((await login('anal', made.password)).status, 200);
  assert.strictEqual((await call(t.cookie, '/admin/students/teach/disable', { method:'POST', body:'{"disabled":true}' })).status, 400);
  // a Block Helper tip: only a teacher sets it, the student reads it from /me, empty clears it
  const anal = (await login('anal', made.password)).cookie;
  assert.strictEqual((await call(anal, '/admin/students/anal/tip', { method:'POST', body:'{"tip":"x"}' })).status, 403);
  await call(t.cookie, '/admin/students/anal/tip', { method:'POST', body:JSON.stringify({ tip:'Try a glide block.\nWhat is your y on the ground?' }) });
  assert.strictEqual((await (await call(anal, '/me')).json()).tip, 'Try a glide block.\nWhat is your y on the ground?');
  assert.strictEqual((await (await call(t.cookie, '/admin/overview')).json()).find(r => r.username === 'anal').tip, 'Try a glide block.\nWhat is your y on the ground?');
  await call(t.cookie, '/admin/students/anal/tip', { method:'POST', body:'{"tip":""}' });
  assert.strictEqual((await (await call(anal, '/me')).json()).tip, null);
});

test('deleted projects can be brought back', async () => {
  const { cookie } = await login('ben', 'owl11');
  const p = await (await call(cookie, '/projects', { method:'POST', body:JSON.stringify({ name:'Oops', data:{} }) })).json();
  await call(cookie, '/projects/' + p.id, { method:'DELETE' });
  assert.ok(!(await (await call(cookie, '/projects')).json()).some(x => x.id === p.id));
  assert.ok((await (await call(cookie, '/projects/trash')).json()).some(x => x.id === p.id));
  await call(cookie, '/projects/' + p.id + '/undelete', { method:'POST' });
  assert.ok((await (await call(cookie, '/projects')).json()).some(x => x.id === p.id));
});

test('assets: pictures and sounds go in, by content hash; other types do not', async () => {
  const { cookie } = await login('ana', 'tiger42');
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  const r = await call(cookie, '/assets', { method:'POST', headers:{ 'Content-Type':'image/png' }, body:png });
  const { id } = await r.json();
  assert.match(id, /^[a-f0-9]{64}$/);
  const again = await (await call(cookie, '/assets', { method:'POST', headers:{ 'Content-Type':'image/png' }, body:png })).json();
  assert.strictEqual(again.id, id);
  const got = await fetch(base + '/api/assets/' + id);
  assert.strictEqual(got.headers.get('content-type'), 'image/png');
  assert.strictEqual((await call(cookie, '/assets', { method:'POST', headers:{ 'Content-Type':'audio/mpeg' }, body:Buffer.from('ID3') })).status, 200);
  assert.strictEqual((await call(cookie, '/assets', { method:'POST', headers:{ 'Content-Type':'text/html' }, body:'<script>' })).status, 415);
  assert.strictEqual((await fetch(base + '/api/assets', { method:'POST', headers:{ 'Content-Type':'image/png' }, body:png })).status, 401);
});

test('the tour: a step number while it runs, then done or skipped', async () => {
  const { cookie } = await login('ana', 'tiger42');
  assert.strictEqual((await (await call(cookie, '/me')).json()).tutorial, null);
  await call(cookie, '/me/tutorial', { method:'POST', body:'{"state":"7"}' });
  assert.strictEqual((await (await call(cookie, '/me')).json()).tutorial, '7');
  await call(cookie, '/me/tutorial', { method:'POST', body:'{"state":"done"}' });
  assert.strictEqual((await login('ana', 'tiger42')).status, 200);
  assert.strictEqual((await (await call(cookie, '/me')).json()).tutorial, 'done');
  assert.strictEqual((await call(cookie, '/me/tutorial', { method:'POST', body:'{"state":"<x>"}' })).status, 400);
});

test('wrong passwords never lock a student out (no cool-down)', async () => {
  for(let i = 0; i < 12; i++) await login('ben', 'wrong' + i);
  assert.strictEqual((await login('ben', 'owl11')).status, 200);
});

test('version history is thinned, never unbounded', () => {
  const { thin, MAX_VERSIONS } = require('../server/store');
  const vs = Array.from({ length:200 }, (_, i) => ({ id:String(i), created:new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString() }));
  thin(vs);
  assert.strictEqual(vs.length, MAX_VERSIONS);
  assert.strictEqual(vs[0].id, '0', 'the first version stays');
  assert.strictEqual(vs[vs.length - 1].id, '199', 'the newest stays');
});

/* the Block Helper's AI, with a pretend Groq/OpenRouter in place of fetch */
const GAME = { targets:[
  { name:'Stage', isStage:true, costumes:['sky'], sounds:['pop'], vars:['score'], lists:[], messages:['message1'], scripts:[] },
  { name:'Kitty', costumes:['cat-a', 'cat-b'], sounds:['meow'], vars:[], lists:[],
    scripts:[[{ op:'event_whenflagclicked', args:{}, inputs:{} }, { op:'motion_gotoxy', args:{ X:0, Y:-100 }, inputs:{} }]] },
  { name:'Dog', costumes:['dog'], sounds:[], vars:[], lists:[], scripts:[] }] };
function fakeAI(handler){
  const real = global.fetch, sent = [];
  global.fetch = async (url, opts) => {
    const host = String(url).startsWith('https://api.groq.com/') ? 'groq' : String(url).startsWith('https://openrouter.ai/') ? 'openrouter' : null;
    if(!host) return real(url, opts);
    const body = JSON.parse(opts.body);
    sent.push({ host, ...body });
    const r = handler(host, body, sent.length);
    if(typeof r === 'number') return new Response(r === 429 && host === 'openrouter' ? '{"error":{"message":"free-models-per-day"}}' : '{}', { status:r });
    return new Response(JSON.stringify({ choices:[{ message:{ content: typeof r === 'string' ? r : JSON.stringify(r) } }] }), { status:200 });
  };
  return { sent, restore(){ global.fetch = real; } };
}
const askAI = (cookie, q, extra={}) => call(cookie, '/helper/ask', { method:'POST', body:JSON.stringify({ q, game:GAME, sprite:'Kitty', lang:'en', ...extra }) });

test('block helper AI: off without a key; the model sees the blocks and the project, never who asked', async () => {
  const ana = await login('ana', 'tiger42');
  assert.strictEqual((await askAI(ana.cookie, 'how do i jump')).status, 503);
  assert.strictEqual((await fetch(base + '/api/helper/ask', { method:'POST', body:'{"q":"hi"}' })).status, 401);

  process.env.GROQ_API_KEY = 'g';
  const ai = fakeAI(() => ({ text:'Jump with the space key.', tip:'Change 80 to jump higher.', steps:[{ sprite:'Kitty', say:'Jump up and come back down.', script:[
    { op:'event_whenflagclicked' },
    { op:'motion_changeyby', DY:80 }, { op:'control_wait', DURATION:0.3 }, { op:'motion_changeyby', DY:-80 }] }] }));
  try {
    const r = await askAI(ana.cookie, 'how do i make kitty jump', { history:[{ q:'hello', a:'Hi!' }] });
    assert.strictEqual(r.status, 200);
    const a = await r.json();
    assert.strictEqual(a.text, 'Jump with the space key.');
    assert.strictEqual(a.steps[0].sprite, 'Kitty');
    assert.deepStrictEqual(a.steps[0].blocks.map(b => b.op), ['event_whenflagclicked', 'motion_changeyby', 'control_wait', 'motion_changeyby']);
    assert.strictEqual(a.steps[0].blocks[1].args.DY, '80');
    const prompt = JSON.stringify(ai.sent[0].messages);
    assert.match(prompt, /motion_movesteps \(stack\): move \[STEPS:num\] steps/, 'every block, with its slots');
    assert.match(prompt, /Sprite \\"Kitty\\" \(open in the editor now\)/);
    assert.match(prompt, /cat-a, cat-b/);
    assert.match(prompt, /when ⚑ clicked \/ go to x: \(0\) y: \(-100\)/, 'the scripts already there');
    assert.match(prompt, /variables for all sprites: score/);
    assert.strictEqual(ai.sent[0].messages[1].content, 'hello', 'the chat so far');
    assert.doesNotMatch(prompt, /\bAna\b|"ana"/, 'no name or username leaves the server');
  } finally { ai.restore(); delete process.env.GROQ_API_KEY; }
});

test('block helper AI: made-up blocks are sent back once to fix, and what is still wrong is left out', async () => {
  const ana = await login('ana', 'tiger42');
  process.env.GROQ_API_KEY = 'g';
  const bad = { text:'x', steps:[{ sprite:'Kitty', script:[
    { op:'event_whenflagclicked' },
    { op:'motion_jump', HEIGHT:10 },                                      // no such block
    { op:'control_if', CONDITION:'yes', do:[{ op:'motion_xposition' }] },  // text in a true/false hole; a reporter on its own
    { op:'event_whenkeypressed', KEY_OPTION:'space' },                    // a hat in the middle
    { op:'control_forever', do:[{ op:'motion_movesteps', STEPS:{ op:'sensing_mousex' }, SPEED:2 },  // no SPEED slot
      { op:'control_stop', STOP_OPTION:'everything' }] },                 // not a menu choice
    { op:'looks_show' }] }] };                                            // nothing goes under forever
  const ai = fakeAI((host, body, n) => n === 1 ? bad : 'Sure! ' + JSON.stringify(bad));
  try {
    const a = await (await askAI(ana.cookie, 'jump')).json();
    assert.strictEqual(ai.sent.length, 2, 'asked once to fix it');
    assert.match(ai.sent[1].messages.at(-1).content, /there is no block "motion_jump"/);
    const ops = []; (function walk(l){ for(const b of l){ ops.push(b.op); Object.values(b.inputs).forEach(x => walk([x])); walk(b.body || []); } })(a.steps[0].blocks);
    assert.deepStrictEqual(ops, ['event_whenflagclicked', 'control_if', 'control_forever', 'motion_movesteps', 'sensing_mousex', 'control_stop']);
    const forever = a.steps[0].blocks[2];
    assert.ok(!('SPEED' in forever.body[0].args));
    assert.ok(!('STOP_OPTION' in forever.body[1].args), 'a bad menu choice is dropped (the editor puts the default)');
    assert.strictEqual(a.steps[0].blocks.length, 3);
  } finally { ai.restore(); delete process.env.GROQ_API_KEY; }
});

test('block helper AI: Groq first, OpenRouter when Groq is out, and OpenRouter stops once its day is used up', async () => {
  const ana = await login('ana', 'tiger42');
  const ok = host => ({ text:'from ' + host, steps:[] });
  let groq = 200, router = 200;
  const ai = fakeAI(host => (host === 'groq' ? groq : router) === 200 ? ok(host) : (host === 'groq' ? groq : router));
  process.env.GROQ_API_KEY = 'g'; process.env.OPENROUTER_API_KEY = 'o';
  try {
    assert.strictEqual((await (await askAI(ana.cookie, 'q1')).json()).text, 'from groq');
    assert.deepStrictEqual(ai.sent.map(s => s.model), ['openai/gpt-oss-120b']);

    ai.sent.length = 0; groq = 429;
    assert.strictEqual((await (await askAI(ana.cookie, 'q2')).json()).text, 'from openrouter');
    assert.strictEqual(ai.sent.filter(s => s.host === 'groq').length, 3, 'every Groq model is tried first');

    ai.sent.length = 0; router = 429;
    assert.strictEqual((await askAI(ana.cookie, 'q3')).status, 502);
    assert.strictEqual(ai.sent.filter(s => s.host === 'openrouter').length, 1, 'no point asking other OpenRouter models');
  } finally { ai.restore(); delete process.env.GROQ_API_KEY; delete process.env.OPENROUTER_API_KEY; }
});

test('game design packet: save, read back, only a teacher approves', async () => {
  const { cookie } = await login('ana', 'tiger42');
  assert.deepStrictEqual(await (await call(cookie, '/design')).json(), { data:null });
  const put = await call(cookie, '/design', { method:'PUT', body:JSON.stringify({ data:{ step:2, done:['research'], answers:{ title:'Space Cats' }, approved:true } }) });
  assert.strictEqual(put.status, 200);
  let got = await (await call(cookie, '/design')).json();
  assert.strictEqual(got.data.answers.title, 'Space Cats');
  assert.strictEqual(got.data.approved, false);                       // a student cannot approve their own idea
  assert.strictEqual((await call(cookie, '/admin/designs')).status, 403);

  const t = await login('teach', 'apple-pear');
  const list = await (await call(t.cookie, '/admin/designs')).json();
  const row = list.find(r => r.username === 'ana');
  assert.strictEqual(row.title, 'Space Cats');
  assert.strictEqual(row.done, 1);
  await call(t.cookie, '/admin/designs/ana/approve', { method:'POST', body:JSON.stringify({ approved:true }) });
  const one = await (await call(t.cookie, '/admin/designs/ana')).json();
  assert.strictEqual(one.data.approved, true);

  await call(cookie, '/design', { method:'PUT', body:JSON.stringify({ data:{ step:3, answers:{ title:'Space Cats 2' } } }) });
  got = await (await call(cookie, '/design')).json();
  assert.strictEqual(got.data.approved, true);                        // the student's next save keeps it
  assert.strictEqual(got.data.answers.title, 'Space Cats 2');
});

test('game design packet: a save from an out-of-date copy is refused', async () => {
  const { cookie } = await login('ana', 'tiger42');
  const put = (data, base) => call(cookie, '/design', { method:'PUT', body:JSON.stringify({ data, base }) });
  assert.strictEqual((await put({ savedAt:100, answers:{ title:'A' } }, 0)).status, 200);
  assert.strictEqual((await put({ savedAt:200, answers:{ title:'B' } }, 100)).status, 200);       // computer 1 keeps going
  const stale = await put({ savedAt:150, answers:{ title:'old' } }, 100);                        // computer 2 still has the first copy
  assert.strictEqual(stale.status, 409);
  assert.strictEqual((await stale.json()).data.answers.title, 'B');
});

test('learn progress only grows, and teachers see it', async () => {
  const { cookie } = await login('ana', 'tiger42');
  const put = data => call(cookie, '/learn', { method:'PUT', body:JSON.stringify({ data }) });
  await put({ levels:{ 'steps-1':{ stars:3 }, 'steps-2':{ stars:1 } }, words:{ secs:90, mistakes:2 } });
  await put({ levels:{ 'steps-1':{ stars:1 }, 'steps-2':{ stars:2 }, 'bad id':{ stars:3 } }, words:{ secs:120, mistakes:0 } });
  const got = (await (await call(cookie, '/learn')).json()).data;
  assert.deepStrictEqual(got.levels, { 'steps-1':{ stars:3 }, 'steps-2':{ stars:2 } });
  assert.strictEqual(got.words.secs, 90);
  assert.strictEqual((await call(cookie, '/admin/learn')).status, 403);
  const t = await login('teach', 'apple-pear');
  const row = (await (await call(t.cookie, '/admin/learn')).json()).find(r => r.username === 'ana');
  assert.strictEqual(row.levels, 2); assert.strictEqual(row.stars, 5); assert.strictEqual(row.byChapter.steps, 2);
});

test('HTML scores keep the best, the page is kept, and learn stars are not touched', async () => {
  const { cookie } = await login('ana', 'tiger42');
  const put = data => call(cookie, '/learn', { method:'PUT', body:JSON.stringify({ data }) });
  await put({ html:{ acts:{ cards:{ best:80 } } } });
  await put({ html:{ acts:{ cards:{ best:50 }, type:{ best:140 }, 'Bad id':{ best:9 } }, page:'<h1>Ana</h1>' } });
  const got = (await (await call(cookie, '/learn')).json()).data;
  assert.deepStrictEqual(got.html.acts, { cards:{ best:80, n:2 }, type:{ best:100, n:1 } });
  assert.strictEqual(got.html.page, '<h1>Ana</h1>');
  assert.strictEqual(got.levels['steps-1'].stars, 3);
  const t = await login('teach', 'apple-pear');
  const row = (await (await call(t.cookie, '/admin/learn')).json()).find(r => r.username === 'ana');
  assert.strictEqual(row.html.cards.best, 80);
});

test('block helper AI: blocks nested inside a hat are moved under it', () => {
  const ai = require('../server/ai');
  const r = ai.check({ text:'x', steps:[{ sprite:'Alien', script:[{ op:'event_whenflagclicked', do:[{ op:'looks_show' }, { op:'control_forever', do:[{ op:'motion_movesteps', STEPS:2 }] }] }] }] });
  assert.deepStrictEqual(r.errors, []);
  assert.deepStrictEqual(r.answer.steps[0].blocks.map(b => b.op), ['event_whenflagclicked', 'looks_show', 'control_forever']);
  assert.strictEqual(r.answer.steps[0].blocks[2].body[0].op, 'motion_movesteps');
});

test('block helper AI: names are held to the project, and "when key pressed" is never suggested', () => {
  const ai = require('../server/ai');
  const r = ai.check({ text:'x', newSprites:['Coin'], steps:[{ sprite:'kitty', script:[
    { op:'event_whenflagclicked' },
    { op:'looks_switchcostumeto', COSTUME:'Cat B' },                                                  // -> cat-b
    { op:'control_if', CONDITION:{ op:'sensing_touchingobject', TOUCHINGOBJECTMENU:'dog' } },        // -> Dog
    { op:'control_if', CONDITION:{ op:'sensing_touchingobject', TOUCHINGOBJECTMENU:'Coin' } },       // to make, and said so
    { op:'control_if', CONDITION:{ op:'sensing_touchingobject', TOUCHINGOBJECTMENU:'Bird' } },       // made up
    { op:'sound_play', SOUND_MENU:'boing' },                                                          // Kitty has meow
    { op:'data_changevariableby', VARIABLE:'Score', VALUE:1 }] },                                     // -> score
    { sprite:'Laser', script:[{ op:'event_whenkeypressed', KEY_OPTION:'space' }, { op:'looks_show' }] }] }, GAME);
  const [kitty, laser] = r.answer.steps;
  assert.strictEqual(kitty.sprite, 'Kitty');
  assert.strictEqual(kitty.blocks[1].args.COSTUME, 'cat-b');
  assert.strictEqual(kitty.blocks[2].inputs.CONDITION.args.TOUCHINGOBJECTMENU, 'Dog');
  assert.strictEqual(kitty.blocks[6].args.VARIABLE, 'score');
  assert.ok(r.errors.some(e => /no sprite "Bird"/.test(e)));
  assert.ok(r.errors.some(e => /Kitty has no sound "boing" \(it has: meow\)/.test(e)));
  assert.ok(!r.errors.some(e => /"Coin"/.test(e)), 'a sprite the answer says to make is fine');
  assert.ok(r.errors.some(e => /no block "event_whenkeypressed"/.test(e)));
  assert.deepStrictEqual(laser.blocks.map(b => b.op), ['looks_show']);
  assert.deepStrictEqual(r.answer.make.sprites.sort(), ['Bird', 'Coin']);
  assert.ok(!require('../server/ai').blockCatalog().includes('event_whenkeypressed'));
});

test('Class Games: a classmate can play your game read-only and leave one feedback slip', async () => {
  const a = await login('ana', 'tiger42'), b = await login('dev', 'bear55'), c = await login('cara', 'fox77'), t = await login('teach', 'apple-pear');
  const p = await (await call(a.cookie, '/projects', { method:'POST', body:JSON.stringify({ name:'Frog Run',
    data:{ targets:[{ isStage:true, scripts:[] }, { scripts:[{ blocks:[{ op:'event_whenflagclicked' }] }] }] } }) })).json();
  // dev (same period) sees it in Class Games and can open it, read only
  const cls = await (await call(b.cookie, '/class/games')).json();
  assert.strictEqual(cls.period, '2');
  assert.ok(cls.people.find(u => u.username === 'ana').projects.some(x => x.id === p.id));
  assert.ok(!cls.people.some(u => u.username === 'cara'), 'only my period');
  const seen = await (await call(b.cookie, '/projects/' + p.id)).json();
  assert.strictEqual(seen.readOnly, true);
  assert.strictEqual(seen.canEdit, false);
  // ...but can never change it, see its history, or delete it
  assert.strictEqual((await call(b.cookie, '/projects/' + p.id, { method:'PUT', body:'{"data":{}}' })).status, 404);
  assert.strictEqual((await call(b.cookie, '/projects/' + p.id, { method:'DELETE' })).status, 404);
  assert.strictEqual((await call(b.cookie, '/projects/' + p.id + '/versions')).status, 404);
  assert.deepStrictEqual((await (await call(a.cookie, '/projects/' + p.id)).json()).data.targets.length, 2, 'unchanged');
  // a feedback slip: saved cleaned, one per reviewer (a second save replaces it)
  const slip = { checks:{ moves:'yes', enemy:'no', lose:'maybe' }, ratings:{ fun:4, look:9 }, level:1,
    texts:{ liked:'The frog jumps!', next:'Add a snake that chases', bug:'' }, extra:'x' };
  assert.strictEqual((await call(b.cookie, '/feedback/' + p.id, { method:'PUT', body:JSON.stringify({ data:slip }) })).status, 200);
  const back = await (await call(b.cookie, '/feedback/' + p.id)).json();
  assert.deepStrictEqual(back.data, { checks:{ moves:'yes', enemy:'no', lose:'maybe' }, ratings:{}, texts:{ liked:'The frog jumps!', next:'Add a snake that chases' }, level:1 });
  await call(b.cookie, '/feedback/' + p.id, { method:'PUT', body:JSON.stringify({ data:{ ...slip, level:2 } }) });
  assert.strictEqual((await (await call(b.cookie, '/class/games')).json()).people.find(u => u.username === 'ana').projects.find(x => x.id === p.id).slips, 1);
  // not on your own game, not from another period
  assert.strictEqual((await call(a.cookie, '/feedback/' + p.id, { method:'PUT', body:JSON.stringify({ data:slip }) })).status, 400);
  assert.strictEqual((await call(c.cookie, '/feedback/' + p.id, { method:'PUT', body:JSON.stringify({ data:slip }) })).status, 403);
  // ana reads what she got, with names; the teacher sees the period
  const got = await (await call(a.cookie, '/feedback/received')).json();
  assert.strictEqual(got.length, 1);
  assert.strictEqual(got[0].reviewerName, 'Dev');
  assert.strictEqual(got[0].game, 'Frog Run');
  assert.strictEqual(got[0].data.level, 2);
  assert.strictEqual(got[0].complete, false);
  assert.strictEqual((await (await call(t.cookie, '/admin/feedback?period=2')).json()).length, 1);
  assert.strictEqual((await call(b.cookie, '/admin/feedback')).status, 403);
  // Game Feedback counts a slip once it is filled out all the way
  assert.deepStrictEqual((await (await call(b.cookie, '/class/games')).json()).given, []);
  const full = { checks:{ moves:'a', enemy:'b', lose:'c', win:'d', score:'e', more:'f' }, level:4, texts:{ liked:'jumps', next:'a snake' } };
  await call(b.cookie, '/feedback/' + p.id, { method:'PUT', body:JSON.stringify({ data:full }) });
  assert.deepStrictEqual((await (await call(b.cookie, '/class/games')).json()).given, [p.id]);
  const dev = (await (await call(t.cookie, '/room/2/grades')).json()).find(r => r.username === 'dev');
  assert.deepStrictEqual(dev.slips, [{ project:p.id, game:'Frog Run', owner:'Ana' }]);
  // taking the game off the list removes my slip on it
  assert.strictEqual((await call(b.cookie, '/feedback/' + p.id, { method:'DELETE' })).status, 200);
  assert.deepStrictEqual((await (await call(b.cookie, '/class/games')).json()).given, []);
});

test('a locked period can open and play its games but not change them', async () => {
  const s = await login('cara', 'fox77'), t = await login('teach', 'apple-pear');
  const p = await (await call(s.cookie, '/projects', { method:'POST', body:JSON.stringify({ name:'Locked Game', data:{ targets:[{ isStage:true, scripts:[] }] } }) })).json();
  assert.strictEqual((await call(s.cookie, '/admin/lock', { method:'POST', body:'{"period":"3","locked":true}' })).status, 403, 'students cannot lock');
  assert.strictEqual((await call(t.cookie, '/admin/lock', { method:'POST', body:'{"period":"3","locked":true}' })).status, 200);
  assert.deepStrictEqual(await (await call(t.cookie, '/admin/lock')).json(), ['3']);
  const seen = await (await call(s.cookie, '/projects/' + p.id)).json();
  assert.strictEqual(seen.readOnly, true); assert.strictEqual(seen.locked, true);
  assert.strictEqual((await call(s.cookie, '/projects/' + p.id, { method:'PUT', body:'{"data":{}}' })).status, 403);
  assert.strictEqual((await call(s.cookie, '/projects/' + p.id, { method:'DELETE' })).status, 403);
  assert.strictEqual((await call(s.cookie, '/projects', { method:'POST', body:'{"name":"x"}' })).status, 403);
  assert.strictEqual((await call(t.cookie, '/projects/' + p.id, { method:'PUT', body:JSON.stringify({ name:'Teacher can' }) })).status, 200, 'the teacher still can');
  await call(t.cookie, '/admin/lock', { method:'POST', body:'{"period":"3","locked":false}' });
  assert.strictEqual((await call(s.cookie, '/projects/' + p.id, { method:'PUT', body:JSON.stringify({ name:'Mine again' }) })).status, 200);
});

test('Classroom: teacher posts and sets due dates, a student sees only their own class', async () => {
  const t = await login('teach', 'apple-pear');
  const tc = (path, body, method='POST') => call(t.cookie, path, { method, body:JSON.stringify(body) });
  const rooms = await (await call(t.cookie, '/room')).json();
  assert.ok(rooms.includes('2') && rooms.includes('3'));
  const posted = await (await tc('/room/2/posts', { text:'  Hello class  ' })).json();
  assert.strictEqual(posted.posts[0].text, 'Hello class');
  await tc('/room/2/work/html', { due:'2026-11-03', hidden:false }, 'PUT');
  await tc('/room/2/work/scratch', { hidden:true, due:'not a date' }, 'PUT');
  const ana = await login('ana', 'tiger42');
  assert.deepStrictEqual(await (await call(ana.cookie, '/room')).json(), ['2']);
  const room = await (await call(ana.cookie, '/room/2')).json();
  assert.strictEqual(room.posts.length, 1);
  assert.deepStrictEqual(room.work, { html:{ hidden:false, due:'2026-11-03' }, scratch:{ hidden:true, due:null } });
  assert.strictEqual((await call(ana.cookie, '/room/3')).status, 403);
  assert.strictEqual((await call(ana.cookie, '/room/2/posts', { method:'POST', body:JSON.stringify({ text:'hi' }) })).status, 403);
  assert.strictEqual((await call(ana.cookie, '/room/2/grades')).status, 403);
  const grades = await (await call(t.cookie, '/room/2/grades')).json();
  assert.ok(!grades.some(g => g.username === 'cara'));
  assert.strictEqual(grades.find(g => g.username === 'ana').learn.html.cards.best, 80);
  const gone = await (await tc('/room/2/posts/' + posted.posts[0].id, {}, 'DELETE')).json();
  assert.strictEqual(gone.posts.length, 0);
});

test('Assignments: a teacher makes one, a student attaches an HTML file and turns it in, the teacher sees it by name', async () => {
  const t = await login('teach', 'apple-pear');
  const tc = (path, body, method='POST') => call(t.cookie, path, { method, body:JSON.stringify(body) });
  const room = await (await tc('/room/2/assignments', { title:'About me page', text:'Make a page', topic:'web', due:'2026-11-03' })).json();
  const a = room.assignments.find(x => x.title === 'About me page');
  assert.ok(a && a.id && a.due === '2026-11-03' && a.topic === 'web');
  const ana = await login('ana', 'tiger42');
  const sc = (path, body, method='POST') => call(ana.cookie, '/room/2/assignments/' + a.id + path, { method, body:JSON.stringify(body) });
  assert.strictEqual((await sc('/files', { name:'empty.html', html:'   ' })).status, 400);
  const added = await (await sc('/files', { name:'me<>.html', html:'<h1>Ana</h1>' })).json();
  assert.strictEqual(added.files[0].name, 'me.html');
  const done = await (await sc('/turnin', { on:true })).json();
  assert.ok(done.turnedIn && done.at);
  assert.strictEqual((await sc('/files', { name:'x.html', html:'<p>late</p>' })).status, 409);     // unsubmit first
  const cara = await login('cara', 'fox77');
  assert.strictEqual((await call(cara.cookie, '/room/2/assignments/' + a.id + '/work')).status, 403);
  const list = await (await call(t.cookie, '/room/2/assignments/' + a.id + '/work')).json();
  const row = list.find(r => r.username === 'ana');
  assert.ok(row.turnedIn && row.name === 'Ana');
  assert.ok(list.find(r => r.username === 'ben') && !list.some(r => r.username === 'cara'));
  const file = await (await call(t.cookie, '/room/2/assignments/' + a.id + '/work/ana/files/' + row.files[0].id)).json();
  assert.strictEqual(file.html, '<h1>Ana</h1>');
  assert.strictEqual((await call((await login('dev', 'bear55')).cookie, '/room/2/assignments/' + a.id + '/work/ana/files/' + row.files[0].id)).status, 403);
  const grades = await (await call(t.cookie, '/room/2/grades')).json();
  assert.ok(grades.find(g => g.username === 'ana').subs[a.id].turnedIn);
  const gone = await (await tc('/room/2/assignments/' + a.id, {}, 'DELETE')).json();
  assert.ok(!gone.assignments.some(x => x.id === a.id));
});

test('Assignments for one student: only that student sees it, and only they are on the teacher\'s list', async () => {
  const t = await login('teach', 'apple-pear');
  const tc = (path, body, method='POST') => call(t.cookie, path, { method, body:JSON.stringify(body) });
  const room = await (await tc('/room/2/assignments', { title:'Catch-up', text:'Just you', to:['ana', 'cara', 'nobody'] })).json();
  const a = room.assignments.find(x => x.title === 'Catch-up');
  assert.deepStrictEqual(a.to, ['ana']);                                   // cara is in period 3; nobody does not exist
  assert.ok(room.students.some(k => k.username === 'dev'));
  const ana = await login('ana', 'tiger42'), dev = await login('dev', 'bear55');
  assert.ok((await (await call(ana.cookie, '/room/2')).json()).assignments.some(x => x.id === a.id));
  const devRoom = await (await call(dev.cookie, '/room/2')).json();
  assert.ok(!devRoom.assignments.some(x => x.id === a.id) && !devRoom.students);
  assert.strictEqual((await call(dev.cookie, '/room/2/assignments/' + a.id + '/work')).status, 404);
  const list = await (await call(t.cookie, '/room/2/assignments/' + a.id + '/work')).json();
  assert.deepStrictEqual(list.map(r => r.username), ['ana']);
  const all = await (await tc('/room/2/assignments/' + a.id, { title:'Catch-up', to:[] }, 'PUT')).json();
  assert.deepStrictEqual(all.assignments.find(x => x.id === a.id).to, []);
  await tc('/room/2/assignments/' + a.id, {}, 'DELETE');
});

test('Grading: points on the assignment, the teacher grades and comments, the student sees both and can reply', async () => {
  const t = await login('teach', 'apple-pear');
  const tc = (path, body, method='POST') => call(t.cookie, path, { method, body:JSON.stringify(body) });
  const room = await (await tc('/room/2/assignments', { title:'Graded page', points:20 })).json();
  const a = room.assignments.find(x => x.title === 'Graded page');
  assert.strictEqual(a.points, 20);
  const w = '/room/2/assignments/' + a.id + '/work/';
  assert.strictEqual((await tc(w + 'ana/grade', { grade:-3 }, 'PUT')).status, 400);
  assert.strictEqual((await tc(w + 'cara/grade', { grade:5 }, 'PUT')).status, 404);       // not in period 2
  const g = await (await tc(w + 'ana/grade', { grade:17.5 }, 'PUT')).json();
  assert.strictEqual(g.grade, 17.5);
  await tc(w + 'ana/comments', { text:'Nice heading! Add a list.' });
  const ana = await login('ana', 'tiger42');
  const mine = await (await call(ana.cookie, '/room/2/assignments/' + a.id + '/work')).json();
  assert.strictEqual(mine.grade, 17.5);
  assert.strictEqual(mine.comments[0].text, 'Nice heading! Add a list.');
  assert.strictEqual((await call(ana.cookie, w + 'ana/grade', { method:'PUT', body:'{"grade":20}' })).status, 403);
  const reply = await (await call(ana.cookie, w + 'ana/comments', { method:'POST', body:JSON.stringify({ text:'Thank you' }) })).json();
  assert.strictEqual(reply.comments.length, 2);
  assert.strictEqual((await call(ana.cookie, w + 'dev/comments', { method:'POST', body:JSON.stringify({ text:'hi' }) })).status, 403);
  // turning in keeps the grade; the Grades tab gets it too
  await call(ana.cookie, '/room/2/assignments/' + a.id + '/files', { method:'POST', body:JSON.stringify({ name:'p.html', html:'<p>x</p>' }) });
  assert.strictEqual((await (await call(ana.cookie, '/room/2/assignments/' + a.id + '/turnin', { method:'POST', body:'{"on":true}' })).json()).grade, 17.5);
  const grades = await (await call(t.cookie, '/room/2/grades')).json();
  assert.strictEqual(grades.find(r => r.username === 'ana').subs[a.id].grade, 17.5);
  assert.strictEqual((await (await tc(w + 'ana/grade', { grade:null }, 'PUT')).json()).grade, null);
});

test('game design packet: turning it in locks it; only a teacher gives it back', async () => {
  const { cookie } = await login('ana', 'tiger42');
  const save = title => call(cookie, '/design', { method:'PUT', body:JSON.stringify({ data:{ answers:{ title } } }) });
  assert.strictEqual((await save('Locked Cats')).status, 200);
  assert.strictEqual((await call(cookie, '/design/turnin', { method:'POST', body:'{}' })).status, 200);
  assert.strictEqual((await save('Changed')).status, 423);                    // locked
  let got = await (await call(cookie, '/design')).json();
  assert.deepStrictEqual([got.data.turnedIn, got.data.answers.title], [true, 'Locked Cats']);
  assert.strictEqual((await call(cookie, '/admin/designs/ana/turnin', { method:'POST', body:'{"on":false}' })).status, 403);

  const t = await login('teach', 'apple-pear');
  const row = (await (await call(t.cookie, '/admin/designs')).json()).find(r => r.username === 'ana');
  assert.strictEqual(row.turnedIn, true);
  await call(t.cookie, '/admin/designs/ana/turnin', { method:'POST', body:'{"on":false}' });     // given back
  assert.strictEqual((await save('Changed')).status, 200);

  // the teacher turns in every student's packet at once (one period, or all)
  const all = await (await call(t.cookie, '/admin/designs/turnin', { method:'POST', body:'{"on":true}' })).json();
  assert.ok(all.n >= 1);
  assert.strictEqual((await save('Again')).status, 423);
  const grades = await (await call(t.cookie, '/room/' + row.period + '/grades')).json();
  assert.strictEqual(grades.find(r => r.username === 'ana').design.turnedIn, true);
  await call(t.cookie, '/admin/designs/turnin', { method:'POST', body:'{"on":false}' });
});

test('Game Design: the student turns in their game (the editor lock); the teacher gives it back', async () => {
  const { cookie } = await login('ana', 'tiger42');
  assert.strictEqual((await call(cookie, '/game/turnin', { method:'POST', body:'{}' })).status, 200);
  assert.strictEqual((await (await call(cookie, '/me')).json()).locked, true);
  assert.strictEqual((await call(cookie, '/admin/students/ana/lock', { method:'POST', body:'{"locked":false}' })).status, 403);
  const t = await login('teach', 'apple-pear');
  const me = await (await call(cookie, '/me')).json();
  let row = (await (await call(t.cookie, '/room/' + me.period + '/grades')).json()).find(r => r.username === 'ana');
  assert.strictEqual(row.locked, true);
  assert.ok(Array.isArray(row.games));
  await call(t.cookie, '/admin/students/ana/lock', { method:'POST', body:'{"locked":false}' });
  assert.strictEqual((await (await call(cookie, '/me')).json()).locked, false);
});

test('My Resume: saved with Learn; the teacher reads it; grades say how far it is', async () => {
  const { cookie } = await login('ana', 'tiger42'), t = await login('teach', 'apple-pear');
  const page = '<!DOCTYPE html><html><head><title>Ana</title><style></style></head><body><h1>[Ana]</h1><p><em>[headline]</em></p>'
    + '<h2>About Me</h2><p>[About me]</p><h2>Contact</h2><p>Email: [email]<br>School: [school]</p></body></html>';
  assert.strictEqual((await call(cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ site:page } } }) })).status, 200);
  await call(cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ acts:{ cwords:{ best:90 } } } } }) });   // other saves keep it
  assert.strictEqual((await (await call(cookie, '/learn')).json()).data.html.site, page);
  assert.strictEqual((await call(cookie, '/admin/site/ana')).status, 403);
  assert.deepStrictEqual(await (await call(t.cookie, '/admin/site/ana')).json(), { name:'Ana', html:page });
  const me = await (await call(cookie, '/me')).json();
  const row = (await (await call(t.cookie, '/room/' + me.period + '/grades')).json()).find(r => r.username === 'ana');
  assert.ok(['h1', 'br', 'oneh1', 'brackets'].every(id => row.learn.site.has.includes(id)));   // parts 1 and 2 done
  assert.strictEqual(row.learn.site.ok, false);                                     // the CSS (parts 3 and 4) is still to do
  assert.strictEqual(row.learn.html.cwords.best, 90);
  // turned in: it cannot change until it is unsubmitted
  await call(cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ siteIn:true } } }) });
  await call(cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ site:'changed' } } }) });
  let got = (await (await call(cookie, '/learn')).json()).data.html;
  assert.deepStrictEqual([got.site, typeof got.siteIn], [page, 'string']);
  assert.ok((await (await call(t.cookie, '/room/' + me.period + '/grades')).json()).find(r => r.username === 'ana').learn.site.in);
  await call(cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ siteIn:false } } }) });
  await call(cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ site:'changed' } } }) });
  got = (await (await call(cookie, '/learn')).json()).data.html;
  assert.deepStrictEqual([got.site, got.siteIn], ['changed', null]);
  assert.strictEqual((await fetch(base + '/resume')).status, 200);                  // the editor tab
});

test('My Resume hints: the teacher adds ✏️ To do comments to every started page not turned in', async () => {
  const ana = await login('ana', 'tiger42'), ben = await login('ben', 'owl11'), dev = await login('dev', 'bear55'), t = await login('teach', 'apple-pear');
  const page = '<!DOCTYPE html>\n<html>\n<head>\n<title>Ana</title>\n<style>\n</style>\n</head>\n<body>\n<h1>Ana</h1>\n<h2>About Me</h2>\n<p>Hi.</p>\n</body>\n</html>\n';
  await call(ana.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ site:page, siteIn:false } } }) });
  await call(ben.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ site:'' } } }) });
  await call(dev.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ site:page } } }) });
  await call(dev.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ siteIn:true } } }) });
  assert.strictEqual((await call(ana.cookie, '/room/2/hints', { method:'POST', body:'{}' })).status, 403);
  const r = await (await call(t.cookie, '/room/2/hints', { method:'POST', body:'{}' })).json();
  assert.deepStrictEqual(r.added.map(x => x.username), ['ana']);
  assert.ok(r.added[0].hints > 5);
  assert.ok(r.empty >= 1); assert.strictEqual(r.turnedIn, 1);                     // ben: nothing typed · dev: turned in
  const got = (await (await call(ana.cookie, '/learn')).json()).data.html;
  assert.ok(got.site.includes('<!-- ✏️ To do: Add a one-line headline in italics under your name -->'));
  assert.ok(got.siteLines.some(u => u === 'teach'));                                  // the History shows the teacher wrote those lines
  assert.strictEqual(((await (await call(dev.cookie, '/learn')).json()).data.html).site, page);   // turned in: not touched
  const again = await (await call(t.cookie, '/room/2/hints', { method:'POST', body:'{}' })).json();
  assert.deepStrictEqual([again.added.length, again.done], [0, 1]);                // nothing new: the hints never pile up
  assert.strictEqual((await (await call(ana.cookie, '/learn')).json()).data.html.site, got.site);
  // only some students (the ones behind, or one): the others are not touched or counted
  await call(ana.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ site:page } } }) });
  const some = await (await call(t.cookie, '/room/2/hints', { method:'POST', body:JSON.stringify({ only:['ben', 'cara'] }) })).json();
  assert.deepStrictEqual([some.added.length, some.empty, some.done, some.turnedIn], [0, 1, 0, 0]);   // cara is in another class
  assert.strictEqual((await (await call(ana.cookie, '/learn')).json()).data.html.site, page);
  const one = await (await call(t.cookie, '/room/2/hints', { method:'POST', body:JSON.stringify({ only:['ana'] }) })).json();
  assert.deepStrictEqual(one.added.map(x => x.username), ['ana']);
});

test('Game Website: index.html saved and turned in like My Resume, with its own pictures folder', async () => {
  const ana = await login('ana', 'tiger42'), t = await login('teach', 'apple-pear');
  const H = require('../public/js/html-lessons.js');
  const page = H.GAME_START.replace('Your Game Title', 'Space Cats');
  const put = await call(ana.cookie, '/page/ana/game', { method:'PUT', body:JSON.stringify({ base:'', text:page }) });
  assert.strictEqual(put.status, 200);
  const mine = (await (await call(ana.cookie, '/learn')).json()).data.html;
  assert.strictEqual(mine.game, page);
  assert.strictEqual(mine.site !== page, true);                                  // the resume is its own page
  const rows = await (await call(t.cookie, '/room/2/grades')).json();
  const row = rows.find(r => r.username === 'ana');
  assert.deepStrictEqual(row.learn.game.has, []);                                 // the starting code ticks nothing
  assert.ok(row.learn.game.len > 0);
  await call(ana.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ gameIn:true } } }) });
  assert.ok((await (await call(ana.cookie, '/learn')).json()).data.html.gameIn);
  assert.strictEqual((await call(ana.cookie, '/page/ana/game', { method:'PUT', body:JSON.stringify({ base:page, text:page + 'x' }) })).status, 423);   // turned in: locked
  const seen = await (await call(t.cookie, '/admin/site/ana?f=game')).json();
  assert.strictEqual(seen.html, page);
  await call(ana.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ gameIn:false } } }) });
});

test('Locking a typed page: the teacher locks My Resume for a class; students read it but cannot change, turn in or unsubmit it', async () => {
  const ana = await login('ana', 'tiger42'), t = await login('teach', 'apple-pear');
  const page = '<h1>Ana</h1>';
  await call(ana.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ site:page, siteIn:false } } }) });
  await call(t.cookie, '/room/2/work/site', { method:'PUT', body:JSON.stringify({ hidden:false, due:'2026-11-11' }) });
  assert.strictEqual((await call(ana.cookie, '/room/2/work/site', { method:'PUT', body:JSON.stringify({ locked:false }) })).status, 403);   // only the teacher
  const room = await (await call(t.cookie, '/room/2/work/site', { method:'PUT', body:JSON.stringify({ locked:true }) })).json();
  assert.deepStrictEqual(room.work.site, { hidden:false, due:'2026-11-11', locked:true });            // the due date is kept
  const got = await (await call(ana.cookie, '/page/ana/site')).json();
  assert.deepStrictEqual([got.text, got.locked], [page, true]);                                       // still opens, read only
  assert.strictEqual((await call(ana.cookie, '/page/ana/site', { method:'PUT', body:JSON.stringify({ base:page, text:page + '!' }) })).status, 423);
  await call(ana.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ site:'changed', siteIn:true } } }) });
  const h = (await (await call(ana.cookie, '/learn')).json()).data.html;
  assert.deepStrictEqual([h.site, !!h.siteIn], [page, false]);                                        // no change, no turn in
  assert.strictEqual((await call(ana.cookie, '/page/ana/site/files', { method:'POST', body:JSON.stringify({ name:'a.png', id:'0'.repeat(64) }) })).status, 423);
  assert.strictEqual((await (await call(ana.cookie, '/page/ana/game')).json()).locked, false);        // the other pages are not locked
  assert.strictEqual((await call(t.cookie, '/room/2/hints', { method:'POST', body:'{}' })).status, 423);   // no hints into a locked page
  // the teacher can still change a student's page: locked for the class, and turned in too
  const byTeacher = await call(t.cookie, '/page/ana/site', { method:'PUT', body:JSON.stringify({ base:page, text:page + '<p>Fixed by teacher</p>' }) });
  assert.strictEqual(byTeacher.status, 200);
  assert.strictEqual((await (await call(t.cookie, '/page/ana/site')).json()).canEdit, true);
  const hist = await (await call(t.cookie, '/page/ana/site/history')).json();
  assert.ok(hist.people.some(x => x.username === 'teach'));                                          // the History shows the teacher's lines
  await call(ana.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ site:page + '<p>Fixed by teacher</p>' } } }) });   // (ignored: locked)
  assert.strictEqual((await call(ana.cookie, '/page/ana/site', { method:'PUT', body:JSON.stringify({ base:page, text:'student' }) })).status, 423);   // still locked for her
  await call(t.cookie, '/page/ana/site', { method:'PUT', body:JSON.stringify({ base:page + '<p>Fixed by teacher</p>', text:page }) });               // back as it was
  // an extension: one student keeps working while the class stays locked (only students of this class)
  const ext = await (await call(t.cookie, '/room/2/work/site', { method:'PUT', body:JSON.stringify({ open:['ana', 'cara'] }) })).json();
  assert.deepStrictEqual(ext.work.site, { hidden:false, due:'2026-11-11', locked:true, open:['ana'] });
  assert.strictEqual((await call(ana.cookie, '/page/ana/site', { method:'PUT', body:JSON.stringify({ base:page, text:page + '<p>more</p>' }) })).status, 200);
  assert.deepStrictEqual((await (await call(ana.cookie, '/room/2')).json()).work.site, { hidden:false, due:'2026-11-11', locked:false, extension:true });
  const dev = await login('dev', 'bear55');
  assert.deepStrictEqual((await (await call(dev.cookie, '/room/2')).json()).work.site, { hidden:false, due:'2026-11-11', locked:true });   // no names shown to classmates
  assert.strictEqual((await call(dev.cookie, '/page/dev/site', { method:'PUT', body:JSON.stringify({ base:'', text:'x' }) })).status, 423);
  await call(ana.cookie, '/page/ana/site', { method:'PUT', body:JSON.stringify({ base:page + '<p>more</p>', text:page }) });
  await call(t.cookie, '/room/2/work/site', { method:'PUT', body:JSON.stringify({ open:[] }) });
  const open = await (await call(t.cookie, '/room/2/work/site', { method:'PUT', body:JSON.stringify({ locked:false }) })).json();
  assert.deepStrictEqual(open.work.site, { hidden:false, due:'2026-11-11' });
  assert.strictEqual((await call(ana.cookie, '/page/ana/site', { method:'PUT', body:JSON.stringify({ base:page, text:page + '!' }) })).status, 200);
});

test('Website Presentation: the teacher gives a character; the page saves, turns in and shows in grades', async () => {
  const H = require('../public/js/html-lessons.js');
  const { cookie } = await login('ana', 'tiger42'), t = await login('teach', 'apple-pear');
  assert.strictEqual((await call(cookie, '/admin/students/ana/character', { method:'POST', body:'{"character":"Elsa"}' })).status, 403);
  assert.deepStrictEqual(await (await call(t.cookie, '/admin/students/ana/character', { method:'POST', body:'{"character":"  Elsa "}' })).json(), { ok:true, who:'Elsa' });
  const page = H.WIKI_START.replace(/Mario/g, 'Elsa');
  await call(cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ wiki:page, wikiChar:'Pikachu' } } }) });   // a student cannot pick their own
  const got = (await (await call(cookie, '/learn')).json()).data.html;
  assert.deepStrictEqual([got.wiki, got.wikiChar], [page, 'Elsa']);
  assert.deepStrictEqual(await (await call(t.cookie, '/admin/site/ana?f=wiki')).json(), { name:'Ana', html:page, who:'Elsa' });
  const me = await (await call(cookie, '/me')).json();
  let row = (await (await call(t.cookie, '/room/' + me.period + '/grades')).json()).find(r => r.username === 'ana');
  assert.deepStrictEqual([row.learn.wiki.who, row.learn.wiki.has.includes('name'), row.learn.wiki.in], ['Elsa', true, null]);
  await call(cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ wikiIn:true } } }) });
  await call(cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ wiki:'changed' } } }) });
  assert.strictEqual((await (await call(cookie, '/learn')).json()).data.html.wiki, page);   // turned in: it cannot change
  row = (await (await call(t.cookie, '/room/' + me.period + '/grades')).json()).find(r => r.username === 'ana');
  assert.ok(row.learn.wiki.in);
  assert.strictEqual((await fetch(base + '/wiki')).status, 200);                    // the editor tab
});

test('Website Presentation: a page shared with a classmate; both type in it at the same time', async () => {
  const M = require('../public/js/merge.js');
  const a = await login('ana', 'tiger42'), d = await login('dev', 'bear55'), c = await login('cara', 'fox77'), t = await login('teach', 'apple-pear');
  await call(a.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ wikiIn:false } } }) });
  const start = '<h1>Elsa</h1>\n<p>She has ice powers.</p>\n';
  await call(a.cookie, '/page/ana/wiki', { method:'PUT', body:JSON.stringify({ base:'', text:start }) });
  const now = (await (await call(a.cookie, '/page/ana/wiki')).json()).text;
  // not shared yet: a classmate cannot open it; a teacher can read and edit it
  assert.strictEqual((await call(d.cookie, '/page/ana/wiki')).status, 404);
  assert.strictEqual((await (await call(t.cookie, '/page/ana/wiki')).json()).canEdit, true);
  assert.strictEqual((await call(t.cookie, '/page/ana/wiki', { method:'PUT', body:JSON.stringify({ base:now, text:now }) })).status, 200);
  // share: only classmates in the same period stay on the list
  assert.deepStrictEqual((await (await call(a.cookie, '/page/wiki/share', { method:'POST', body:JSON.stringify({ with:['dev', 'cara', 'teach'] }) })).json()).with, ['dev']);
  assert.strictEqual((await call(c.cookie, '/page/ana/wiki')).status, 404);
  const sh = await (await call(d.cookie, '/page/wiki/shared')).json();
  assert.deepStrictEqual(sh.withMe.map(x => x.owner), ['ana']);
  assert.ok(sh.classmates.some(x => x.username === 'ana') && !sh.classmates.some(x => x.username === 'cara'));
  // both change the page from the same copy: both changes are kept
  const anaText = now.replace('<h1>Elsa</h1>', '<h1>Queen Elsa</h1>'), devText = now.replace('ice powers.', 'ice powers. She lives in Arendelle.');
  const [ra, rd] = await Promise.all([
    call(a.cookie, '/page/ana/wiki', { method:'PUT', body:JSON.stringify({ base:now, text:anaText }) }),
    call(d.cookie, '/page/ana/wiki', { method:'PUT', body:JSON.stringify({ base:now, text:devText }) })]);
  assert.deepStrictEqual([ra.status, rd.status], [200, 200]);
  const both = (await (await call(d.cookie, '/page/ana/wiki')).json());
  assert.ok(both.text.includes('Queen Elsa') && both.text.includes('Arendelle'), both.text);
  assert.ok(both.here.some(x => x.username === 'dev'));
  assert.deepStrictEqual(await (await call(d.cookie, '/page/ana/wiki?h=' + M.hash(both.text))).json().then(x => x.same), true);
  assert.strictEqual((await (await call(a.cookie, '/learn')).json()).data.html.wiki, both.text);
  // the files folder: a classmate it is shared with puts a picture in it, by name
  const pic = await (await call(d.cookie, '/assets', { method:'POST', headers:{ 'Content-Type':'image/png' }, body:Buffer.from('not really a png') })).json();
  assert.strictEqual((await call(d.cookie, '/page/ana/wiki/files', { method:'POST', body:JSON.stringify({ name:'../x.png', id:pic.id }) })).status, 400);
  assert.strictEqual((await call(d.cookie, '/page/ana/wiki/files', { method:'POST', body:JSON.stringify({ name:'elsa.png', id:'0'.repeat(64) }) })).status, 400);
  assert.deepStrictEqual((await (await call(d.cookie, '/page/ana/wiki/files', { method:'POST', body:JSON.stringify({ name:'elsa.png', id:pic.id }) })).json()).files, { 'elsa.png':pic.id });
  assert.deepStrictEqual((await (await call(a.cookie, '/page/ana/wiki')).json()).files, { 'elsa.png':pic.id });
  assert.strictEqual((await call(c.cookie, '/page/ana/wiki/files', { method:'POST', body:JSON.stringify({ name:'b.png', id:pic.id }) })).status, 404);
  assert.deepStrictEqual((await (await call(a.cookie, '/page/ana/wiki/files/elsa.png', { method:'DELETE' })).json()).files, {});
  // turned in: nobody can change it
  await call(a.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ wikiIn:true } } }) });
  assert.strictEqual((await call(d.cookie, '/page/ana/wiki', { method:'PUT', body:JSON.stringify({ base:both.text, text:'gone' }) })).status, 423);
  await call(a.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ wikiIn:false } } }) });
  await call(a.cookie, '/page/wiki/share', { method:'POST', body:JSON.stringify({ with:[] }) });
  assert.strictEqual((await call(d.cookie, '/page/ana/wiki')).status, 404);
});

test('Page history: who wrote each line, a copy every 2 minutes per person, only for a teacher', async () => {
  await store.upsertUser({ username:'eve', name:'Eve', period:'2', role:'student', ...auth.makeHash('moon33') });
  const b = await login('eve', 'moon33'), d = await login('dev', 'bear55'), t = await login('teach', 'apple-pear');
  const one = 'A\nB\n';
  await call(b.cookie, '/page/eve/wiki', { method:'PUT', body:JSON.stringify({ base:'', text:one }) });
  await call(b.cookie, '/page/wiki/share', { method:'POST', body:JSON.stringify({ with:['dev'] }) });
  const two = one + 'Dev line\n';
  await call(d.cookie, '/page/eve/wiki', { method:'PUT', body:JSON.stringify({ base:one, text:two }) });
  const three = two.replace('Dev line', 'Dev line, longer');
  await call(d.cookie, '/page/eve/wiki', { method:'PUT', body:JSON.stringify({ base:two, text:three }) });
  // students cannot see it
  assert.strictEqual((await call(b.cookie, '/page/eve/wiki/history')).status, 403);
  assert.strictEqual((await call(d.cookie, '/page/eve/wiki/history')).status, 403);
  const r = await (await call(t.cookie, '/page/eve/wiki/history')).json();
  assert.strictEqual(r.text, three);
  assert.deepStrictEqual(r.lines, ['eve', 'eve', 'dev', '']);
  assert.deepStrictEqual(r.people.map(x => [x.username, x.lines, x.saves]), [['eve', 2, 1], ['dev', 1, 2]]);
  // dev's two saves are one copy (within 2 minutes); ben's is its own; newest first
  assert.deepStrictEqual(r.versions.map(v => [v.by, v.saves]), [['dev', 2], ['eve', 1]]);
  assert.strictEqual(r.versions[0].added, 'Devline'.length + 'Devline,longer'.length);
  const old = await (await call(t.cookie, '/page/eve/wiki/history/' + r.versions[1].id)).json();
  assert.deepStrictEqual([old.by, old.text], ['eve', one]);
  assert.strictEqual((await call(t.cookie, '/page/eve/wiki/history/nope')).status, 404);
  // saved the other way (/api/learn) it is kept too
  await call(b.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ site:'<h1>Eve</h1>' } } }) });
  const s = await (await call(t.cookie, '/page/eve/site/history')).json();
  assert.deepStrictEqual([s.lines, s.versions.map(v => v.by)], [['eve'], ['eve']]);
  await call(b.cookie, '/page/wiki/share', { method:'POST', body:JSON.stringify({ with:[] }) });
});

test('My Drive: a student keeps pictures by name; sees their pages and what is shared with them', async () => {
  const a = await login('ana', 'tiger42'), d = await login('dev', 'bear55'), t = await login('teach', 'apple-pear');
  const pic = await (await call(d.cookie, '/assets', { method:'POST', headers:{ 'Content-Type':'image/png' }, body:Buffer.from('a drive picture') })).json();
  assert.strictEqual((await call(d.cookie, '/drive', { method:'POST', body:JSON.stringify({ name:'no slash/x.png', id:pic.id }) })).status, 400);
  assert.deepStrictEqual((await (await call(d.cookie, '/drive', { method:'POST', body:JSON.stringify({ name:'Elsa.PNG', id:pic.id }) })).json()).files, { 'elsa.png':pic.id });
  await call(d.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ acts:{ cwords:{ best:50 } } } } }) });   // other saves keep the Drive
  await call(a.cookie, '/page/wiki/share', { method:'POST', body:JSON.stringify({ with:['dev'] }) });
  const r = await (await call(d.cookie, '/drive')).json();
  assert.deepStrictEqual(r.files, { 'elsa.png':pic.id });
  assert.deepStrictEqual(r.pages.map(p => p.file), ['resume.html', 'character.html', 'index.html']);
  assert.deepStrictEqual(r.shared.map(x => [x.owner, x.path]), [['ana', '/wiki?o=ana']]);
  assert.deepStrictEqual((await (await call(a.cookie, '/drive')).json()).files, {});              // each student's own
  assert.strictEqual((await call(t.cookie, '/drive')).status, 404);
  assert.deepStrictEqual((await (await call(d.cookie, '/drive/elsa.png', { method:'DELETE' })).json()).files, {});
  await call(a.cookie, '/page/wiki/share', { method:'POST', body:JSON.stringify({ with:[] }) });
  assert.strictEqual((await fetch(base + '/drive')).status, 200);
});

test('Website Presentation: classmates see where each other’s cursor is, and it moves with the text', async () => {
  const M = require('../public/js/merge.js');
  const a = await login('ana', 'tiger42'), d = await login('dev', 'bear55');
  await call(a.cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ html:{ wikiIn:false } } }) });
  await call(a.cookie, '/page/wiki/share', { method:'POST', body:JSON.stringify({ with:['dev'] }) });
  const page = (await (await call(a.cookie, '/page/ana/wiki')).json()).text, text = '<h1>Elsa</h1>\n<p>Ice.</p>\n';
  // Ana types, her cursor after "Ice"
  const at = text.indexOf('Ice') + 3;
  await call(a.cookie, '/page/ana/wiki', { method:'PUT', body:JSON.stringify({ base:page, text, sel:[at, at] }) });
  const cur = r => r.here.find(x => x.username === 'ana').sel;
  let r = await (await call(d.cookie, '/page/ana/wiki')).json();
  assert.deepStrictEqual(cur(r), [at, at]);
  // Dev adds a line above it: Ana's cursor moves down with her text
  const more = r.text.replace('<h1>Elsa</h1>\n', '<h1>Elsa</h1>\n<h2>Looks</h2>\n');
  r = await (await call(d.cookie, '/page/ana/wiki', { method:'PUT', body:JSON.stringify({ base:r.text, text:more, sel:[0, 4] }) })).json();
  assert.strictEqual(r.text.slice(cur(r)[0] - 3, cur(r)[0]), 'Ice');
  // a cursor sent with a copy that is not the page now is not used; one that is, is
  const a2 = await (await call(a.cookie, '/page/ana/wiki?h=old&c=1,1')).json();
  assert.strictEqual(a2.here.find(x => x.username === 'ana').sel[0], r.text.indexOf('Ice') + 3);
  const a3 = await (await call(a.cookie, '/page/ana/wiki?h=' + M.hash(r.text) + '&c=2,9')).json();
  assert.deepStrictEqual(a3.here.find(x => x.username === 'ana').sel, [2, 9]);
  assert.deepStrictEqual(a3.here.find(x => x.username === 'dev').sel, [0, 4]);
  await call(a.cookie, '/page/wiki/share', { method:'POST', body:JSON.stringify({ with:[] }) });
});

test('Review: the teacher loads a whole class’s pages at once and keeps a 1–4 grade only they see', async () => {
  const s = await login('dev', 'bear55'), t = await login('teach', 'apple-pear');
  const page = (await (await call(s.cookie, '/learn')).json()).data.html.site || '';         // their page, as saved by the tests above
  assert.strictEqual((await call(s.cookie, '/room/2/review/site')).status, 403);                 // students cannot
  const r = await (await call(t.cookie, '/room/2/review/site')).json();
  const dev = r.students.find(x => x.username === 'dev');
  assert.deepStrictEqual([r.site, dev.text, dev.grade, r.students.every(x => x.username !== 'cara')], ['site', page, null, true]);
  assert.strictEqual((await call(t.cookie, '/room/2/review/nope')).status, 404);
  assert.strictEqual((await call(t.cookie, '/room/2/review/constructor')).status, 404);
  const grade = g => call(t.cookie, '/room/2/review/site/dev', { method:'PUT', body:JSON.stringify({ grade:g }) });
  assert.strictEqual((await grade(7)).status, 400);
  assert.strictEqual((await call(t.cookie, '/room/2/review/site/cara', { method:'PUT', body:JSON.stringify({ grade:2 }) })).status, 404);   // not in period 2
  assert.deepStrictEqual(await (await grade(2)).json(), { username:'dev', grade:2 });
  // other class settings saved later keep the grade; a student never sees it
  await call(t.cookie, '/room/2/work/site', { method:'PUT', body:JSON.stringify({ due:'2026-12-01' }) });
  assert.strictEqual((await (await call(t.cookie, '/room/2/review/site')).json()).students.find(x => x.username === 'dev').grade, 2);
  // a student never sees a Review grade: not in their class, not in Grades, not with their own work, and cannot set one
  const seen = JSON.stringify(await (await call(s.cookie, '/room/2')).json()) + JSON.stringify(await (await call(s.cookie, '/learn')).json());
  assert.ok(!/reviews|"grade":2/.test(seen));
  assert.strictEqual((await call(s.cookie, '/room/2/grades')).status, 403);
  assert.strictEqual((await call(s.cookie, '/room/2/review/site/dev', { method:'PUT', body:JSON.stringify({ grade:4 }) })).status, 403);
  assert.strictEqual((await call(s.cookie, '/room/2/work/site', { method:'PUT', body:JSON.stringify({ due:null }) })).status, 403);
  await grade(null);
  assert.strictEqual((await (await call(t.cookie, '/room/2/review/site')).json()).students.find(x => x.username === 'dev').grade, null);
  await call(t.cookie, '/room/2/work/site', { method:'PUT', body:JSON.stringify({ due:null }) });
  // the Game Website is graded out of 100
  const score = g => call(t.cookie, '/room/2/review/game/dev', { method:'PUT', body:JSON.stringify({ grade:g }) });
  assert.deepStrictEqual([(await score(101)).status, (await score(8.5)).status, (await score(-1)).status], [400, 400, 400]);
  assert.deepStrictEqual(await (await score(87)).json(), { username:'dev', grade:87 });
  assert.strictEqual((await (await call(t.cookie, '/room/2/review/game')).json()).students.find(x => x.username === 'dev').grade, 87);
  await score(null);
  assert.strictEqual((await fetch(base + '/review')).status, 200);
});

test('Snack Shop (/pyshop): the code is kept, turned in it does not change, unsubmit opens it, teachers see it', async () => {
  const { cookie } = await login('cara', 'fox77');
  const put = py => call(cookie, '/learn', { method:'PUT', body:JSON.stringify({ data:{ py } }) });
  await put({ code:{ shop:'<h1>A</h1>' } });
  let py = (await (await call(cookie, '/learn')).json()).data.py;
  assert.strictEqual(py.code.shop, '<h1>A</h1>');
  await put({ code:{ shop:'<h1>B</h1>' }, in:{ shop:true } });
  py = (await (await call(cookie, '/learn')).json()).data.py;
  assert.strictEqual(py.code.shop, '<h1>B</h1>');
  assert.ok(py.in.shop, 'turned in');
  await put({ code:{ shop:'changed after' } });
  assert.strictEqual((await (await call(cookie, '/learn')).json()).data.py.code.shop, '<h1>B</h1>', 'locked while turned in');
  await put({ in:{ shop:false } });
  await put({ code:{ shop:'<h1>C</h1>' } });
  py = (await (await call(cookie, '/learn')).json()).data.py;
  assert.strictEqual(py.code.shop, '<h1>C</h1>'); assert.ok(!py.in.shop);
  const t = await login('teach', 'apple-pear');
  assert.strictEqual((await (await call(t.cookie, '/admin/learn')).json()).find(r => r.username === 'cara').py.code.shop, '<h1>C</h1>');
});

test('quiz 2 code review: teachers only, the teacher grade never erases the suggestion', async () => {
  const a = await login('ana', 'tiger42'), t = await login('teach', 'apple-pear');
  await store.saveSubmission('review:quiz2', 'ana', { q11:{ s:1, problem:'No print', rec:'Add print', src:'pet = "dog"' } });
  assert.strictEqual((await call(a.cookie, '/admin/review/quiz2')).status, 403);
  const post = (c, b) => call(c, '/admin/review/quiz2/ana', { method:'POST', body:JSON.stringify(b) });
  assert.strictEqual((await post(a.cookie, { q:'q11', grade:2 })).status, 403);
  assert.strictEqual((await post(t.cookie, { q:'q11', grade:5 })).status, 400);
  assert.strictEqual((await post(t.cookie, { q:'toString', grade:2 })).status, 400);
  await Promise.all([post(t.cookie, { q:'q11', grade:2 }), post(t.cookie, { q:'q12', grade:0 })]);
  const g = await (await call(t.cookie, '/admin/review/quiz2')).json();
  assert.strictEqual(g.reviews.ana.q11.s, 1);
  assert.strictEqual(g.reviews.ana.q11.problem, 'No print');
  assert.strictEqual(g.reviews.ana.q11.grade, 2);
  assert.strictEqual(g.reviews.ana.q12.grade, 0);
  assert.ok(g.answers.q14.includes('else:'));
});

test('my notes: saved to the account, private, read by a teacher, and gone when deleted', async () => {
  const a = await login('ana', 'tiger42'), b = await login('ben', 'owl11'), t = await login('teach', 'apple-pear');
  const id = 'a1b2c3d4e5f60718', put = (c, i, data) => call(c, '/notes/' + i, { method:'PUT', body:JSON.stringify({ data }) });
  assert.strictEqual((await fetch(base + '/api/notes')).status, 401);
  assert.strictEqual((await put(a.cookie, id, { topic:'Loops', notes:'repeat', rating:'3', 'bad key':'x', big:5 })).status, 200);
  assert.deepStrictEqual((await (await call(a.cookie, '/notes/ana/' + id)).json()).data, { topic:'Loops', notes:'repeat', rating:'3' });
  const mine = await (await call(a.cookie, '/notes')).json();
  assert.strictEqual(mine.mine[0].topic, 'Loops'); assert.strictEqual(mine.students, undefined);
  assert.strictEqual((await call(b.cookie, '/notes/ana/' + id)).status, 403);
  await put(b.cookie, id, { topic:'Ben' });                    // the same id is a different note for someone else
  assert.strictEqual((await (await call(a.cookie, '/notes/ana/' + id)).json()).data.topic, 'Loops');
  const all = (await (await call(t.cookie, '/notes')).json()).students;
  assert.deepStrictEqual(all.map(n => n.name).sort(), ['Ana', 'Ben']);
  assert.strictEqual((await (await call(t.cookie, '/notes/ana/' + id)).json()).name, 'Ana');
  assert.strictEqual((await put(a.cookie, 'NOPE', {})).status, 400);
  assert.strictEqual((await call(a.cookie, '/notes/' + id, { method:'DELETE' })).status, 200);
  assert.strictEqual((await call(a.cookie, '/notes/ana/' + id)).status, 404);
  assert.strictEqual((await put(a.cookie, id, { topic:'late save' })).status, 410);
  assert.strictEqual((await call(b.cookie, '/notes/ben/' + id)).status, 200);
});

test('my python: files are saved apart from notes, private, and read by a teacher', async () => {
  const a = await login('ana', 'tiger42'), b = await login('ben', 'owl11'), t = await login('teach', 'apple-pear'), id = 'c0de00000000beef';
  const notes = (await (await call(a.cookie, '/notes')).json()).mine.length;
  assert.strictEqual((await call(a.cookie, '/pyfiles/' + id, { method:'PUT', body:JSON.stringify({ data:{ topic:'hello.py', code:'print("hi")\n' } }) })).status, 200);
  assert.deepStrictEqual((await (await call(a.cookie, '/pyfiles/ana/' + id)).json()).data, { topic:'hello.py', code:'print("hi")\n' });
  assert.strictEqual((await (await call(a.cookie, '/notes')).json()).mine.length, notes);
  assert.strictEqual((await call(a.cookie, '/notes/ana/' + id)).status, 404);
  assert.strictEqual((await call(b.cookie, '/pyfiles/ana/' + id)).status, 403);
  assert.strictEqual((await (await call(t.cookie, '/pyfiles')).json()).students[0].topic, 'hello.py');
});

test('desktop: folders and files come back together with My Python; private, and a teacher can look', async () => {
  const a = await login('ana', 'tiger42'), b = await login('ben', 'owl11'), t = await login('teach', 'apple-pear');
  const put = (id, data) => call(a.cookie, '/files/' + id, { method:'PUT', body:JSON.stringify({ data }) }).then(r => r.status);
  const desk = async (c, who) => (await (await call(c, '/desk/' + who)).json());
  assert.strictEqual(await put('de5c000000000001', { topic:'games', dir:'1' }), 200);
  assert.strictEqual(await put('de5c000000000002', { topic:'games/plan.txt', code:'hi\n' }), 200);
  assert.strictEqual(await put('de5c000000000003', { topic:'empty.txt', code:'' }), 200);
  const d = await desk(a.cookie, 'ana'), at = Object.fromEntries(d.files.map(f => [f.path, f]));
  assert.strictEqual(at.games.dir, true); assert.strictEqual(at['games/plan.txt'].text, 'hi\n'); assert.strictEqual(at['empty.txt'].text, '');
  assert.strictEqual(at['Python/hello.py'].kind, 'pyfiles');
  assert.strictEqual((await call(b.cookie, '/desk/ana')).status, 403); assert.strictEqual((await call(b.cookie, '/desk')).status, 403);
  assert.deepStrictEqual((await desk(t.cookie, 'ana')).files.length, d.files.length);
  assert.strictEqual((await (await call(t.cookie, '/desk')).json()).students.find(s => s.owner === 'ana').files, d.files.length);
  await call(a.cookie, '/files/de5c000000000002', { method:'DELETE' });
  assert.ok(!(await desk(a.cookie, 'ana')).files.some(f => f.path === 'games/plan.txt'));
});

test('quiz mode: students can open only the quizzes; their other work is shut, kept, and back after', async () => {
  const T = (await login('teach', 'apple-pear')).cookie, A = (await login('ana', 'tiger42')).cookie, C = (await login('cara', 'fox77')).cookie;
  const learn = (c, py) => call(c, '/learn', { method:'PUT', body:JSON.stringify({ data:{ py } }) });
  const page = (c, p) => fetch(base + p, { headers:{ cookie:c }, redirect:'manual' }).then(r => r.status);
  await learn(A, { code:{ lab:'my lab work', quiz:'{"mc":{"a":"1"}}' }, in:{} });
  const pr = await (await call(A, '/projects', { method:'POST', body:JSON.stringify({ name:'Secret', data:{ v:1 } }) })).json();
  const before = (await store.getLearn('ana')).data;
  assert.strictEqual((await call(A, '/room/2/quiz', { method:'PUT', body:'{"on":true}' })).status, 403);
  assert.strictEqual((await (await call(T, '/room/2/quiz', { method:'PUT', body:'{"on":true}' })).json()).quiz, true);

  for(const p of ['/projects', '/projects/' + pr.id, '/notes', '/pyfiles', '/files', '/desk/ana', '/drive', '/design', '/class/games', '/feedback/received', '/page/ana/site', '/room/2/assignments/x/work'])
    assert.strictEqual((await call(A, p)).status, 423, p);
  for(const p of ['/studio', '/code', '/notes', '/notes.html', '/notes/', '/madlibs', '/htmlthink', '/house', '/anything', '/n%6ftes', '/notes.HTML'])
    assert.strictEqual(await page(A, p), 302, p);
  for(const p of ['/', '/quiz', '/quiz2', '/js/autosave.js', '/css/classroom.css']) assert.strictEqual(await page(A, p), 200, p);
  for(const c of [T, C]) assert.strictEqual(await page(c, '/code'), 200);                     // the teacher and other classes: as always

  await store.upsertUser({ username:'student2', name:'Demo', period:'2', role:'student', ...auth.makeHash('demo-test') });
  const D = (await login('student2', 'demo-test')).cookie;                                     // the teacher's demo account stays open
  for(const p of ['/mycalc', '/trycalc', '/graphing', '/python']){ assert.strictEqual(await page(D, p), 200, p); assert.strictEqual(await page(A, p), 302, p); }
  assert.strictEqual((await (await call(D, '/room/2')).json()).quiz, undefined);

  let d = await (await call(A, '/learn')).json();
  assert.deepStrictEqual(d.data, { py:{ code:{ quiz:'{"mc":{"a":"1"}}' }, in:{} } });
  assert.strictEqual((await learn(A, { code:{ lab:'changed' }, in:{} })).status, 423);
  d = await (await learn(A, { code:{ quiz:'{"mc":{"a":"2"}}' } })).json();
  assert.deepStrictEqual(Object.keys(d.data.py.code), ['quiz']);
  d = await (await learn(A, { in:{ quiz:true } })).json();
  assert.ok(d.data.py.in.quiz); assert.deepStrictEqual(d.data.py.code, {});                    // turned in: no looking back
  const room = await (await call(A, '/room/2')).json();
  assert.ok(room.quiz); assert.deepStrictEqual([room.posts, room.assignments], [[], []]);

  // only My Calculator: the quizzes are shut, the calculator opens, saves and can still be seen
  await call(T, '/room/2/quiz', { method:'PUT', body:'{"only":"mycalc"}' });
  for(const p of ['/mycalc', '/trycalc', '/mycalc.html']) assert.strictEqual(await page(A, p), 200, p);
  for(const p of ['/quiz', '/quiz2', '/code', '/graphing', '/python']) assert.strictEqual(await page(A, p), 302, p);
  assert.deepStrictEqual((await (await call(A, '/room/2')).json()).quizItems, ['pymycalc']);
  assert.strictEqual((await learn(A, { code:{ quiz2:'x' } })).status, 423);
  d = await (await learn(A, { code:{ mycalc:'{"done":[]}' } })).json();
  assert.deepStrictEqual(d.data.py, { code:{ mycalc:'{"done":[]}' }, in:{} });
  await call(T, '/room/2/quiz', { method:'PUT', body:'{"only":null}' });
  assert.strictEqual(await page(A, '/mycalc'), 302); assert.strictEqual(await page(A, '/quiz'), 200);

  // an item opened for one student (it.peek) stays open for them in quiz mode, and nothing else does
  const item = require('../public/js/classwork.js').ITEMS.find(i => i.id === 'pycommands'), was = item.peek; item.peek = ['dev'];
  const devC = (await login('dev', 'bear55')).cookie;
  assert.strictEqual(await page(devC, '/commands'), 200); assert.strictEqual(await page(devC, '/code'), 302); assert.strictEqual(await page(devC, '/house'), 302); assert.strictEqual(await page(A, '/commands'), 302);
  assert.ok((await (await call(devC, '/room/2')).json()).quizItems.includes('pycommands')); assert.ok(!(await (await call(A, '/room/2')).json()).quizItems.includes('pycommands'));
  assert.deepStrictEqual((await (await learn(devC, { code:{ commands:'{"done":["l-term"]}' } })).json()).data.py.code, { commands:'{"done":["l-term"]}' });
  assert.strictEqual((await learn(A, { code:{ commands:'x' } })).status, 423);
  item.peek = was;

  // a student who keeps everything open, while the rest of the class does not
  const B = (await login('ben', 'owl11')).cookie;
  assert.strictEqual(await page(B, '/code'), 302);
  await call(T, '/room/2/quiz', { method:'PUT', body:'{"free":["ben","cara"]}' });
  assert.deepStrictEqual((await (await call(T, '/room/2')).json()).quizFree, ['ben']);
  for(const p of ['/code', '/notes', '/quiz', '/mycalc']) assert.strictEqual(await page(B, p), 200, p);
  assert.strictEqual((await call(B, '/projects')).status, 200);
  const bMe = await (await call(B, '/me')).json(); assert.ok(bMe.quizFree && !bMe.quiz);
  const bRoom = await (await call(B, '/room/2')).json(); assert.ok(!bRoom.quiz && !bRoom.quizFree);
  assert.strictEqual(await page(A, '/code'), 302); assert.ok(!(await (await call(A, '/me')).json()).quizFree);

  // a teacher's other changes keep it on; off again, everything is back
  await call(T, '/room/2/work/pyquiz', { method:'PUT', body:'{"hidden":false}' });
  assert.strictEqual((await (await call(T, '/room/2')).json()).quiz, true);
  await call(T, '/room/2/quiz', { method:'PUT', body:'{"on":false}' });
  assert.strictEqual(await page(A, '/code'), 200);
  assert.strictEqual((await call(A, '/projects/' + pr.id)).status, 200);
  d = await (await call(A, '/learn')).json();
  assert.strictEqual(d.data.py.code.lab, 'my lab work'); assert.strictEqual(d.data.py.code.quiz, '{"mc":{"a":"2"}}');
  assert.deepStrictEqual({ ...d.data, py:0 }, { ...before, py:0 });
});

test('edit history: Python labs, notes and files keep timestamped copies a teacher can read', async () => {
  const s = (await login('ana', 'tiger42')).cookie, t = (await login('teach', 'apple-pear')).cookie;
  await call(s, '/learn', { method:'PUT', body:JSON.stringify({ data:{ py:{ code:{ histlab:'def add(a, b):\n    return a + b' } } } }) });
  await call(s, '/learn', { method:'PUT', body:JSON.stringify({ data:{ py:{ code:{ histlab:'def add(a, b):\n    return a + b\nprint(add(1, 2))' } } } }) });
  const id = 'ab12cd34ef56ab78';
  assert.strictEqual((await call(s, '/pyfiles/' + id, { method:'PUT', body:JSON.stringify({ data:{ topic:'calc.py', code:'x = 1' } }) })).status, 200);
  assert.strictEqual((await call(s, '/admin/history/ana')).status, 403);         // students can't read it
  const keys = await (await call(t, '/admin/history/ana')).json();
  const lab = keys.keys.find(k => k.key === 'py:histlab'), file = keys.keys.find(k => k.key === 'pyfiles:' + id);
  assert.ok(lab && file, 'both have history');
  assert.match(file.label, /calc\.py/);
  const vs = (await (await call(t, '/admin/history/ana/' + encodeURIComponent('py:histlab'))).json()).versions;
  assert.strictEqual(vs.length, 1);                                               // two saves inside 2 minutes share a copy
  assert.strictEqual(vs[0].saves, 2);
  const v = await (await call(t, '/admin/history/ana/' + encodeURIComponent('py:histlab') + '/' + vs[0].id)).json();
  assert.match(v.text, /print\(add\(1, 2\)\)/);                                   // the newest text
});

test('hackathon: teams are the teacher\'s, a student sees only their own team until every game is played', async () => {
  const T = (await login('teach', 'apple-pear')).cookie, A = (await login('ana', 'tiger42')).cookie, B = (await login('ben', 'owl11')).cookie, C = (await login('cara', 'fox77')).cookie, D = (await login('dev', 'bear55')).cookie;
  const put = (c, p, b) => call(c, p, { method:'PUT', body:JSON.stringify(b) }), get = async (c, p) => { const r = await call(c, p); return { status:r.status, body:await r.json() }; };
  assert.strictEqual((await get(A, '/hack')).status, 403, 'hidden until the teacher shows it');
  assert.ok((await put(A, '/hack/2', { phase:'play' })).status >= 400);
  assert.strictEqual((await put(T, '/hack/2', { teams:[['ana', 'ana', null, null]] })).status, 400); assert.strictEqual((await put(T, '/hack/2', { teams:[['cara', null, null, null]] })).status, 400);
  assert.strictEqual((await put(T, '/hack/2', { teams:[['ana', 'ben', null, null], ['dev', null, null, null]] })).status, 200);
  assert.strictEqual((await put(T, '/room/2/work/pyhack', { hidden:false })).status, 200);
  let x = (await get(T, '/hack/2')).body; assert.ok(x.open); assert.strictEqual(x.teams.length, 2, 'showing the item keeps the teams');
  for(const [c, code] of [[A, 'print("ana room")\n'], [D, 'print("dev room")\n']]) assert.strictEqual((await put(c, '/learn', { data:{ py:{ code:{ hack:code } } } })).status, 200);
  await new Promise(r => setTimeout(r, 4100));
  assert.strictEqual((await put(B, '/hack', { name:'  The   Keys ' })).status, 200);
  x = await get(B, '/hack'); assert.strictEqual(x.body.team.me, 1); assert.strictEqual(x.body.team.name, 'The Keys'); assert.strictEqual(x.body.team.rooms[0].code, 'print("ana room")\n'); assert.ok(!JSON.stringify(x.body).includes('dev room'));
  assert.strictEqual((await get(C, '/hack')).status, 403, 'another period');
  await put(T, '/hack/2', { phase:'play' }); x = (await get(B, '/hack')).body; assert.deepStrictEqual(x.games.map(g => g.rooms[0]), ['print("ana room")\n', 'print("dev room")\n']);
  assert.strictEqual((await put(B, '/hack', { name:'Late' })).status, 423); assert.ok(!('hack' in (await get(A, '/room/2')).body), 'usernames of the teams are not in the class page');
  await put(T, '/room/2/work/pyhack', { hidden:true });
});
