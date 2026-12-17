/* =====================================================================
   AUTOSAVE: every project saves while the student types, like Google Docs.

   AUTOSAVE.saver(send, { wait, status })   for any page: mark() after a change. send is async
     and must call fetch right away (a closing tab does not wait).
     Sends once typing stops (and every few seconds while it does not), at once when the tab is closed or left, and again
     every few seconds while the internet is down.
   AUTOSAVE.learn(username, { status })     the Python pages (/api/learn, data.py):
     await load()        the saved work (throws if it cannot load: show loadFail, not an empty editor)
     code(key, text)     the student typed: save it soon
     await put({ code, in })   save now (Check, Turn in); true if it was saved
     data                { code, in }, always the newest
     Until the server has it, the text is also kept on this computer. It comes back
     on the next visit, unless the work was changed somewhere else since.
   ===================================================================== */
(function(){
  const A = window.AUTOSAVE = {}, all = [];
  const WORDS = { saving:'Saving… · Guardando…', saved:'✓ Saved · Guardado', bad:'⚠️ Not saved yet: keep this tab open · Sin guardar: deja esta pestaña abierta' };
  A.show = el => s => { el.textContent = WORDS[s]; };

  /* keepalive: the save still arrives if the tab closes (browsers allow it up to 64 KB) */
  A.request = async (path, method, body) => {
    const b = body === undefined ? undefined : JSON.stringify(body);
    const r = await fetch('/api' + path, { method:method || 'GET', credentials:'same-origin', ...(b ? { body:b, headers:{ 'Content-Type':'application/json' }, keepalive:new Blob([b]).size < 60000 } : {}) });
    if(!r.ok) throw Object.assign(new Error(r.statusText), { status:r.status });
    return r.json();
  };

  A.saver = (send, o = {}) => {
    const status = o.status || (() => {});
    let dirty = false, busy = null, timer = 0, since = 0;      // since: the first change not sent yet
    function flush(leaving){
      clearTimeout(timer);
      if(busy && !leaving) return busy.then(ok => dirty && ok ? flush() : ok);
      if(!dirty) return Promise.resolve(true);
      dirty = false; since = 0; status('saving');
      const p = send().then(() => { status(dirty ? 'saving' : 'saved'); return true; }, e => {
        dirty = true; status('bad');
        const no = e && e.status >= 400 && e.status < 500 && ![401, 408, 429].includes(e.status);   // refused: asking again will not help
        clearTimeout(timer); if(!no) timer = setTimeout(flush, 4000);
        return false;
      }).finally(() => { if(busy === p) busy = null; });
      return busy = p;
    }
    const s = { flush, mark(){ dirty = true; status('saving'); clearTimeout(timer); since = since || Date.now();
        const wait = o.wait || 600; timer = setTimeout(flush, Math.max(0, Math.min(wait, since + wait + 2400 - Date.now()))); },      // never stops typing: still sent every few seconds
      cancel(){ dirty = false; since = 0; clearTimeout(timer); }, get dirty(){ return dirty; } };
    all.push(s);
    return s;
  };
  const leave = () => all.forEach(s => { if(s.dirty) s.flush(true); });
  document.addEventListener('visibilitychange', () => { if(document.hidden) leave(); });
  addEventListener('pagehide', leave);
  addEventListener('beforeunload', e => { const unsaved = !navigator.onLine && all.some(s => s.dirty); leave(); if(unsaved) e.preventDefault(); });
  addEventListener('online', leave);

  A.learn = (user, o = {}) => {
    const BAK = 'autosave-' + user, has = (x, k) => Object.prototype.hasOwnProperty.call(x, k);
    const data = { code:{}, in:{} };
    let server = {}, pending = {};                    // what the server has; what it does not have yet
    const bak = () => { try { return JSON.parse(localStorage.getItem(BAK)) || {}; } catch(e){ return {}; } };
    const keep = b => { try { if(Object.keys(b).length) localStorage.setItem(BAK, JSON.stringify(b)); else localStorage.removeItem(BAK); } catch(e){} };
    const base = k => has(server, k) ? server[k] : null;
    function take(r){
      const py = (r.data && r.data.py) || {};
      data.quiz = !!r.quiz;                             // quiz mode: finished work stays hidden
      server = py.code || {}; data.in = py.in || {}; data.code = { ...server, ...pending };
    }
    const s = A.saver(async () => {
      const sent = pending; pending = {};
      try { take(await A.request('/learn', 'PUT', { data:{ py:{ code:sent } } })); }
      catch(e){ pending = { ...sent, ...pending }; throw e; }
      const b = bak(); for(const k of Object.keys(sent)){ if(has(pending, k)) b[k] = { base:base(k), text:pending[k] }; else delete b[k]; } keep(b);
    }, o);
    const api = { data,
      async load(){
        const r = await A.request('/learn'), closed = r.closed || [], b = bak();
        take(r);
        for(const [k, x] of Object.entries(b)){
          if(r.quiz && !r.quiz.includes(k)) continue;                 // quiz mode: other work is shut; its unsent text waits here
          if(x.base === base(k) && x.text !== x.base && !data.in[k] && !closed.includes(k)){ pending[k] = data.code[k] = x.text; } else delete b[k];
        }
        keep(b); if(Object.keys(pending).length) s.mark();
        return { data, closed };
      },
      code(k, text){ pending[k] = data.code[k] = text; const b = bak(); b[k] = { base:base(k), text }; keep(b); s.mark(); },
      async put(py){
        for(const [k, v] of Object.entries(py.code || {})) api.code(k, v);
        if(!(await s.flush())) return false;
        if(py.in) try { take(await A.request('/learn', 'PUT', { data:{ py:{ in:py.in } } })); (o.status || (() => {}))('saved'); }
          catch(e){ (o.status || (() => {}))('bad'); return false; }
        return true;
      } };
    return api;
  };

  A.loadFail = main => {
    const c = document.createElement('section'), b = document.createElement('button'); c.className = 'card login';
    c.append('⚠️ Your work could not load. It is safe. · Tu trabajo no cargó. Está guardado. ');
    b.type = 'button'; b.className = 'btn'; b.textContent = '↻ Reload · Recargar'; b.onclick = () => location.reload(); c.append(b); main.append(c);
  };
})();
