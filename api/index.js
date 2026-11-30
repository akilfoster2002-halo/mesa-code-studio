/* Vercel: the whole Code Studio server (pages and /api) as one function.
   vercel.json sends every request here; the same server/index.js runs on
   Render or locally with `npm start`. */
const { server, ready } = require('../server/index.js');

module.exports = async (req, res) => {
  try { await ready; }
  catch(e){ console.error(e); res.statusCode = 503; return res.end('Code Studio is starting, try again'); }
  server.emit('request', req, res);
};
