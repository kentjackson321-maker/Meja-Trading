/* MEJA TRADING — DATA OTOMATIS.
 * Harga harian (Yahoo Finance) & berita (Google Berita) diambil lewat perantara /api/* (Vercel Function: api/index.js, dibangun dari worker/_worker.js).
 * Aktif hanya bila halaman dilayani lewat http(s) di luar Artifact DAN /api/ping menjawab. Selain itu aplikasi berjalan seperti biasa.
 * ATURAN: data CSV/manual milik pengguna tidak pernah ditimpa; yang diisi hanya yang kosong / simulasi / otomatis.
 * Batas jujur: Yahoo tidak resmi; harga BEI tertunda ±10–15 menit; broker summary, arus asing, insider, fundamental lengkap TIDAK tersedia gratis. */
(function (U) {
  const { E, S, $, esc, fmt: F } = U, SER = U.SER;
  const DAY = 86400000, WIB = 7 * 3600e3, CODE_RX = /^[A-Z0-9]{2,6}$/;
  const supported = (() => { try { return /^https?:$/.test(location.protocol) && typeof claude === 'undefined'; } catch (e) { return false; } })();
  const st = { avail: 'unknown', ver: 0, phase: 'idle', okAt: 0, lastOk: 0, lastTry: 0, err: '', dbg: '', fails: 0, next: 0, srvT: 0, srvAt: 0, total: 0, have: 0, want: '', bad: {}, hist: {}, tried: {}, newsAt: {}, nfly: {}, saved: {}, pend: new Set(), dirty: false, lastRender: 0, mkt: null, nmsg: '', failToast: false, key: '' };
  const L = (U.live = { supported, st, started: false, busy: false });
  U.autoOn = () => supported && S.pref.live !== false;
  L.on = () => supported && S.pref.live !== false;

  /* ---------- umum ---------- */
  const r2 = (x) => Math.round(x * 100) / 100;
  const cur = (c, slot = 'd') => SER[c] && SER[c][slot];
  const age = (ms) => { const s = Math.max(0, Math.round((Date.now() - ms) / 1000)); return s < 60 ? s + ' dtk' : s < 3600 ? Math.round(s / 60) + ' mnt' : s < 86400 ? Math.round(s / 3600) + ' jam' : Math.round(s / 86400) + ' hari'; };
  const base = () => { const b = String((S.pref && S.pref.apiBase) || '').trim().replace(/\/+$/, '').replace(/\/api$/i, ''); return /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(b) ? b : ''; };
  L.base = base;
  L.setBase = (v) => { v = String(v || '').trim(); if (v === String(S.pref.apiBase || '')) return true; S.pref.apiBase = v; if (v && !base()) { U.toast('Alamat perantara harus berbentuk https://nama.vercel.app', 'warn', 5000); return false; } st.avail = 'unknown'; st.fails = 0; st.err = ''; st.next = 0; st.dirty = true; U.save(); return true; };
  // Tautan pasang: https://situs/#perantara=<alamat Worker> → alamat perantara tersimpan di perangkat ini (HP kedua tidak perlu mengetik).
  L.setupLink = () => (base() ? location.origin + location.pathname + '#perantara=' + encodeURIComponent(base()) : '');
  L.takeHash = () => {
    let v = null; try { const m = /^#perantara=(.+)$/.exec(location.hash || ''); if (m) v = decodeURIComponent(m[1]); } catch (e) { v = ''; }
    if (v === null) return false;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* abaikan */ }
    const b = String(v).trim().replace(/\/+$/, '').replace(/\/api$/i, '');
    if (!supported) return false;
    const say = (m, t, ms) => setTimeout(() => { try { U.toast(m, t, ms); } catch (e) { /* abaikan */ } }, 700); // tunda sampai layar pertama tampil
    if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(b)) { say('Tautan pasang tidak sah: alamat perantara harus berbentuk https://nama.vercel.app', 'warn', 6000); return false; }
    L.setBase(b); say('Alamat perantara data disimpan di perangkat ini', 'ok', 4500); return true;
  };
  const api = async (path, ms = 15000) => {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null, tm = setTimeout(() => { if (ctl) ctl.abort(); }, ms);
    try {
      const r = await fetch((base() ? base() + '/api/' : 'api/') + path, { cache: 'no-store', credentials: base() ? 'omit' : 'same-origin', signal: ctl ? ctl.signal : undefined }); if (r.status === 401 && !base() && U.authLost) U.authLost();
      let j = null; try { j = await r.json(); } catch (e) { /* bukan JSON */ }
      return { status: r.status, ok: r.ok, j };
    } finally { clearTimeout(tm); }
  };
  const rawCall = async (path, ms = 16000) => { // seperti api() tetapi mengembalikan byte (untuk /api/raw: RSS/HTML apa pun) + header
    const ctl = typeof AbortController === 'function' ? new AbortController() : null, tm = setTimeout(() => { if (ctl) ctl.abort(); }, ms);
    try {
      const r = await fetch((base() ? base() + '/api/' : 'api/') + path, { cache: 'no-store', credentials: base() ? 'omit' : 'same-origin', signal: ctl ? ctl.signal : undefined }); if (r.status === 401 && !base() && U.authLost) U.authLost();
      let buf = null, j = null; if (r.ok) buf = await r.arrayBuffer(); else { try { j = await r.json(); } catch (e) { /* bukan JSON */ } }
      return { status: r.status, ok: r.ok, buf, j, headers: r.headers };
    } finally { clearTimeout(tm); }
  };
  const ERR = { rate_limited: 'sumber membatasi permintaan (terlalu sering)', blocked: 'ditolak sumber (anti-bot / captcha / izin)', timeout: 'sumber data lambat / tidak menjawab', network: 'perantara tidak bisa menjangkau sumber data', not_found: 'kode tidak ditemukan di sumber', format: 'format respons sumber berubah / tidak dikenali', no_data: 'sumber tidak punya data', upstream: 'sumber melaporkan galat', internal: 'galat di perantara', forbidden: 'perantara menolak situs ini (daftar ALLOWED_ORIGINS di Worker tidak memuat alamat situs ini — lihat Tes koneksi)', net: 'tidak ada koneksi internet', no: 'perantara data tidak ditemukan di hosting ini', q_tidak_valid: 'kata kunci berita tidak valid', url_tidak_valid: 'alamat tidak valid / tidak diizinkan', tipe_tidak_didukung: 'bukan teks/RSS (mis. gambar atau PDF)', src_tidak_valid: 'perantara lama: sumber berita ini belum dikenal', no_source: 'semua mesin berita sedang dimatikan / dalam jeda', kode_tidak_valid: 'kode instrumen tidak valid (perantara lama?)' };
  const errText = (e) => ERR[e] || (/^http_(\d+)$/.test(e || '') ? `sumber menolak (HTTP ${RegExp.$1})` : e || 'galat tidak dikenal');
  const fail = (code) => Object.assign(new Error(code), { code });
  const errOf = (e) => (e && e.code ? e.code : e && e.name === 'AbortError' ? 'timeout' : e && e.name === 'TypeError' ? 'net' : 'internal');

  const probe = async () => {
    try {
      const r = await api('ping', 8000);
      if (r.ok && r.j && r.j.ok === true && r.j.v >= 1) { st.avail = 'yes'; st.ver = r.j.v; if (isFinite(r.j.t)) { st.srvT = r.j.t; st.srvAt = Date.now(); } return true; }
      st.avail = 'no'; return false;
    } catch (e) { st.avail = 'net'; return false; }
  };

  /* ---------- daftar kode & aturan ---------- */
  const hotList = () => { const out = ['IHSG']; const add = (c) => { c = String(c || '').toUpperCase(); if (CODE_RX.test(c) && !out.includes(c)) out.push(c); }; add(S.active); S.watch.forEach(add); return out; };
  const allList = () => { const out = hotList(); E.UNIVERSE.forEach((x) => { if (!out.includes(x[0])) out.push(x[0]); }); return out; };
  const canLive = (c) => { const s = cur(c); return !(s && s.src !== 'demo' && s.src !== 'live') && !(S.pref.sim && S.pref.sim[c]); }; // CSV/manual milik pengguna menang
  const isBad = (c) => { const b = st.bad[c]; return !!b && Date.now() < b.until; };
  const hasLive = (c) => { const s = cur(c); return !!s && s.src === 'live' && s.bars.length >= 30; };
  const gapDays = (c) => { const s = cur(c); if (!s || !s.bars.length) return 99; return (E.expectedLastBarDay(U.wib(), S.set.sched, S.set.hol) - E.dayStart(s.bars[s.bars.length - 1].t)) / DAY; };
  const needHist = (c) => {
    if (!canLive(c) || isBad(c)) return false;
    const s = cur(c); if (!s || s.src === 'demo') return true;
    if (st.hist[c] && Date.now() - st.hist[c] < 6 * 3600e3) return false;
    return s.bars.length < 30 || gapDays(c) > 4;
  };
  const recount = () => { const l = allList().filter(canLive); st.total = l.length; st.have = l.filter(hasLive).length; };
  const interval = () => { const tone = U.market().tone, base = tone === 'open' ? 60 : tone === 'pre' ? 90 : tone === 'break' ? 180 : 600; return Math.max(base, Math.min(300, base * Math.pow(2, Math.min(st.fails, 4)))) * 1000; };

  /* ---------- konversi & penggabungan bar ---------- */
  const rows = (it, tOf) => {
    const n = Math.min(it.ts.length, it.o.length, it.h.length, it.l.length, it.c.length), out = []; let lastT = -1;
    for (let i = 0; i < n; i++) {
      const o = it.o[i], h = it.h[i], l = it.l[i], c = it.c[i], v = it.v ? it.v[i] : 0, ts = it.ts[i];
      if (![o, h, l, c, ts].every((x) => typeof x === 'number' && isFinite(x)) || o <= 0 || h <= 0 || l <= 0 || c <= 0) continue;
      const t = tOf(ts), b = { t, o: r2(o), h: r2(Math.max(h, o, c)), l: r2(Math.min(l, o, c)), c: r2(c), v: typeof v === 'number' && isFinite(v) && v > 0 ? Math.round(v) : 0 };
      if (t === lastT) out[out.length - 1] = b; else if (t > lastT) { out.push(b); lastT = t; } // urutan mundur diabaikan
    }
    return out;
  };
  const toDaily = (it) => rows(it, (ts) => Math.floor((ts * 1000 + WIB) / DAY) * DAY);        // tanggal WIB, tengah malam (konvensi aplikasi)
  const toIntra = (it) => rows(it, (ts) => Math.round((ts * 1000 + WIB) / 60000) * 60000);    // jam dinding WIB sebagai "UTC"
  const merge = (a, b) => { const m = new Map(); for (const x of a) m.set(x.t, x); for (const x of b) m.set(x.t, x); return [...m.values()].sort((p, q) => p.t - q.t); };
  const mismatch = (base, nb) => { const mp = new Map(base.map((b) => [b.t, b])); for (const b of nb) { const o = mp.get(b.t); if (o && o.c > 0) { const r = b.c / o.c; if (r > 1.4 || r < 0.7) return true; } } return false; }; // pemecahan saham / penyesuaian harga
  L._toDaily = toDaily; L._toIntra = toIntra; L._merge = merge;

  const applyDaily = (code, it) => {
    const nb = toDaily(it); if (!nb.length) return 'bad';
    const old = cur(code), base = old && old.src === 'live' && old.bars.length ? old.bars : null; let bars = nb;
    if (base) { if (mismatch(base, nb)) st.hist[code] = 0; else bars = merge(base, nb); }
    const last = bars[bars.length - 1], pl = base ? base[base.length - 1] : null;
    const changed = !pl || base.length !== bars.length || pl.t !== last.t || pl.c !== last.c || pl.h !== last.h || pl.l !== last.l || pl.v !== last.v;
    if (changed) { U.putSeries(code, 'd', bars, { src: 'live', name: 'Yahoo Finance ' + (it.sym || ''), tf: '1d' }, { noWatch: true, quiet: true, persist: false }); st.pend.add(code); }
    else old.at = U.nowMs();
    return changed ? 'changed' : 'same';
  };
  const fetchDaily = async (codes, range) => {
    const r = await api('daily?s=' + codes.map(encodeURIComponent).join(',') + '&range=' + range, range === '5d' ? 15000 : 25000);
    if (!r.j || r.j.ok !== true || !r.j.items || typeof r.j.items !== 'object') throw fail((r.j && r.j.err) || (r.ok ? 'format' : 'http_' + r.status));
    if (isFinite(r.j.t)) { st.srvT = r.j.t; st.srvAt = Date.now(); }
    return r.j;
  };
  const handleItems = (codes, res, hist) => {
    const out = { ok: 0, fail: 0, svc: 0, svcErr: '', changed: [] };
    for (const c of codes) {
      const it = res.items[c];
      if (!it || it.ok !== true || !Array.isArray(it.ts)) {
        const e = (it && it.err) || 'format'; out.fail++; if (e !== 'not_found' && e !== 'no_data') { out.svc++; out.svcErr = out.svcErr || e; } // galat layanan (bukan kode yang memang tak ada)
        st.bad[c] = { err: e, at: Date.now(), until: Date.now() + (e === 'not_found' ? 6 * 3600e3 : e === 'rate_limited' ? 90e3 : 300e3) };
        if (st.want === c) { st.want = ''; U.toast(e === 'not_found' ? `${c}: kode tidak ditemukan di sumber data otomatis (Yahoo). Periksa kode atau muat CSV.` : `${c}: gagal mengambil data otomatis — ${errText(e)}.`, 'warn', 6000); }
        continue;
      }
      let r = 'bad'; try { r = applyDaily(c, it); } catch (e) { st.dbg = String((e && e.stack) || e).slice(0, 400); }
      if (r === 'bad') { out.fail++; st.bad[c] = { err: 'no_data', at: Date.now(), until: Date.now() + 300e3 }; continue; }
      out.ok++; delete st.bad[c]; if (hist) st.hist[c] = Date.now(); if (r === 'changed') out.changed.push(c);
      if (st.want === c) { st.want = ''; U.toast(`${c}: data otomatis dimuat`, 'ok', 2500); }
    }
    return out;
  };

  /* ---------- siklus pembaruan ---------- */
  const cycle = async (o = {}) => {
    if (L.busy || !supported || !L.on()) return;
    L.busy = true; st.phase = 'loading'; st.lastTry = Date.now();
    const t0 = Date.now(), changed = new Set(); let backlog = false, topErr = '';
    const take = (need, res, hist) => { const h = handleItems(need, res, hist); h.changed.forEach((c) => changed.add(c)); if (!h.ok && h.svc) throw fail(h.svcErr); return h; }; // semua gagal karena layanan → siklus gagal (status & jeda mundur)
    const due = (c, ageMs) => o.force || U.nowMs() - ((cur(c) && cur(c).at) || 0) > ageMs;
    try {
      if (st.avail !== 'yes' && !(await probe())) throw fail(st.avail === 'no' ? 'no' : 'net');
      // A) riwayat 2 tahun untuk kode yang belum punya data nyata (urut prioritas); maks 4 permintaan per siklus
      for (let n = 0; ; n++) {
        const need = allList().filter(needHist).slice(0, 3); if (!need.length) break;
        if (n >= 4 || Date.now() - t0 > 24000) { backlog = true; break; }
        take(need, await fetchDaily(need, '2y'), true);
      }
      // B) penyegaran cepat: IHSG + saham aktif + watchlist (5 hari terakhir digabung ke riwayat)
      const hot = hotList().filter((c) => canLive(c) && !isBad(c) && hasLive(c) && !needHist(c) && due(c, 20000)).slice(0, 20);
      if (hot.length) take(hot, await fetchDaily(hot, '5d'), false);
      // C) sisa universe: lebih jarang (5 mnt saat bursa buka, 30 mnt lainnya)
      const coldAge = U.market().tone === 'off' ? 1800e3 : 300e3, hl = hotList();
      const cold = allList().filter((c) => !hl.includes(c) && canLive(c) && !isBad(c) && hasLive(c) && !needHist(c) && due(c, coldAge)).slice(0, 20);
      if (cold.length) take(cold, await fetchDaily(cold, '5d'), false);
      // D) intraday saham aktif, hanya bila pengguna sudah memintanya sebelumnya dan bursa sedang berjalan
      const ia = cur(S.active, 'i'); if (ia && ia.src === 'live' && U.market().tone !== 'off') await L.intraday(S.active, true).catch(() => {});
      st.okAt = Date.now(); st.lastOk = U.wib(); st.fails = 0; st.err = ''; st.phase = 'ok'; st.failToast = false;
    } catch (e) {
      topErr = errOf(e); st.fails++; st.err = topErr; st.phase = 'err'; if (!e || !e.code) st.dbg = String((e && e.stack) || e).slice(0, 400);
      if (topErr !== 'no' && st.okAt && !st.failToast) { st.failToast = true; U.toast(`Data otomatis gagal diperbarui (${errText(topErr)}). Memakai data terakhir.`, 'warn', 5000); }
    } finally {
      L.busy = false; recount();
      st.next = Date.now() + (st.err === 'no' ? 1800e3 : st.err ? Math.max(interval(), st.err === 'rate_limited' ? 120e3 : 0) : backlog ? 1200 : interval());
      L.persist(false);
      const key = [st.phase, st.err, st.have, st.avail].join('|'); if (changed.size && relevant(changed) || key !== st.key) st.dirty = true; st.key = key;
    }
  };
  L.cycle = cycle;
  const relevant = (set) => {
    const m = U.cur(); if (m === 'replay' || m === 'broker' || m === 'pelosi') return false;
    if (m === 'home' || m === 'scanner' || m === 'budget' || m === 'paper' || m === 'exit') return set.size > 0;
    return set.has(S.active) || set.has('IHSG');
  };
  L.now = async () => {
    if (!supported) return; if (!L.on()) { U.toast('Data otomatis sedang dimatikan (lihat Pengaturan).', 'warn'); return; }
    if (L.busy) { U.toast('Sedang mengambil data…', 'info', 1800); return; }
    U.toast('Menyegarkan data…', 'info', 1500); st.fails = 0; await cycle({ force: true });
    if (st.err) U.toast(st.err === 'no' ? 'Perantara data tidak ditemukan di hosting ini.' : 'Gagal memperbarui: ' + errText(st.err), 'warn', 6000); else U.toast('Data diperbarui ' + E.hms(st.lastOk) + ' WIB', 'ok', 2500);
    st.dirty = true;
  };
  L.ensure = (code) => { // dipanggil saat pengguna memilih kode: ambil datanya segera bila belum ada
    if (!supported || !L.on()) return false; code = String(code || '').toUpperCase();
    if (!CODE_RX.test(code) || !canLive(code) || (!needHist(code) && !isBad(code))) return false;
    delete st.bad[code]; st.want = code; st.next = 0; if (!L.busy) cycle(); return true;
  };
  L.useAuto = (code) => { // ganti data CSV/simulasi sebuah kode dengan data otomatis
    code = String(code || '').toUpperCase(); if (S.pref.sim) delete S.pref.sim[code];
    const s = cur(code); if (s && s.src === 'csv') U.dropSeries(code, 'd'); else if (s && s.src === 'demo') delete SER[code].d;
    delete st.bad[code]; st.hist[code] = 0; if (!S.watch.includes(code) && code !== 'IHSG') S.watch.push(code); S.active = code; U.save(); L.ensure(code) || (st.next = 0);
  };

  /* ---------- intraday (15 menit, hanya untuk saham yang diminta) ---------- */
  L.intraday = async (code, silent) => {
    code = String(code || '').toUpperCase(); if (!supported || !L.on() || !CODE_RX.test(code)) return false;
    const s = cur(code, 'i'); if (s && s.src !== 'live' && s.src !== 'demo') { if (!silent) U.toast('Data intraday dari CSV dipertahankan.', 'info'); return false; }
    try {
      if (st.avail !== 'yes' && !(await probe())) throw fail(st.avail === 'no' ? 'no' : 'net');
      const r = await api(`intraday?s=${encodeURIComponent(code)}&interval=15m&range=5d`, 20000);
      if (!r.j || r.j.ok !== true) throw fail((r.j && r.j.err) || 'http_' + r.status);
      const it = r.j.items && r.j.items[code]; if (!it || it.ok !== true) throw fail((it && it.err) || 'format');
      const nb = toIntra(it); if (nb.length < 6) throw fail('no_data');
      const base = s && s.src === 'live' ? s.bars : null, bars = (base ? merge(base, nb) : nb).slice(-1500);
      U.putSeries(code, 'i', bars, { src: 'live', name: 'Yahoo Finance 15m', tf: '15m' }, { noWatch: true, quiet: true, persist: false, noIndex: true });
      if (!silent) { U.toast(`${code}: intraday 15 menit dimuat (${bars.length} bar)`, 'ok'); U.rerender(); } else st.dirty = true;
      return true;
    } catch (e) { if (!silent) U.toast(`Intraday ${code} gagal: ${errText(errOf(e))}.`, 'warn', 6000); return false; }
  };

  /* ---------- berita: pengambil lintas-sumber ada di feeds.js (memakai L.i) ---------- */
  const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? String(u).slice(0, 500) : '');
  const newsTick = () => { if (L.newsTick) L.newsTick(); if (L.instrTick) L.instrTick(); };

  /* ---------- penyimpanan & tampilan ---------- */
  L.persist = (force) => { // simpan seri otomatis ke perangkat: tidak tiap siklus (hemat tulis), maks 8 kode sekali jalan
    const t = Date.now(); let n = 0;
    for (const c of [...st.pend]) { if (!force && (t - (st.saved[c] || 0) < 600000 || n >= 8)) continue; U.save('s_' + c + '_d'); st.saved[c] = t; st.pend.delete(c); n++; }
    if (force) U.flushNow();
  };
  L.evict = (keep) => { // penyimpanan penuh: buang salinan lokal seri otomatis (bisa diambil ulang), kecuali yang sedang dipakai
    let n = 0; for (const c of Object.keys(SER)) { const s = SER[c].d, k = 's_' + c + '_d'; if (s && s.src === 'live' && k !== keep && c !== S.active && c !== 'IHSG') { try { localStorage.removeItem('mt.' + k); n++; } catch (e) { /* abaikan */ } } }
    return n > 0;
  };
  let pointerAt = 0;
  const typing = () => { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !/^(checkbox|radio|button|range|submit)$/.test(a.type || '')); };
  const flushView = () => {
    if (!st.dirty || typing() || $('.modal') || Date.now() - pointerAt < 700 || Date.now() - st.lastRender < 4000) return;
    st.dirty = false; st.lastRender = Date.now(); try { U.rerender(); } catch (e) { /* abaikan */ }
  };
  L.title = (code) => { const s = cur(code); return s && s.src === 'live' ? `Otomatis: Yahoo Finance via perantara · tertunda ±10–15 menit · tidak resmi · diperbarui ${E.hms((s.at || 0) + WIB)} WIB` : 'Sumber data harga'; };
  L.wake = () => { if (supported && Date.now() >= st.next - 20000) st.next = 0; };
  L.reset = () => { st.hist = {}; st.bad = {}; st.pend.clear(); st.saved = {}; st.newsAt = {}; st.tried = {}; st.mkt = null; st.want = ''; try { localStorage.removeItem('mt.live.mkt'); } catch (e) { /* abaikan */ } if (L.feedReset) L.feedReset(); st.next = 0; st.dirty = true; };
  let pendChk = 0;
  const hasPending = () => allList().some((c) => canLive(c) && !isBad(c) && (!cur(c) || cur(c).src === 'demo')); // kode baru / seri dihapus / simulasi → ambil segera
  L.tick = () => {
    if (!supported || !L.started) return;
    flushView(); if (!L.on() || document.hidden) return;
    const now = Date.now();
    if (!L.busy && st.avail === 'yes' && st.fails === 0 && st.next - now > 1000 && now - pendChk > 2000) { pendChk = now; if (hasPending()) st.next = now + 300; }
    if (!L.busy && now >= st.next) cycle(); newsTick();
  };
  L.start = () => {
    if (!supported || L.started) return; L.started = true;
    document.addEventListener('pointerdown', () => { pointerAt = Date.now(); }, true); document.addEventListener('pointerup', () => { pointerAt = Date.now(); }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) L.persist(true); else L.wake(); });
    window.addEventListener('pagehide', () => L.persist(true));
    window.addEventListener('online', () => { st.fails = 0; st.next = 0; if (st.avail === 'net') st.avail = 'unknown'; });
    try { const m = JSON.parse(localStorage.getItem('mt.live.mkt') || 'null'); if (m && Array.isArray(m.items)) st.mkt = m; } catch (e) { /* abaikan */ }
    recount(); st.next = Date.now() + 300;
  };

  /* ---------- kartu tampilan ---------- */
  const info = () => {
    if (!L.on()) return { tone: 'warn', badge: 'MATI', text: 'Data otomatis dimatikan. Harga hanya dari CSV, harga manual, atau simulasi.' };
    if (st.avail === 'no') return { tone: 'bad', badge: 'TIDAK ADA', text: 'Perantara data (/api) tidak ditemukan di hosting ini, jadi harga & berita belum bisa terisi sendiri. Isi "Alamat perantara data" di Pengaturan (lihat panduan) atau pasang paket lengkap. Sementara itu pakai CSV atau data simulasi.' };
    if (st.phase === 'err' || st.avail === 'net') return st.have ? { tone: 'warn', badge: 'TERTUNDA', text: `Gagal memperbarui (${errText(st.err || 'net')}). Memakai data terakhir${st.okAt ? ' (' + age(st.okAt) + ' lalu)' : ''}. Mencoba lagi otomatis.` } : { tone: 'bad', badge: 'GAGAL', text: `Belum bisa mengambil data (${errText(st.err || 'net')}). Mencoba lagi otomatis. Buka "Tes koneksi" untuk detail.` };
    if (!st.lastOk) return { tone: 'info', badge: 'MEMUAT', text: `Mengambil harga dari sumber data… ${st.have}/${st.total} saham.` };
    const ih = U.bars('IHSG'), li = ih && ih.length > 1 && cur('IHSG') && cur('IHSG').src === 'live' ? ih[ih.length - 1].c : NaN, pv = li ? ih[ih.length - 2].c : NaN;
    const closed = U.market().tone === 'off';
    return { tone: 'ok', badge: 'AKTIF', text: `${st.have}/${st.total} saham otomatis${isFinite(li) ? ` · IHSG ${F.n2(li)} (${F.pct((li / pv - 1) * 100, 2)})` : ''} · diperbarui ${E.hms(st.lastOk)} WIB${closed ? ' · bursa tutup: harga = penutupan terakhir' : ''}.` };
  };
  L.info = info;
  L.homeCard = () => {
    if (!supported) return ''; const on = L.on(), s = info();
    return `<section class="card live-c"><div class="ch"><h3>Data otomatis</h3><span class="chip ${s.tone}">${s.badge}</span></div><p class="mu">${esc(s.text)}</p>
      <div class="row">${on ? '<button class="btn sm pri" data-act="live.now">Segarkan sekarang</button>' : ''}<button class="btn sm" data-act="live.diag">Tes koneksi</button><button class="btn sm" data-act="live.toggle">${on ? 'Matikan' : 'Nyalakan'}</button></div>
      <p class="fine">Sumber harga: Yahoo Finance (tidak resmi), tertunda ±10–15 menit · berita dari beberapa sumber (Bing, GDELT, Yahoo, Google, RSS media) — atur di Pengaturan › Sumber berita. Data CSV/manual Anda tidak pernah ditimpa. Broker summary, arus asing, dan insider tidak tersedia gratis — tetap diisi manual.</p></section>`;
  };

  /* ---------- tes koneksi ---------- */
  L.diag = async () => {
    const body = document.createElement('div'); body.innerHTML = '<p class="mu">Menguji koneksi… (maks. ±25 detik)</p>';
    U.modal({ title: 'Tes koneksi data otomatis', body, wide: true, actions: [{ label: 'Salin laporan', keep: true, onClick: () => { U.copy(body.dataset.rep || '', 'Laporan tersalin'); return false; } }, { label: 'Tutup' }] });
    const rep = [], R = [], add = (label, ok, text) => { R.push(U.row(label, `<span class="${ok === true ? 'up' : ok === false ? 'down' : ''}">${ok === true ? '✔ ' : ok === false ? '✖ ' : ''}${esc(text)}</span>`)); rep.push(`${ok === true ? '[OK]' : ok === false ? '[GAGAL]' : '[i]'} ${label}: ${text}`); };
    add('Halaman', null, `${location.origin}${location.pathname}`);
    add('Internet perangkat', navigator.onLine !== false, navigator.onLine !== false ? 'terhubung' : 'tidak terhubung');
    const t0 = Date.now(); let ok = false; try { ok = await probe(); } catch (e) { ok = false; }
    add('Perantara data (/api/ping)', ok, ok ? `jalan · versi ${st.ver} · ${Date.now() - t0} ms` : st.avail === 'no' ? 'tidak ada — folder api/ belum ikut terpasang di hosting (di Vercel: berkas api/index.js harus ada di repositori, lalu Redeploy)' : 'tidak terjangkau (periksa internet)');
    if (ok) {
      try {
        const r = await api('health', 30000), h = r.j && r.j.ok ? r.j.checks : null;
        if (r.status === 403 && r.j && r.j.err === 'forbidden') add('Perantara membatasi situs', false, `perantara menolak alamat ${location.origin}. Buka situs lewat alamat resminya (yang sama dengan alamat perantara), atau kosongkan "Alamat perantara data" di Pengaturan.`);
        else if (!h) add('Sumber harga & berita', false, 'perantara tidak mengembalikan hasil diagnosis');
        else {
          const y = (k, label) => { const c = h[k] || {}; add(label, !!c.ok, c.ok ? `${c.ms} ms · ${c.bars} bar${c.px ? ' · harga ' + F.n2(c.px) : ''}` : `${errText(c.err)} (${c.ms || 0} ms)`); };
          y('yahoo_ihsg', 'Yahoo Finance — IHSG'); y('yahoo_saham', 'Yahoo Finance — saham (BBCA)');
          if (L.diagNews) await L.diagNews(h, add); else { const b = h.berita || {}; add('Berita', !!b.ok, b.ok ? `${b.ms} ms · ${b.n} judul` : `${errText(b.err)} (${b.ms || 0} ms)`); }
        }
        if (isFinite(r.j && r.j.t)) { const off = r.j.t - Date.now(); add('Jam server vs perangkat', Math.abs(off) < 120000 ? true : null, `selisih ${Math.abs(off) < 1000 ? '<1 dtk' : Math.round(Math.abs(off) / 1000) + ' dtk'}`); }
      } catch (e) { add('Sumber harga & berita', false, errText(errOf(e))); }
    }
    recount(); add('Data tersimpan', st.have > 0 ? true : null, `${st.have}/${st.total} saham otomatis${st.okAt ? ' · pembaruan terakhir ' + age(st.okAt) + ' lalu' : ' · belum ada pembaruan'}`);
    if (st.err) add('Galat terakhir', false, errText(st.err));
    if (st.dbg) add('Catatan teknis', null, st.dbg.slice(0, 160));
    body.dataset.rep = 'Meja Trading — laporan tes koneksi\n' + rep.join('\n'); body.innerHTML = R.join('') + '<p class="mu">Bila satu sumber gagal padahal perantara jalan, itu biasanya sementara atau karena sumber menolak server cloud (mis. Google). Selama minimal satu sumber berita hijau, berita tetap masuk. Aplikasi tetap memakai data tersimpan dan mencoba lagi sendiri.</p>';
    if (ok && st.err !== 'no') { st.fails = 0; st.next = Math.min(st.next || 0, Date.now() + 500); }
  };

  /* ---------- aksi ---------- */
  U.act('live.now', () => L.now());
  U.act('live.diag', () => L.diag());
  U.act('live.toggle', () => { S.pref.live = !L.on(); U.save(); if (L.on()) { st.next = 0; st.fails = 0; } st.dirty = true; U.toast(L.on() ? 'Data otomatis dinyalakan' : 'Data otomatis dimatikan', 'info'); U.rerender(); });
  U.act('live.mnews', async () => { if (st.nfly['*']) { U.toast('Berita sedang dimuat, tunggu sebentar…', 'info', 2500); return; } if (!L.on()) { U.toast('Data otomatis sedang mati — nyalakan dulu di kartu Data otomatis.', 'warn', 4000); return; } U.toast('Memuat berita…', 'info', 2000); const n = await L.marketNews(); U.toast(n >= 0 ? 'Berita pasar diperbarui' : 'Gagal mengambil berita: ' + (st.nmsg || 'tidak diketahui'), n >= 0 ? 'ok' : 'warn', 4000); U.rerender(); });
  U.act('live.intra', async () => { await L.intraday(S.active); });
  U.act('news.auto', async () => { if (st.nfly[S.active]) { U.toast('Berita sedang dimuat, tunggu sebentar…', 'info', 2500); return; } const c = S.active, n = await L.newsFor(c); U.toast(n > 0 ? `${n} berita baru ditambahkan` : n === 0 ? 'Tidak ada berita baru' : 'Gagal mengambil berita: ' + (st.nmsg || 'tidak diketahui'), n >= 0 ? 'ok' : 'warn', 4500); U.rerender(); });
  L.i = { api, rawCall, probe, errText, errOf, fail, age, safeUrl, ERR, DAY, WIB };
  U.act('news.clearauto', () => { const c = S.active, a = S.news[c] || []; S.news[c] = a.filter((x) => !x.auto); delete st.newsAt[c]; U.save(); U.toast('Berita otomatis dihapus (berita manual tetap)', 'info'); U.rerender(); });
})(UI);

/* ===== feeds.js ===== */