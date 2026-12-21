/* Claude (/claude): the chat streams back, the app is saved as kind 'apps',
   only Claude changes it, a teacher reads it and can turn a period off.
   Claude itself is a stand-in here: no key, nothing sent anywhere. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cs-claude-'));
process.env.DATA_DIR = dir; process.env.AI_KEY_DIR = dir;
delete process.env.ANTHROPIC_API_KEY; delete process.env.DATABASE_URL;
const claude = require('../server/claude.js');
const project = require('../server/project.js');
const gemini = require('../server/gemini.js');
let gseen = null;
gemini.enabled = () => true;
gemini.ask = async ({ chat, files, q, onText }) => { gseen = { chat:[...chat], files, q }; const text = 'Gemini app\n```css style.css\np{color:red}\n```'; onText(text); return { text, changes:project.changesFrom(text), refused:false, cut:false }; };
let seen = null;
claude.enabled = () => true;
claude.ask = async ({ chat, files, q, onText }) => {
  seen = { chat:[...chat], files:{ ...files }, q };
  const text = 'Here is your app.\n\n```html\n<h1>' + q + '</h1>\n```\n\nTry a color next.';
  onText(text.slice(0, 10)); onText(text.slice(10));
  return { text, changes:project.changesFrom(text), refused:false, cut:false };
};
const { server, store, ready } = require('../server/index.js');
const auth = require('../server/auth');

let base;
test.before(async () => {
  await ready;
  await store.upsertUser({ username:'ana', name:'Ana', period:'2', role:'student', ...auth.makeHash('tiger42') });
  await store.upsertUser({ username:'ben', name:'Ben', period:'2', role:'student', ...auth.makeHash('owl11') });
  await store.upsertUser({ username:'teach', name:'T', period:'', role:'teacher', ...auth.makeHash('apple-pear') });
  await new Promise(r => server.listen(0, r));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => { server.close(); store.flush(); fs.rmSync(dir, { recursive:true, force:true }); });
async function login(u, p){
  const r = await fetch(base + '/api/login', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ username:u, password:p }) });
  return (r.headers.get('set-cookie') || '').split(';')[0];
}
const call = (cookie, p, opts={}) => fetch(base + '/api' + p, { ...opts, headers:{ cookie, 'Content-Type':'application/json' } });
const ID = 'ab'.repeat(16);

test('codeFrom takes the last html block', () => {
  assert.strictEqual(claude.codeFrom('a\n```html\n<p>1</p>\n```\nb\n```html\n<p>2</p>\n```'), '<p>2</p>');
  assert.strictEqual(claude.codeFrom('no code'), null);
});

test('a question streams back and the app is saved; the next one sends the chat and the code', async () => {
  const ana = await login('ana', 'tiger42');
  assert.deepStrictEqual(await (await call(ana, '/claude')).json(), { on:true, engines:['claude', 'gemini'] });
  const raw = await (await call(ana, '/claude/' + ID, { method:'POST', body:JSON.stringify({ q:'tip calculator' }) })).text();
  const [text, tail] = raw.split('\u0000');
  assert.match(text, /<h1>tip calculator<\/h1>/);
  assert.deepStrictEqual(JSON.parse(tail), { ok:true, refused:false, cut:false, code:true, files:{ 'index.html':'<h1>tip calculator</h1>\n' }, engine:'claude' });
  const d = await (await call(ana, '/apps/ana/' + ID)).json();
  assert.strictEqual(d.data.topic, 'tip calculator');
  assert.deepStrictEqual(JSON.parse(d.data.files), { 'index.html':'<h1>tip calculator</h1>\n' });
  assert.strictEqual(JSON.parse(d.data.chat).length, 2);
  await (await call(ana, '/claude/' + ID, { method:'POST', body:JSON.stringify({ q:'make it blue' }) })).text();
  assert.deepStrictEqual(seen.files, { 'index.html':'<h1>tip calculator</h1>\n' });
  assert.strictEqual(seen.chat.length, 2);
  assert.strictEqual(seen.q, 'make it blue');
});

test('apps change only through Claude, and classmates cannot read them', async () => {
  const ana = await login('ana', 'tiger42'), ben = await login('ben', 'owl11');
  assert.strictEqual((await call(ana, '/apps/' + ID, { method:'PUT', body:JSON.stringify({ data:{ code:'x' } }) })).status, 405);
  assert.strictEqual((await call(ben, '/apps/ana/' + ID)).status, 403);
  assert.strictEqual((await call(ana, '/claude/' + ID, { method:'POST', body:JSON.stringify({ q:'  ' }) })).status, 400);
});

test('the teacher reads every chat and turns a period off', async () => {
  const t = await login('teach', 'apple-pear'), ben = await login('ben', 'owl11');
  const all = await (await call(t, '/apps')).json();
  assert.ok(all.students.some(n => n.owner === 'ana' && n.id === ID));
  assert.strictEqual((await call(t, '/apps/ana/' + ID)).status, 200);
  assert.strictEqual((await call(ben, '/claude/off', { method:'POST', body:JSON.stringify({ period:'2', off:true }) })).status, 403);
  assert.strictEqual((await call(t, '/claude/off', { method:'POST', body:JSON.stringify({ period:'2', off:true }) })).status, 200);
  assert.deepStrictEqual(await (await call(ben, '/claude')).json(), { on:false, engines:['claude', 'gemini'] });
  assert.strictEqual((await call(ben, '/claude/' + 'cd'.repeat(16), { method:'POST', body:JSON.stringify({ q:'hi' }) })).status, 403);
  const info = await (await call(t, '/claude')).json();
  assert.deepStrictEqual(info.periods.find(x => x.period === '2'), { period:'2', off:true });
});

test('a student can switch the same app to Gemini; the chat says which AI answered', async () => {
  const ana = await login('ana', 'tiger42'), t = await login('teach', 'apple-pear');
  await call(t, '/claude/off', { method:'POST', body:JSON.stringify({ period:'2', off:false }) });
  const raw = await (await call(ana, '/claude/' + ID, { method:'POST', body:JSON.stringify({ q:'add a button', engine:'gemini' }) })).text();
  assert.strictEqual(JSON.parse(raw.split('\u0000')[1]).engine, 'gemini');
  assert.strictEqual(gseen.chat.length, 4);
  const d = await (await call(ana, '/apps/ana/' + ID)).json();
  assert.strictEqual(d.data.engine, 'gemini');
  assert.deepStrictEqual(JSON.parse(d.data.files), { 'index.html':'<h1>make it blue</h1>\n', 'style.css':'p{color:red}\n' });
  assert.strictEqual(JSON.parse(d.data.chat).pop().engine, 'gemini');
});

test('files: the AI writes several, old one-file apps still open, hand edits are checked', async () => {
  assert.deepStrictEqual(project.filesOf({ code:'<p>old</p>' }), { 'index.html':'<p>old</p>' });
  assert.deepStrictEqual(project.changesFrom('```css style.css\na{}\n```\n```js\nexample()\n```\n```txt x.txt\nDELETE\n```'), { 'style.css':'a{}\n', 'x.txt':null });
  const ana = await login('ana', 'tiger42'), ben = await login('ben', 'owl11');
  const put = (c, files, id=ID) => call(c, '/claude/' + id + '/files', { method:'PUT', body:JSON.stringify({ files }) });
  assert.strictEqual((await put(ana, { 'index.html':'<b>mine</b>', 'js/app.js':'go()' })).status, 200);
  const d = await (await call(ana, '/apps/ana/' + ID)).json();
  assert.deepStrictEqual(JSON.parse(d.data.files), { 'index.html':'<b>mine</b>', 'js/app.js':'go()' });
  assert.strictEqual((await put(ana, { '../x':'no' })).status, 413);
  assert.strictEqual((await put(ana, { 'a.html':'x'.repeat(project.MAX_FILE + 1) })).status, 413);
  assert.strictEqual((await put(ben, { 'index.html':'x' })).status, 404);      // not ben's app
  await (await call(ana, '/claude/' + ID, { method:'POST', body:JSON.stringify({ q:'more' }) })).text();
  assert.deepStrictEqual(gseen.files, { 'index.html':'<b>mine</b>', 'js/app.js':'go()' });   // this app was switched to Gemini
});

test('screen: the teacher asks, the student sends a picture, only teachers can look', async () => {
  const t = await login('teach', 'apple-pear'), ana = await login('ana', 'tiger42');
  assert.deepStrictEqual(await (await call(ana, '/screen/want')).json(), { want:false });
  assert.strictEqual((await call(t, '/screen/ana')).status, 204);                        // nothing yet, but now ana is asked
  assert.deepStrictEqual(await (await call(ana, '/screen/want')).json(), { want:true });
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  assert.strictEqual((await fetch(base + '/api/screen', { method:'POST', headers:{ cookie:ana }, body:jpg })).status, 200);
  assert.strictEqual((await fetch(base + '/api/screen', { method:'POST', headers:{ cookie:ana }, body:'not a picture' })).status, 400);
  const r = await call(t, '/screen/ana');
  assert.strictEqual(r.headers.get('content-type'), 'image/jpeg');
  assert.deepStrictEqual(Buffer.from(await r.arrayBuffer()), jpg);
  assert.strictEqual((await call(ana, '/screen/ana')).status, 403);
});
