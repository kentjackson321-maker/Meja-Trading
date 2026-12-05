/* Meja Trading BEI — penyaji situs + gerbang login (Vercel Node Function).
   SEMUA berkas aplikasi ada di folder `site/` (bukan folder publik) dan hanya disajikan oleh fungsi ini SETELAH login. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, gzipSync, constants as zc } from 'node:zlib';
import { config, checkLogin, sign, verify, cookieHeader, throttle, noteFail, clearFails } from '../lib/auth.js';

const SEC = {"x-content-type-options":"nosniff","referrer-policy":"no-referrer","x-frame-options":"DENY","cross-origin-opener-policy":"same-origin","permissions-policy":"camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()","content-security-policy":"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' https:; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'"};
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const PUBLIC = /^(manifest\.webmanifest|robots\.txt|ping\.txt|icon[\w.-]*\.(png|svg))$/;
const ROOTS = [join(process.cwd(), 'site'), fileURLToPath(new URL('../site/', import.meta.url))];
let FILES = null;
const load = () => {
  if (FILES) return FILES; FILES = new Map();
  for (const root of ROOTS) { let names = []; try { names = readdirSync(root); } catch (e) { continue; } for (const n of names) { if (FILES.has(n)) continue; try { const raw = readFileSync(join(root, n)), ext = n.slice(n.lastIndexOf('.')), type = MIME[ext] || 'application/octet-stream', text = /^(text|application\/(json|manifest))|svg|javascript/.test(type); FILES.set(n, { raw, type, br: null, gz: null, text }); } catch (e) { /* lewati */ } } if (FILES.size) break; }
  return FILES;
};
const send = (res, status, headers, body) => { res.statusCode = status; for (const [k, v] of Object.entries(Object.assign({}, SEC, headers))) res.setHeader(k, v); res.end(body); };
const json = (res, status, obj, extra) => send(res, status, Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, extra || {}), JSON.stringify(obj));
const readBody = (req) => new Promise((resolve) => { let n = 0; const ch = []; req.on('data', (c) => { n += c.length; if (n > 4096) { resolve(null); req.destroy(); } else ch.push(c); }); req.on('end', () => resolve(Buffer.concat(ch).toString('utf8'))); req.on('error', () => resolve(null)); });
const isHttps = (req) => String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim() === 'https';
const ipOf = (req) => String(req.headers['x-forwarded-for'] || req.socket && req.socket.remoteAddress || '?').split(',')[0].trim();
/* cookie nama akun (BOLEH dibaca JS, bukan rahasia) — hanya untuk menampilkan "Masuk sebagai …" tanpa permintaan tambahan */
const nameCookie = (v, maxAge, secure) => `mt_u=${encodeURIComponent(String(v).replace(/[^\w.-]/g, '').slice(0, 40))}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure ? '; Secure' : ''}`;
const wantsHtml = (req) => /text\/html/.test(String(req.headers.accept || ''));
const sameOrigin = (req) => { const o = req.headers.origin; if (!o) return true; try { return new URL(o).host === String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim(); } catch (e) { return false; } };

const PAGE = (msg) => `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#4F46E5"><title>Masuk — Meja Trading BEI</title>
<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon.svg" type="image/svg+xml">
<style>:root{--bg:#F1F3F8;--card:#fff;--tx:#12141C;--mu:#5B6272;--ac:#4F46E5;--bd:#D7DBE6;--er:#C62A3A;color-scheme:light}@media(prefers-color-scheme:dark){:root{--bg:#090B12;--card:#141824;--tx:#EEF0F6;--mu:#9AA2B5;--ac:#8B83FF;--bd:#2A3042;--er:#FF6B7A;color-scheme:dark}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--tx);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:16px max(16px,env(safe-area-inset-right)) 16px max(16px,env(safe-area-inset-left))}
main{width:100%;max-width:380px;background:var(--card);border:1px solid var(--bd);border-radius:18px;padding:24px}h1{font-size:1.35rem;margin:0 0 4px}p{margin:0 0 16px;color:var(--mu);font-size:.92rem}label{display:block;font-weight:600;font-size:.88rem;margin:12px 0 4px}
input{width:100%;font:inherit;padding:12px;border:1px solid var(--bd);border-radius:10px;background:transparent;color:inherit}input:focus{outline:2px solid var(--ac);outline-offset:1px}.pw{position:relative}.pw button{position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;color:var(--ac);font:inherit;font-size:.85rem;padding:8px;cursor:pointer}
.go{width:100%;margin-top:18px;padding:13px;border:0;border-radius:10px;background:var(--ac);color:#fff;font:inherit;font-weight:700;cursor:pointer}.go[disabled]{opacity:.6}.er{min-height:1.4em;margin:12px 0 0;color:var(--er);font-size:.9rem}small{display:block;margin-top:14px;color:var(--mu);font-size:.78rem}</style></head>
<body><main><h1>Meja Trading BEI</h1><p>${msg || 'Situs pribadi. Masuk untuk melanjutkan.'}</p>
<form id="f" autocomplete="on"><label for="u">Nama pengguna</label><input id="u" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required>
<label for="p">Kata sandi</label><div class="pw"><input id="p" name="password" type="password" autocomplete="current-password" required><button type="button" id="t" aria-label="Tampilkan kata sandi">Lihat</button></div>
<button class="go" id="b" type="submit">Masuk</button><div class="er" id="e" role="alert"></div></form><small>Alat bantu riset &amp; edukasi — bukan rekomendasi investasi.</small></main>
<script>(function(){var f=document.getElementById('f'),e=document.getElementById('e'),b=document.getElementById('b'),p=document.getElementById('p');
document.getElementById('t').onclick=function(){var s=p.type==='password';p.type=s?'text':'password';this.textContent=s?'Sembunyi':'Lihat';};
f.addEventListener('submit',function(ev){ev.preventDefault();e.textContent='';b.disabled=true;b.textContent='Memeriksa…';
fetch('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},credentials:'same-origin',body:JSON.stringify({u:document.getElementById('u').value,p:p.value})})
.then(function(r){return r.json().catch(function(){return{}}).then(function(j){return{r:r,j:j}})}).then(function(x){
if(x.r.ok&&x.j.ok){if(location.pathname==='/login'){location.replace('/');}else{location.reload();}return;}
b.disabled=false;b.textContent='Masuk';e.textContent=x.r.status===429?'Terlalu banyak percobaan. Coba lagi dalam '+Math.ceil((x.j.retry||60)/60)+' menit.':x.j.err==='auth_belum_diatur'?'Login belum diatur di server.':'Nama pengguna atau kata sandi salah.';p.value='';p.focus();})
.catch(function(){b.disabled=false;b.textContent='Masuk';e.textContent='Tidak bisa menghubungi server. Periksa koneksi.';});});})();</script></body></html>`;

const serveFile = (req, res, name, file) => {
  const ae = String(req.headers['accept-encoding'] || ''), cc = /^(sw\.js|index\.html)$/.test(name) ? 'private, no-cache' : PUBLIC.test(name) ? 'public, max-age=3600' : 'private, max-age=300';
  let body = file.raw, enc = '';
  if (file.text && file.raw.length > 1024) {
    if (/\bbr\b/.test(ae)) { file.br = file.br || brotliCompressSync(file.raw, { params: { [zc.BROTLI_PARAM_QUALITY]: 5 } }); body = file.br; enc = 'br'; }
    else if (/\bgzip\b/.test(ae)) { file.gz = file.gz || gzipSync(file.raw, { level: 6 }); body = file.gz; enc = 'gzip'; }
  }
  const h = { 'content-type': file.type, 'cache-control': cc, vary: 'Accept-Encoding, Cookie' }; if (enc) h['content-encoding'] = enc; if (!PUBLIC.test(name)) h['x-robots-tag'] = 'noindex';
  send(res, 200, h, req.method === 'HEAD' ? undefined : body);
};

export default async function handler(req, res) {
  try {
    const u = new URL(req.url, 'http://x'), act = u.searchParams.get('auth'), cfg = config();
    if (!cfg.ok) { if (act || !wantsHtml(req)) return json(res, 503, { ok: false, err: 'auth_belum_diatur' }); return send(res, 503, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }, PAGE('Login belum diatur di server (environment variable AUTH_SECRET / AUTH_USERS). Situs ditutup demi keamanan.')); }
    const sess = verify(req.headers.cookie);
    if (act) {
      if (act === 'me') return sess ? json(res, 200, { ok: true, u: sess.u }) : json(res, 401, { ok: false, err: 'auth' });
      if (req.method !== 'POST') return json(res, 405, { ok: false, err: 'method' }, { allow: 'POST' });
      if (!sameOrigin(req)) return json(res, 403, { ok: false, err: 'origin' });
      if (act === 'logout') return json(res, 200, { ok: true }, { 'set-cookie': [cookieHeader('', 0, isHttps(req)), nameCookie('', 0, isHttps(req))] });
      if (act === 'login') {
        const raw = await readBody(req); let d = null; try { d = JSON.parse(raw || ''); } catch (e) { d = null; } if (!d || typeof d !== 'object') return json(res, 400, { ok: false, err: 'format' });
        const key = ipOf(req) + '|' + String(d.u || '').toLowerCase().slice(0, 40), wait = throttle(key); if (wait) return json(res, 429, { ok: false, err: 'terlalu_sering', retry: wait }, { 'retry-after': String(wait) });
        const user = checkLogin(d.u, d.p);
        if (!user) { noteFail(key); await new Promise((r) => setTimeout(r, 600)); return json(res, 401, { ok: false, err: 'salah' }); }
        clearFails(key); return json(res, 200, { ok: true, u: user.u }, { 'set-cookie': [cookieHeader(sign(user), 30 * 24 * 3600, isHttps(req)), nameCookie(user.u, 30 * 24 * 3600, isHttps(req))] });
      }
      return json(res, 404, { ok: false, err: 'not_found' });
    }
    let p = ''; try { p = decodeURIComponent(u.searchParams.get('p') || ''); } catch (e) { p = ''; } p = p.replace(/^\/+|\/+$/g, '');
    if (p === 'login') { if (sess) { res.statusCode = 302; res.setHeader('location', '/'); return res.end(); } return send(res, 200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }, PAGE()); }
    const name = p === '' ? 'index.html' : p;
    if (!/^[\w.-]+$/.test(name) || name.includes('..')) return sess ? json(res, 404, { ok: false, err: 'not_found' }) : denied(req, res);
    if (!sess && !PUBLIC.test(name)) return denied(req, res);
    const file = load().get(name); if (!file) return json(res, 404, { ok: false, err: 'not_found' });
    return serveFile(req, res, name, file);
  } catch (e) { send(res, 500, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, JSON.stringify({ ok: false, err: 'internal' })); }
}
function denied(req, res) {
  if (wantsHtml(req)) return send(res, 401, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }, PAGE());
  return json(res, 401, { ok: false, err: 'auth' });
}
