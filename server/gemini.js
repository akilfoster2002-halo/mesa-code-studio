/* =====================================================================
   GEMINI — a second, free engine for the 🤖 page (Google AI Studio).
   Same job as server/claude.js: the student describes an app, Gemini
   writes it as one HTML file.

   Key (never in the repo):
     GEMINI_API_KEY   Render → Environment (free at aistudio.google.com/apikey)
                      On a laptop it can instead be the only line of
                      private/gemini.key (private/ is gitignored).
     GEMINI_MODEL     default gemini-3.5-flash-lite

   What is sent: the chat so far (the last 20 turns) and the app's code as
   it is now. Never the student's name or username. On Google's free plan
   Google may use what is sent to improve its products.
   ===================================================================== */
const fs = require('fs');
const path = require('path');
const { system } = require('./claude');
const project = require('./project');

const PRIVATE = process.env.AI_KEY_DIR || path.join(__dirname, '..', 'private');
function key(){
  if(process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  const f = path.join(PRIVATE, 'gemini.key');
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : '';
}
const enabled = () => !!key();
const fail = (kind, msg) => Object.assign(new Error(msg || kind), { kind });

/* Same shape as claude.ask: resolves { text, changes, refused, cut }; errors carry .kind (busy | key | ai) */
async function ask({ chat, files, q, onText }){
  const turns = (chat || []).slice(-20).filter(t => t && (t.role === 'user' || t.role === 'assistant') && t.text);
  while(turns.length && turns[0].role !== 'user') turns.shift();
  const contents = turns.map(t => ({ role:t.role === 'assistant' ? 'model' : 'user', parts:[{ text:t.text }] }));
  contents.push({ role:'user', parts:[{ text:project.context(files) + q }] });

  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':streamGenerateContent?alt=sse', {
    method:'POST',
    headers:{ 'Content-Type':'application/json', 'x-goog-api-key':key() },
    body:JSON.stringify({ systemInstruction:{ parts:[{ text:system('Gemini') }] }, contents, generationConfig:{ maxOutputTokens:32000 } })
  });
  if(!r.ok){
    const body = await r.text().catch(() => '');
    throw fail(r.status === 429 ? 'busy' : r.status === 401 || r.status === 403 || /API key/i.test(body) ? 'key' : 'ai', r.status + ' ' + body.slice(0, 300));
  }
  let text = '', finish = '', blocked = false, buf = '';
  const dec = new TextDecoder();
  const line = l => {
    if(!l.startsWith('data:')) return;
    let j; try { j = JSON.parse(l.slice(5)); } catch(e){ return; }
    if(j.promptFeedback && j.promptFeedback.blockReason) blocked = true;
    const c = (j.candidates || [])[0];
    if(!c) return;
    if(c.finishReason) finish = c.finishReason;
    for(const p of (c.content && c.content.parts) || []) if(p.text && !p.thought){ text += p.text; if(onText) onText(p.text); }
  };
  for await (const chunk of r.body){
    buf += dec.decode(chunk, { stream:true });
    let i;
    while((i = buf.indexOf('\n')) >= 0){ line(buf.slice(0, i).trim()); buf = buf.slice(i + 1); }
  }
  line(buf.trim());
  return { text, changes:project.changesFrom(text), refused:blocked || /SAFETY|PROHIBITED|BLOCKLIST/.test(finish), cut:finish === 'MAX_TOKENS' };
}

module.exports = { enabled, ask };
