/* MEJA TRADING — inti aplikasi: state, penyimpanan (localStorage + db), jam WIB real-time, seri data, dialog, router. */
const UI = (function () {
  const E = MT, U = { E, mods: {}, ACT: {}, ui: {}, listeners: {} };
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isNum = E.isNum, N0 = E.n0, N1 = E.n1, N2 = E.n2;
  Object.assign(U, { $, $$, esc });
  U.fmt = {
    px: (x) => (isNum(x) ? (Number.isInteger(x) || x >= 1000 ? N0(x) : N2(x)) : '–'), pct: (x, d = 1) => E.pct(x, d), n0: N0, n1: N1, n2: N2, rp: E.rpShort,
    vol: (v) => { if (!isNum(v)) return '–'; const l = v / 100; return l >= 1e6 ? N2(l / 1e6) + ' jt lot' : l >= 1e3 ? N1(l / 1e3) + ' rb lot' : N0(l) + ' lot'; },
    tone: (x) => (x > 0 ? 'up' : x < 0 ? 'down' : 'flat'), date: (t) => E.fmtDate(t), dt: (t) => E.fmtDate(t) + ' ' + E.hm(t)
  };
  U.num = (s) => (s === '' || s == null ? NaN : E.parseNumber(String(s), {}));
  const on = (ev, fn) => { (U.listeners[ev] = U.listeners[ev] || []).push(fn); };
  const emit = (ev, d) => (U.listeners[ev] || []).forEach((f) => { try { f(d); } catch (e) { console.error(e); } });
  Object.assign(U, { on, emit });
  U.act = (name, fn) => { U.ACT[name] = fn; };

  /* ================= STATE ================= */
  const DEF = () => ({
    v: 1,
    set: { capital: 100e6, cash: 100e6, riskPct: 1, feeBuy: 0.15, feeSell: 0.25, slip: 1, minRR: 2, minLiq: 1e9, maxPosPct: 25, maxSectorPct: 40, maxDayLossPct: 3, maxLossStreak: 3, sound: true, theme: 'dark', sched: {}, hol: {}, rf: 6 },
    watch: ['BBCA', 'BBRI', 'BMRI', 'TLKM', 'ASII', 'ADRO', 'GOTO', 'UNVR'], active: 'BBCA', series: {}, pf: [], paper: { cash: null, pos: [], log: [], queue: [] },
    alerts: [], alog: [], jr: [], lg: { log: [], lw: {}, thr: 60, adj: [], bt: null, off: false }, snap: {}, ev: [], aa: { on: true, zone: true, stop: true, target: true, notif: false }, rec: {}, news: {}, brk: {}, flow: {}, fund: {}, man: {}, notes: {}, ins: [], us: [], pref: {}
  });
  const S = DEF(); U.S = S;
  U.sched = () => S.set.sched; U.hol = () => S.set.hol;

  /* ================= PENYIMPANAN ================= */
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del: (k) => { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } } };
  let DB = null, UID = null; const chain = {}, dirty = new Set(); let timer = null, warnedBig = false;
  const readLocal = (name) => { const r = LS.get('mt.' + name); if (!r) return null; try { return JSON.parse(r); } catch (e) { return null; } };
  const pushDb = (name, rec) => { if (!DB || !UID) return; chain[name] = (chain[name] || Promise.resolve()).then(() => DB.collection('data/users/' + UID).doc(name).set(rec)).catch(() => { /* db tidak tersedia: localStorage tetap menyimpan */ }); };
  let warnedFull = false;
  const writeDoc = (name, obj) => {
    const j = JSON.stringify(obj), rec = { t: Date.now(), j }, body = JSON.stringify(rec);
    let ok = LS.set('mt.' + name, body);
    if (!ok && U.live && U.live.evict && U.live.evict(name)) ok = LS.set('mt.' + name, body); // penyimpanan penuh: buang salinan seri otomatis (bisa diambil ulang)
    if (!ok && !warnedFull && !(obj && obj.src === 'live')) { warnedFull = true; U.toast('Penyimpanan perangkat penuh — ekspor cadangan (Pengaturan) lalu hapus data lama.', 'warn', 7000); }
    if (body.length > 235000) { // batas dokumen akun 256 KiB; j berisi JSON ber-escape, jadi ukuran diukur setelah dibungkus
      if (DB && !warnedBig) { warnedBig = true; U.toast('Data terlalu besar untuk disimpan ke akun; hanya disimpan di perangkat ini.', 'warn'); } return; }
    pushDb(name, rec);
  };
  const stateObj = () => { const o = Object.assign({}, S); return o; };
  const packSeries = (s) => ({ src: s.src, name: s.name, at: s.at, tf: s.tf, mAt: s.mAt, b: s.bars.map((b) => [b.t, b.o, b.h, b.l, b.c, b.v, b.m ? 1 : 0]) }); U.packSeries = packSeries;
  /* ----- cadangan v2: state + seri CSV/manual (seri otomatis & simulasi tidak ikut: bisa diambil ulang) ----- */
  U.backup = () => {
    const series = {};
    for (const c of Object.keys(SER)) for (const sl of ['d', 'i']) { const s = SER[c][sl]; if (s && s.src === 'csv' && s.bars.length) (series[c] = series[c] || {})[sl] = packSeries(s); }
    const state = JSON.parse(JSON.stringify(S)); state.series = {};
    return { app: 'meja-trading', v: 2, at: new Date().toISOString(), state, series };
  };
  const cleanBars = (arr) => {
    if (!Array.isArray(arr)) return null; const out = []; let last = -Infinity;
    for (const r of arr) {
      if (!Array.isArray(r) || r.length < 6) continue; const [t, o, h, l, c, v, m] = r;
      if (![t, o, h, l, c].every((x) => typeof x === 'number' && isFinite(x)) || o <= 0 || h <= 0 || l <= 0 || c <= 0 || t <= last) continue;
      last = t; out.push({ t, o, h: Math.max(h, o, c), l: Math.min(l, o, c), c, v: typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0, m: m ? 1 : undefined });
    }
    return out.length ? out : null;
  };
  const CODE_OK = /^[A-Z0-9]{2,6}$/, sameType = (a, b) => a !== null && b !== null && Array.isArray(a) === Array.isArray(b) && typeof a === typeof b;
  U.restore = async (text) => {
    let o; try { o = JSON.parse(text); } catch (e) { U.toast('Berkas bukan JSON yang valid.', 'bad'); return false; }
    const legacy = !!o && typeof o === 'object' && !o.app && !!(o.watch || o.set);
    if (!o || typeof o !== 'object' || !(legacy || (o.app === 'meja-trading' && o.state && typeof o.state === 'object'))) { U.toast('Berkas ini bukan cadangan Meja Trading.', 'bad'); return false; }
    const sIn = legacy ? o : o.state, serIn = legacy ? {} : (o.series && typeof o.series === 'object' ? o.series : {});
    // tahap 1 (murni): validasi & bangun hasil; bila gagal, tidak ada yang berubah
    let next, incoming = [];
    try {
      const d = DEF(); next = DEF();
      for (const k of Object.keys(d)) if (k !== 'series' && sIn[k] !== undefined && sameType(d[k], sIn[k])) next[k] = (k === 'set' || k === 'paper') ? Object.assign(d[k], sIn[k]) : sIn[k];
      next.series = {}; next.watch = next.watch.map((c) => String(c).toUpperCase()).filter((c) => CODE_OK.test(c)); if (!next.watch.length) next.watch = DEF().watch;
      next.active = CODE_OK.test(String(next.active).toUpperCase()) ? String(next.active).toUpperCase() : next.watch[0];
      const nw = {}; for (const c of Object.keys(next.news)) { if (!CODE_OK.test(c) || !Array.isArray(next.news[c])) continue; nw[c] = next.news[c].filter((x) => x && typeof x.title === 'string' && typeof x.t === 'number' && isFinite(x.t)).slice(0, 300).map((x) => ({ t: x.t, src: String(x.src || '').slice(0, 60), title: x.title.slice(0, 300), url: /^https?:\/\//i.test(x.url || '') ? String(x.url).slice(0, 500) : '', auto: x.auto ? 1 : undefined })); }
      next.news = nw;
      for (const c of Object.keys(serIn)) {
        if (!CODE_OK.test(c) || !serIn[c] || typeof serIn[c] !== 'object') continue;
        for (const sl of ['d', 'i']) { const r = serIn[c][sl]; if (!r || typeof r !== 'object') continue; const bars = cleanBars(r.b); if (!bars) continue; const meta = { src: 'csv', name: String(r.name || 'cadangan').slice(0, 80) }; if (typeof r.tf === 'string') meta.tf = r.tf.slice(0, 6); if (typeof r.mAt === 'number') meta.mAt = r.mAt; if (typeof r.at === 'number') meta.at = r.at; incoming.push({ c, sl, bars, meta }); }
      }
    } catch (e) { U.toast('Isi cadangan tidak bisa dibaca.', 'bad'); return false; }
    if (!(await U.confirm(`Impor cadangan akan MENIMPA data saat ini (watchlist, portofolio, alert, catatan) dan memuat ${incoming.length} seri harga CSV. Lanjutkan?`, 'Impor & timpa'))) return false;
    // tahap 2 (terapkan)
    const gone = [], liveKeep = {};
    for (const c of Object.keys(S.series)) for (const sl of Object.keys(S.series[c])) gone.push(`s_${c}_${sl}`);
    for (const c of Object.keys(SER)) { const s = SER[c].d; if (s && s.src === 'live') liveKeep[c] = s; for (const sl of ['d', 'i']) if (SER[c][sl] && SER[c][sl].src !== 'live') delete SER[c][sl]; }
    Object.assign(S, next);
    for (const c of Object.keys(liveKeep)) S.series[c] = { d: { src: 'live', n: liveKeep[c].bars.length, at: liveKeep[c].at, tf: liveKeep[c].tf } };
    for (const x of incoming) U.putSeries(x.c, x.sl, x.bars, x.meta, { noWatch: true, quiet: true });
    gone.forEach((k) => { if (!/^s_(.+)_d$/.test(k) || !liveKeep[k.slice(2, -2)]) U.save(k); }); U.save();
    if (S.set.theme && S.set.theme !== 'auto') document.documentElement.dataset.theme = S.set.theme; else delete document.documentElement.dataset.theme;
    U.toast(`Cadangan dipulihkan: ${incoming.length} seri harga, ${S.watch.length} saham di watchlist`, 'ok', 5000); U.rerender(); if (U.live) U.live.wake(); return true;
  };
  const flush = () => {
    timer = null;
    for (const n of [...dirty]) {
      dirty.delete(n);
      if (n === 'state') writeDoc('state', stateObj());
      else { const m = n.match(/^s_(.+)_([di])$/); if (m) { const s = SER[m[1]] && SER[m[1]][m[2]]; if (s && s.src !== 'demo') writeDoc(n, packSeries(s)); else { LS.del('mt.' + n); pushDb(n, { t: Date.now(), j: 'null' }); } } }
    }
  };
  U.save = (name) => { dirty.add(name || 'state'); if (!timer) timer = setTimeout(flush, 700); };
  U.flushNow = () => { if (timer) { clearTimeout(timer); flush(); } };
  const readDb = async (name) => { if (!DB || !UID) return null; try { const s = await DB.collection('data/users/' + UID).doc(name).get(); if (s.exists) { const d = s.data(); return { t: d.t || 0, j: d.j }; } } catch (e) { /* abaikan */ } return null; };
  const readBest = async (name) => { const b = await readDb(name), a = readLocal(name); if (b && (!a || b.t > a.t)) { LS.set('mt.' + name, JSON.stringify(b)); return { rec: b, fromDb: true }; } return a ? { rec: a } : null; };
  const applyState = (o) => { if (!o) return; const d = DEF(); for (const k of Object.keys(d)) if (o[k] !== undefined) S[k] = (k === 'set' || k === 'paper') ? Object.assign(d[k], o[k]) : o[k]; if (!S.watch.length) S.watch = d.watch; };
  const applySeries = (code, slot, o) => {
    if (!o || !o.b || !o.b.length) return; (SER[code] = SER[code] || {})[slot] = { bars: o.b.map((r) => ({ t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5], m: r[6] ? 1 : undefined })), src: o.src || 'csv', name: o.name || '', at: o.at, tf: o.tf, mAt: o.mAt };
  };

  /* ================= JAM WIB REAL-TIME ================= */
  const CLK = { off: 0, ok: false, rtt: null, last: 0 }; U.CLK = CLK;
  U.nowMs = () => Date.now() + CLK.off; U.wib = () => E.wibNow(CLK.off);
  U.syncClock = async () => {
    try {
      if (location.protocol === 'file:') throw 0; // berkas lokal: tidak ada server untuk disinkronkan
      const t0 = Date.now(), r = await fetch('ping.txt?t=' + t0, { method: 'HEAD', cache: 'no-store' }), t1 = Date.now(), d = r.headers.get('Date'); if (!d) throw 0;
      const age = Number(r.headers.get('Age')), srv = Date.parse(d) + (isFinite(age) && age > 0 ? age * 1000 : 0); if (!isFinite(srv)) throw 0;
      const off = srv + 500 - (t0 + (t1 - t0) / 2); CLK.off = Math.abs(off) < 1500 ? 0 : Math.round(off); CLK.ok = true; CLK.rtt = t1 - t0; CLK.last = Date.now();
    } catch (e) { if (!CLK.ok) CLK.ok = false; }
    emit('clock');
  };
  U.clockLabel = () => { if (!CLK.ok) return 'Jam perangkat (WIB)'; if (!CLK.off) return 'Sinkron server'; const a = Math.abs(CLK.off) / 1000; return `Sinkron server (perangkat selisih ${a < 120 ? N1(a) + ' dtk' : a < 7200 ? Math.round(a / 60) + ' mnt' : N1(a / 3600) + ' jam'})`; };
  U.market = () => E.market(U.wib(), S.set.sched, S.set.hol);
  U.countdown = (ms) => { ms = Math.max(0, ms); const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), d = Math.floor(h / 24); return d >= 1 ? `${d}h ${h % 24}j` : h >= 1 ? `${h}j ${m}m` : `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

  /* ================= SERI DATA ================= */
  const SER = {}; U.SER = SER;
  const inUni = (c) => E.UNIVERSE.some((x) => x[0] === c) || c === 'IHSG';
  U.seriesOf = (code) => {
    code = String(code || '').toUpperCase(); const s = SER[code] = SER[code] || {};
    if (!s.d && inUni(code)) s.d = { bars: E.demoBars(code, 520, E.expectedLastBarDay(U.wib(), S.set.sched, S.set.hol)), src: 'demo', name: 'Data simulasi' };
    return s;
  };
  U.bars = (code, slot = 'd') => { const s = U.seriesOf(code)[slot]; return s ? s.bars : null; };
  U.srcOf = (code, slot = 'd') => { const s = U.seriesOf(code)[slot]; return s ? s.src : null; };
  U.srcLabel = (code) => { const s = U.seriesOf(code).d; return !s ? 'BELUM ADA' : s.src === 'demo' ? 'SIMULASI' : s.src === 'live' ? 'OTOMATIS' : s.mAt ? 'CSV + MANUAL' : 'CSV'; };
  U.srcLong = (code) => { const l = U.srcLabel(code); return l === 'OTOMATIS' ? 'OTOMATIS — Yahoo Finance via perantara, tertunda ±10–15 menit, tidak resmi' : l; };
  const ANC = new WeakMap(); // cache analisis per seri; kunci tanda tangan bar terakhir (bar terakhir bisa diubah manual)
  U.analysis = (code) => {
    const b = U.bars(code); if (!b || b.length < 5) return null;
    const l = b[b.length - 1], sig = b.length + '|' + l.t + '|' + l.o + '|' + l.h + '|' + l.l + '|' + l.c + '|' + l.v, c = ANC.get(b);
    if (c && c.sig === sig) return c.A; const A = E.analyze(b, { k: 'd' }); ANC.set(b, { sig, A }); return A;
  };
  U.fresh = (code, slot = 'd') => { const b = U.bars(code, slot); return b ? E.freshness(b, U.wib(), S.set.sched, S.set.hol) : null; };
  U.sectorOf = (code) => (S.man[code] && S.man[code].sector) || E.sectorOf(code) || 'Umum';
  U.price = (code) => { const b = U.bars(code); return b && b.length ? b[b.length - 1].c : NaN; };
  // putSeries: penulis tingkat rendah. o.noWatch: jangan tambah ke watchlist · o.quiet: tanpa event 'data' · o.persist === false: seri tidak disimpan sekarang (pemanggil yang mengatur)
  // · o.noIndex: tidak dicatat di indeks state (seri sementara). Dokumen state hanya ditulis ulang bila sumber/jenis seri berubah.
  U.putSeries = (code, slot, bars, meta = {}, o = {}) => {
    code = code.toUpperCase(); const max = slot === 'd' ? 2500 : 3000; if (bars.length > max) bars = bars.slice(-max);
    const at = U.nowMs(); (SER[code] = SER[code] || {})[slot] = Object.assign({ bars, at }, meta);
    let same = true; if (!o.noIndex) { const prev = S.series[code] && S.series[code][slot]; same = !!prev && prev.src === meta.src && prev.tf === meta.tf; (S.series[code] = S.series[code] || {})[slot] = { src: meta.src, n: bars.length, at, tf: meta.tf }; }
    const w = !o.noWatch && !S.watch.includes(code) && code !== 'IHSG'; if (w) S.watch.push(code);
    if (o.persist !== false) U.save('s_' + code + '_' + slot);
    if (!same || w || (!o.quiet && !o.noIndex)) U.save();
    if (!o.quiet) emit('data', { code, slot });
  };
  U.setSeries = (code, slot, bars, meta = {}) => U.putSeries(code, slot, bars, meta);
  U.dropSeries = (code, slot) => { if (SER[code]) delete SER[code][slot]; if (S.series[code]) delete S.series[code][slot]; U.save('s_' + code + '_' + slot); U.save(); emit('data', { code, slot }); };
  U.manualPrice = (code, o) => { // o: {px, h, l, v, newBar}
    const s = U.seriesOf(code).d; if (s && s.src === 'live') return 'Data otomatis sedang aktif untuk ' + code + ' — harga manual tidak dipakai agar tidak tertimpa. Muat CSV bila ingin memakai data sendiri.'; if (!s || s.src === 'demo') return 'Muat data CSV dulu — harga manual hanya untuk data asli.';
    const b = s.bars, last = b[b.length - 1], px = o.px; if (!(px > 0)) return 'Harga tidak valid.';
    const today = E.isTradingDay(U.wib(), S.set.hol) ? E.dayStart(U.wib()) : E.expectedLastBarDay(U.wib(), S.set.sched, S.set.hol);
    if (o.newBar && last.t < today) b.push({ t: today, o: px, h: Math.max(px, o.h || px), l: Math.min(px, o.l || px), c: px, v: o.v > 0 ? o.v : 0, m: 1 });
    else { last.c = px; last.h = Math.max(last.h, px, o.h || 0); last.l = Math.min(last.l, px, o.l || Infinity); if (o.v > 0) last.v = o.v; last.m = 1; }
    s.bars = b.slice(); s.mAt = U.nowMs(); U.save('s_' + code + '_d'); emit('data', { code, slot: 'd' }); return null;
  };

  /* ================= DIALOG, TOAST, SALIN, UNDUH ================= */
  U.toast = (msg, tone = 'info', ms = 3500) => {
    const box = $('#toasts'); if (!box) return; for (const o of box.children) if (o.textContent === msg) return; if (box.children.length >= 3) box.firstChild.remove(); const el = document.createElement('div'); el.className = 'toast ' + tone; el.textContent = msg; box.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in')); setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); }, ms);
  };
  U.modal = ({ title, body, actions = [], wide = false, onClose }) => {
    const el = document.createElement('div'); el.className = 'modal'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="sheet${wide ? ' wide' : ''}"><div class="sheet-h"><h3>${esc(title || '')}</h3><button class="x" data-m="x" aria-label="Tutup">✕</button></div><div class="sheet-b"></div><div class="sheet-f"></div></div>`;
    const b = $('.sheet-b', el); if (typeof body === 'string') b.innerHTML = body; else if (body) b.appendChild(body);
    const f = $('.sheet-f', el), prevFocus = document.activeElement;
    const ctl = { el, body: b, close: () => { el.remove(); document.removeEventListener('keydown', key); if (onClose) onClose(); if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch (e) { /* abaikan */ } } };
    const key = (e) => { if (e.key === 'Escape') ctl.close(); };
    actions.forEach((a) => { const bt = document.createElement('button'); bt.className = 'btn' + (a.primary ? ' pri' : a.danger ? ' dng' : ''); bt.textContent = a.label; bt.onclick = () => { const r = a.onClick ? a.onClick(ctl, bt) : null; if (a.keep !== true && r !== false) ctl.close(); }; f.appendChild(bt); });
    if (!actions.length) f.remove();
    el.addEventListener('click', (e) => { if (e.target === el || e.target.dataset.m === 'x') ctl.close(); });
    document.addEventListener('keydown', key); document.body.appendChild(el);
    const first = $('input,select,textarea', b); if (first && !('ontouchstart' in window)) first.focus();
    return ctl;
  };
  U.confirm = (text, label = 'Ya') => new Promise((res) => { let done = false; U.modal({ title: 'Konfirmasi', body: `<p class="pre">${esc(text)}</p>`, actions: [{ label: 'Batal', onClick: () => { done = true; res(false); } }, { label, primary: true, onClick: () => { done = true; res(true); } }], onClose: () => { if (!done) res(false); } }); });
  U.copy = async (text, okMsg = 'Tersalin ke papan klip') => {
    try { await navigator.clipboard.writeText(text); U.toast(okMsg, 'ok'); return true; } catch (e) { /* fallback */ }
    try { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); if (ok) { U.toast(okMsg, 'ok'); return true; } } catch (e) { /* fallback */ }
    const m = U.modal({ title: 'Salin manual', body: `<p class="mu">Penyalinan otomatis diblokir. Pilih semua teks di bawah lalu salin.</p><textarea class="ta big" readonly>${esc(text)}</textarea>`, actions: [{ label: 'Tutup' }] }); const ta = $('textarea', m.el); ta.focus(); ta.select(); return false;
  };
  let DL = null; U.dlCap = () => DL;
  U.download = async (filename, text, mime = 'text/plain') => {
    if (DL) { try { await DL.save({ filename, data: text }); U.toast('Berkas disimpan: ' + filename, 'ok'); return true; } catch (e) { if (e && e.code === 'declined') return false; } }
    if (typeof claude === 'undefined') { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = filename; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); return true; } catch (e) { /* fallback */ } }
    U.modal({ title: filename, body: `<p class="mu">Unduhan langsung tidak tersedia di sini. Salin teks ini dan simpan sendiri.</p><textarea class="ta big" readonly>${esc(text)}</textarea>`, actions: [{ label: 'Salin', primary: true, keep: true, onClick: () => U.copy(text) }, { label: 'Tutup' }] }); return false;
  };
  // Audio hanya setelah interaksi pengguna
  let AC = null; U.unlockAudio = () => { try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; } };
  U.beep = () => { if (!S.set.sound || !AC) return; try { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = 880; g.gain.value = 0.0001; o.connect(g); g.connect(AC.destination); const t = AC.currentTime; g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); o.start(t); o.stop(t + 0.55); } catch (e) { /* abaikan */ } };
  U.notify = (title, body) => {
    U.toast(title + (body ? ' — ' + body : ''), 'alert', 8000); U.beep(); try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch (e) { /* abaikan */ }
    try { if (window.Notification && Notification.permission === 'granted' && document.hidden) new Notification(title, { body }); } catch (e) { /* abaikan */ }
  };
  // markdown mini (aman: semua teks di-escape lebih dulu)
  U.md = (src) => {
    const lines = String(src || '').replace(/\r/g, '').split('\n'); let html = '', list = null, tbl = null, code = false;
    const inl = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
    const closeL = () => { if (list) { html += `</${list}>`; list = null; } }, closeT = () => { if (tbl) { html += '</tbody></table></div>'; tbl = null; } };
    for (const ln of lines) {
      if (/^```/.test(ln)) { closeL(); closeT(); html += code ? '</pre>' : '<pre class="code">'; code = !code; continue; }
      if (code) { html += esc(ln) + '\n'; continue; }
      if (/^\s*\|.*\|\s*$/.test(ln)) { const cells = ln.trim().slice(1, -1).split('|').map((c) => c.trim()); if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue; closeL(); if (!tbl) { tbl = 1; html += '<div class="tw"><table class="tb"><thead><tr>' + cells.map((c) => `<th>${inl(c)}</th>`).join('') + '</tr></thead><tbody>'; } else html += '<tr>' + cells.map((c) => `<td>${inl(c)}</td>`).join('') + '</tr>'; continue; }
      closeT();
      let m;
      if ((m = ln.match(/^(#{1,4})\s+(.*)$/))) { closeL(); html += `<h${m[1].length + 2}>${inl(m[2])}</h${m[1].length + 2}>`; }
      else if ((m = ln.match(/^\s*[-*•]\s+(.*)$/))) { if (list !== 'ul') { closeL(); html += '<ul>'; list = 'ul'; } html += `<li>${inl(m[1])}</li>`; }
      else if ((m = ln.match(/^\s*\d+[.)]\s+(.*)$/))) { if (list !== 'ol') { closeL(); html += '<ol>'; list = 'ol'; } html += `<li>${inl(m[1])}</li>`; }
      else if (!ln.trim()) closeL(); else { closeL(); html += `<p>${inl(ln)}</p>`; }
    }
    closeL(); closeT(); if (code) html += '</pre>'; return html;
  };

  /* ================= KOMPONEN KECIL ================= */
  U.chip = (text, tone = '') => `<span class="chip ${tone}">${esc(text)}</span>`;
  U.srcChip = (code) => { const l = U.srcLabel(code), f = U.fresh(code); const tone = l === 'SIMULASI' ? 'sim' : l === 'BELUM ADA' ? 'bad' : f && f.lag ? f.tone : 'ok'; return `<span class="chip ${tone}" title="${esc(l === 'OTOMATIS' && U.live ? U.live.title(code) : 'Sumber data harga')}">${esc(l)}</span>` + (f && l !== 'SIMULASI' && l !== 'BELUM ADA' ? `<span class="chip ${f.tone}">${esc(f.label)}</span>` : ''); };
  U.row = (k, v, cls = '') => `<div class="kv ${cls}"><span>${esc(k)}</span><b>${v}</b></div>`;
  U.tone = (t) => (t === 'up' ? 'up' : t === 'down' ? 'down' : t === 'warn' ? 'warn' : '');
  U.empty = (text, btn) => `<div class="empty"><p>${text}</p>${btn || ''}</div>`;
  U.tickerBar = () => {
    const c = S.active, uni = [...new Set([...S.watch, ...E.UNIVERSE.map((x) => x[0])])];
    return `<div class="tbar"><div class="tin"><input id="tk-in" class="in code" list="tk-list" value="${esc(c)}" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Kode saham" data-chg="tk.set"><datalist id="tk-list">${uni.map((x) => `<option value="${x}">${esc(E.nameOf(x))}</option>`).join('')}</datalist>
      <button class="ib" data-act="tk.star" title="${S.watch.includes(c) ? 'Hapus dari watchlist' : 'Tambah ke watchlist'}" aria-label="Watchlist">${S.watch.includes(c) ? '★' : '☆'}</button><button class="btn sm" data-act="tk.load">Muat data</button></div>
      <div class="wl">${S.watch.map((x) => `<button class="wc${x === c ? ' on' : ''}" data-act="tk.pick" data-c="${x}">${x}</button>`).join('')}</div><div class="srcrow">${U.srcChip(c)}${U.autoOn && U.autoOn() ? '<button class="ib" data-act="live.now" title="Segarkan data otomatis" aria-label="Segarkan data otomatis">↻</button>' : ''}</div></div>`;
  };
  U.act('tk.set', (el) => { const v = el.value.trim().toUpperCase().replace(/\.JK$/, ''); if (!/^[A-Z0-9]{2,6}$/.test(v)) { U.toast('Kode saham tidak valid', 'warn'); el.value = S.active; return; } U.setActive(v); });
  U.act('tk.pick', (el) => U.setActive(el.dataset.c));
  U.act('tk.star', () => { const c = S.active, i = S.watch.indexOf(c); if (i >= 0) S.watch.splice(i, 1); else { S.watch.push(c); if (U.pipe) U.pipe.queue(c); } U.save(); U.rerender(); });
  U.act('tk.load', () => U.loadData(S.active));
  U.setActive = (c) => { S.active = c; U.save(); const s = U.seriesOf(c); if (U.live && U.live.ensure(c)) U.toast(`${c}: mengambil data otomatis…`, 'info', 2500); else if (!s.d && !(S.series[c] && S.series[c].d)) { U.toast(`${c}: belum ada data. Muat CSV harga atau pakai data simulasi.`, 'warn', 5000); } U.rerender(); };

  /* ================= MUAT DATA ================= */
  const codeFromFile = (n) => String(n).replace(/\.[a-z]+$/i, '').split(/[\s_-]/)[0].toUpperCase().replace(/\.JK$/, '').replace(/[^A-Z0-9]/g, '').slice(0, 6);
  U.loadData = (code) => {
    code = code || S.active; let pending = [];
    const slotOf = (tf) => (tf === '1d' ? 'd' : /^(5m|15m|30m|1h|4h)$/.test(tf) ? 'i' : null);
    const body = document.createElement('div');
    const AUTO = !!(U.live && U.live.supported), autoSection = `<section data-p="auto"><p class="mu">Harga harian <b>IHSG &amp; saham BEI</b> diambil otomatis dari Yahoo Finance lewat perantara (tertunda ±10–15 menit, tidak resmi). Tidak perlu CSV.</p><p class="mu" id="au-st"></p><div class="row"><label class="fld">Kode<input id="au-code" class="in code" value="${esc(code)}" maxlength="6" autocapitalize="characters"></label><button class="btn pri" id="au-use">Pakai data otomatis</button><button class="btn" id="au-diag">Tes koneksi</button></div><p class="mu">Tombol ini mengganti data CSV/simulasi kode itu dengan data otomatis. Selama CSV Anda tidak dihapus, CSV selalu diutamakan.</p></section>`;
    body.innerHTML = `<div class="tabs" role="tablist">${AUTO ? '<button class="tab on" data-t="auto">Otomatis</button>' : ''}<button class="tab${AUTO ? '' : ' on'}" data-t="csv">CSV / tempel</button><button class="tab" data-t="quick">Harga cepat</button><button class="tab" data-t="sim">Simulasi</button></div>
      ${AUTO ? autoSection : ''}<section data-p="csv"${AUTO ? ' hidden' : ''}><p class="mu">Tempel isi CSV <b>atau</b> pilih berkas (boleh banyak; nama berkas = kode saham, mis. <code>BBCA.csv</code>). Kolom yang dikenali: Date, Open, High, Low, Close, Volume (opsional Symbol untuk banyak saham sekaligus). Pemisah koma/titik-koma/tab otomatis.</p>
        <div class="row"><label class="fld">Kode<input id="ld-code" class="in code" value="${esc(code)}" maxlength="6" autocapitalize="characters"></label><label class="fld">Satuan volume<select id="ld-vol" class="in"><option value="1">Lembar (default)</option><option value="100">Lot (×100)</option></select></label></div>
        <textarea id="ld-txt" class="ta" rows="5" placeholder="Date,Open,High,Low,Close,Volume&#10;2026-11-13,9200,9300,9150,9250,81234500" spellcheck="false"></textarea>
        <div class="row"><input id="ld-file" type="file" accept=".csv,.txt,text/csv,text/plain" multiple class="file"><button class="btn" id="ld-read">Baca data</button></div>
        <details class="how"><summary>Dari mana ambil CSV?</summary><ul><li><b>Yahoo Finance:</b> cari <code>BBCA.JK</code> → Historical Data → Download.</li><li><b>Google Sheets:</b> <code>=GOOGLEFINANCE("IDX:BBCA";"all";TODAY()-730;TODAY())</code> lalu File → Unduh → CSV (atau salin sel).</li><li><b>TradingView / Investing.com / broker:</b> ekspor data grafik ke CSV.</li></ul><p class="mu">${AUTO ? 'Dengan data otomatis aktif, CSV hanya perlu bila Anda ingin data dari sumber lain; CSV selalu diutamakan.' : 'Aplikasi ini tidak punya sambungan harga langsung; ia menganalisis data yang Anda muat.'}</p></details>
        <div id="ld-prev"></div></section>
      <section data-p="quick" hidden><p class="mu">Perbarui harga terakhir tanpa memuat ulang CSV. Ditandai <b>MANUAL</b> pada data.</p><div class="row"><label class="fld">Harga terakhir<input id="q-px" class="in" inputmode="decimal"></label><label class="fld">High (opsional)<input id="q-h" class="in" inputmode="decimal"></label><label class="fld">Low (opsional)<input id="q-l" class="in" inputmode="decimal"></label><label class="fld">Volume (opsional)<input id="q-v" class="in" inputmode="decimal"></label></div>
        <div class="row"><button class="btn pri" id="q-upd">Ubah bar terakhir</button><button class="btn" id="q-new">Tambah bar hari ini</button></div><p class="mu" id="q-info"></p></section>
      <section data-p="sim" hidden><p class="mu">Data <b>SIMULASI</b> dibuat acak (deterministik per kode) untuk mencoba fitur. <b>Bukan harga pasar</b>; semua layar yang memakainya diberi label SIMULASI.</p>
        <div class="row"><button class="btn" id="s-demo">Pakai simulasi untuk <span id="s-c"></span></button><button class="btn" id="s-intra">Tambah intraday simulasi 15m</button><button class="btn dng" id="s-del">Hapus data asli <span id="s-c2"></span></button></div></section>`;
    const m = U.modal({ title: 'Muat data harga', body, wide: true, actions: [{ label: 'Tutup' }] }), q = (s) => $(s, body);
    const upd = () => { const c = (q('#ld-code').value || code).toUpperCase(); const b = U.bars(c); const f = U.fresh(c); q('#s-c').textContent = c; q('#s-c2').textContent = c; q('#q-info').innerHTML = b ? `Bar terakhir ${esc(E.fmtDate(b[b.length - 1].t))}: close ${U.fmt.px(b[b.length - 1].c)} · ${f ? esc(f.label) : ''}` : 'Belum ada data untuk kode ini.'; };
    $$('.tab', body).forEach((t) => t.addEventListener('click', () => { $$('.tab', body).forEach((x) => x.classList.toggle('on', x === t)); $$('section', body).forEach((s) => { s.hidden = s.dataset.p !== t.dataset.t; }); upd(); }));
    q('#ld-code').addEventListener('input', upd); upd();
    if (AUTO) {
      q('#au-st').textContent = U.live.info().text; q('#au-diag').addEventListener('click', () => { m.close(); U.live.diag(); });
      q('#au-use').addEventListener('click', async () => {
        const c = (q('#au-code').value || code).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!/^[A-Z0-9]{2,6}$/.test(c)) { U.toast('Kode saham tidak valid', 'warn'); return; }
        const s = SER[c] && SER[c].d; if (s && s.src === 'csv' && !(await U.confirm(`Data CSV ${c} akan dihapus dan diganti data otomatis. Lanjutkan?`, 'Ganti'))) return;
        U.live.useAuto(c); U.toast(`${c}: memakai data otomatis`, 'ok'); m.close(); U.rerender();
      });
    }
    const render = () => {
      const box = q('#ld-prev'); if (!pending.length) { box.innerHTML = ''; return; }
      box.innerHTML = '<div class="tw"><table class="tb"><thead><tr><th></th><th>Kode</th><th>Jenis</th><th>Bar</th><th>Rentang</th><th>Status</th></tr></thead><tbody>' + pending.map((p, i) => { const slot = slotOf(p.tf), f = slot ? E.freshness(p.bars, U.wib(), S.set.sched, S.set.hol) : null;
        return `<tr><td><input type="checkbox" data-i="${i}" ${p.on && slot ? 'checked' : ''} ${slot ? '' : 'disabled'}></td><td><input class="in code sm" data-c="${i}" value="${esc(p.code)}" maxlength="6"></td><td>${esc(p.tf)}</td><td class="num">${p.bars.length}</td><td>${esc(E.fmtDate(p.bars[0].t))} – ${esc(E.fmtDate(p.bars[p.bars.length - 1].t))}</td><td>${slot ? (f && f.lag ? `<span class="chip ${f.tone}">${esc(f.label)}</span>` : '<span class="chip ok">OK</span>') : '<span class="chip bad">Pakai data harian/intraday</span>'}</td></tr>`; }).join('') + '</tbody></table></div>' + pending.flatMap((p) => p.warn).slice(0, 6).map((w) => `<p class="mu">⚠ ${esc(w)}</p>`).join('') + '<div class="row"><button class="btn pri" id="ld-save">Simpan data terpilih</button></div>';
      $$('input[data-i]', box).forEach((c) => c.addEventListener('change', () => { pending[+c.dataset.i].on = c.checked; }));
      $$('input[data-c]', box).forEach((c) => c.addEventListener('input', () => { pending[+c.dataset.c].code = c.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); }));
      q('#ld-save').addEventListener('click', () => {
        const mul = +q('#ld-vol').value || 1; let n = 0; const codes = [];
        for (const p of pending) { const slot = slotOf(p.tf); if (!p.on || !slot || !/^[A-Z0-9]{2,6}$/.test(p.code)) continue; const bars = mul === 1 ? p.bars : p.bars.map((b) => Object.assign({}, b, { v: b.v * mul })); U.setSeries(p.code, slot, bars, { src: 'csv', name: p.file || 'tempel', tf: p.tf }); if (S.pref.sim) delete S.pref.sim[p.code]; n++; codes.push(p.code); }
        if (!n) { U.toast('Tidak ada data yang bisa disimpan (periksa kode & jenis).', 'warn'); return; }
        if (!codes.includes(S.active)) S.active = codes[0]; U.save(); U.toast(`${n} seri data disimpan: ${codes.join(', ')}`, 'ok'); m.close(); U.rerender();
      });
    };
    const ingest = (text, fileName) => {
      const r = E.parseOHLCV(text); if (!r.bars.length) { U.toast((r.warn[0] || 'Data tidak terbaca') + (fileName ? ` (${fileName})` : ''), 'warn', 6000); return; }
      const base = (q('#ld-code').value || code).toUpperCase();
      if (r.groups) for (const k of Object.keys(r.groups)) pending.push({ code: k === '_' ? base : k, bars: r.groups[k], tf: E.guessTF(r.groups[k]), warn: r.warn, on: true, file: fileName });
      else pending.push({ code: fileName ? codeFromFile(fileName) || base : base, bars: r.bars, tf: r.tf, warn: r.warn, on: true, file: fileName });
    };
    q('#ld-read').addEventListener('click', () => { pending = []; const t = q('#ld-txt').value; if (t.trim()) ingest(t, ''); const fs = q('#ld-file').files; if (fs && fs.length) { let left = fs.length; [...fs].forEach((f) => { const rd = new FileReader(); rd.onload = () => { ingest(String(rd.result), f.name); if (!--left) render(); }; rd.onerror = () => { U.toast('Gagal membaca ' + f.name, 'bad'); if (!--left) render(); }; rd.readAsText(f); }); } else if (!t.trim()) U.toast('Tempel CSV atau pilih berkas dulu.', 'warn'); else render(); });
    const quick = (nb) => { const c = (q('#ld-code').value || code).toUpperCase(), e = U.manualPrice(c, { px: U.num(q('#q-px').value), h: U.num(q('#q-h').value), l: U.num(q('#q-l').value), v: U.num(q('#q-v').value), newBar: nb }); if (e) U.toast(e, 'warn', 5000); else { U.toast('Harga diperbarui (MANUAL)', 'ok'); upd(); U.rerender(); } };
    q('#q-upd').addEventListener('click', () => quick(false)); q('#q-new').addEventListener('click', () => quick(true));
    q('#s-demo').addEventListener('click', () => { const c = (q('#ld-code').value || code).toUpperCase(); if (U.srcOf(c) && U.srcOf(c) !== 'demo') U.dropSeries(c, 'd'); const s = SER[c] = SER[c] || {}; s.d = { bars: E.demoBars(c, 520, E.expectedLastBarDay(U.wib(), S.set.sched, S.set.hol)), src: 'demo', name: 'Data simulasi' }; if (!S.watch.includes(c)) S.watch.push(c); S.active = c; S.pref.sim = S.pref.sim || {}; S.pref.sim[c] = 1; U.save(); U.toast(c + ': data SIMULASI dipakai', 'info'); m.close(); U.rerender(); });
    q('#s-intra').addEventListener('click', () => { const c = (q('#ld-code').value || code).toUpperCase(), d = U.bars(c); if (!d) { U.toast('Butuh data harian dulu.', 'warn'); return; } (SER[c] = SER[c] || {}).i = { bars: E.demoIntraday(c, d, 5, 15), src: 'demo', name: 'Intraday simulasi', tf: '15m' }; U.toast(c + ': intraday SIMULASI 15m ditambahkan', 'info'); m.close(); U.rerender(); });
    q('#s-del').addEventListener('click', () => { const c = (q('#ld-code').value || code).toUpperCase(); U.dropSeries(c, 'd'); U.dropSeries(c, 'i'); if (S.pref.sim) delete S.pref.sim[c]; U.toast(c + ': data asli dihapus', 'info'); m.close(); U.rerender(); });
    return m;
  };

  /* ================= ROUTER & SHELL ================= */
  let cur = 'home';
  U.route = () => (location.hash || '#').replace(/^#/, '') || 'home';
  U.sub = () => U.route().split('/')[1] || '';   // sub-rute, mis. #pasar/SPX
  U.go = (id) => { const h = id === 'home' ? '' : '#' + id; if (location.hash.replace('#', '') === (id === 'home' ? '' : id)) U.rerender(); else location.hash = h; if (!h && location.hash) history.replaceState(null, '', location.pathname + location.search); };
  U.rerender = () => { const y = window.scrollY, v = $('#view'); if (!v) return; const ae = document.activeElement, aid = ae && ae.id && v.contains(ae) ? ae.id : null, asel = aid && typeof ae.selectionStart === 'number' ? [ae.selectionStart, ae.selectionEnd] : null; const id = U.route().split('/')[0], mod = U.mods[id]; cur = mod ? id : 'home'; v.className = 'view v-' + cur; try { (mod || U.mods.home).render(v); } catch (e) { console.error(e); v.innerHTML = `<div class="empty"><p>Terjadi kesalahan menampilkan layar ini: ${esc(e.message)}</p><button class="btn" data-act="nav" data-to="home">Kembali ke Meja</button></div>`; } if (mod) window.scrollTo(0, y); if (aid) { const n = document.getElementById(aid); if (n && n !== document.activeElement) { try { n.focus({ preventScroll: true }); if (asel && n.setSelectionRange) n.setSelectionRange(asel[0], asel[1]); } catch (e) { /* abaikan */ } } } headerUpdate(); };
  U.cur = () => cur;
  U.act('nav', (el) => { const to = el.dataset.to; window.scrollTo(0, 0); U.go(to); });
  const clockTxt = (w) => E.hms(w), dateTxt = (w) => `${E.DAYS[E.parts(w).wd]}, ${E.fmtDate(w)} WIB`;
  function headerUpdate() {
    const w = U.wib(), m = U.market(), t = $('#clk-t'); if (!t) return;
    t.textContent = clockTxt(w); $('#clk-d').textContent = dateTxt(w); const sub = $('#clk-s'); if (sub) sub.textContent = U.clockLabel();
    const pill = $('#mkt'); pill.className = 'mkt ' + m.tone; $('#mkt-l').textContent = m.label; $('#mkt-c').textContent = m.next ? `→ ${m.next.label} ${U.countdown(m.next.at - w)}` : '';
    pill.title = m.detail || '';
  }
  U.headerUpdate = headerUpdate;

  /* ================= ALERT (glue) ================= */
  const alertCtx = (a) => { const b = U.bars(a.code); if (!b || b.length < 5) return null; return { px: b[b.length - 1].c, prev: b[b.length - 2].c, A: U.analysis(a.code) }; };
  U.fireAlert = (a, text) => { S.alog.unshift({ t: U.wib(), text, id: a.id }); S.alog.length = Math.min(S.alog.length, 200); U.notify('🔔 Alert', text); U.save(); emit('alert', a); };
  U.checkAlerts = () => {
    const w = U.wib(); let changed = false;
    for (const a of S.alerts) {
      if (!a.on) continue;
      if (a.type === 'time') { const d = E.timeAlertDue(a, w, S.set.sched, S.set.hol); if (d && a.lastKey !== d.key) { a.lastKey = d.key; changed = true; const lbl = a.label || (a.sess && a.sess !== 'custom' ? (E.sessionTimes(w, S.set.sched).find((x) => x.key === a.sess) || {}).label : a.hm); U.fireAlert(a, `${lbl}${a.before ? ' dalam ' + a.before + ' menit' : ''}${d.late > 90000 ? ` (terlambat ${Math.round(d.late / 60000)} mnt — tab sempat tidak aktif)` : ''}`); } continue; }
      const c = alertCtx(a); if (!c) continue; const cond = E.alertCond(a, c);
      if (cond && !a.prev) { changed = true; U.fireAlert(a, E.alertText(a, c.px)); if (a.once) a.on = false; }
      if (a.prev !== cond) { a.prev = cond; changed = true; }
    }
    if (changed) { U.save(); if (cur === 'alerts' || cur === 'home') U.rerender(); }
  };

  /* ================= TICK ================= */
  let lastMin = -1;
  const tick = () => {
    headerUpdate(); U.checkAlerts(); if (U.live) { try { U.live.tick(); } catch (e) { console.error(e); } } const m = U.mods[cur]; if (m && m.tick) { try { m.tick(); } catch (e) { /* abaikan */ } }
    const mi = Math.floor(U.wib() / 60000); if (mi !== lastMin) { lastMin = mi; if (cur === 'home') U.rerender(); }
    if (U.nowMs() - CLK.last > 300000) { CLK.last = U.nowMs(); U.syncClock(); }
  };
  const loop = () => { tick(); setTimeout(loop, 1000 - (Date.now() % 1000) + 5); };

  /* ================= PENGATURAN ================= */
  U.settings = () => {
    const s = S.set, body = document.createElement('div');
    body.innerHTML = `<h4>Biaya & risiko</h4><div class="row"><label class="fld">Modal total (Rp)<input id="st-cap" class="in" inputmode="decimal" value="${s.capital}"></label><label class="fld">Kas tersedia (Rp)<input id="st-cash" class="in" inputmode="decimal" value="${s.cash}"></label><label class="fld">Risiko per trade (%)<input id="st-risk" class="in" inputmode="decimal" value="${s.riskPct}"></label></div>
      <div class="row"><label class="fld">Fee beli (%)<input id="st-fb" class="in" inputmode="decimal" value="${s.feeBuy}"></label><label class="fld">Fee jual (%)<input id="st-fs" class="in" inputmode="decimal" value="${s.feeSell}"></label><label class="fld">Slippage (tick)<input id="st-slip" class="in" inputmode="decimal" value="${s.slip}"></label><label class="fld">R/R minimum<input id="st-rr" class="in" inputmode="decimal" value="${s.minRR}"></label></div>
      <div class="row"><label class="fld">Likuiditas min (Rp/hari)<input id="st-liq" class="in" inputmode="decimal" value="${s.minLiq}"></label><label class="fld">Maks 1 saham (% modal)<input id="st-mp" class="in" inputmode="decimal" value="${s.maxPosPct}"></label><label class="fld">Maks 1 sektor (%)<input id="st-ms" class="in" inputmode="decimal" value="${s.maxSectorPct}"></label></div>
      <div class="row"><label class="fld">Maks rugi harian (% modal)<input id="st-dl" class="in" inputmode="decimal" value="${s.maxDayLossPct}"></label><label class="fld">Maks rugi beruntun<input id="st-ls" class="in" inputmode="decimal" value="${s.maxLossStreak}"></label><label class="fld">Bunga bebas risiko (%/th)<input id="st-rf" class="in" inputmode="decimal" value="${s.rf}"></label></div>
      <h4>Jadwal bursa (bisa diubah bila BEI mengubah jam)</h4><div class="row">${[['preopen', 'Pra-buka'], ['s1', 'Sesi I'], ['s1endMT', 'Sesi I selesai Sen–Kam'], ['s1endF', 'Sesi I selesai Jumat'], ['s2MT', 'Sesi II Sen–Kam'], ['s2F', 'Sesi II Jumat'], ['preclose', 'Pre-closing'], ['closeMatchEnd', 'Post-trading'], ['postEnd', 'Tutup']].map(([k, l]) => `<label class="fld">${l}<input class="in sm" data-sch="${k}" value="${esc((s.sched && s.sched[k]) || E.DEFAULT_SCHED[k])}" maxlength="5"></label>`).join('')}</div>
      <label class="fld">Hari libur tambahan (satu per baris: <code>YYYY-MM-DD nama</code>)<textarea id="st-hol" class="ta" rows="3">${esc(Object.entries(s.hol || {}).map(([k, v]) => k + ' ' + v).join('\n'))}</textarea></label><p class="mu">Kalender bawaan mencakup libur bursa 2026–2027 (2027 sementara). Sumber: pengumuman BEI.</p>
      ${U.authBlock ? U.authBlock() : ''}<h4>Lainnya</h4>${U.live && U.live.supported ? `<label class="fld">Alamat perantara data (kosongkan di Vercel: perantara sudah satu situs)<input id="st-api" class="in" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://nama.vercel.app" value="${esc(S.pref.apiBase || '')}"></label>` : ''}<div class="row"><label class="chk"><input type="checkbox" id="st-snd" ${s.sound ? 'checked' : ''}> Bunyi alert</label>${U.live && U.live.supported ? `<label class="chk"><input type="checkbox" id="st-live" ${U.autoOn() ? 'checked' : ''}> Data otomatis (harga &amp; berita)</label><button class="btn" id="st-diag">Tes koneksi</button><button class="btn" id="st-src">Sumber berita…</button>` : ''}${U.live && U.live.supported ? '<a class="btn" id="st-about" href="tentang.html">Tentang &amp; privasi</a><a class="btn" id="st-gsb" href="https://transparencyreport.google.com/safe-browsing/search?url=' + encodeURIComponent(location.origin) + '" target="_blank" rel="noopener noreferrer">Cek status keamanan di Google</a>' + (U.live.setupLink() ? '<button class="btn" id="st-link">Salin tautan pasang (HP lain)</button>' : '') : ''}<button class="btn" id="st-notif">Izinkan notifikasi browser</button><button class="btn" id="st-exp">Ekspor cadangan (JSON)</button><button class="btn" id="st-imp">Impor cadangan</button><input type="file" id="st-impf" accept=".json,application/json,text/plain" hidden><button class="btn dng" id="st-reset">Hapus semua data saya</button></div><p class="mu">Jam: ${esc(U.clockLabel())}. Data tersimpan di perangkat ini${DB ? ' dan di akun Anda' : ''}.${DB ? '' : ' Data hanya ada di peramban ini: untuk pindah perangkat atau berjaga-jaga, pakai Ekspor lalu Impor cadangan.'}</p>`;
    const sm = U.modal({ title: 'Pengaturan', body, wide: true, actions: [{ label: 'Batal' }, { label: 'Simpan', primary: true, onClick: () => {
      const g = (id, d) => { const v = U.num($('#' + id, body).value); return isNum(v) ? v : d; };
      Object.assign(s, { capital: g('st-cap', s.capital), cash: g('st-cash', s.cash), riskPct: g('st-risk', s.riskPct), feeBuy: g('st-fb', s.feeBuy), feeSell: g('st-fs', s.feeSell), slip: g('st-slip', s.slip), minRR: g('st-rr', s.minRR), minLiq: g('st-liq', s.minLiq), maxPosPct: g('st-mp', s.maxPosPct), maxSectorPct: g('st-ms', s.maxSectorPct), maxDayLossPct: g('st-dl', s.maxDayLossPct), maxLossStreak: g('st-ls', s.maxLossStreak), rf: g('st-rf', s.rf), sound: $('#st-snd', body).checked }); if ($('#st-api', body)) U.live.setBase($('#st-api', body).value); if ($('#st-live', body)) { const lv = $('#st-live', body).checked; if (lv !== U.autoOn()) { S.pref.live = lv; if (lv && U.live) U.live.wake(); } }
      s.sched = {}; $$('[data-sch]', body).forEach((i) => { const v = i.value.trim(); if (/^\d{1,2}:\d{2}$/.test(v) && v !== E.DEFAULT_SCHED[i.dataset.sch]) s.sched[i.dataset.sch] = v; });
      s.hol = {}; $('#st-hol', body).value.split('\n').forEach((l) => { const m = l.trim().match(/^(\d{4}-\d{2}-\d{2})\s*(.*)$/); if (m) s.hol[m[1]] = m[2] || 'Libur tambahan'; });
      U.save(); U.toast('Pengaturan disimpan', 'ok'); U.rerender();
    } }] });
    $('#st-notif', body).addEventListener('click', async () => { try { const r = await Notification.requestPermission(); U.toast(r === 'granted' ? 'Notifikasi diizinkan' : 'Notifikasi tidak diizinkan di sini', r === 'granted' ? 'ok' : 'warn'); } catch (e) { U.toast('Browser/lingkungan ini tidak mendukung notifikasi.', 'warn'); } });
    $('#st-exp', body).addEventListener('click', () => U.download('meja-trading-cadangan.json', JSON.stringify(U.backup(), null, 1), 'application/json'));
    $('#st-imp', body).addEventListener('click', () => $('#st-impf', body).click());
    $('#st-impf', body).addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; const rd = new FileReader(); rd.onload = () => { sm.close(); U.restore(String(rd.result)); }; rd.onerror = () => U.toast('Gagal membaca berkas', 'bad'); rd.readAsText(f); });
    if ($('#st-diag', body)) $('#st-diag', body).addEventListener('click', () => { sm.close(); U.live.diag(); });
    if ($('#st-src', body)) $('#st-src', body).addEventListener('click', () => { sm.close(); U.live.sources(); });
    if ($('#st-link', body)) $('#st-link', body).addEventListener('click', () => U.copy(U.live.setupLink(), 'Tautan pasang tersalin — buka di HP lain'));
    $('#st-reset', body).addEventListener('click', async () => { if (await U.confirm('Hapus semua watchlist, portofolio, paper trading, alert, catatan, dan data harga yang Anda muat? Tindakan ini tidak bisa dibatalkan.', 'Hapus semua')) { const gone = []; for (const c of Object.keys(S.series)) for (const sl of Object.keys(S.series[c])) gone.push(`s_${c}_${sl}`); Object.assign(S, DEF()); for (const c of Object.keys(SER)) delete SER[c]; if (U.live && U.live.reset) U.live.reset(); try { Object.keys(localStorage).filter((k) => k.startsWith('mt.')).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* abaikan */ } gone.forEach((k) => U.save(k)); U.save(); U.toast('Semua data dihapus', 'info'); U.rerender(); } });
  };
  U.act('settings', () => U.settings());
  U.act('theme', () => { const root = document.documentElement, dark = matchMedia('(prefers-color-scheme: dark)').matches, cur_ = root.dataset.theme || (dark ? 'dark' : 'light'), nx = cur_ === 'dark' ? 'light' : 'dark'; root.dataset.theme = nx; S.set.theme = nx; U.save(); emit('theme'); });

  /* ================= BOOT ================= */
  U.boot = async () => {
    document.addEventListener('click', (e) => { U.unlockAudio(); const el = e.target.closest('[data-act]'); if (!el) return; const f = U.ACT[el.dataset.act]; if (f) { if (el.tagName === 'A') e.preventDefault(); f(el, e); } });
    // 'change' pada kolom teks terjadi saat fokus berpindah. Render ulang seketika akan mengganti kolom/tombol yang sedang
    // diketuk (ketukan hilang, papan ketik tertutup), jadi ditunda sampai jari terangkat dan fokus tidak di kolom lain.
    const pend = []; let pressing = false, ptm = 0;
    const isText = (n) => n && /^(INPUT|TEXTAREA)$/.test(n.tagName) && !/^(checkbox|radio|button|range)$/.test(n.type);
    const settle = () => {
      if (pressing || !pend.length) return; const ae = document.activeElement, v = $('#view');
      if (isText(ae) && v && v.contains(ae) && !pend.some((p) => p.el === ae)) return; // masih mengetik di kolom lain
      clearTimeout(ptm); const l = pend.splice(0); l.forEach((p) => { try { p.run(); } catch (err) { console.error(err); } });
    };
    const rel = () => setTimeout(() => { pressing = false; settle(); }, 30);
    document.addEventListener('pointerdown', () => { pressing = true; }, true); document.addEventListener('pointerup', rel, true); document.addEventListener('pointercancel', rel, true);
    document.addEventListener('focusout', () => setTimeout(settle, 0), true);
    document.addEventListener('change', (e) => {
      const el = e.target.closest('[data-chg]'); if (!el || !U.ACT[el.dataset.chg]) return; const run = () => U.ACT[el.dataset.chg](el, e);
      if (!isText(e.target)) { run(); return; } // pilihan/centang: langsung
      pend.push({ el: e.target, run }); setTimeout(settle, 0); clearTimeout(ptm); ptm = setTimeout(() => { pressing = false; settle(); }, 800);
    });
    document.addEventListener('input', (e) => { const el = e.target.closest('[data-bind]'); if (el) U.ui[el.dataset.bind] = el.type === 'checkbox' ? el.checked : el.value; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches && e.target.matches('input[data-enter]')) { const f = U.ACT[e.target.dataset.enter]; if (f) { e.preventDefault(); f(e.target, e); } } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); U.syncClock(); } });
    window.addEventListener('hashchange', () => { window.scrollTo(0, 0); U.rerender(); });
    try { applyState((readLocal('state') && JSON.parse(readLocal('state').j)) || null); } catch (e) { /* mulai bersih */ }
    for (const c of Object.keys(S.series)) for (const sl of Object.keys(S.series[c])) { const r = readLocal(`s_${c}_${sl}`); if (r) try { applySeries(c, sl, JSON.parse(r.j)); } catch (e) { /* abaikan */ } }
    if (!S.set.themeV) { if (S.set.theme === 'auto') S.set.theme = 'dark'; S.set.themeV = 2; } /* desain v2: gelap sebagai bawaan (tombol ◐ tetap bisa ganti) */
    if (S.set.theme && S.set.theme !== 'auto') document.documentElement.dataset.theme = S.set.theme;
    if (U.live && U.live.takeHash) U.live.takeHash();
    U.rerender(); loop(); U.syncClock(); if (U.live) U.live.start();
    try { if (typeof claude !== 'undefined' && claude.use) { const [db, usr, dl] = await Promise.all([claude.use('db'), claude.use('user'), claude.use('downloads')]); DL = dl || null; if (db && usr) { UID = await usr.id(); DB = db; U.hasDb = true;
      const st = await readBest('state'); if (st && st.fromDb && !dirty.has('state')) { try { applyState(JSON.parse(st.rec.j)); U.toast('Data disinkronkan dari akun Anda', 'info'); } catch (e) { /* abaikan */ } }
      for (const c of Object.keys(S.series)) for (const sl of Object.keys(S.series[c])) { const key = `s_${c}_${sl}`, b = await readBest(key); if (b && b.rec.j && b.rec.j !== 'null' && !dirty.has(key) && (b.fromDb || !(SER[c] && SER[c][sl]))) try { applySeries(c, sl, JSON.parse(b.rec.j)); } catch (e) { /* abaikan */ } }
      U.rerender(); } } } catch (e) { /* mode lokal */ }
  };
  return U;
})();

/* ===== charts.js ===== */