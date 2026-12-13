/* MEJA TRADING — klien data PASAR (indeks, kurs, komoditas, kripto, yield).
   Memakai perantara /api yang sama dengan live.js (quotes?y= dan daily?y=). Data instrumen TIDAK masuk SER
   (supaya tidak ikut SCANNER); disimpan di sini dan di localStorage (mt.live.q / mt.live.ib). */
(function (U) {
  const L = U.live, { E, S } = U; if (!L || !L.i) return;
  const { api, errOf, errText } = L.i, st = L.st, isNum = E.isNum, DAY = 86400000, WIB = 7 * 3600e3;
  const X = (U.instr = { Q: {}, B: {}, corr: {}, busy: false, err: '', okAt: 0, next: 0, fails: 0, loading: {}, lastOpen: [] });
  const LSQ = 'mt.live.q', LSB = 'mt.live.ib';

  /* ---------- daftar instrumen (bawaan + simbol Yahoo buatan sendiri) ---------- */
  const customs = () => (Array.isArray(S.pref.custom) ? S.pref.custom.filter((c) => c && c.id && c.y) : []);
  X.all = () => E.INSTR.concat(customs().map((c) => ({ id: c.id, y: c.y, label: c.y.replace(/\.JK$/, ''), name: c.name || c.y, grp: 'cus', dec: isNum(c.dec) ? c.dec : 2, ppy: 252, kw: '', ccy: c.ccy || '', unv: false, custom: true })));
  X.get = (id) => X.all().find((x) => x.id === id) || null;
  X.ok = () => L.supported && L.on() && st.avail === 'yes' && st.ver >= 4;   // menunggu ping dulu: Worker lama tidak ditembak /quotes
  X.legacy = () => L.supported && st.avail === 'yes' && st.ver > 0 && st.ver < 4;

  /* ---------- simpan / muat ---------- */
  const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const pickLoad = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  X.persist = () => {
    const q = {}; for (const id in X.Q) q[id] = X.Q[id];
    keep(LSQ, { at: X.okAt, q });
    const ids = X.lastOpen.slice(-8), b = {}; for (const id of ids) if (X.B[id]) b[id] = { at: X.B[id].at, bars: X.B[id].bars.slice(-300) };
    if (!keep(LSB, b)) { try { localStorage.removeItem(LSB); } catch (e) { /* abaikan */ } }
  };
  (() => {
    const q = pickLoad(LSQ); if (q && q.q && typeof q.q === 'object') { X.Q = q.q; X.okAt = q.at || 0; }
    const b = pickLoad(LSB); if (b && typeof b === 'object') for (const id in b) if (b[id] && Array.isArray(b[id].bars) && b[id].bars.length) { X.B[id] = { at: b[id].at || 0, bars: b[id].bars, src: 'cache' }; X.lastOpen.push(id); }
  })();

  /* ---------- konversi bar (presisi desimal sesuai instrumen, bukan 2 desimal seperti saham) ---------- */
  const sig = (x) => +Number(x).toPrecision(8);
  X.toBars = (it) => {
    if (!it || !it.ts || !it.c) return [];
    const n = Math.min(it.ts.length, it.c.length), out = []; let last = -1;
    for (let i = 0; i < n; i++) {
      const ts = it.ts[i], c = it.c[i], o = it.o ? it.o[i] : c, h = it.h ? it.h[i] : c, l = it.l ? it.l[i] : c, v = it.v ? it.v[i] : 0;
      if (![ts, c].every((x) => typeof x === 'number' && isFinite(x)) || c <= 0) continue;
      const oo = typeof o === 'number' && isFinite(o) && o > 0 ? o : c, hh = typeof h === 'number' && isFinite(h) && h > 0 ? h : c, ll = typeof l === 'number' && isFinite(l) && l > 0 ? l : c;
      const t = Math.floor((ts * 1000 + WIB) / DAY) * DAY, b = { t, o: sig(oo), h: sig(Math.max(hh, oo, c)), l: sig(Math.min(ll, oo, c)), c: sig(c), v: typeof v === 'number' && isFinite(v) && v > 0 ? Math.round(v) : 0 };
      if (t === last) out[out.length - 1] = b; else if (t > last) { out.push(b); last = t; }
    }
    return out;
  };

  /* ---------- harga ringkas (quotes) ---------- */
  const failMsg = (e) => errText(errOf(e));
  X.fetchQuotes = async (ids) => {
    const list = ids.map((id) => X.get(id)).filter(Boolean); if (!list.length) return 0;
    let got = 0, rate = false;
    for (let i = 0; i < list.length; i += 10) {
      const part = list.slice(i, i + 10), r = await api('quotes?y=' + encodeURIComponent(part.map((x) => x.y).join(',')), 20000);
      if (!r.ok || !r.j || r.j.ok !== true) { const e = r.j && r.j.err ? r.j.err : 'http_' + r.status; throw Object.assign(new Error(e), { code: e }); }
      for (const inst of part) {
        const it = r.j.items && r.j.items[inst.y.toUpperCase()]; if (!it) continue;
        if (!it.ok) { if (it.err === 'rate_limited') rate = true; X.Q[inst.id] = Object.assign({}, X.Q[inst.id] || {}, { err: it.err || 'gagal', errAt: Date.now() }); continue; }
        X.Q[inst.id] = { px: it.px, pc: it.pc, t: it.t, bt: it.bt, spark: it.spark, ccy: it.ccy, nm: it.name, at: Date.now() }; got++;
      }
    }
    if (rate && !got) throw Object.assign(new Error('rate_limited'), { code: 'rate_limited' });
    return got;
  };
  X.refresh = async (ids, force) => {
    if (!X.ok() || X.busy) return false; const now = Date.now(); if (!force && now < X.next) return false;
    X.busy = true; X.err = '';
    try {
      const n = await X.fetchQuotes(ids || X.all().map((x) => x.id)); X.fails = 0;
      if (n) { X.okAt = Date.now(); X.persist(); } else X.err = 'no_data';
    } catch (e) { X.fails++; X.err = errOf(e); if (e && e.code) X.err = e.code; }
    finally { X.busy = false; X.next = Date.now() + Math.min(600, 60 * Math.pow(2, Math.min(X.fails, 3))) * 1000; X.redraw(); }
    return !X.err;
  };

  /* ---------- riwayat harian (daily?y=) ---------- */
  X.barsOf = (id) => {
    if (id === 'IHSG') { const s = U.seriesOf('IHSG').d; if (s && s.src && s.src !== 'demo' && s.bars && s.bars.length >= 30) return s.bars; }
    const b = X.B[id]; return b && b.bars && b.bars.length ? b.bars : null;
  };
  X.fetchBars = async (inst, range) => {
    const r = await api(`daily?y=${encodeURIComponent(inst.y)}&range=${range || '1y'}`, 25000);
    if (!r.ok || !r.j || r.j.ok !== true) { const e = r.j && r.j.err ? r.j.err : 'http_' + r.status; throw Object.assign(new Error(e), { code: e }); }
    const it = r.j.items && r.j.items[inst.y.toUpperCase()]; if (!it || it.ok === false) { const e = it && it.err ? it.err : 'no_data'; throw Object.assign(new Error(e), { code: e }); }
    const bars = X.toBars(it); if (bars.length < 5) throw Object.assign(new Error('no_data'), { code: 'no_data' });
    return bars;
  };
  X.loadBars = async (id, force) => {
    const inst = X.get(id); if (!inst || !X.ok()) return false; const cur = X.B[id], fresh = cur && cur.src === 'live' && Date.now() - cur.at < 10 * 60e3;
    if ((fresh && !force) || X.loading[id]) return !!fresh; if (id === 'IHSG' && X.barsOf(id) && !force) return true;
    X.loading[id] = true; X.err = ''; X.redraw();
    try { const bars = await X.fetchBars(inst, '1y'); X.B[id] = { at: Date.now(), bars, src: 'live' }; X.lastOpen = X.lastOpen.filter((x) => x !== id).concat(id); X.persist(); return true; }
    catch (e) { X.err = (e && e.code) || errOf(e); X.barErr = X.barErr || {}; X.barErr[id] = X.err; return false; }
    finally { delete X.loading[id]; X.redraw(); }
  };

  /* ---------- korelasi (sesuai permintaan, maks 4 pembanding) ---------- */
  const REFS = ['IHSG', 'SPX', 'USDIDR', 'GOLDF'];
  X.loadCorr = async (id) => {
    const inst = X.get(id); if (!inst || !X.ok() || X.corr[id] === 'busy') return;
    X.corr[id] = 'busy'; X.redraw();
    try {
      const refs = REFS.filter((r) => r !== id).map((r) => X.get(r)).filter(Boolean); const mine = X.barsOf(id); if (!mine) { delete X.corr[id]; return; }
      const r = await api('daily?y=' + encodeURIComponent(refs.map((x) => x.y).join(',')) + '&range=1y', 25000);
      if (!r.ok || !r.j || r.j.ok !== true) throw Object.assign(new Error('x'), { code: (r.j && r.j.err) || 'http_' + r.status });
      const out = [];
      for (const ref of refs) { const it = r.j.items && r.j.items[ref.y.toUpperCase()]; const bb = it && it.ok !== false ? X.toBars(it) : []; const c = bb.length ? E.instrCorr(mine, bb, 120) : { r: NaN, n: 0 }; out.push({ id: ref.id, label: ref.label, r: c.r, n: c.n }); }
      X.corr[id] = { at: Date.now(), rows: out };
    } catch (e) { X.corr[id] = { at: Date.now(), rows: [], err: (e && e.code) || errOf(e) }; }
    X.redraw();
  };

  /* ---------- sektor BEI dari seri saham ASLI (bukan simulasi) ---------- */
  X.sectorRows = () => {
    const rows = [];
    for (const u of E.UNIVERSE || []) {
      const code = u[0], sec = u[2], s = U.seriesOf(code).d; if (!s || !s.src || s.src === 'demo' || !s.bars || s.bars.length < 2) continue;
      const b = s.bars, n = b.length, c = b[n - 1].c, p = b[n - 2].c; if (!(c > 0 && p > 0)) continue;
      const i1 = Math.max(0, n - 22), m1 = b[i1].c > 0 ? (c / b[i1].c - 1) * 100 : NaN;
      let a50 = null, a200 = null; const avg = (k) => { let t = 0; for (let i = n - k; i < n; i++) t += b[i].c; return t / k; };
      if (n >= 50) a50 = c > avg(50); if (n >= 200) a200 = c > avg(200);
      rows.push({ code, sector: sec, d1: (c / p - 1) * 100, m1, a50, a200, last: c });
    }
    return rows;
  };

  /* ---------- detak: dipanggil live.js tiap detik; hanya mengambil saat Home / PASAR terlihat ---------- */
  L.instrTick = () => {
    if (!X.ok() || X.busy || document.hidden) return; const rt = U.route().split('/')[0], now = Date.now();
    if (rt === 'pasar') { if (now >= X.next && (!X.okAt || now - X.okAt > 100e3)) X.refresh(); }
    else if (rt === 'home' && L.on() && st.avail === 'yes') { if (now >= X.next && (!X.okAt || now - X.okAt > 280e3)) X.refresh(X.homeIds()); }
  };
  X.homeIds = () => ['IHSG', 'SPX', 'USDIDR', 'GOLDF', 'BTC'];
  X.failText = failMsg;
  X.redraw = () => { try { if (U.route().split('/')[0] === 'pasar' && !document.querySelector('.modal') && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))) U.rerender(); else st.dirty = true; } catch (e) { st.dirty = true; } };
})(UI);

/* ===== mods7.js ===== */