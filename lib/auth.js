/* Meja Trading BEI — gerbang login (Vercel Node Function). Tanpa paket luar: hanya node:crypto.
   Kredensial dari environment variable (JANGAN ditaruh di kode):
     AUTH_SECRET = rahasia acak ≥ 32 karakter (menandatangani cookie sesi; ganti = semua sesi keluar)
     AUTH_USERS  = JSON: [{"u":"nama","i":120000,"s":"<garam>","h":"<hash PBKDF2-SHA256 base64url>"}]
   Gagal-tertutup: bila salah satu belum diatur, SEMUA halaman & data ditolak (503), bukan terbuka. */
import { createHmac, timingSafeEqual, pbkdf2Sync, createHash } from 'node:crypto';

export const COOKIE = 'mt_s', MAXAGE = 30 * 24 * 3600;
const b64u = (b) => Buffer.from(b).toString('base64url');

export const config = () => {
  const secret = String(process.env.AUTH_SECRET || ''); let users = [];
  try { users = JSON.parse(process.env.AUTH_USERS || '[]'); } catch (e) { users = []; }
  users = Array.isArray(users) ? users.filter((x) => x && typeof x.u === 'string' && typeof x.s === 'string' && typeof x.h === 'string' && Number.isInteger(x.i) && x.i >= 10000 && x.i <= 2000000) : [];
  return { secret, users, ok: secret.length >= 32 && users.length > 0 };
};
export const hashPw = (pw, salt, iter) => pbkdf2Sync(String(pw), String(salt), iter, 32, 'sha256').toString('base64url');
const fp = (u) => createHash('sha256').update(u.h).digest('hex').slice(0, 12);   // ganti sandi → cookie lama otomatis mati
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

export const checkLogin = (name, pw) => {
  const c = config(), nm = String(name || '').trim().toLowerCase().slice(0, 40), u = c.users.find((x) => x.u.toLowerCase() === nm), t = u || { s: 'x', h: 'x', i: 120000 };
  const h = hashPw(String(pw || '').slice(0, 200), t.s, t.i);        // selalu hitung hash agar waktu respons tidak membocorkan "pengguna ada/tidak"
  return u && same(h, t.h) ? u : null;
};
export const sign = (u) => {
  const c = config(), p = b64u(JSON.stringify({ u: u.u, k: fp(u), exp: Date.now() + MAXAGE * 1000 }));
  return p + '.' + b64u(createHmac('sha256', c.secret).update(p).digest());
};
const readCookie = (header, name) => { for (const part of String(header || '').split(';')) { const i = part.indexOf('='); if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim(); } return ''; };
export const verify = (cookieHeader) => {
  const c = config(); if (!c.ok) return null; const v = readCookie(cookieHeader, COOKIE), i = v.indexOf('.'); if (i < 1) return null;
  const p = v.slice(0, i), sig = v.slice(i + 1); if (!same(sig, b64u(createHmac('sha256', c.secret).update(p).digest()))) return null;
  let d; try { d = JSON.parse(Buffer.from(p, 'base64url').toString('utf8')); } catch (e) { return null; }
  if (!d || typeof d.exp !== 'number' || d.exp < Date.now()) return null;
  const u = c.users.find((x) => x.u === d.u); return u && d.k === fp(u) ? { u: u.u } : null;
};
export const cookieHeader = (value, maxAge, secure) => `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;

/* pembatas percobaan salah (per instance fungsi; sandi acak panjang tetap perlindungan utama) */
const FAILS = new Map(), WIN = 15 * 60e3, MAXF = 6;
export const throttle = (key) => { const now = Date.now(), a = (FAILS.get(key) || []).filter((t) => now - t < WIN); FAILS.set(key, a); if (FAILS.size > 500) for (const k of FAILS.keys()) { if (!(FAILS.get(k) || []).some((t) => now - t < WIN)) FAILS.delete(k); } return a.length >= MAXF ? Math.ceil((WIN - (now - a[0])) / 1000) : 0; };
export const noteFail = (key) => { const a = FAILS.get(key) || []; a.push(Date.now()); FAILS.set(key, a); };
export const clearFails = (key) => FAILS.delete(key);
