/* =====================================================================
   CLAUDE — the 🤖 Claude page's brain: a student describes an app, Claude
   writes it as one HTML file, the page runs it beside the chat.

   Key (never in the repo):
     ANTHROPIC_API_KEY   Render → Environment
                         On a laptop it can instead be the only line of
                         private/anthropic.key (private/ is gitignored).
     CLAUDE_MODEL        default claude-opus-5-5
     CLAUDE_EFFORT       default medium (low | medium | high)

   What is sent: the chat so far (the last 20 turns) and the app's code as
   it is now. Never the student's name or username.
   ===================================================================== */
const fs = require('fs');
const path = require('path');
const Anthropic = require('@anthropic-ai/sdk');

const PRIVATE = process.env.AI_KEY_DIR || path.join(__dirname, '..', 'private');
function key(){
  if(process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY;
  const f = path.join(PRIVATE, 'anthropic.key');
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : '';
}
const enabled = () => !!key();
let client = null, clientKey = '';
function api(){
  const k = key();
  if(!client || k !== clientKey){ client = new Anthropic({ apiKey:k }); clientKey = k; }
  return client;
}

const system = name => `You are ${name}, the coding partner in MESA Code Studio, a class where adult students learn to build apps. Many are English learners: reply in the language the student writes in (English or Spanish), in short, plain sentences.

When the student asks for an app, a game, a page or a change to one:
- Write the WHOLE app as ONE complete HTML file (HTML, CSS and JavaScript together, no build step, no outside files except well-known CDNs if truly needed) inside a single \`\`\`html code block. Always send the full file, never a part of it.
- Before the code, say in 2–4 short lines what you made or changed. After the code, give one idea for what they could try next.
- Keep the code readable for a beginner: clear names and a few short comments.
- It runs in a sandboxed frame inside the page, so do not rely on localStorage, cookies, pop-up windows or opening other pages.

When the student asks a question (how something works, why code breaks, what a word means), explain it simply with a small example and do not rewrite their app unless they ask.

Do not ask for or use anyone's personal information.`;

const HTML_BLOCK = /```html\s*\n([\s\S]*?)```/gi;
function codeFrom(text){
  let m, last = null;
  HTML_BLOCK.lastIndex = 0;
  while((m = HTML_BLOCK.exec(text))) last = m[1];
  return last && last.trim();
}

/* chat: [{ role:'user'|'assistant', text }] (oldest first); code: the app now.
   onText(delta) gets the answer as it is written. Resolves { text, code, refused } */
async function ask({ chat, code, q, onText }){
  const turns = (chat || []).slice(-20).filter(t => t && (t.role === 'user' || t.role === 'assistant') && t.text);
  while(turns.length && turns[0].role !== 'user') turns.shift();
  const messages = turns.map(t => ({ role:t.role, content:t.text }));
  messages.push({ role:'user', content:(code ? 'The app right now:\n```html\n' + code + '\n```\n\n' : '') + q });

  const stream = api().beta.messages.stream({
    model:process.env.CLAUDE_MODEL || 'claude-opus-5-5',
    max_tokens:32000,
    system:system('Claude'),
    output_config:{ effort:process.env.CLAUDE_EFFORT || 'medium' },
    betas:['server-side-fallback-2026-07-01'],
    fallbacks:'default',          // a declined request is retried on another model
    messages
  });
  if(onText) stream.on('text', d => onText(d));
  const msg = await stream.finalMessage();
  const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
  return { text, code:codeFrom(text), refused:msg.stop_reason === 'refusal', cut:msg.stop_reason === 'max_tokens' };
}

module.exports = { enabled, ask, codeFrom, system, Anthropic };
