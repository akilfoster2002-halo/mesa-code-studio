/* autosave.js in a small fake browser: saves while typing, when leaving, after the internet comes back */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '../public/js/autosave.js'), 'utf8');
const wait = ms => new Promise(r => setTimeout(r, ms));
function browser(server, store = {}){
  const on = {}, listen = (n, f) => { (on[n] = on[n] || []).push(f); };
  const w = { document:{ hidden:false, addEventListener:listen }, addEventListener:listen, navigator:{ onLine:true }, Blob, clearTimeout,
    setTimeout:(f, ms) => setTimeout(f, ms / 20).unref(), localStorage:{ getItem:k => k in store ? store[k] : null, setItem:(k, v) => { store[k] = v; }, removeItem:k => { delete store[k]; } },
    fetch:async (u, o) => { if(server.down) throw new Error('offline');
      if(o.method === 'PUT'){ server.puts++; server.keep = o.keepalive; const py = JSON.parse(o.body).data.py;
        for(const [k, v] of Object.entries(py.code || {})) if(!server.in[k]) server.code[k] = v;
        for(const [k, v] of Object.entries(py.in || {})) if(v) server.in[k] = 'now'; else delete server.in[k]; }
      return { ok:true, json:async () => JSON.parse(JSON.stringify({ data:{ py:{ code:server.code, in:server.in } }, closed:server.closed || [] })) }; } };
  w.window = w; vm.runInNewContext(SRC, w);
  return { A:w.AUTOSAVE, fire:n => (on[n] || []).forEach(f => f({ preventDefault(){} })), store };
}
const srv = code => ({ code:code || {}, in:{}, puts:0 });

test('typing saves by itself, once it stops', async () => {
  const s = srv({ other:'keep' }), b = browser(s), L = b.A.learn('ana'); await L.load();
  L.code('x', 'a'); L.code('x', 'ab'); L.code('x', 'abc'); await wait(80);
  assert.deepStrictEqual([s.code, s.puts], [{ other:'keep', x:'abc' }, 1]); assert.deepStrictEqual(b.store, {});
});
test('closing the tab saves at once', async () => {
  const s = srv(), b = browser(s), L = b.A.learn('ana'); await L.load();
  L.code('x', 'last words'); b.fire('pagehide'); await wait(5);
  assert.strictEqual(s.code.x, 'last words'); assert.strictEqual(s.keep, true);
});
test('offline: says so, tries again, and a closed tab gets the work back', async () => {
  const s = srv({ x:'old' }), said = [], b = browser(s), L = b.A.learn('ana', { status:v => said.push(v) }); await L.load();
  s.down = true; L.code('x', 'new'); await wait(60); assert.ok(said.includes('bad')); assert.strictEqual(await L.put({ in:{ x:true } }), false);
  const copy = { ...b.store };
  s.down = false; await wait(400); assert.strictEqual(s.code.x, 'new');
  const s2 = srv({ x:'old' }), L2 = browser(s2, { ...copy }).A.learn('ana'); await L2.load();
  assert.strictEqual(L2.data.code.x, 'new'); await wait(80); assert.strictEqual(s2.code.x, 'new');
  // changed on another computer since: that one wins. Another student: nothing of hers
  const L3 = browser(srv({ x:'newer' }), { ...copy }).A.learn('ana'); await L3.load(); assert.strictEqual(L3.data.code.x, 'newer');
  const L4 = browser(srv({ x:'old' }), { ...copy }).A.learn('ben'); await L4.load(); assert.strictEqual(L4.data.code.x, 'old');
});
test('turn in sends the last edit first', async () => {
  const s = srv(), L = browser(s).A.learn('ana'); await L.load();
  L.code('x', 'draft'); assert.strictEqual(await L.put({ code:{ x:'final' }, in:{ x:true } }), true);
  assert.deepStrictEqual([s.code.x, s.in.x, L.data.in.x], ['final', 'now', 'now']);
});
test('work that cannot load throws, so no page opens an empty editor over it', async () => {
  const s = srv({ x:'mine' }); s.down = true; await assert.rejects(browser(s).A.learn('ana').load());
});
