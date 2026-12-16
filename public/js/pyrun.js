/* Runs Python files in the browser. Used by the Terminal (/terminal) and My Python (/code). */
/* ------------------------------------------------------------ Python
   frame (sandboxed: it cannot reach the site or the login) → worker → Pyodide.
   input(): the worker cannot wait for typing, so the program stops there and is run again
   from the start with the answers so far; what was already shown is skipped, and random
   numbers come out the same. stop() ends the worker, even in the middle of a loop. */
const PY = (() => {
const PRELUDE = `
import sys, builtins, os, random, time, traceback, linecache, shutil
sys.dont_write_bytecode = True
class _NeedInput(BaseException): pass
_real_sleep = globals().get('_real_sleep') or time.sleep
def _run(job, need, flush):
    home = job['home']
    os.chdir('/')
    shutil.rmtree(home, ignore_errors=True)
    os.makedirs(home)
    for k, v in job['files'].items():
        p = os.path.join(home, k)
        if v is None: os.makedirs(p, exist_ok=True)
        else:
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, 'w', encoding='utf-8', newline='') as f: f.write(v)
    os.chdir(job['cwd'])
    for n, m in list(sys.modules.items()):
        if (getattr(m, '__file__', None) or '').startswith(home): del sys.modules[n]
    linecache.clearcache()
    answers, at = job['answers'], [0]
    def ask(prompt=''):
        sys.stdout.write(str(prompt)); sys.stdout.flush()
        if at[0] < len(answers):
            a = answers[at[0]]; at[0] += 1
            return a
        if job['piped']: raise EOFError('EOF when reading a line')
        need()
        raise _NeedInput()
    def sleep(s):
        if at[0] >= len(answers): flush(); _real_sleep(s)
    builtins.input, time.sleep = ask, sleep
    random.seed(job['seed'])
    path = job['path']
    sys.argv = list(job['args'])
    sys.path[:] = [p for p in sys.path if not p.startswith(home)]
    sys.path.insert(0, os.path.dirname(os.path.abspath(path)))
    code = 0
    try:
        with open(path, encoding='utf-8') as f: src = f.read()
        exec(compile(src, path, 'exec'), {'__name__': '__main__', '__file__': path})
    except _NeedInput: return None
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else 0 if e.code is None else 1
        if code and not isinstance(e.code, int): print(e.code)
    except BaseException as e:
        code = 1
        sys.stdout.flush()
        tb = e.__traceback__ and e.__traceback__.tb_next
        if isinstance(e, SyntaxError): tb = None
        sys.stderr.write(''.join(traceback.format_exception(type(e), e, tb))); sys.stderr.flush()
    sys.stdout.flush()
    files = {}
    for d, ds, fs in os.walk(home):
        rel = os.path.relpath(d, home); rel = '' if rel == '.' else rel + '/'
        for x in ds: files[rel + x + '/'] = None
        for x in fs:
            with open(os.path.join(d, x), encoding='utf-8', errors='replace', newline='') as f: files[rel + x] = f.read()
    return [code, files]
`;
const WORKER = `
const V = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
const ready = (async () => { importScripts(V + 'pyodide.js'); const py = await loadPyodide({ indexURL:V }); py.runPython(${JSON.stringify(PRELUDE)}); postMessage({ k:'ready' }); return py; })();
ready.catch(() => postMessage({ k:'noload' }));
onmessage = async e => {
  const j = e.data, postMessage = m => self.postMessage({ ...m, id:j.id }); let py; try { py = await ready; } catch(x){ return; }
  let seen = 0, hold = [], last = Date.now(), off = false;
  const flush = () => { for(const [t, err] of hold) postMessage({ k:'out', t, err }); hold = []; last = Date.now(); };
  const pipe = err => { const dec = new TextDecoder(); return { write(b){ if(off) return b.length;
    let t = dec.decode(b, { stream:true }); const skip = Math.max(0, Math.min(t.length, j.skip - seen)); seen += t.length; t = t.slice(skip);
    if(t){ const l = hold[hold.length - 1]; if(l && l[1] === err) l[0] += t; else hold.push([t, err]); } if(Date.now() - last > 60) flush(); return b.length; } }; };
  py.setStdout(pipe(false)); py.setStderr(pipe(true));
  const job = py.toPy(j);
  let r = null;
  try { r = py.globals.get('_run')(job, () => { if(off) return; flush(); off = true; postMessage({ k:'need', seen }); }, flush); }
  catch(x){ flush(); postMessage({ k:'out', t:String(x.message || x).trim().split('\\n').pop() + '\\n', err:true }); postMessage({ k:'end', code:1 }); return; }
  flush();
  if(r == null) return postMessage({ k:'idle' });
  const [code, files] = r.toJs({ dict_converter:Object.fromEntries }); r.destroy(); postMessage({ k:'end', code, files:JSON.stringify(files, (k, v) => v === undefined ? null : v) });
};`;
const FRAME = `<script>
let w, busy = false; const src = ${JSON.stringify(WORKER).replace(/</g, '\\u003c')};
function make(){ if(w) w.terminate(); busy = false; w = new Worker(URL.createObjectURL(new Blob([src], { type:'text/javascript' })));
  w.onmessage = e => { if(e.data.k === 'idle' || e.data.k === 'end') busy = false; parent.postMessage({ py:e.data }, '*'); };
  w.onerror = () => parent.postMessage({ py:{ k:'noload' } }, '*'); }
onmessage = e => { if(e.source !== parent) return; if(e.data.stop) return make(); if(busy || !w) make(); busy = true; w.postMessage(e.data.job); };
make(); parent.postMessage({ py:{ k:'frame' } }, '*');
</` + `script>`;
  let frame = null, up = null, isReady = false, on = null;
  addEventListener('message', e => { if(!frame || e.source !== frame.contentWindow || !e.data || !e.data.py) return; const m = e.data.py;
    if(m.k === 'frame') up(); else if(m.k === 'ready') isReady = true; if(m.k === 'noload') drop(); if(on) on(m); });
  let opened = null;
  const drop = () => { const f = frame; frame = null; opened = null; isReady = false; if(f) setTimeout(() => f.remove(), 0); };   // no internet: start over next time
  const open = () => opened = opened || new Promise(r => { up = r; frame = document.createElement('iframe'); frame.setAttribute('sandbox', 'allow-scripts'); frame.hidden = true; frame.title = 'Python'; frame.srcdoc = FRAME; document.body.append(frame); });
  return { open, get ready(){ return isReady; }, listen(fn){ on = fn; },
    async send(job){ await open(); if(frame) frame.contentWindow.postMessage({ job }, '*'); },
    stop(){ isReady = false; if(frame) frame.contentWindow.postMessage({ stop:true }, '*'); } };
})();
