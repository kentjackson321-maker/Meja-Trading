/* MEJA TRADING — SAHAM REKOMENDASI: beranda baru. Tempel kode saham dari siapa pun yang merekomendasikan →
   tiap saham dapat verdict sederhana, rencana beli (zona/stop/target), dan catatan performa sejak direkomendasikan.
   Memakai mesin yang sama dengan ANALYST & ENTRY (U.ctxFor, E.aspectScores, E.entryPlan). Edukasi, bukan rekomendasi investasi. */
(function (U) {
  const { E, S, $, esc } = U, F = U.fmt, isNum = E.isNum, CODE_OK = /^[A-Z0-9]{2,6}$/, COLOR = '#2F6FEB';
  const REC = () => (S.rec && typeof S.rec === 'object' ? S.rec : (S.rec = {}));
  const px = (x) => (isNum(x) ? F.px(x) : '–'), pct = (x, d = 1) => (isNum(x) ? F.pct(x, d) : '–'), tn = (x) => (!isNum(x) || x === 0 ? 'flat' : x > 0 ? 'up' : 'down');

  /* ---------- verdict ---------- */
  const VD = {
    sim: { k: 'sim', t: 'DATA SIMULASI', tone: 'flat', s: 'Belum ada data harga asli untuk saham ini.' },
    none: { k: 'none', t: 'BELUM ADA DATA', tone: 'flat', s: 'Harga belum berhasil diambil. Coba lagi beberapa saat atau muat CSV.' },
    thin: { k: 'thin', t: 'DATA KURANG', tone: 'flat', s: 'Belum cukup data untuk menilai.' },
    buy: { k: 'buy', t: 'LAYAK DICICIL', tone: 'up' }, tech: { k: 'buy', t: 'TEKNIKAL BAGUS', tone: 'up' }, wait: { k: 'wait', t: 'TUNGGU HARGA', tone: 'warn' }, late: { k: 'late', t: 'JANGAN DIKEJAR', tone: 'warn' },
    watch: { k: 'watch', t: 'PANTAU', tone: 'info' }, avoid: { k: 'avoid', t: 'HINDARI', tone: 'down' }
  };
  const BTH = () => (U.learn ? U.learn.thr() : 60);
  const evalCode = (code) => {
    const bars = U.bars(code), r = { code, name: E.nameOf(code) || '', sector: U.sectorOf(code), srcL: U.srcLabel(code), bars, price: U.price(code), chg: NaN, why: [], risks: [], miss: [] };
    if (!bars || bars.length < 5) { r.v = VD.none; return r; }
    const n = bars.length; r.chg = (bars[n - 1].c / bars[n - 2].c - 1) * 100;
    if (U.srcOf(code) === 'demo') { r.v = VD.sim; return r; }
    try { r.ctx = U.ctxFor(code); r.scores = E.aspectScores(r.ctx); r.sc = E.scoreAspects(r.scores, 'swing', r.ctx.sector); } catch (e) { r.err = e; }
    try { if (n >= 60) { r.plan = E.entryPlan(bars, 'swing', { minRR: S.set.minRR, minLiq: S.set.minLiq, feeBuy: S.set.feeBuy, feeSell: S.set.feeSell }); r.best = r.plan.best || null; } } catch (e) { /* abaikan */ }
    const sc = r.sc, tot = sc ? sc.total : NaN, cov = sc ? sc.coverage : 0, cat = sc && sc.category && sc.category.name, b = r.best;
    if (sc) { r.why = sc.pros.slice(); r.risks = sc.cons.slice(); r.miss = sc.missing.slice(); }
    if (!isNum(tot)) { r.v = Object.assign({}, VD.thin); return r; }
    const tech = r.scores ? r.scores.TECH : NaN;
    let v;
    if (/Avoid|Overvalued/.test(cat || '') || tot < 45) v = Object.assign({}, VD.avoid, { s: cat ? sc.category.note : 'Skor keseluruhan rendah — bukti belum mendukung.' });
    else if (b && b.status === 'in' && tot >= BTH() && !(isNum(tech) && tech < 45)) v = cov >= 60 ? Object.assign({}, VD.buy, { s: 'Skor bagus dan harga ada di zona beli. Beli bertahap, patuhi stop.' }) : Object.assign({}, VD.tech, { s: 'Harga di zona beli dan teknikal mendukung, tapi data fundamental/asing belum lengkap. Kalau tertarik, porsi kecil saja.' });
    else if (b && b.status === 'late') v = Object.assign({}, VD.late, { s: 'Harga sudah lari dari zona beli. Tunggu koreksi/retest, jangan mengejar.' });
    else if (b && b.status === 'wait' && tot >= 55) v = Object.assign({}, VD.wait, { s: b.statusText || 'Skor cukup baik; tunggu harga masuk zona beli.' });
    else if (tot >= 62) v = Object.assign({}, VD.watch, { s: 'Skor bagus, tapi belum ada titik masuk yang rapi. Pantau.' });
    else v = Object.assign({}, VD.watch, { s: 'Skor menengah — belum cukup kuat untuk dibeli sekarang.' });
    if (cov < 60 && v.k !== 'buy') v.s += ` Keyakinan ${sc.conf.toLowerCase()} (data baru ${Math.round(cov)}% lengkap).`;
    r.v = v; r.rule = ruleOf(r, tot, cov, tech, cat, b); return r;
  };
  /* alasan status: kriteria yang dipakai verdict, lengkap dengan nilai & hasilnya */
  const ruleOf = (r, tot, cov, tech, cat, b) => {
    const minRR = S.set.minRR || 1.5, c = [], hit = (ok, t) => c.push([ok, t]);
    hit(tot >= BTH(), `Skor keseluruhan ${F.n0(tot)}/100 (syarat layak dicicil ≥ ${BTH()}; di bawah 45 = hindari)`);
    hit(!(/Avoid|Overvalued/.test(cat || '')) && tot >= 45, cat ? `Kategori: ${cat}` : 'Tidak masuk kategori hindari');
    if (b && b.valid) hit(b.status === 'in', b.status === 'in' ? `Harga ${px(r.price)} ada di zona beli ${px(b.zone[0])}–${px(b.zone[1])}` : b.status === 'late' ? `Harga ${px(r.price)} sudah di atas zona beli ${px(b.zone[0])}–${px(b.zone[1])} (terlambat masuk)` : `Harga ${px(r.price)} belum turun ke zona beli ${px(b.zone[0])}–${px(b.zone[1])}`);
    else hit(false, 'Belum ada setup beli yang rapi (zona, stop, dan target belum terbentuk)');
    if (b && b.valid && isNum(b.rr)) hit(b.rr >= minRR, `Untung:rugi ${F.n1(b.rr)} : 1 (minimal ${F.n1(minRR)} : 1)`);
    if (isNum(tech)) hit(tech >= 45, `Skor teknikal (tren, momentum, volume) ${F.n0(tech)}/100 (minimal 45)`);
    { const na = r.ctx && r.ctx.autoAsp ? Object.keys(r.ctx.autoAsp).length : 0; if (na) hit(na <= 2, `${na} aspek hanya perkiraan otomatis (${Object.keys(r.ctx.autoAsp).join(', ')}) — keyakinan lebih rendah daripada data asli`); }
    hit(cov >= 60, `Kelengkapan data ${F.n0(cov)}% (minimal 60% agar bisa disebut "layak dicicil"; kurang dari itu paling tinggi "teknikal bagus")`);
    const k = r.v.k, nx = k === 'buy' && r.v.t === 'LAYAK DICICIL' ? 'Semua syarat utama terpenuhi. Tetap cicil 2–3 tahap dan patuhi stop loss.' : r.v.t === 'TEKNIKAL BAGUS' ? 'Teknikal & posisi harga sudah memenuhi syarat. Agar naik menjadi "layak dicicil", lengkapi data fundamental/asing/broker sampai ≥ 60%.' : k === 'wait' ? 'Skor sudah cukup. Yang kurang: harga belum masuk zona beli. Tunggu harga turun ke zona.' : k === 'late' ? 'Harga sudah meninggalkan zona beli. Tunggu koreksi/retest, jangan dikejar.' : k === 'avoid' ? 'Skor atau kategorinya terlalu lemah. Tidak ada setup yang layak sampai kondisinya membaik.' : 'Skor belum cukup tinggi atau belum ada titik masuk. Pantau sampai skor naik dan harga masuk zona.';
    return { c, nx };
  };

  U.rekomEval = evalCode;
  /* ---------- catatan rekomendasi ---------- */
  const fillPx0 = (code, price) => { const rc = REC()[code]; if (rc && !isNum(rc.px0) && isNum(price)) { rc.px0 = price; rc.est = 1; U.save(); } };
  const since = (code, price) => { const rc = REC()[code]; return rc && isNum(rc.px0) && rc.px0 > 0 && isNum(price) ? (price / rc.px0 - 1) * 100 : NaN; };
  const dayTxt = (t) => (isNum(t) ? E.fmtDate(t) : '–');
  const board = (rows) => {
    const g = {}; for (const r of rows) { const rc = REC()[r.code]; if (!rc || !rc.src) continue; const p = since(r.code, r.price); if (!isNum(p)) continue; (g[rc.src] = g[rc.src] || []).push(p); }
    return Object.entries(g).map(([s, a]) => ({ src: s, n: a.length, avg: a.reduce((x, y) => x + y, 0) / a.length, win: a.filter((x) => x > 0).length / a.length * 100 })).sort((a, b) => b.avg - a.avg);
  };

  /* ---------- BERANDA ---------- */
  const order = { buy: 0, wait: 1, late: 2, watch: 3, thin: 4, none: 5, sim: 5, avoid: 6 };
  const todo = (r) => {
    const b = r.best && r.best.valid ? r.best : null, z = b ? `Rp ${px(b.zone[0])}–${px(b.zone[1])}` : '', k = r.v.k;
    if (k === 'buy' && b) return { h: 'Boleh dicicil', steps: [`Beli bertahap (2–3 kali), saat harga ada di ${z}.`, `Pasang batas rugi (stop) di Rp ${px(b.stop)}. Kalau harga turun sampai sini, keluar — jangan menunggu.`, `Jual sebagian di Rp ${px(b.targets[0].px)} untuk mengamankan untung.`] };
    if (k === 'wait' && b) return { h: 'Belum waktunya beli', steps: [`Tunggu harga turun ke ${z}. Jangan beli sekarang.`, 'Pasang Peringatan supaya kamu diberi tahu saat harga masuk zona beli.', `Kalau nanti jadi beli, batas rugi (stop) di Rp ${px(b.stop)}.`] };
    if (k === 'late') return { h: 'Jangan dikejar', steps: ['Harga sudah naik jauh dari zona belinya. Membeli di sini risikonya lebih besar dari peluangnya.', b ? `Tunggu harga turun lagi ke ${z}, atau tunggu sinyal baru.` : 'Tunggu harga turun atau muncul sinyal baru.'] };
    if (k === 'watch') return { h: 'Pantau dulu', steps: ['Nilainya lumayan, tapi belum ada titik masuk yang rapi.', 'Biarkan di daftar. Cek lagi besok, atau pasang Peringatan.'] };
    if (k === 'avoid') return { h: 'Jangan beli dulu', steps: [r.v.s || 'Bukti belum mendukung.', 'Ini bukan berarti saham jelek selamanya — hanya belum waktunya. Cek lagi nanti.'] };
    if (k === 'thin') return { h: 'Data belum cukup', steps: ['Tekan “Muat data” supaya harga dan laporan keuangan terisi.', 'Setelah data masuk, status dan langkahnya muncul di sini.'] };
    return { h: 'Menunggu harga asli', steps: ['Saham ini belum punya data harga asli. Tekan “Muat data” di Beranda.'] };
  };
  const ring = (r, big) => { const t = r.sc && isNum(r.sc.total) ? Math.round(r.sc.total) : null; return `<span class="ring ${big ? 'lg ' : ''}${r.v.tone}" style="--p:${t == null ? 0 : t}" role="img" aria-label="Skor ${t == null ? 'belum ada' : t} dari 100"><b>${t == null ? '–' : t}</b>${big ? '<small>skor</small>' : ''}</span>`; };
  const card = (r) => {
    const rc = REC()[r.code], sp = since(r.code, r.price), b = r.best && r.best.valid ? r.best : null, td = todo(r);
    return `<button class="sc ${r.v.tone}" data-act="rekom.open" data-c="${esc(r.code)}">
      <span class="sc-top">${ring(r)}<span class="sc-id"><b>${esc(r.code)}</b><small>${esc(r.name || r.sector || '')}</small></span><span class="sc-px"><b>${px(r.price)}</b><span class="${tn(r.chg)}">${pct(r.chg)}</span></span></span>
      <span class="sc-badge">${esc(r.v.t)}</span>
      <span class="sc-do gz"><i>Apa yang harus dilakukan</i>${esc(td.steps[0])}</span>
      ${b && ['buy', 'wait', 'late'].includes(r.v.k) ? `<span class="sc-plan"><span><small>Beli di</small><b>${px(b.zone[0])}–${px(b.zone[1])}</b></span><span class="st"><small>Stop</small><b>${px(b.stop)}</b></span><span class="tg"><small>Target</small><b>${px(b.targets[0].px)}</b></span></span>` : ''}
      ${(rc && rc.src) || isNum(sp) ? `<span class="sc-foot">${rc && rc.src ? `dari ${esc(rc.src)} · ${dayTxt(rc.at)}` : ''}${isNum(sp) ? ` · sejak rekomendasi <b class="${tn(sp)}">${pct(sp)}</b>` : ''}</span>` : ''}</button>`;
  };
  const TILE = { analyst: ['🔍', 'Analisis lengkap', '16 aspek + skor'], entry: ['🎯', 'Rencana beli', 'Zona, stop, target'], exit: ['🚪', 'Kapan jual', 'Tahan atau keluar'], risk: ['🧮', 'Hitung lot', 'Berapa yang dibeli'], scanner: ['📡', 'Cari saham', 'Pindai sinyal'], news: ['📰', 'Berita', 'Berita & aksi korporasi'], broker: ['🏦', 'Broker & asing', 'Isi manual'], ringkas: ['☀️', 'Ringkasan hari ini', 'Yang perlu dicek'], jurnal: ['📓', 'Jurnal & rapor', 'Catat posisi, menang/kalah'], banding: ['⚖️', 'Bandingkan saham', '2–3 saham'], kalender: ['📅', 'Kalender', 'Dividen, laporan, agenda'], aa: ['🔔', 'Peringatan', 'Zona beli, stop, target'], rekap: ['🕒', 'Rekap sesi', 'Sesi I & II'], pasar: ['🌏', 'Pasar', 'IHSG, kurs, emas'], belajar: ['🎓', 'Rapor analisis', 'Seberapa akurat & belajar'] };
  const TG1 = ['analyst', 'entry', 'risk', 'aa'], TG2 = ['news', 'ringkas', 'jurnal', 'belajar', 'kalender', 'banding', 'rekap', 'pasar'], TG3 = ['exit', 'scanner', 'broker'];
  const tile = (id) => { const [ic, n, d] = TILE[id]; return `<button class="tool2" data-act="nav" data-to="${id}"><i>${ic}</i><span><b>${esc(n)}</b><small>${esc(d)}</small></span></button>`; };
  U.rekomHome = (root) => {
    const rows = S.watch.map(evalCode); rows.forEach((r) => fillPx0(r.code, r.price));
    if (U.fundAutoKick) S.watch.slice(0, 12).forEach((c, i) => setTimeout(() => { if (U.route().split('/')[0] === 'home') U.fundAutoKick(c); }, 1500 * i));
    const sel = U.ui.rkF || 'all', cnt = (k) => rows.filter((r) => r.v.k === k).length;
    const FIL = [['all', 'Semua', rows.length], ['buy', 'Layak', cnt('buy')], ['wait', 'Tunggu', cnt('wait') + cnt('late')], ['watch', 'Pantau', cnt('watch')], ['avoid', 'Hindari', cnt('avoid')]];
    const shown = rows.filter((r) => sel === 'all' || r.v.k === sel || (sel === 'wait' && r.v.k === 'late')).sort((a, b) => (order[a.v.k] - order[b.v.k]) || ((b.sc ? b.sc.total : 0) - (a.sc ? a.sc.total : 0)));
    const bd = board(rows), m = U.market(), w = U.wib(), L = U.live;
    const nSim = rows.filter((r) => r.v.k === 'sim').length, nAuto = S.watch.filter((c) => U.srcOf(c) === 'live').length, nSimW = S.watch.filter((c) => U.srcOf(c) === 'demo').length, nCsv = S.watch.filter((c) => { const x = U.srcOf(c); return x && x !== 'demo' && x !== 'live'; }).length, nReal = nAuto + nCsv;
    const nb = cnt('buy'), nw = cnt('wait') + cnt('late'), np = cnt('watch'), nv = cnt('avoid'), ihB = U.bars('IHSG'), rg = ihB && U.srcOf('IHSG') && U.srcOf('IHSG') !== 'demo' && E.regime ? E.regime(ihB) : null;
    const hh = !rows.length ? 'Mulai dengan menambah saham' : nb ? `${nb} saham boleh dicicil hari ini` : rows.some((r) => r.sc) ? 'Belum ada saham yang pas untuk dibeli sekarang' : 'Menyiapkan data saham…';
    const hs = !rows.length ? 'Tempel kode saham yang direkomendasikan temanmu atau analis. Meja akan menilainya dengan bahasa sederhana.' : `${rg ? `Pasar (IHSG) sedang <b>${rg.state}</b>${rg.state === 'turun' ? ' — hati-hati, sinyal beli lebih sering gagal saat pasar turun' : rg.state === 'naik' ? ' — suasana mendukung' : ' — belum jelas arahnya'}. ` : ''}${nb ? 'Ketuk saham di bawah untuk langkahnya.' : 'Sabar itu bagian dari strategi: tidak membeli juga sebuah keputusan.'}`;
    root.innerHTML = `${U.search ? U.search.bar() : ''}<section class="hero"><div class="hero-top"><span class="slash">// meja trading</span><span class="mk ${m.tone}">${esc(m.label)}${m.next ? ` · ${esc(m.next.label)} ${U.countdown(m.next.at - w)}` : ''}</span></div>
        <h2 class="hh">${esc(hh)}</h2><p class="hs gz">${hs}</p>
        ${rows.length ? `<div class="hstats">${[['buy', 'Layak', nb, 'up'], ['wait', 'Tunggu', nw, 'warn'], ['watch', 'Pantau', np, 'info'], ['avoid', 'Hindari', nv, 'down']].map(([k, l, n, t]) => `<button class="hsi ${t}${sel === k ? ' on' : ''}" data-act="rekom.fil" data-k="${k}" aria-pressed="${sel === k}"><b>${n}</b><small>${l}</small></button>`).join('')}</div>
        <div class="hmore"><span>${sel === 'all' ? `${rows.length} saham dipantau` : `Menampilkan: ${esc((FIL.find((f) => f[0] === sel) || [])[1] || '')}`}</span>${sel === 'all' ? '' : '<button data-act="rekom.fil" data-k="all">Tampilkan semua</button>'}</div>` : ''}</section>
      <div class="dbar ${nReal ? '' : 'sim'}"><span><b>Data harga:</b> ${[nAuto ? `${nAuto} otomatis` : '', nCsv ? `${nCsv} dari CSV` : '', nSimW ? `${nSimW} simulasi` : ''].filter(Boolean).join(' · ') || 'belum ada data asli'}${nAuto ? ' · tertunda ±10–15 menit' : ''}</span><button class="btn sm" data-act="tk.load">Muat data</button></div>
      ${rows.length ? `<div class="sclist">${shown.map(card).join('') || '<p class="mu">Tidak ada saham pada filter ini.</p>'}</div>` : U.empty('Belum ada saham. Tambahkan kode di bawah.')}
      ${nSim ? `<p class="fine">${nSim} saham masih berdata <b>simulasi</b> atau belum terambil; status baru muncul setelah harga asli masuk.</p>` : ''}
      <details class="addbox"${rows.length ? '' : ' open'}><summary>Tambah saham rekomendasi</summary><div class="addin"><div class="addrow"><input class="in code" data-bind="rkCodes" value="${esc(U.ui.rkCodes || '')}" placeholder="Kode saham, mis. BBCA TLKM ASII" autocapitalize="characters" autocomplete="off" aria-label="Kode saham"><input class="in" data-bind="rkSrc" value="${esc(U.ui.rkSrc || '')}" placeholder="Dari siapa? (opsional)" maxlength="40" aria-label="Sumber rekomendasi"><button class="btn pri" data-act="rekom.add">Tambah</button></div>
        <p class="fine">Boleh banyak kode sekaligus (pisahkan spasi/koma). Harga saat ini dicatat sebagai harga rekomendasi, supaya terlihat untung/rugi sejak saran itu diberikan.</p></div></details>
      ${bd.length ? `<section class="card"><div class="ch"><h3>Rapor pemberi rekomendasi</h3></div><div class="tw"><table class="tb"><thead><tr><th>Sumber</th><th class="num">Saham</th><th class="num">Rata-rata</th><th class="num">Untung</th></tr></thead><tbody>${bd.map((x) => `<tr><td>${esc(x.src)}</td><td class="num">${x.n}</td><td class="num ${tn(x.avg)}">${pct(x.avg)}</td><td class="num">${Math.round(x.win)}%</td></tr>`).join('')}</tbody></table></div><p class="fine">Hasil sejak harga rekomendasi dicatat; sampel kecil belum bisa dipakai menyimpulkan kualitas sumber.</p></section>` : ''}
      <div class="tgrp">Mulai di sini</div><div class="tools2">${TG1.map(tile).join('')}</div>
      <div class="tgrp">Pantau &amp; belajar</div><div class="tools2">${TG2.map(tile).join('')}</div>
      <details class="more"><summary>Alat lainnya</summary><div class="tools2" style="margin-top:8px">${TG3.map(tile).join('')}</div></details>
      <div style="height:14px"></div>
      ${U.ringkasCard ? U.ringkasCard() : ''}${U.rekapCard ? U.rekapCard() : ''}${U.instr ? U.instr.homeCard() : ''}${L ? L.homeCard() + L.marketCard() : ''}
      <p class="disc">Alat bantu riset &amp; edukasi — <b>bukan rekomendasi investasi</b>. Status dihitung otomatis dari data yang tersedia dan bisa salah. Harga otomatis tertunda ±10–15 menit (Yahoo Finance, tidak resmi). Keputusan &amp; risiko ada pada Anda. <a href="tentang.html" target="_blank" rel="noopener">Tentang &amp; privasi</a></p>`;
  };
  U.act('rekom.fil', (el) => { U.ui.rkF = el.dataset.k; U.rerender(); });
  U.act('rekom.open', (el) => { S.active = el.dataset.c; U.save(); U.go('rekom/' + el.dataset.c); window.scrollTo(0, 0); });
  U.act('rekom.add', () => {
    const toks = String(U.ui.rkCodes || '').toUpperCase().split(/[\s,;]+/).filter(Boolean), src = String(U.ui.rkSrc || '').trim().slice(0, 40);
    if (!toks.length) { U.toast('Ketik dulu kode sahamnya, mis. BBCA.', 'warn'); return; }
    const okc = [...new Set(toks.filter((c) => CODE_OK.test(c)))], bad = toks.filter((c) => !CODE_OK.test(c));
    if (!okc.length) { U.toast('Kode tidak valid: ' + bad.slice(0, 3).join(', '), 'warn', 5000); return; }
    let fresh = 0;
    for (const c of okc) {
      if (!S.watch.includes(c)) S.watch.push(c);
      const old = REC()[c], rc = old || (REC()[c] = { at: U.wib(), px0: NaN }); if (!old) fresh++;
      if (src) rc.src = src; if (!isNum(rc.px0)) { const p = U.price(c); if (isNum(p) && U.srcOf(c) !== 'demo') rc.px0 = p; }
      if (U.live) U.live.ensure(c);
    }
    U.ui.rkCodes = ''; U.save(); if (U.live) U.live.wake(); if (U.pipe) U.pipe.queue(okc);
    U.toast(`${okc.length} saham ${fresh ? 'ditambahkan' : 'diperbarui'}${bad.length ? ` · kode tak valid: ${bad.slice(0, 3).join(', ')}` : ''}. Mengambil harga…`, bad.length ? 'warn' : 'ok', 4500); U.rerender();
  });

  /* ---------- DETAIL ---------- */
  const checks = (r) => {
    const A = r.ctx && r.ctx.A, b = r.best, L = A && A.last, out = [];
    if (A) { out.push([/up|naik|bull/i.test(String(A.trend)), `Tren harga: ${A.trend}`]); }
    if (b && b.valid) { out.push([b.rr >= (S.set.minRR || 2), `Rasio untung:rugi sekitar ${F.n1(b.rr)} : 1 (minimal ${S.set.minRR || 2}:1)`]); out.push([b.riskPct <= 8, `Jarak ke stop ${F.n1(b.riskPct)}% dari harga beli`]); }
    else out.push([false, 'Belum ada titik masuk yang memenuhi syarat']);
    if (r.ctx && isNum(r.ctx.adv)) out.push([r.ctx.adv >= S.set.minLiq, `Likuiditas: rata-rata transaksi ${U.fmt.rp(r.ctx.adv)}/hari`]);
    if (r.sc) { out.push([r.sc.coverage >= 60, `Kelengkapan data analisis ${Math.round(r.sc.coverage)}%`]); const n = r.scores && r.scores.NEWS; if (isNum(n)) out.push([n >= 45, `Berita & katalis: skor ${F.n0(n)}`]); const v = r.scores && r.scores.VAL; if (isNum(v)) out.push([v >= 40, `Valuasi: skor ${F.n0(v)} (makin tinggi makin murah)`]); }
    if (L && isNum(L.rsi)) out.push([L.rsi < 70, `RSI ${F.n0(L.rsi)} ${L.rsi >= 70 ? '(sudah jenuh beli)' : ''}`.trim()]);
    return out;
  };
  const MISS = { 'Business Quality': ['sk', 'isi penilaian 1–5'], 'Financial Health': ['fd', 'isi KPI bank / lengkapi laporan'], 'Management & Governance': ['sk', 'isi penilaian 1–5'], 'Foreign Flow': ['fl', 'tempel data asing'], 'Broker Activity': ['fl', 'tempel broker summary'], 'Industry Outlook': ['sk', 'isi penilaian 1–5'] };
  const detail = (root, code) => {
    code = String(code).toUpperCase();
    if (!CODE_OK.test(code)) { root.innerHTML = `${hdr('Saham')}${U.empty('Kode tidak valid.', '<button class="btn" data-act="nav" data-to="home">Kembali</button>')}`; return; }
    if (U.fundAutoKick) U.fundAutoKick(code);
    const r = evalCode(code), rc = REC()[code], sp = since(code, r.price), b = r.best, cs = r.bars ? checks(r) : [];
    const lk = (k, l, to) => `<button class="btn sm" data-act="rekom.go" data-c="${code}" data-to="${to}"${k ? ` data-tab="${k}"` : ''}>${l}</button>`;
    const td = todo(r), tone = r.v.tone, vSrc = r.srcL;
    root.innerHTML = `${hdr(code)}
      <section class="dhero ${tone}"><div class="dh-top"><div><b class="dh-code">${esc(code)}</b><small>${esc(r.name || r.sector || '')}</small></div><span class="chip ${vSrc === 'OTOMATIS' ? 'ok' : vSrc === 'SIMULASI' ? 'sim' : 'bad'}">${esc(vSrc)}</span></div>
        <div class="dh-mid"><div class="dh-px"><b>${px(r.price)}</b><span class="${tn(r.chg)}">${pct(r.chg)} hari ini</span>${isNum(sp) ? `<small>sejak direkomendasikan: <b class="${tn(sp)}">${pct(sp)}</b></small>` : ''}</div>${ring(r, true)}</div>
        <div class="dh-v"><span class="sc-badge" style="--tc:var(--${tone === 'up' ? 'up' : tone === 'down' ? 'down' : tone === 'warn' ? 'warn' : tone === 'info' ? 'info' : 'muted'})">${esc(r.v.t)}</span><p class="gz">${esc(r.v.s || '')}</p></div>
        <div class="todo gz"><h3>Apa yang harus saya lakukan?</h3><ol>${td.steps.map((s) => `<li><div>${esc(s)}</div></li>`).join('')}</ol></div></section>
      ${r.bars ? '<section class="card"><div class="ch"><h3>Grafik harga</h3><span class="mu">90 hari · garis kuning = rata-rata 20 hari</span></div><div id="rk-ch" class="pschart"></div></section>' : ''}
      ${b && b.valid ? `<section class="card gz"><div class="ch"><h3>Rencana beli</h3><span class="chip ${b.status === 'in' ? 'up' : 'warn'}">${esc(b.statusText || '')}</span></div>
        <div class="ptiles"><div><b>${px(b.zone[0])}–${px(b.zone[1])}</b><small>zona beli<br>(beli di sini)</small></div><div class="st"><b>${px(b.stop)}</b><small>stop loss<br>(rugi ${F.n1(b.riskPct)}%)</small></div><div class="tg"><b>${px(b.targets[0].px)}</b><small>target 1<br>(+${F.n1(b.targets[0].pct)}%)</small></div></div>
        ${b.targets[1] ? `<p class="mu">Target 2: <b class="up num">${px(b.targets[1].px)}</b> (+${F.n1(b.targets[1].pct)}%)</p>` : ''}
        <p class="mu">Setup: ${esc(b.name)}. Untung:rugi ± ${F.n1(b.rr)} : 1. Cicil beli 2–3 tahap di zona, jual sebagian di target 1. Bila harga menyentuh stop, keluar — jangan menunggu.</p>
        <div class="row"><input class="in sm" data-bind="rkCap" value="${esc(U.ui.rkCap == null ? S.set.capital : U.ui.rkCap)}" inputmode="numeric" aria-label="Modal"><span class="mu">modal (Rp) · risiko ${S.set.riskPct}% per saham</span></div>${lotLine(b)}</section>` : r.plan && r.plan.need ? `<section class="card"><p class="mu">${esc(r.plan.need)}</p></section>` : ''}
      ${skenario(r)}${lengkap(r)}
      ${r.sc ? `<section class="card gz"><div class="ch"><h3>Kenapa begini?</h3><span class="chip">skor ${F.n0(r.sc.total)}/100</span></div>
        <div class="why2"><div class="pro"><h4>Yang mendukung</h4>${r.why.length ? `<ul>${r.why.slice(0, 4).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="mu">Belum ada.</p>'}</div><div class="con"><h4>Yang melemahkan</h4>${r.risks.length ? `<ul>${r.risks.slice(0, 4).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="mu">Tidak ada yang menonjol.</p>'}</div></div>
        ${r.rule ? `<details class="acc"><summary>Kenapa statusnya “${esc(r.v.t)}”? <span class="chip">${r.rule.c.filter((x) => x[0]).length}/${r.rule.c.length} syarat</span></summary><div class="accb"><ul class="cl">${r.rule.c.map(([ok, t]) => `<li class="${ok ? 'ok' : 'no'}"><span>${ok ? '✓' : '✗'}</span><div>${esc(t)}</div></li>`).join('')}</ul><p><b>Kesimpulan:</b> ${esc(r.rule.nx)}</p></div></details>` : ''}
        ${cs.length ? `<details class="acc"><summary>Semua pemeriksaan <span class="chip">${cs.filter((x) => x[0]).length}/${cs.length} lolos</span></summary><div class="accb"><ul class="cl">${cs.map(([ok, t]) => `<li class="${ok ? 'ok' : 'no'}"><span>${ok ? '✓' : '✗'}</span><div>${esc(t)}</div></li>`).join('')}</ul></div></details>` : ''}
        <details class="acc"><summary>Dari mana datanya? <span class="chip">${(r.ctx && r.ctx.autoAsp ? Object.keys(r.ctx.autoAsp).length : 0)} perkiraan · ${r.miss.length} kosong</span></summary><div class="accb">
        ${r.ctx && r.ctx.autoAsp && Object.keys(r.ctx.autoAsp).length ? `<p class="mu"><b>Terisi otomatis (perkiraan/proksi, bukan data atau penilaian sebenarnya):</b></p><ul class="cl">${Object.entries(r.ctx.autoAsp).map(([k, w]) => `<li class="ok"><span>≈</span><div>${esc({ BQ: 'Business Quality', IND: 'Industry Outlook', GOV: 'Management & Governance', FF: 'Foreign Flow', BR: 'Broker Activity' }[k] || k)}: ${esc(w)}. Bisa Anda timpa lewat <button class="lnk" data-act="rekom.go" data-c="${code}" data-to="analyst">Analisis lengkap</button>.</div></li>`).join('')}</ul>` : ''}
        ${r.ctx && r.ctx.calcAsp && Object.keys(r.ctx.calcAsp).length ? `<p class="mu"><b>Dihitung otomatis dari data harga/kalender:</b></p><ul class="cl">${Object.entries(r.ctx.calcAsp).map(([k, w]) => `<li class="ok"><span>✓</span><div>${esc({ MKT: 'Rezim pasar', RS: 'Kekuatan relatif', EVT: 'Kalender event' }[k] || k)}: ${esc(w)}</div></li>`).join('')}</ul>` : ''}
        ${r.miss.length ? `<p class="mu"><b>Belum diisi:</b> ${r.miss.map((m) => esc(m)).join(', ')}. Lengkapi di <button class="lnk" data-act="rekom.go" data-c="${code}" data-to="analyst">Analisis lengkap</button> supaya penilaian lebih yakin.</p>` : ''}</div></details></section>` : ''}
      <section class="card"><div class="ch"><h3>Catatan rekomendasi</h3><button class="btn sm" data-act="rekom.edit" data-c="${code}">${rc ? 'Ubah' : 'Tambah'}</button></div>
        ${rc ? `<div class="stats"><div><b>${esc(rc.src || '—')}</b><small>dari</small></div><div><b>${dayTxt(rc.at)}</b><small>tanggal</small></div><div><b class="num">${px(rc.px0)}</b><small>harga saat itu${rc.est ? ' (perkiraan)' : ''}</small></div><div><b class="num ${tn(sp)}">${pct(sp)}</b><small>sejak itu</small></div></div>
          ${isNum(rc.tp) || isNum(rc.sl) ? `<p class="mu">Saran pemberi: ${isNum(rc.tp) ? `target ${px(rc.tp)} (${isNum(r.price) ? (r.price >= rc.tp ? '<b class="up">tercapai</b>' : `${pct((rc.tp / r.price - 1) * 100)} lagi`) : '–'})` : ''}${isNum(rc.tp) && isNum(rc.sl) ? ' · ' : ''}${isNum(rc.sl) ? `stop ${px(rc.sl)} (${isNum(r.price) ? (r.price <= rc.sl ? '<b class="down">tersentuh</b>' : `jarak ${pct((r.price / rc.sl - 1) * 100)}`) : '–'})` : ''}</p>` : ''}${rc.note ? `<p class="pre">${esc(rc.note)}</p>` : ''}` : '<p class="mu">Belum ada catatan. Tambahkan siapa yang merekomendasikan, harga saat itu, dan target/stop dari mereka.</p>'}</section>
      <section class="card"><div class="ch"><h3>Lanjut analisis</h3></div><div class="row wrap">${lk('', 'Analisis lengkap', 'analyst')}${lk('', 'Rencana beli', 'entry')}${lk('', 'Kapan jual', 'exit')}${lk('', 'Berita', 'news')}${lk('', 'Broker & asing', 'broker')}<button class="btn sm" data-act="jr.add" data-c="${code}">Catat beli</button><button class="btn sm" data-act="rekom.go" data-c="${code}" data-to="banding">Bandingkan</button><button class="btn sm" data-act="rekom.prompt" data-c="${code}">Salin prompt untuk Claude</button><button class="btn sm dng" data-act="rekom.del" data-c="${code}">Hapus dari daftar</button></div></section>
      <p class="disc">Edukasi, <b>bukan rekomendasi investasi</b>. Verdict otomatis bisa salah; periksa sendiri sebelum membeli.</p>`;
    if (r.bars) { const host = $('#rk-ch', root); if (host) U.priceChart(host, code, { bars: r.bars, k: 'd', height: 260, n: 90, ma: true, bb: false, sub: 'rsi', lines: b && b.valid ? [{ price: b.stop, color: '#D6245E' }, { price: b.zone[1], color: '#2F6FEB' }, { price: b.targets[0].px, color: '#17803D' }] : undefined }); }
  };

  /* ---------- Kelengkapan analisis + skenario (metode skill analisis-saham, dihitung dari data yang ada) ---------- */
  const GRP = [['Gambaran emiten', ['BQ', 'IND', 'GOV']], ['Fundamental', ['FUND', 'EQ', 'FH', 'VAL']], ['Teknikal & pasar', ['TECH', 'LIQ', 'RS', 'MKT']], ['Sentimen & berita', ['NEWS', 'FF', 'BR', 'EVT']], ['Profil risiko', ['RISK']]];
  const lengkap = (r) => {
    if (!r.sc) return '';
    const auto = (r.ctx && r.ctx.autoAsp) || {}, calc = (r.ctx && r.ctx.calcAsp) || {}, rows = {}; r.sc.rows.forEach((x) => { rows[x.k] = x; });
    const st = (k) => { const x = rows[k]; if (!x || x.s == null) return ['no', '✗', 'kosong']; if (auto[k]) return ['est', '≈', 'perkiraan']; if (calc[k]) return ['ok', '✓', 'dihitung otomatis']; return ['ok', '✓', 'data asli']; };
    let full = 0, tot = 0;
    const gs = GRP.map(([nm, ks]) => { const it = ks.map((k) => [k, (rows[k] || {}).name || k, st(k)]); const ok = it.filter((x) => x[2][0] === 'ok').length, es = it.filter((x) => x[2][0] === 'est').length; full += ok; tot += it.length; const tone = ok === it.length ? 'ok' : ok + es === 0 ? 'no' : 'est'; return { nm, it, ok, es, tone }; });
    const rr = r.best && r.best.valid && isNum(r.best.rr) ? r.best.rr : NaN, rp = S.set.riskPct;
    const rules = [[rp <= 2, `Risiko per transaksi ${rp}% dari modal (aturan umum 1–2%)`], [isNum(rr) ? rr >= 2 : false, isNum(rr) ? `Untung:rugi ${F.n1(rr)} : 1 (aturan umum minimal 2 : 1)` : 'Untung:rugi belum bisa dihitung (setup belum terbentuk)']];
    return `<section class="card gz"><div class="ch"><h3>Kelengkapan analisis</h3><span class="chip">${full}/${tot} data asli</span></div>
      <p class="mu">Analisis yang baik menjawab 5 hal. Ini yang sudah dan belum terjawab untuk ${esc(r.code)}:</p>
      <ul class="cl">${gs.map((g) => `<li class="${g.tone === 'ok' ? 'ok' : g.tone === 'no' ? 'no' : 'ok'}"><span>${g.tone === 'ok' ? '✓' : g.tone === 'no' ? '✗' : '≈'}</span><div><b>${esc(g.nm)}</b> — ${g.ok} data asli${g.es ? `, ${g.es} perkiraan` : ''}${g.ok + g.es < g.it.length ? `, ${g.it.length - g.ok - g.es} kosong` : ''}</div></li>`).join('')}</ul>
      <details class="acc"><summary>Rincian per aspek</summary><div class="accb"><ul class="cl">${gs.map((g) => g.it.map(([, nm, x]) => `<li class="${x[0] === 'no' ? 'no' : 'ok'}"><span>${x[1]}</span><div>${esc(nm)}: ${x[2]}</div></li>`).join('')).join('')}</ul></div></details>
      <ul class="cl">${rules.map(([ok, t]) => `<li class="${ok ? 'ok' : 'no'}"><span>${ok ? '✓' : '✗'}</span><div>${esc(t)}</div></li>`).join('')}</ul>
      ${r.miss.length ? `<p class="mu">Yang masih kosong: ${r.miss.map((m) => esc(m)).join(', ')}. Isi di <button class="lnk" data-act="rekom.go" data-c="${esc(r.code)}" data-to="analyst">Analisis lengkap</button>.</p>` : ''}</section>`;
  };
  const skenario = (r) => {
    const bars = r.bars; if (!bars || bars.length < 25 || !isNum(r.price)) return '';
    const n = bars.length, last = bars[n - 1], avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    const cl = bars.map((x) => x.c), ma = (k) => (n >= k ? avg(cl.slice(n - k)) : NaN), ma20 = ma(20), ma50 = ma(50);
    const prev = bars.slice(n - 21, n - 1), hi = Math.max(...prev.map((x) => x.h)), lo = Math.min(...prev.map((x) => x.l)), b = r.best && r.best.valid ? r.best : null;
    const tick = E.tick(r.price), step = (p, d) => E.roundTick ? E.roundTick(p, d) : Math.round(p / tick) * tick;
    const bull = [`Harga <b>menutup di atas ${px(hi)}</b> (puncak 20 hari terakhir) dengan volume di atas rata-rata → tanda tren naik berlanjut.`];
    if (b) bull.push(`Atau harga masuk <b>zona beli ${px(b.zone[0])}–${px(b.zone[1])}</b> lalu memantul. Target 1 ${px(b.targets[0].px)} (+${F.n1(b.targets[0].pct)}%)${b.targets[1] ? `, target 2 ${px(b.targets[1].px)} (+${F.n1(b.targets[1].pct)}%)` : ''}.`);
    else if (isNum(ma20)) bull.push(`Atau harga bertahan di atas rata-rata 20 hari (${px(ma20)}) dan naik lagi dari sana.`);
    const lvl = b ? b.stop : step(lo, 'down'), bear = [`Harga <b>menutup di bawah ${px(lvl)}</b>${b ? ' (batas stop loss)' : ' (dasar 20 hari terakhir)'} → rencana gagal; keluar, jangan menunggu.`];
    if (isNum(ma50)) bear.push(r.price < ma50 ? `Harga sudah di bawah rata-rata 50 hari (${px(ma50)}) → tren menengah masih lemah; sabar menunggu.` : `Menembus rata-rata 50 hari (${px(ma50)}) ke bawah akan melemahkan tren menengah.`);
    const fee = `${F.n2(S.set.feeBuy)}% beli · ${F.n2(S.set.feeSell)}% jual`;
    return `<section class="card gz"><div class="ch"><h3>Dua skenario</h3><span class="chip">pemicu, bukan tebakan</span></div>
      <div class="why2"><div class="pro"><h4>Naik (bullish) kalau…</h4><ul>${bull.map((x) => `<li>${x}</li>`).join('')}</ul></div><div class="con"><h4>Turun (bearish) kalau…</h4><ul>${bear.map((x) => `<li>${x}</li>`).join('')}</ul></div></div>
      <details class="acc"><summary>Catatan khusus BEI</summary><div class="accb"><ul class="cl">
        <li class="ok"><span>•</span><div>Harga bergerak per <b>fraksi ${px(tick)}</b> di kisaran harga sekarang; zona dan stop di atas sudah dibulatkan ke fraksi ini.</div></li>
        <li class="ok"><span>•</span><div>1 lot = 100 lembar. Beli minimal 1 lot ≈ ${U.fmt.rp(r.price * 100)}.</div></li>
        <li class="ok"><span>•</span><div>Biaya transaksi di pengaturanmu: ${fee}. Hitung ini sebelum menilai untung.</div></li>
        <li class="ok"><span>•</span><div>Ada batas naik-turun harian (<b>ARA/ARB</b>) yang besarnya bergantung harga dan aturan BEI terbaru; cek di sekuritasmu. Saham yang menyentuh ARB sulit dijual, jadi stop loss tidak selalu bisa dieksekusi di harga yang kamu mau.</div></li>
      </ul></div></details></section>`;
  };
  const lotLine = (b) => {
    const cap = U.num(U.ui.rkCap == null ? S.set.capital : U.ui.rkCap), sz = E.sizePosition({ capital: cap, riskPct: S.set.riskPct, entry: b.entry, stop: b.stop, feeBuy: S.set.feeBuy, feeSell: S.set.feeSell });
    return sz.lots ? `<p>Dengan modal ${U.fmt.rp(cap)} dan batas rugi ${S.set.riskPct}%, beli ± <b>${F.n0(sz.lots)} lot</b> (nilai ${U.fmt.rp(sz.cost)}, rugi maksimal ± ${U.fmt.rp(sz.riskRp)} bila kena stop).</p>` : `<p class="mu">${esc(sz.note || 'Modal terlalu kecil untuk 1 lot dengan batas risiko ini.')}</p>`;
  };
  const hdr = (t) => `<div class="mh" style="--c:${COLOR}"><button class="back" data-act="nav" data-to="home" aria-label="Kembali">‹</button><h2>${esc(t)}</h2></div>`;
  U.MOD('rekom', { name: 'REKOMENDASI', color: COLOR, render(root) { const sub = U.sub(); if (sub) detail(root, decodeURIComponent(sub)); else U.rekomHome(root); } });

  U.act('rekom.go', (el) => { S.active = el.dataset.c; U.save(); U.go(el.dataset.to); window.scrollTo(0, 0); });
  U.act('rekom.del', async (el) => { const c = el.dataset.c; if (!(await U.confirm(`Hapus ${c} dari daftar rekomendasi? Catatan rekomendasinya ikut terhapus.`, 'Hapus'))) return; S.watch = S.watch.filter((x) => x !== c); if (!S.watch.length) S.watch = ['BBCA']; delete REC()[c]; if (S.active === c) S.active = S.watch[0]; U.save(); U.go('home'); });
  U.act('rekom.edit', (el) => {
    const c = el.dataset.c, rc = REC()[c] || {}, v = (x) => (isNum(x) ? x : '');
    const body = `<label class="fl">Dari siapa<input id="re-src" class="in" maxlength="40" value="${esc(rc.src || '')}"></label><label class="fl">Harga saat direkomendasikan<input id="re-px" class="in" inputmode="decimal" value="${v(rc.px0)}"></label><label class="fl">Target dari pemberi (opsional)<input id="re-tp" class="in" inputmode="decimal" value="${v(rc.tp)}"></label><label class="fl">Stop dari pemberi (opsional)<input id="re-sl" class="in" inputmode="decimal" value="${v(rc.sl)}"></label><label class="fl">Catatan<textarea id="re-nt" class="in" rows="3" maxlength="500">${esc(rc.note || '')}</textarea></label>`;
    U.modal({ title: `Catatan ${c}`, body, actions: [{ label: 'Batal' }, { label: 'Simpan', primary: true, onClick: (ctl) => {
      const g = (id) => ctl.body.querySelector(id), n = (id) => { const x = U.num(g(id).value); return isNum(x) && x > 0 ? x : NaN; };
      const o = REC()[c] || (REC()[c] = { at: U.wib() }); o.src = String(g('#re-src').value).trim().slice(0, 40); o.px0 = n('#re-px'); o.est = 0; o.tp = n('#re-tp'); o.sl = n('#re-sl'); o.note = String(g('#re-nt').value).slice(0, 500); U.save(); U.rerender();
    } }] });
  });
  U.act('rekom.prompt', (el) => {
    const c = el.dataset.c, r = evalCode(c), rc = REC()[c], b = r.best;
    const L = [`Tolong analisis saham ${c} (BEI) untuk keputusan swing trading beberapa hari–minggu. Jawab dalam Bahasa Indonesia sederhana.`, `Harga terakhir: ${px(r.price)} (${pct(r.chg)} hari ini). Data: ${r.srcL}, tertunda ±10–15 menit.`];
    if (r.sc) L.push(`Skor Meja: ${F.n0(r.sc.total)}/100 (kelengkapan data ${Math.round(r.sc.coverage)}%). Mendukung: ${r.why.join(', ') || '-'}. Melemahkan: ${r.risks.join(', ') || '-'}. Belum terisi: ${r.miss.join(', ') || '-'}.`);
    if (b && b.valid) L.push(`Rencana teknikal: zona beli ${px(b.zone[0])}–${px(b.zone[1])}, stop ${px(b.stop)}, target ${b.targets.map((t) => px(t.px)).join(' / ')}, untung:rugi ±${F.n1(b.rr)}:1.`);
    if (rc) L.push(`Rekomendasi dari: ${rc.src || '-'} pada ${dayTxt(rc.at)}, harga saat itu ${px(rc.px0)}${isNum(rc.tp) ? `, target ${px(rc.tp)}` : ''}${isNum(rc.sl) ? `, stop ${px(rc.sl)}` : ''}.`);
    L.push('Tugas: (1) nilai apakah rekomendasi itu masuk akal, (2) risiko utama, (3) kondisi yang membatalkan skenario, (4) apa yang perlu saya cek lagi. Jangan memberi kepastian; sebutkan batas datanya.');
    U.copy(L.join('\n'), 'Prompt tersalin — tempel di Claude');
  });

  /* ---------- menu bawah tetap (semua halaman) ---------- */
  const BN = [['home', 'Beranda', 'scanner'], ['analyst', 'Analisis', 'analyst'], ['entry', 'Rencana', 'entry'], ['pasar', 'Pasar', 'pasar'], ['news', 'Berita', 'news']];
  const bnav = () => {
    let el = document.getElementById('bnav'); if (!el) { el = document.createElement('nav'); el.id = 'bnav'; el.setAttribute('aria-label', 'Menu utama'); document.body.appendChild(el); document.body.classList.add('hasbn'); }
    const rt = U.route().split('/')[0] || 'home', cur = rt === 'rekom' ? 'home' : rt;
    el.innerHTML = BN.map(([k, l, ic]) => `<button class="${k === cur ? 'on' : ''}" data-act="nav" data-to="${k}" aria-label="${l}"${k === cur ? ' aria-current="page"' : ''}>${U.ico(ic)}<span>${l}</span></button>`).join('');
  };
  const rr = U.rerender; U.rerender = function () { const r = rr.apply(this, arguments); try { bnav(); } catch (e) { /* abaikan */ } return r; };
  window.addEventListener('hashchange', () => { try { bnav(); } catch (e) { /* abaikan */ } });
  try { bnav(); } catch (e) { /* abaikan */ }
})(UI);

/* ===== rekap.js ===== */