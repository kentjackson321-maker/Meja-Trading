/* MEJA TRADING — PENARIKAN DATA OTOMATIS LENGKAP per saham (harga, laporan keuangan, berita, dividen).
   Dijalankan otomatis saat saham ditambahkan / dipantau, dengan percobaan ulang dan alasan yang jelas bila sumber tidak punya data. */
(function (U) {
  const L = U.live, { E, S, esc } = U, isNum = E.isNum; if (!L || !L.i) return;
  const P = (U.pipe = { st: {}, q: [], busy: false, next: 0 }), RX = /^[A-Z0-9]{2,6}$/, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ready = () => !!(L.supported && L.on() && L.st.avail === 'yes');
  const hasBars = (c) => { const s = U.srcOf(c); return !!(s && s !== 'demo' && (U.bars(c) || []).length >= 30); };
  const redraw = () => { try { const rt = U.route().split('/')[0], ae = document.activeElement; if (['analyst', 'rekom', 'home'].includes(rt) && !document.querySelector('.modal') && !(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) U.rerender(); else L.st.dirty = true; } catch (e) { L.st.dirty = true; } };
  const FUND_WHY = { kosong: 'Yahoo tidak punya laporan keuangan untuk saham ini (umum untuk saham baru listing/spin-off atau emiten kecil)', rate_limited: 'Yahoo sedang membatasi permintaan — akan dicoba lagi otomatis', jaringan: 'jaringan/perantara data bermasalah — akan dicoba lagi', butuh_v6: 'perantara data lama (belum v6+)', busy: 'sedang diambil…', timeout: 'Yahoo terlalu lama menjawab — akan dicoba lagi', no_data: 'Yahoo tidak punya data', mata_uang: 'laporan bukan dalam Rupiah (tidak diproses)' };
  P.fundWhy = (e) => { const k = String(e || '').replace(/^err:/, ''); return FUND_WHY[k] || (/mata_uang/.test(k) ? FUND_WHY.mata_uang : 'gagal (' + k + ')'); };
  const rec = (c) => (P.st[c] || (P.st[c] = { bars: '', fund: '', news: '', cal: '', at: 0, tries: 0 }));
  P.run = async (code, force, light) => {
    code = String(code || '').toUpperCase(); if (!RX.test(code) || code === 'IHSG' || !ready()) return false; const r = rec(code); if (r.busy) return false;
    r.busy = true; r.tries++; r.at = Date.now(); redraw();
    try {
      // 1) harga harian
      if (!hasBars(code)) { r.bars = 'busy'; L.ensure(code); L.wake && L.wake(); for (let i = 0; i < 40 && !hasBars(code); i++) await sleep(1000); }
      r.bars = hasBars(code) ? 'ok' : 'err:harga belum berhasil diambil (kode salah atau Yahoo tidak punya)'; redraw();
      // 2) laporan keuangan (ulang bila gagal sebelumnya)
      const F0 = S.fund[code], have = F0 && F0.years && F0.years.length;
      if (force || !have) {
        U.fundAutoReset && U.fundAutoReset(code); r.fund = 'busy'; redraw();
        let res = await U.fundAuto(code); if (res && res.err === 'rate_limited') { await sleep(15000); U.fundAutoReset(code); res = await U.fundAuto(code); }
        const years = (S.fund[code] && S.fund[code].years || []).length;
        r.fund = years ? 'ok' : 'err:' + P.fundWhy((res && res.err) || (U.fundAutoState && U.fundAutoState(code)) || 'kosong'); r.years = years;
      } else { r.fund = 'ok'; r.years = F0.years.length; }
      redraw();
      // 3) berita (tidak untuk putaran otomatis latar belakang)
      if (light) { r.cal = r.cal || ''; return true; }
      r.news = 'busy'; const n = L.newsFor ? await L.newsFor(code) : -1; r.news = n >= 0 ? 'ok' : 'err:berita belum berhasil diambil'; r.nn = n; redraw();
      // 4) dividen/kalender
      if (U.cal && U.cal.ok()) { if (!U.cal.d[code]) await U.cal.load(true); r.cal = U.cal.d[code] ? 'ok' : (U.cal.err ? 'err:' + U.cal.err : 'ok'); } else r.cal = 'err:butuh perantara v7';
    } catch (e) { r.err = String((e && e.message) || e); }
    finally { r.busy = false; r.at = Date.now(); redraw(); }
    return true;
  };
  P.queue = (codes, light) => { for (const c of [].concat(codes)) { const u = String(c || '').toUpperCase(); if (RX.test(u) && !P.q.find((x) => x.c === u)) P.q.push({ c: u, light: !!light }); } P.pump(); };
  P.pump = async () => { if (P.busy) return; P.busy = true; try { while (P.q.length) { const j = P.q.shift(); if (!ready()) { P.q.unshift(j); break; } await P.run(j.c, true, j.light); await sleep(1500); } } finally { P.busy = false; } };
  P.status = (c) => P.st[String(c || '').toUpperCase()] || null;
  P.incomplete = (c) => { const r = P.st[c]; const F0 = S.fund[c]; return !(F0 && F0.years && F0.years.length) || !r || r.bars !== 'ok'; };
  P.reason = (code, k) => { // alasan singkat kenapa aspek kosong (untuk teks di baris aspek)
    const r = P.st[code], F0 = S.fund[code], n = F0 && F0.years ? F0.years.length : 0;
    if (['BQ', 'FUND', 'EQ', 'FH', 'VAL'].includes(k)) {
      if (!ready()) return 'data otomatis belum aktif'; if (r && r.fund === 'busy') return 'mengambil laporan…'; if (!n) return r && r.fund && r.fund.startsWith('err:') ? r.fund.slice(4) : (r ? 'laporan belum ada' : 'belum diambil');
      return k === 'VAL' ? 'butuh harga & laba per saham' : n < 2 ? 'baru ' + n + ' tahun laporan; sebagian pos tidak ada' : 'pos laporan yang dibutuhkan tidak lengkap';
    }
    if (['TECH', 'LIQ', 'RISK', 'FF', 'BR'].includes(k)) return r && r.bars && r.bars.startsWith('err:') ? 'harga belum berhasil diambil' : r && r.bars === 'busy' ? 'mengambil harga…' : U.srcOf(code) === 'demo' ? 'harga asli belum diambil' : '';
    if (k === 'IND') return 'butuh ≥2 saham sektor sama yang harganya sudah diambil';
    return '';
  };
  P.panel = (code) => {
    const r = P.st[code], row = (name, s, extra) => { const st = !s ? 'wait' : s === 'busy' ? 'busy' : s === 'ok' ? 'ok' : 'err'; return `<li class="${st === 'ok' ? 'ok' : st === 'err' ? 'no' : ''}"><span>${st === 'ok' ? '✓' : st === 'err' ? '✗' : '…'}</span><b>${name}</b> ${st === 'busy' ? 'sedang diambil…' : st === 'wait' ? 'belum dijalankan' : esc(st === 'err' ? s.slice(4) : extra || 'berhasil')}</li>`; };
    if (!ready()) return '';
    return `<section class="card"><div class="ch"><h3>Data otomatis ${esc(code)}</h3><button class="btn sm pri" data-act="pipe.run" data-c="${esc(code)}"${r && r.busy ? ' disabled' : ''}>Ambil ulang semua</button></div>
      <ul class="cl">${row('Harga harian', r && r.bars)}${row('Laporan keuangan', r && r.fund, r && r.years ? r.years + ' tahun terisi (Yahoo, tidak resmi)' : '')}${row('Berita', r && r.news, r && isNum(r.nn) ? (r.nn > 0 ? r.nn + ' berita baru' : 'tidak ada berita baru') : '')}${row('Dividen & kalender', r && r.cal)}</ul>
      <p class="fine">Dijalankan otomatis saat saham ditambahkan. Bila Yahoo tidak punya laporan keuangan (mis. saham baru listing), aspek fundamental tetap kosong dan bisa Anda isi manual lewat tombol "Isi".</p></section>`;
  };
  U.act('pipe.run', (el) => { P.queue(el.dataset.c || S.active); });
  /* otomatis: saham pantauan yang datanya belum lengkap diproses satu per satu (maks. 1 percobaan per 10 menit per saham) */
  const prev = L.instrTick;
  L.instrTick = () => {
    if (prev) prev();
    try {
      if (!ready() || document.hidden || P.busy || Date.now() < P.next) return; const rt = U.route().split('/')[0]; if (!['home', 'analyst', 'rekom'].includes(rt)) return;
      const c = S.watch.find((x) => RX.test(x) && P.incomplete(x) && (!P.st[x] || Date.now() - P.st[x].at > 600e3) && (!P.st[x] || P.st[x].tries < 4));
      if (c) { P.next = Date.now() + 20000; P.queue(c, true); }
    } catch (e) { /* abaikan */ }
  };
})(UI);

/* ===== learn.js ===== */