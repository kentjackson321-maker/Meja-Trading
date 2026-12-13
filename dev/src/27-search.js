/* Pencarian layar utama: saham, menu/alat, istilah, berita. Hasil muncul langsung saat mengetik. */
(function (U) {
  const { E, S, esc } = U; if (!E || !S) return;
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const TOOLS = [
    ['analyst', '🔍', 'Analisis lengkap', '16 aspek + skor', 'analisis aspek skor teknikal fundamental'],
    ['entry', '🎯', 'Rencana beli', 'Zona, stop, target', 'rencana beli entry zona stop target masuk'],
    ['risk', '🧮', 'Hitung lot', 'Berapa yang dibeli', 'hitung lot modal risiko ukuran posisi kalkulator'],
    ['aa', '🔔', 'Peringatan', 'Zona beli, stop, target', 'alert alarm notifikasi peringatan'],
    ['news', '📰', 'Berita', 'Berita & aksi korporasi', 'berita news fed global korporasi'],
    ['ringkas', '☀️', 'Ringkasan hari ini', 'Yang perlu dicek', 'ringkasan harian hari ini briefing'],
    ['jurnal', '📓', 'Jurnal & rapor', 'Catat posisi, menang/kalah', 'jurnal catat transaksi posisi menang kalah riwayat'],
    ['belajar', '🎓', 'Rapor analisis', 'Seberapa akurat & belajar', 'rapor akurasi belajar evaluasi backtest hasil analisis'],
    ['kalender', '📅', 'Kalender', 'Dividen, laporan, agenda', 'kalender dividen laporan keuangan agenda rups jadwal'],
    ['banding', '⚖️', 'Bandingkan saham', '2–3 saham', 'bandingkan banding compare saham'],
    ['rekap', '🕒', 'Rekap sesi', 'Sesi I & II', 'rekap sesi penutupan ringkasan bursa'],
    ['pasar', '🌏', 'Pasar', 'IHSG, kurs, emas', 'pasar ihsg kurs emas dolar bitcoin indeks dunia komoditas'],
    ['exit', '🚪', 'Kapan jual', 'Tahan atau keluar', 'jual exit keluar tahan take profit cut loss'],
    ['scanner', '📡', 'Cari saham', 'Pindai sinyal', 'scanner pindai cari saham sinyal screener'],
    ['broker', '🏦', 'Broker & asing', 'Isi manual', 'broker asing foreign flow net buy']
  ];
  const ACTS = [['settings', '⚙️', 'Pengaturan', 'Modal, risiko, sumber berita, cadangan', 'pengaturan setting modal risiko cadangan backup ekspor impor tema password akun']];
  const wl = () => new Set(S.watch || []);
  const stocks = (q, nq) => {
    const w = wl(), out = [], seen = new Set(), up = q.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const add = (c, nm, sec) => { if (seen.has(c)) return; seen.add(c); out.push({ c, nm, sec, w: w.has(c) }); };
    const rank = (c, nm) => { const n = norm(nm); if (c === up) return 0; if (up && c.startsWith(up)) return 1; if (nq && n.startsWith(nq)) return 2; if (nq && n.split(' ').some((t) => t.startsWith(nq))) return 3; if (nq && n.includes(nq)) return 4; if (up.length >= 2 && c.includes(up)) return 5; if (up.length >= 2 && n.split(' ').map((t) => t[0]).join('') === up.toLowerCase()) return 5; return 9; };
    const all = []; (E.UNIVERSE || []).forEach((u) => all.push([u[0], u[1], u[2]])); (S.watch || []).forEach((c) => { if (!all.some((x) => x[0] === c)) all.push([c, E.nameOf(c) || '', '']); });
    all.map((x) => [rank(x[0], x[1]), x]).filter((x) => x[0] < 9).sort((a, b) => a[0] - b[0] || (w.has(b[1][0]) - w.has(a[1][0]))).slice(0, 6).forEach((x) => add(x[1][0], x[1][1], x[1][2]));
    if (!out.length && /^[A-Z]{4}$/.test(up) && q.length === 4 && q === q.toUpperCase()) add(up, '', '');
    return out;
  };
  const results = (raw) => {
    const q = String(raw || '').trim(); if (q.length < 1) return null; const nq = norm(q), toks = nq.split(' ').filter(Boolean); if (!toks.length) return { st: [], tl: [], gl: [], nw: [] };
    const hit = (txt) => { const t = norm(txt); return toks.every((k) => t.includes(k)); };
    const st = stocks(q, nq);
    const tl = TOOLS.concat(ACTS).filter((t) => hit(t[2] + ' ' + t[3] + ' ' + t[4])).slice(0, 5);
    const GL = (U.gloss && U.gloss.G) || {}, gl = Object.keys(GL).filter((k) => hit(GL[k][0] + ' ' + GL[k][1])).sort((a, b) => (norm(GL[a][0]).includes(nq) ? 0 : 1) - (norm(GL[b][0]).includes(nq) ? 0 : 1)).slice(0, 4);
    const items = (U.live && U.live.st && U.live.st.mkt && U.live.st.mkt.items) || [], seen = new Set(), nw = [];
    for (const x of items.slice().sort((a, b) => (b.t || 0) - (a.t || 0))) { if (nw.length >= 4) break; if (hit(x.title + ' ' + (x.c || []).join(' ')) && !seen.has(x.title)) { seen.add(x.title); nw.push(x); } }
    return { st, tl, gl, nw };
  };
  const sec = (t, h) => h ? `<div class="sr-g"><div class="sr-h">${t}</div>${h}</div>` : '';
  const html = (raw) => {
    const r = results(raw); if (!r) return `<div class="sr-hint">Coba ketik: <button data-act="sr.fill" data-q="BBCA">BBCA</button> <button data-act="sr.fill" data-q="stop loss">stop loss</button> <button data-act="sr.fill" data-q="hitung lot">hitung lot</button> <button data-act="sr.fill" data-q="fed">fed</button> <button data-act="sr.fill" data-q="dividen">dividen</button></div>`;
    const none = !r.st.length && !r.tl.length && !r.gl.length && !r.nw.length;
    if (none) return `<div class="sr-none">Tidak ada hasil untuk “${esc(String(raw).trim())}”. Coba kode saham (mis. BBCA), nama alat (mis. lot), atau istilah (mis. RSI).</div>`;
    const GL = (U.gloss && U.gloss.G) || {};
    return `<div class="sr-box">`
      + sec('Saham', r.st.map((s) => `<button class="sr-i" data-act="sr.stock" data-c="${esc(s.c)}"><i>📈</i><span><b>${esc(s.c)}</b><small>${esc(s.nm || 'Kode saham')}${s.sec ? ' · ' + esc(s.sec) : ''}</small></span><em>${s.w ? 'Dipantau' : '+ Tambah'}</em></button>`).join(''))
      + sec('Menu & alat', r.tl.map((t) => `<button class="sr-i" data-act="${t[0] === 'settings' ? 'settings' : 'nav'}" data-to="${esc(t[0])}"><i>${t[1]}</i><span><b>${esc(t[2])}</b><small>${esc(t[3])}</small></span><em>Buka</em></button>`).join(''))
      + sec('Arti istilah', r.gl.map((k) => `<button class="sr-i" data-act="gl.open" data-k="${esc(k)}"><i>💡</i><span><b>${esc(GL[k][0])}</b><small>${esc(String(GL[k][1]).slice(0, 70))}…</small></span><em>Arti</em></button>`).join(''))
      + sec('Berita', r.nw.map((x) => `<a class="sr-i" href="${esc(x.link || '#')}" target="_blank" rel="noopener noreferrer"><i>📰</i><span><b>${esc(x.title)}</b><small>${esc(x.src || 'Berita')}${x.t && U.live && U.live.i ? ' · ' + esc(U.live.i.age(x.t)) + ' lalu' : ''}</small></span><em>↗</em></a>`).join(''))
      + `</div>`;
  };
  U.search = { html, bar: () => `<div class="sbar"><span class="sb-ic" aria-hidden="true">🔎</span><input id="hq" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Cari saham, alat, istilah, berita…" value="${esc(U.ui.hq || '')}" aria-label="Cari di aplikasi">${U.ui.hq ? '<button class="sb-x" data-act="sr.clear" aria-label="Hapus pencarian">✕</button>' : ''}</div><div id="hq-res" class="sres">${U.ui.hq ? html(U.ui.hq) : ''}</div>` };
  const paint = () => { const box = document.getElementById('hq-res'), inp = document.getElementById('hq'); if (!box || !inp) return; U.ui.hq = inp.value; box.innerHTML = inp.value.trim() ? html(inp.value) : ''; const sb = inp.parentElement; let x = sb.querySelector('.sb-x'); if (inp.value && !x) { x = document.createElement('button'); x.className = 'sb-x'; x.dataset.act = 'sr.clear'; x.setAttribute('aria-label', 'Hapus pencarian'); x.textContent = '✕'; sb.appendChild(x); } else if (!inp.value && x) x.remove(); };
  document.addEventListener('input', (e) => { if (e.target && e.target.id === 'hq') paint(); });
  document.addEventListener('keydown', (e) => { if (e.target && e.target.id === 'hq' && e.key === 'Enter') { const b = document.querySelector('#hq-res .sr-i'); if (b) { e.preventDefault(); b.click(); } } });
  U.act('sr.fill', (el) => { U.ui.hq = el.dataset.q || ''; const i = document.getElementById('hq'); if (i) { i.value = U.ui.hq; paint(); i.focus(); } });
  U.act('sr.clear', () => { U.ui.hq = ''; const i = document.getElementById('hq'); if (i) { i.value = ''; paint(); i.focus(); } });
  U.act('sr.stock', (el) => {
    const c = String(el.dataset.c || '').toUpperCase(); if (!/^[A-Z0-9]{2,6}$/.test(c)) return;
    if (!(S.watch || []).includes(c)) { U.ui.rkCodes = c; const f = U.ACT['rekom.add']; if (f) f(el); }
    U.ui.hq = ''; S.active = c; U.save(); U.go('rekom/' + c); window.scrollTo(0, 0);
  });
})(window.UI);
