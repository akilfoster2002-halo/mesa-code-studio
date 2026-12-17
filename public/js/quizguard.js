/* QUIZ MODE in tabs that are already open: the server shuts a student's other work (server/index.js),
   and this closes a page that was open before the quiz began, or that the Back button brings back.
   On the Classroom it shows the quiz-only page (or the usual one, after the quiz) without a refresh. */
(function(){
  const home = /^\/(classroom(\.html)?\/?)?$/.test(location.pathname);
  let was = null, last = 0;
  async function look(){
    last = Date.now();
    try {
      const r = await fetch('/api/me', { credentials:'same-origin', cache:'no-store' });
      if(!r.ok) return;
      const open = (await r.json()).quiz, on = open ? open.join() : '';
      if(!home){ if(on && !open.includes(location.pathname.slice(1).replace(/(\.html)?\/?$/, ''))) location.replace('/'); return; }
      if(was !== null && was !== on) location.reload();
      was = on;
    } catch(e){}
  }
  addEventListener('pageshow', e => { if(e.persisted) look(); });
  document.addEventListener('visibilitychange', () => { if(!document.hidden && Date.now() - last > 3000) look(); });
  setInterval(() => { if(!document.hidden) look(); }, 20000);
  look();
})();
