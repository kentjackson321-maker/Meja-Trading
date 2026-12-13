// Peladen uji lokal: melayani site/ + /api/* tiruan (data acak deterministik). Pakai: node dev/mock.mjs [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site'), port = +process.argv[2] || 8123;
const PROF = { IHSG: [7200, 0.0002, 0.007], BBCA: [8900, -0.0004, 0.012], BBRI: [4200, 0.0006, 0.014], BMRI: [6400, 0.0005, 0.013], TLKM: [3300, 0.0008, 0.015], ASII: [5200, 0.0011, 0.016], ADRO: [2500, 0.0003, 0.022], UNVR: [2700, -0.0006, 0.015], GOTO: [75, 0.0001, 0.03] };
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const series = (code, n = 520) => {
  const [p0, dr, vol] = PROF[code] || [3000 + (hash(code) % 5000), 0.0004, 0.016]; let seed = hash(code), p = p0 * 0.8; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ts = [], o = [], h = [], l = [], c = [], v = []; const d = new Date(); d.setUTCHours(2, 0, 0, 0); const days = []; while (days.length < n) { if (d.getUTCDay() % 6) days.unshift(d.getTime() / 1000); d.setUTCDate(d.getUTCDate() - 1); }
  for (const t of days) { const r = dr + (rnd() - 0.5) * vol * 2, op = p, cl = Math.max(1, p * (1 + r)); p = cl; ts.push(t); o.push(op); c.push(cl); h.push(Math.max(op, cl) * (1 + rnd() * 0.008)); l.push(Math.min(op, cl) * (1 - rnd() * 0.008)); v.push(Math.round(5e6 + rnd() * 9e6)); }
  return { ok: true, sym: code + '.JK', ts, o, h, l, c, v };
};
const J = (res, o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  if (p === '/api/ping') return J(res, { ok: true, v: 7, t: Date.now() });
  if (p === '/api/health') return J(res, { ok: true, v: 7, t: Date.now(), yahoo: { ok: true } });
  if (p === '/api/daily') { const codes = (u.searchParams.get('s') || u.searchParams.get('y') || '').split(',').filter(Boolean), items = {}; for (const c of codes) items[c] = series(c.replace(/^\^JKSE$/, 'IHSG')); return J(res, { ok: true, v: 7, t: Date.now(), range: u.searchParams.get('range'), items }); }
  if (p.startsWith('/api/')) return J(res, { ok: false, err: 'tidak_ada_di_mock' });
  let f = path.join(root, p === '/' ? 'index.html' : p); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
  const ext = path.extname(f); res.writeHead(200, { 'content-type': { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' }[ext] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
}).listen(port, () => console.log('mock siap di :' + port));
