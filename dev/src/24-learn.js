/* MEJA TRADING — RAPOR ANALISIS & BELAJAR SENDIRI.
   1) Mencatat tiap status analisis (harga, skor, aspek, rencana) → 2) menilai hasil nyata setelah 5/10/20 hari bursa
   → 3) post-mortem tiap kekalahan → 4) uji ulang mesin teknikal ke riwayat harga (belajar langsung dari ±2 tahun data)
   → 5) bobot aspek digeser SECARA TERBATAS bila ada bukti statistik yang konsisten. Semua di perangkat ini. Edukasi, bukan rekomendasi. */
(function (U) {
  const { E, S, esc } = U, F = U.fmt, isNum = E.isNum, L = U.live, CODE_OK = /^[A-Z0-9]{2,6}$/, RC = '#8A4FD6';
  const pc = (x, d = 1) => (isNum(x) ? (x > 0 ? '+' : '') + x.toFixed(d) + '%' : '–'), tn = (x) => (!isNum(x) || Math.abs(x) < 0.05 ? '' : x > 0 ? 'up' : 'down');
  const NAME = Object.fromEntries(E.ASPECTS), KEYS = E.ASPECTS.map((a) => a[0]);
  const LG = () => { const g = S.lg; if (g && typeof g === 'object' && Array.isArray(g.log)) return g; return (S.lg = { log: [], lw: {}, thr: 60, adj: [], bt: null, off: false }); };
  const A = (U.learn = { PTS: null, btState: null });
  const apply = () => { const g = LG(); E.LEARN = { mult: g.lw || {}, on: !g.off }; };
  A.thr = () => { const g = LG(); return !g.off && isNum(g.thr) ? g.thr : 60; };
  A.apply = apply; apply();

  /* ---------- 1) mencatat ---------- */
  const r1 = (x) => Math.round(x * 10) / 10;
  A.record = (rows) => {
    const g = LG(); let ch = 0;
    for (const r of rows || []) {
      try {
        if (!r || !r.v || !r.sc || !r.bars || !r.scores || !isNum(r.sc.total) || U.srcOf(r.code) === 'demo') continue;
        const call = E.callOf(r.v.k); if (!call) continue;
        const last = r.bars[r.bars.length - 1], id = r.code + '-' + E.ymd(last.t), b = r.best && r.best.valid ? r.best : null;
        const s = {}; for (const k in r.scores) if (isNum(r.scores[k])) s[k] = r1(r.scores[k]);
        const e = { id, code: r.code, t: last.t, px: last.c, vk: r.v.k, vt: r.v.t, call, tot: r1(r.sc.total), cov: Math.round(r.sc.coverage || 0), s, sec: r.sector || '', st: b ? b.status : '', mk: r.ctx && r.ctx.mkt ? r.ctx.mkt.state : '', auto: r.ctx && r.ctx.autoAsp ? Object.keys(r.ctx.autoAsp) : [], thr: A.thr() };
        if (b) e.pl = { lo: b.zone ? b.zone[0] : NaN, hi: b.zone ? b.zone[1] : NaN, stop: b.stop, tp: b.targets && b.targets[0] ? b.targets[0].px : NaN, rr: b.rr };
        const i = g.log.findIndex((x) => x.id === id);
        if (i >= 0) { if (!g.log[i].o) { g.log[i] = e; ch++; } } else { g.log.push(e); ch++; }
      } catch (er) { /* abaikan satu saham */ }
    }
    if (g.log.length > 900) { g.log.sort((a, b) => a.t - b.t); g.log.splice(0, g.log.length - 900); }
    if (ch) U.save();
    return ch;
  };

  /* ---------- 2) menilai hasil + post-mortem ---------- */
  const pm = (e, o) => {
    const out = [], r10 = o.r[10], bm = o.b[10];
    if (e.call === 'bull') {
      if (o.stopDay != null && o.stopDay <= 10) out.push(`Stop ${F.px(o.stop)} tersentuh pada hari bursa ke-${o.stopDay}.`); else out.push(`Harga turun ${pc(r10)} dalam 10 hari bursa tanpa menyentuh stop.`);
    } else out.push(`Dinilai HINDARI tetapi saham naik ${pc(r10)} dalam 10 hari bursa.`);
    if (isNum(bm)) { if (e.call === 'bull' && bm <= -2) out.push(`IHSG ikut turun ${pc(bm)} pada periode itu — sebagian besar kerugian dari pasar, bukan hanya saham.`); else if (e.call === 'bull' && bm >= 0) out.push(`IHSG ${pc(bm)} (naik/datar) tetapi saham turun — masalahnya spesifik saham ini.`); }
    if (e.call === 'bull') {
      const hi = Object.entries(e.s).filter(([, v]) => v >= 65).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${NAME[k] || k} ${Math.round(v)}`), lo = Object.entries(e.s).filter(([, v]) => v < 45).map(([k, v]) => `${NAME[k] || k} ${Math.round(v)}`);
      if (hi.length) out.push(`Yang mendorong status bagus (ternyata tidak cukup): ${hi.join(', ')}.`);
      if (lo.length) out.push(`Peringatan yang sudah ada tetapi kalah oleh skor total: ${lo.join(', ')}.`);
    }
    if (e.cov < 60) out.push(`Data saat itu baru ${e.cov}% lengkap — keyakinan memang rendah.`);
    if (e.auto && e.auto.length >= 3) out.push(`${e.auto.length} aspek hanya proksi/perkiraan otomatis (${e.auto.join(', ')}).`);
    if (e.mk === 'turun') out.push('Rezim pasar saat itu sudah “turun” — sinyal beli di pasar turun lebih sering gagal.');
    if (isNum(o.mae) && o.mae < -8) out.push(`Penurunan terdalam ${pc(o.mae)} dalam 20 hari — pertimbangkan stop lebih ketat.`);
    return out;
  };
  const evalOne = (e, ih) => {
    const bars = U.bars(e.code); if (!bars || U.srcOf(e.code) === 'demo') return false;
    const i0 = E.idxAt(bars, e.t); if (i0 < 0 || Math.abs(bars[i0].t - e.t) > 2 * 864e5) return false;
    if (bars.length - 1 - i0 < 5 || (e.o && e.o.n >= 20)) return false;
    const o = E.outcome(bars, i0, { stop: e.pl ? e.pl.stop : NaN, tp: e.pl ? e.pl.tp : NaN, ih });
    e.o = { n: o.n, r5: o.r[5], r10: o.r[10], r20: o.r[20], b10: o.b[10], a10: o.a10, mfe: o.mfe, mae: o.mae, sd: o.stopDay, td: o.tpDay };
    if (isNum(o.r[10])) { e.lab = E.judge(e.call, o); if (e.lab === 'loss' && !e.pm) e.pm = pm(e, o); }
    return true;
  };
  A.evaluate = () => { const g = LG(), ih = U.bars('IHSG'); let n = 0; for (const e of g.log) { if (e.o && e.o.n >= 20) continue; try { if (evalOne(e, ih)) n++; } catch (er) { /* abaikan */ } } if (n) { A.calibrate(); U.save(); } return n; };

  /* ---------- 4) uji ulang historis (berjalan bertahap di latar) ---------- */
  A.backtest = (force) => {
    const g = LG(), today = E.ymd(U.wib());
    if (A.btState && A.btState.running) return;
    if (!force && g.bt && g.bt.day === today) return;
    const ih = U.bars('IHSG'), real = U.srcOf('IHSG') && U.srcOf('IHSG') !== 'demo', jobs = [];
    for (const c of S.watch) { if (!CODE_OK.test(c) || U.srcOf(c) === 'demo') continue; const b = U.bars(c); if (!b || b.length < 160) continue; const idx = []; for (let i = b.length - 11; i >= 100 && idx.length < 56; i -= 7) idx.push(i); idx.forEach((i) => jobs.push([c, b, i])); }
    if (!jobs.length) { A.btState = { running: false, done: 0, total: 0, none: true }; return; }
    const st = A.btState = { running: true, done: 0, total: jobs.length }, pts = [], rf = isNum(S.set.rf) ? S.set.rf : 6, codes = new Set();
    const step = () => {
      const t0 = Date.now();
      while (st.done < jobs.length && Date.now() - t0 < 14) { const [c, b, i] = jobs[st.done++]; try { const p = E.btPoint(b, real ? ih : null, i, { rf, minRR: S.set.minRR, thr: A.thr() }); if (p) { p.c = c; pts.push(p); codes.add(c); } } catch (er) { /* lewati */ } }
      if (st.done < jobs.length) { setTimeout(step, 0); return; }
      st.running = false; A.PTS = pts; pts.sort((a, b) => a.t - b.t);
      const ic = E.icStats(pts, KEYS), hs = E.hitStats(pts);
      g.bt = { day: today, at: Date.now(), n: pts.length, codes: codes.size, from: pts.length ? pts[0].t : null, to: pts.length ? pts[pts.length - 1].t : null, ic, hs, ihs: !!real };
      A.calibrate(); U.save(); if (U.route().split('/')[0] === 'belajar') U.rerender();
    };
    setTimeout(step, 50);
  };

  /* ---------- 5) kalibrasi bobot & ambang ---------- */
  A.calibrate = () => {
    const g = LG(), fwd = g.log.filter((e) => e.o && isNum(e.o.a10) && e.s).map((e) => ({ t: e.t, s: e.s, a10: e.o.a10, r10: e.o.r10, tot: e.tot, call: e.call, lab: e.lab }));
    const pool = (A.PTS || []).concat(fwd), ic = E.icStats(pool, KEYS), old = g.lw || {}, nw = E.learnMult(ic), adj = Array.isArray(g.adj) ? g.adj : (g.adj = []);
    for (const k of KEYS) { const a = old[k] || 1, b = nw[k] || 1; if (Math.abs(a - b) >= 0.05) adj.push({ t: Date.now(), k, from: +a.toFixed(2), to: +b.toFixed(2), why: `korelasi skor→hasil ${ic[k].ic >= 0 ? '+' : ''}${(ic[k].ic || 0).toFixed(2)} dari ${ic[k].n} sampel, konsisten di dua paruh waktu` }); }
    g.lw = nw; g.ic = ic;
    const th = E.bestThreshold(fwd.filter((p) => p.call !== 'neu' || true), A.thr());
    if (isNum(th.thr) && th.thr !== g.thr && fwd.length >= 40) { adj.push({ t: Date.now(), k: 'AMBANG', from: g.thr, to: th.thr, why: `skor ≥ ${th.thr} menang ${(th.rate * 100).toFixed(0)}% (n=${th.n}) vs rata-rata ${(th.base * 100).toFixed(0)}%` }); g.thr = th.thr; }
    if (adj.length > 40) adj.splice(0, adj.length - 40);
    g.th = th; apply();
  };
  A.reset = () => { const g = LG(); g.lw = {}; g.thr = 60; g.adj.push({ t: Date.now(), k: 'RESET', from: '', to: '', why: 'dikembalikan ke bobot bawaan oleh Anda' }); apply(); U.save(); };

  /* ---------- ringkasan untuk UI ---------- */
  A.stats = () => {
    const g = LG(), done = g.log.filter((e) => e.lab), pts = done.map((e) => ({ call: e.call, lab: e.lab, r10: e.o.r10 })), hs = E.hitStats(pts);
    const all = g.log.filter((e) => e.o && isNum(e.o.r10)), losses = g.log.filter((e) => e.lab === 'loss' && e.pm).sort((a, b) => b.t - a.t);
    const wl = {}; for (const k of KEYS) { const w = g.log.filter((e) => e.call === 'bull' && e.lab === 'win' && isNum(e.s[k])), l = g.log.filter((e) => e.call === 'bull' && e.lab === 'loss' && isNum(e.s[k])); if (w.length >= 5 && l.length >= 5) wl[k] = { w: w.reduce((x, e) => x + e.s[k], 0) / w.length, l: l.reduce((x, e) => x + e.s[k], 0) / l.length, nw: w.length, nl: l.length }; }
    return { g, hs, pending: g.log.length - all.length, nAll: all.length, losses, wl };
  };

  /* ---------- halaman ---------- */
  const hdr = (extra) => `<div class="mh" style="--c:${RC}"><button class="back" data-act="nav" data-to="home" aria-label="Kembali">‹</button><h2>RAPOR ANALISIS</h2>${extra || ''}</div>`;
  const hitLine = (h, nm, call) => h.n ? `<li class="${h.rate >= 50 ? 'ok' : 'no'}"><span>${h.rate >= 50 ? '✓' : '✗'}</span><div><b>${nm}</b>: dari ${h.n} sinyal yang sudah dinilai, ${h.win} menang, ${h.loss} kalah, ${h.flat} datar → <b>${h.rate.toFixed(0)}% menang</b>, rata-rata ${pc(h.avg)} dalam 10 hari bursa.</div></li>` : `<li><span>·</span><div><b>${nm}</b>: belum ada sinyal yang sudah dinilai.</div></li>`;
  const render = (root) => {
    const R = A.stats(), g = R.g, bt = g.bt, run = A.btState && A.btState.running, fw = R.hs;
    const base = fw.base.n ? `Pembanding: dari semua catatan yang sudah dinilai, saham naik ${fw.base.up.toFixed(0)}% dari waktu, rata-rata ${pc(fw.base.avg)}.` : '';
    const btHs = bt && bt.hs;
    const ic = g.ic || {}, rows = KEYS.map((k) => { const x = ic[k], m = (g.lw || {})[k]; const stt = !x || x.n < 60 ? `sampel kurang (${x ? x.n : 0}/60)` : m ? (m > 1 ? 'dinaikkan' : 'diturunkan') : !x.sig ? 'tidak signifikan' : 'tidak konsisten'; return `<tr><td>${esc(NAME[k])}<br><small class="mu">${stt}</small></td><td class="num">${x && isNum(x.ic) ? (x.ic >= 0 ? '+' : '') + x.ic.toFixed(2) : '–'}</td><td class="num">${x ? x.n : 0}</td><td class="num ${m ? (m > 1 ? 'up' : 'down') : ''}">${m ? '×' + m.toFixed(2) : '×1,00'}</td></tr>`; }).join('');
    const recent = g.log.slice().sort((a, b) => b.t - a.t).slice(0, 14);
    root.innerHTML = `${hdr(`<button class="btn sm pri" data-act="lg.run"${run ? ' disabled' : ''}>${run ? `Menguji ${Math.round(A.btState.done / A.btState.total * 100)}%…` : 'Nilai & uji ulang'}</button>`)}
      ${(() => { const n = fw.bull.n + fw.bear.n, w = fw.bull.win + fw.bear.win, rate = n ? w / n * 100 : NaN, tone = !isNum(rate) || n < 10 ? 'warn' : rate >= 55 ? 'up' : rate >= 40 ? 'warn' : 'down', act = Object.keys(g.lw || {}).length;
        return `<section class="rhero ${tone}"><span class="ring lg ${tone}" style="--p:${isNum(rate) ? Math.round(rate) : 0}"><b>${isNum(rate) ? Math.round(rate) + '%' : '–'}</b><small>akurat</small></span><div class="gz"><h3>${n < 10 ? 'Masih terlalu awal untuk menilai' : rate >= 55 ? 'Analisisnya cukup bisa diandalkan' : rate >= 40 ? 'Akurasinya biasa saja' : 'Akurasinya masih kurang'}</h3><p>${n < 10 ? `Baru ${n} saran yang sudah terbukti hasilnya. Sistem masih mengumpulkan bukti — jangan percaya angka ini dulu.` : `Dari ${n} saran yang sudah dinilai, ${w} berhasil (${Math.round(rate)}%). ${rate < 40 ? 'Sistem akan menurunkan bobot aspek yang menyesatkan.' : 'Terus dipantau seiring data bertambah.'}`}</p></div></section>
        <div class="steps3"><div class="${g.log.length ? 'on' : ''}"><em>1 · Mencatat</em><b>${g.log.length}</b>status tersimpan</div><div class="${R.nAll ? 'on' : ''}"><em>2 · Menilai</em><b>${R.nAll}</b>sudah dibandingkan hasil</div><div class="${act ? 'on' : ''}"><em>3 · Belajar</em><b>${act}</b>bobot disesuaikan</div></div>`; })()}
      <p class="mu gz">Setiap status analisis dicatat, lalu dibandingkan dengan harga yang <b>benar-benar terjadi</b>. Yang salah dibedah, dan bobot aspek digeser <b>hanya bila buktinya kuat</b>. Semua tersimpan di perangkat ini.</p>
      <section class="card"><div class="ch"><h3>Akurasi analisis</h3><span class="chip">${R.nAll} dinilai · ${R.pending} menunggu</span></div>
        <ul class="cl">${hitLine(fw.bull, 'LAYAK DICICIL / TEKNIKAL BAGUS')}${hitLine(fw.bear, 'HINDARI')}</ul><p class="mu">${base} “Menang” = menyentuh target atau naik ≥ 2% dalam 10 hari bursa tanpa kena stop; “kalah” = kena stop atau turun &gt; 3%. ${R.nAll < 20 ? '<b>Contoh masih sedikit — angka belum bisa dipercaya.</b>' : ''}</p></section>
      <section class="card"><div class="ch"><h3>Uji ulang riwayat harga</h3>${bt ? `<span class="chip">${bt.n} titik · ${bt.codes} saham</span>` : ''}</div>
        ${bt ? `<ul class="cl">${hitLine(btHs.bull, 'Sinyal beli teknikal (di zona + skor ≥ ' + A.thr() + ')')}${hitLine(btHs.bear, 'Sinyal hindari')}</ul><p class="mu">Mesin diputar ulang di tiap ±7 hari bursa pada riwayat harga ${E.fmtDate(bt.from)} – ${E.fmtDate(bt.to)} (${bt.ihs ? 'dengan' : 'tanpa'} data IHSG), memakai <b>hanya data yang saat itu sudah ada</b>. Pembanding: saham naik ${btHs.base.up.toFixed(0)}% dari waktu. Yang bisa diuji ulang hanya aspek berbasis harga (Technical, Risk, Likuiditas, Rezim Pasar, Kekuatan Relatif, proksi asing/broker); fundamental tidak bisa karena data lampau tidak tersedia.</p>` : `<p class="mu">${A.btState && A.btState.none ? 'Belum ada saham pantauan dengan riwayat harga asli ≥ 160 hari. Muat data live dulu.' : 'Belum dijalankan. Tekan “Nilai & uji ulang”.'}</p>`}</section>
      <section class="card"><div class="ch"><h3>Apa yang sudah dipelajari</h3><label class="sw"><input type="checkbox" data-chg="lg.off" ${g.off ? '' : 'checked'}><span>Terapkan</span></label></div>
        <p class="mu">Bobot digeser bila: ≥ 60 sampel, hubungan skor→hasil signifikan, <b>arah sama di paruh awal dan akhir data</b>, dan hanya antara ×0,5 sampai ×1,5. Selain itu bobot bawaan tetap. Ambang “layak dicicil” saat ini <b>skor ≥ ${A.thr()}</b>.</p>
        <details class="acc"><summary>Detail per aspek <span class="chip">${Object.keys(g.lw || {}).length} aktif</span></summary><div class="accb"><div class="tw"><table class="tb"><thead><tr><th>Aspek</th><th class="num">Korelasi</th><th class="num">Sampel</th><th class="num">Bobot</th></tr></thead><tbody>${rows}</tbody></table></div></div></details>
        ${g.adj && g.adj.length ? `<p class="mu"><b>Perubahan terakhir:</b></p><ul class="cl">${g.adj.slice(-6).reverse().map((a) => `<li class="ok"><span>↻</span><div>${E.fmtDate(a.t)} · <b>${esc(NAME[a.k] || a.k)}</b>${a.from !== '' ? ` ×${a.from} → ×${a.to}` : ''}: ${esc(a.why)}</div></li>`).join('')}</ul>` : '<p class="mu">Belum ada perubahan bobot — belum ada bukti yang cukup kuat. Itu normal di awal.</p>'}
        <div class="row wrap"><button class="btn sm" data-act="lg.reset">Kembalikan ke bobot bawaan</button></div></section>
      ${R.losses.length ? `<section class="card"><div class="ch"><h3>Bedah kekalahan</h3><span class="chip">${R.losses.length}</span></div>${R.losses.slice(0, 5).map((e) => `<div class="tl"><b>${esc(e.code)}</b> · ${E.fmtDate(e.t)} · ${esc(e.vt)} (skor ${Math.round(e.tot)}) → <b class="down">${pc(e.o.r10)}</b> <button class="btn sm" data-act="rekom.open" data-c="${esc(e.code)}">Buka</button><ul class="cl">${e.pm.map((x) => `<li class="no"><span>–</span>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</section>` : ''}
      ${Object.keys(R.wl).length ? `<section class="card"><div class="ch"><h3>Pelajaran: skor rata-rata saat menang vs kalah</h3></div><div class="tw"><table class="tb"><thead><tr><th>Aspek</th><th class="num">Menang</th><th class="num">Kalah</th></tr></thead><tbody>${Object.entries(R.wl).map(([k, x]) => `<tr><td>${esc(NAME[k])}</td><td class="num">${x.w.toFixed(0)}</td><td class="num ${x.l >= x.w ? 'down' : ''}">${x.l.toFixed(0)}</td></tr>`).join('')}</tbody></table></div><p class="mu">Aspek yang skornya tinggi di sinyal yang <b>kalah</b> (merah) menyesatkan; bobotnya akan turun bila polanya bertahan.</p></section>` : ''}
      <section class="card"><div class="ch"><h3>Catatan terakhir</h3></div>${recent.length ? `<div class="tw"><table class="tb tap"><thead><tr><th>Saham</th><th>Tanggal</th><th>Status</th><th class="num">Skor</th><th class="num">10 hari</th></tr></thead><tbody>${recent.map((e) => `<tr data-act="rekom.open" data-c="${esc(e.code)}"><td>${esc(e.code)}</td><td>${E.fmtDate(e.t)}</td><td>${esc(e.vt)}</td><td class="num">${Math.round(e.tot)}</td><td class="num ${e.o ? tn(e.o.r10) : ''}">${e.o && isNum(e.o.r10) ? pc(e.o.r10) : 'menunggu'}${e.lab === 'win' ? ' ✓' : e.lab === 'loss' ? ' ✗' : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mu">Belum ada catatan. Buka menu Meja/Rekomendasi — status tiap saham pantauan dicatat otomatis sekali per hari bursa.</p>'}</section>
      <section class="card"><h3>Batasan (jujur)</h3><ul class="cl"><li><span>!</span>Uji ulang memakai saham pantauan Anda — saham yang Anda pilih karena tampak bagus, jadi hasilnya cenderung terlalu optimis (bias seleksi).</li><li><span>!</span>Bobot dipelajari dari data yang sama yang dinilai (uji luar-sampel hanya sederhana: dua paruh waktu). Pasar berubah; pola lama bisa berhenti berlaku.</li><li><span>!</span>Fundamental, tata kelola, berita baru bisa dipelajari hanya dari catatan ke depan, butuh ≥ 60 sinyal dinilai (beberapa pekan).</li><li><span>!</span>Hasil dinilai dari harga penutupan Yahoo (tertunda, tidak resmi), tanpa biaya dan selip nyata.</li></ul></section>
      <p class="disc">Alat bantu riset &amp; edukasi — <b>bukan rekomendasi investasi</b>. Performa lampau tidak menjamin hasil.</p>`;
  };
  U.MOD('belajar', { name: 'RAPOR', color: RC, render });
  U.act('lg.run', () => { A.evaluate(); A.backtest(true); U.rerender(); const t = setInterval(() => { if (U.route().split('/')[0] !== 'belajar' || !(A.btState && A.btState.running)) { clearInterval(t); return; } U.rerender(); }, 1500); });
  U.act('lg.reset', async () => { if (await U.confirm('Kembalikan bobot dan ambang ke bawaan? Catatan hasil tetap tersimpan.', 'Kembalikan')) { A.reset(); U.rerender(); } });
  U.act('lg.off', (el) => { LG().off = !el.checked; apply(); U.save(); U.rerender(); });

  /* ---------- otomatis: catat + nilai + uji ulang sekali per hari ---------- */
  const auto = { at: 0 };
  const daily = () => {
    try {
      if (document.hidden || !U.rekomEval || Date.now() - auto.at < 1800e3) return;
      const rt = U.route().split('/')[0]; if (!['home', 'rekom', 'belajar', 'ringkas'].includes(rt)) return;
      auto.at = Date.now(); A.record(S.watch.filter((c) => CODE_OK.test(c)).map((c) => U.rekomEval(c))); A.evaluate();
      setTimeout(() => A.backtest(false), 4000);
    } catch (e) { /* abaikan */ }
  };
  if (L) { const prev = L.instrTick; L.instrTick = () => { if (prev) prev(); daily(); }; }
  setTimeout(daily, 8000);
})(UI);

/* ===== auth.js ===== */