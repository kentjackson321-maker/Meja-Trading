/* MEJA TRADING — PASAR: IHSG, indeks dunia, kurs, komoditas, kripto, yield AS + peta sektor BEI. */
(function (U) {
  const X = U.instr; if (!X) return;
  const { E, S, $, esc } = U, L = U.live, st = L.st, isNum = E.isNum, WIB = 7 * 3600e3, COLOR = '#0E8F9E';
  const hmw = (sec) => { const t = sec * 1000 + WIB; return `${E.hm(t)} WIB`; };
  const dmw = (sec) => { const t = sec * 1000 + WIB; return `${E.fmtDate ? E.fmtDate(t) : E.ymd(t)} ${E.hm(t)} WIB`; };
  const tone = (v) => (!isNum(v) || v === 0 ? 'flat' : v > 0 ? 'up' : 'down');
  const ico = U.ICO && U.ICO.pasar ? U.ICO.pasar : '';
  const head = (extra, back) => `<div class="mh" style="--c:${COLOR}"><button class="back" data-act="nav" data-to="${back || 'home'}" aria-label="Kembali">‹</button><span class="mi">${ico}</span><h2>PASAR</h2>${extra || ''}</div>`;
  const quote = (inst) => X.Q[inst.id] && isNum(X.Q[inst.id].px) ? X.Q[inst.id] : null;
  const chg = (inst, q) => (q ? E.instrChg(inst, q.px, q.pc) : { abs: NaN, pct: NaN, txt: '–' });
  const statusLine = () => {
    if (X.legacy()) return `<p class="mu warn">Perantara data Anda masih versi lama (v${st.ver}); PASAR butuh v4+. Pasang ulang <code>api/index.js</code> dari paket terbaru.</p>`;
    if (!L.supported) return '<p class="mu">PASAR butuh perantara data (folder <code>api/</code>) — hanya jalan di alamat Vercel Anda.</p>';
    if (!L.on()) return '<p class="mu warn">Data otomatis dimatikan (Pengaturan). Menampilkan data tersimpan di perangkat.</p>';
    const t = X.okAt ? `diperbarui ${E.hm(X.okAt + WIB)} WIB` : 'belum ada pembaruan';
    return `<p class="mu">${X.busy ? 'Mengambil harga…' : t}${X.err && !X.busy ? ` · <span class="warn">gagal: ${esc(X.failText({ code: X.err }))}</span>` : ''} · tertunda ±10–15 menit, Yahoo Finance (tidak resmi). Jam dalam WIB.</p>`;
  };

  /* ---------- kartu ringkas ---------- */
  const card = (inst) => {
    const q = quote(inst), c = chg(inst, q), tn = tone(c.abs);
    return `<button class="pcard" data-act="pasar.open" data-id="${esc(inst.id)}"><span class="pl"><b>${esc(inst.label)}</b><small>${esc(inst.name)}</small></span>
      <span class="pv num">${q ? E.instrFmt(inst, q.px) : '–'}</span><span class="pc ${tn}">${esc(c.txt)}</span><span class="ps">${q && q.spark ? U.spark(q.spark, { w: 90, h: 24 }) : ''}</span></button>`;
  };

  /* ---------- peta sektor ---------- */
  const sectorCard = () => {
    const rows = X.sectorRows();
    if (!rows.length) return `<section class="card"><div class="ch"><h3>Peta sektor BEI</h3></div>${U.empty('Belum ada saham dengan data <b>asli</b> (otomatis/CSV). Data simulasi sengaja tidak dipakai di sini. Nyalakan data otomatis di Meja.')}</section>`;
    const heat = E.heat(rows), br = E.breadth(rows), movers = rows.slice().sort((a, b) => b.d1 - a.d1), up = movers.slice(0, 5), dn = movers.slice(-5).reverse();
    const f1 = (v) => E.instrPct(v, 2), a = (v) => Math.min(1, Math.abs(v) / 2).toFixed(2);
    return `<section class="card"><div class="ch"><h3>Peta sektor BEI</h3><span class="chip">${rows.length} saham</span></div>
      <p class="mu">Naik <b class="up">${br.up}</b> · turun <b class="down">${br.dn}</b> · datar ${br.fl}${isNum(br.p50) ? ` · ${br.p50.toFixed(0)}% di atas MA50` : ''}. Perubahan harian rata-rata per sektor (dari seri harga asli yang sudah dimuat).</p>
      <div class="heat">${heat.map((h) => `<div class="hm ${tone(h.d1)}" style="--a:${a(h.d1)}" title="${esc(h.codes.join(', '))}"><b>${esc(h.sector)}</b><span class="num">${isNum(h.d1) ? f1(h.d1) : '–'}</span><small>${h.n} saham${isNum(h.p50) ? ` · ${h.p50.toFixed(0)}%>MA50` : ''}</small></div>`).join('')}</div>
      <div class="grid2 mv"><div><h4>Penguat</h4>${up.map((r) => `<div class="mvr"><b>${esc(r.code)}</b><span class="num up">${f1(r.d1)}</span></div>`).join('')}</div><div><h4>Pelemah</h4>${dn.map((r) => `<div class="mvr"><b>${esc(r.code)}</b><span class="num down">${f1(r.d1)}</span></div>`).join('')}</div></div></section>`;
  };

  /* ---------- daftar ---------- */
  const GRPS = () => E.INSTR_GROUPS.concat(customs().length ? [{ id: 'cus', name: 'Simbol saya' }] : []);
  const customs = () => (Array.isArray(S.pref.custom) ? S.pref.custom : []);
  const list = (root) => {
    const sel = U.ui.psGrp || 'all', groups = GRPS(), all = X.all(), show = sel === 'all' ? groups : groups.filter((g) => g.id === sel);
    const seg = `<div class="seg" role="tablist">${[{ id: 'all', name: 'Semua' }].concat(groups).map((g) => `<button class="${g.id === sel ? 'on' : ''}" data-act="pasar.grp" data-g="${g.id}">${esc(g.name)}</button>`).join('')}</div>`;
    const secs = show.map((g) => { const items = all.filter((x) => x.grp === g.id); return items.length ? `<h4 class="ph">${esc(g.name)}</h4><div class="pgrid">${items.map(card).join('')}</div>` : ''; }).join('');
    root.innerHTML = `${head(`<button class="btn sm" data-act="pasar.refresh">Segarkan</button>`)}
      <section class="card">${statusLine()}${seg}${secs}<div class="row"><button class="btn sm" data-act="pasar.add">+ Tambah simbol Yahoo</button></div></section>
      ${sel === 'all' || sel === 'idn' ? sectorCard() : ''}
      <p class="disc">Alat bantu riset &amp; edukasi — <b>bukan rekomendasi investasi</b>. Harga dari Yahoo Finance via perantara Anda: tidak resmi, tertunda, dan bisa kosong/salah. Indeks yang tidak tersedia ditandai “–”.</p>`;
    if (!X.okAt && X.ok() && !X.busy) X.refresh(null, true);
  };

  /* ---------- detail ---------- */
  const RANGES = [['1B', 22], ['3B', 66], ['6B', 130], ['1T', 260]];
  const newsFor = (inst) => {
    const m = st.mkt && Array.isArray(st.mkt.items) ? st.mkt.items : [], kw = String(inst.kw || '').toLowerCase().split(/\s+/).filter((w) => w.length >= 3); if (!kw.length) return [];
    return m.filter((x) => { const t = String(x.title || '').toLowerCase(); return kw.every((k) => t.includes(k)); }).slice(0, 5);
  };
  const detail = (root, id) => {
    const inst = X.get(id);
    if (!inst) { root.innerHTML = `${head('', 'pasar')}${U.empty('Instrumen tidak dikenal: ' + esc(id), '<button class="btn" data-act="nav" data-to="pasar">Kembali ke PASAR</button>')}`; return; }
    const q = quote(inst), c = chg(inst, q), bars = X.barsOf(id), rng = +U.ui.psRange || 66, tn = tone(c.abs);
    const A = bars && bars.length >= 20 ? E.analyzeInstr(bars, inst, 'd') : null, stt = bars ? E.instrStats(bars, inst) : null, sm = A ? E.instrSummary(A, inst) : [];
    const loading = !!X.loading[id], be = X.barErr && X.barErr[id];
    const chartBox = bars ? '<div id="ps-ch" class="pschart"></div>' : `<div class="pschart">${loading ? U.empty('Mengambil riwayat harga…') : U.empty(be ? 'Riwayat harga gagal diambil: ' + esc(X.failText({ code: be })) : X.ok() ? 'Riwayat harga belum dimuat.' : 'Perantara data belum siap.', X.ok() ? '<button class="btn sm" data-act="pasar.retry">Coba lagi</button>' : '')}</div>`;
    const perf = stt ? `<div class="tw"><table class="tb pf"><thead><tr><th>1H</th><th>1M</th><th>3M</th><th>6M</th><th>YTD</th><th>1T</th></tr></thead><tbody><tr>${['1H', '1M', '3M', '6M', 'YTD', '1T'].map((k) => { const v = stt.perf[k]; return `<td class="num ${tone(v)}">${isNum(v) ? E.instrPct(v * 100, 1) : '–'}</td>`; }).join('')}</tr></tbody></table></div>` : '';
    const f = (v) => E.instrFmt(inst, v), pc = (v) => (isNum(v) ? v.toFixed(1).replace('.', ',') + '%' : '–');
    const sc = A && isNum(A.iscore) ? A.iscore : null;
    const co = X.corr[id], corrBox = co === 'busy' ? '<p class="mu">Menghitung korelasi…</p>' : co && co.rows && co.rows.length ? `<ul class="pl">${co.rows.map((r) => `<li>${esc(r.label)}: <b>${isNum(r.r) ? r.r.toFixed(2).replace('.', ',') : '–'}</b> <span class="mu">(${E.corrWord(r.r)}${r.n ? `, ${r.n} hari` : ''})</span></li>`).join('')}</ul>` : co && co.err ? `<p class="mu warn">Korelasi gagal: ${esc(X.failText({ code: co.err }))}</p>` : `<button class="btn sm" data-act="pasar.corr" data-id="${esc(id)}"${bars ? '' : ' disabled'}>Hitung korelasi (±120 hari)</button>`;
    const nw = newsFor(inst);
    const extra = inst.custom ? `<button class="btn sm dng" data-act="pasar.del" data-id="${esc(id)}">Hapus</button>` : '';
    root.innerHTML = `${head('', 'pasar')}
      <section class="card"><div class="ch"><h3>${esc(inst.label)} <small class="mu">${esc(inst.name)}</small></h3>${extra}</div>
        <div class="pbig"><b class="num">${q ? f(q.px) : '–'}</b> <span class="pc ${tn}">${esc(c.txt)}</span>${inst.ccy && inst.ccy !== 'poin' ? `<span class="mu"> ${esc(inst.ccy)}</span>` : ''}</div>
        <p class="mu">${q ? `Harga per ${dmw(q.t || q.bt || 0)}` : 'Belum ada harga.'} · simbol ${esc(inst.y)} · ${statusLine().replace(/<\/?p[^>]*>/g, '')}</p>
        <div class="seg">${RANGES.map(([l, n]) => `<button class="${n === rng ? 'on' : ''}" data-act="pasar.range" data-n="${n}">${l}</button>`).join('')}</div>${chartBox}${perf}</section>
      ${A ? `<section class="card"><div class="ch"><h3>Analisis teknikal</h3>${sc !== null ? `<span class="chip ${sc >= 55 ? 'up' : sc <= 45 ? 'down' : ''}">skor ${sc}/100 · ${esc(E.scoreWord(sc))}</span>` : ''}</div>
        <p class="mu">Tren: ${esc(A.trend || '–')}. Skor memakai tren, momentum, struktur &amp; posisi (volume tidak dipakai untuk instrumen ini).</p><ul class="pl">${sm.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>` : ''}
      ${stt ? `<section class="card"><div class="ch"><h3>Statistik</h3></div><div class="grid2"><div><span class="mu">Volatilitas tahunan (60 hr)</span><br><b>${pc(stt.vol)}</b></div><div><span class="mu">Drawdown maks. periode data</span><br><b class="down">${pc(stt.maxDD)}</b></div><div><span class="mu">Rentang 52 minggu</span><br><b>${f(stt.lo)} – ${f(stt.hi)}</b></div><div><span class="mu">Dari puncak / dasar</span><br><b>${pc(stt.fromHi)} / +${pc(stt.fromLo)}</b></div></div></section>` : ''}
      <section class="card"><div class="ch"><h3>Keterkaitan</h3></div>${corrBox}<p class="fine">Korelasi imbal hasil harian, bukan sebab-akibat. Pembanding: IHSG, S&amp;P 500, USD/IDR, emas.</p></section>
      <section class="card"><div class="ch"><h3>Berita terkait</h3></div>${nw.length ? `<ul class="mnews">${nw.map((x) => `<li>${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">${esc(x.title)} ↗</a>` : esc(x.title)}</li>`).join('')}</ul>` : '<p class="mu">Belum ada berita pasar yang cocok. Muat ulang berita di Meja.</p>'}</section>
      <section class="card"><div class="ch"><h3>Tanya Claude</h3></div><p class="mu">Salin ringkasan data ini sebagai prompt, lalu tempel di Claude.</p><div class="row"><button class="btn pri" data-act="pasar.prompt" data-id="${esc(id)}"${stt ? '' : ' disabled'}>Salin prompt analisis</button></div></section>
      <p class="disc">Edukasi, <b>bukan rekomendasi investasi</b>. Data tertunda &amp; tidak resmi (Yahoo Finance).${inst.unv ? ' Simbol ini belum terverifikasi di Yahoo dan bisa kosong.' : ''}</p>`;
    if (bars) { const host = $('#ps-ch', root); if (host) U.priceChart(host, inst.label, { bars, k: 'd', height: 300, n: rng, ma: true, bb: false, sub: 'rsi', fmtPx: f, vol: false, watermark: inst.label }); }
    if (!bars && X.ok() && !loading && !be) X.loadBars(id);
  };

  /* ---------- kartu Home ---------- */
  X.homeCard = () => {
    if (!L.supported) return '';
    const ids = X.homeIds(), rows = ids.map((id) => X.get(id)).filter(Boolean).map((inst) => { const q = quote(inst), c = chg(inst, q); return `<tr data-act="pasar.open" data-id="${esc(inst.id)}"><td><b>${esc(inst.label)}</b> <small class="mu">${esc(inst.name)}</small></td><td class="num">${q ? E.instrFmt(inst, q.px) : '–'}</td><td class="num ${tone(c.abs)}">${esc(c.txt)}</td></tr>`; }).join('');
    return `<section class="card"><div class="ch"><h3>Pasar ringkas</h3><button class="btn sm" data-act="nav" data-to="pasar">Buka PASAR</button></div><div class="tw"><table class="tb tap"><tbody>${rows}</tbody></table></div><p class="fine">IHSG, indeks AS, kurs, emas, Bitcoin — tertunda, Yahoo Finance (tidak resmi). Jam WIB${X.okAt ? ` · ${E.hm(X.okAt + WIB)} WIB` : ''}.</p></section>`;
  };

  U.MOD('pasar', { name: 'PASAR', color: COLOR, render(root) { const sub = U.sub(); if (sub) detail(root, decodeURIComponent(sub)); else list(root); } });

  /* ---------- aksi ---------- */
  U.act('pasar.open', (el) => { window.scrollTo(0, 0); U.go('pasar/' + encodeURIComponent(el.dataset.id)); });
  U.act('pasar.grp', (el) => { U.ui.psGrp = el.dataset.g; U.rerender(); });
  U.act('pasar.range', (el) => { U.ui.psRange = +el.dataset.n; U.rerender(); });
  U.act('pasar.refresh', async () => { if (!X.ok()) { U.toast(X.legacy() ? 'Perantara data versi lama — pasang ulang api/index.js.' : 'Data otomatis tidak tersedia.', 'warn'); return; } U.toast('Menyegarkan harga…', 'info', 1500); const ok = await X.refresh(null, true); const id = U.sub(); if (id) { const i = X.get(decodeURIComponent(id)); if (i) { delete (X.barErr || {})[i.id]; await X.loadBars(i.id, true); } } U.toast(ok ? 'Harga diperbarui ' + E.hm(U.wib()) + ' WIB' : 'Gagal: ' + X.failText({ code: X.err }), ok ? 'ok' : 'warn', 4000); U.rerender(); });
  U.act('pasar.retry', () => { const id = decodeURIComponent(U.sub() || ''); if (X.barErr) delete X.barErr[id]; X.loadBars(id, true); U.rerender(); });
  U.act('pasar.corr', (el) => { X.loadCorr(el.dataset.id); U.rerender(); });
  U.act('pasar.prompt', (el) => {
    const inst = X.get(el.dataset.id), bars = inst && X.barsOf(inst.id); if (!inst || !bars) return;
    const stt = E.instrStats(bars, inst), A = E.analyzeInstr(bars, inst, 'd'), q = quote(inst), co = X.corr[inst.id];
    U.copy(E.instrPrompt(inst, stt, A, { asOf: q ? dmw(q.t || q.bt || 0) : `${E.ymd(stt.t)} (penutupan)`, corr: co && co.rows ? co.rows : [], news: newsFor(inst).map((x) => x.title) }), 'Prompt tersalin — tempel di Claude');
  });
  U.act('pasar.del', async (el) => { if (!(await U.confirm('Hapus simbol ini dari PASAR?', 'Hapus'))) return; S.pref.custom = customs().filter((c) => c.id !== el.dataset.id); delete X.Q[el.dataset.id]; delete X.B[el.dataset.id]; U.save(); U.go('pasar'); });
  U.act('pasar.add', () => {
    if (!X.ok()) { U.toast('Butuh perantara data v4+ yang aktif.', 'warn'); return; }
    if (customs().length >= 12) { U.toast('Maksimal 12 simbol buatan sendiri.', 'warn'); return; }
    const body = '<p class="mu">Ketik simbol Yahoo Finance, mis. <code>AAPL</code>, <code>BBCA.JK</code>, <code>TLKM.JK</code>, <code>^HSCE</code>, <code>PL=F</code>. Akan dicek dulu ke sumber data.</p><input id="ps-sym" class="in" maxlength="16" autocapitalize="characters" autocomplete="off" placeholder="Simbol Yahoo"><p id="ps-msg" class="mu"></p>';
    U.modal({ title: 'Tambah simbol', body, actions: [{ label: 'Batal' }, { label: 'Tambah', primary: true, onClick: (ctl, bt) => {
      const sym = String($('#ps-sym', ctl.body).value || '').trim().toUpperCase(), msg = $('#ps-msg', ctl.body);
      if (!E.YSYM_RX.test(sym)) { msg.textContent = 'Simbol tidak valid (huruf/angka, boleh ^ = . -, maks. 16).'; return false; }
      if (X.all().some((x) => x.y === sym)) { msg.textContent = 'Simbol itu sudah ada.'; return false; }
      bt.disabled = true; msg.textContent = 'Memeriksa…';
      const id = E.mkAlias(sym, X.all().map((x) => x.id)), tmp = { id, y: sym, label: sym, name: sym, grp: 'cus', dec: 2, ppy: 252, kw: '', ccy: '' };
      S.pref.custom = customs().concat([{ id, y: sym, name: sym }]);
      X.fetchQuotes([id]).then(() => { const q = X.Q[id]; if (!q || !isNum(q.px)) throw new Error('kosong'); S.pref.custom = customs().map((c) => (c.id === id ? { id, y: sym, name: q.nm || sym, ccy: q.ccy || '', dec: q.px < 10 ? 4 : 2 } : c)); U.save(); X.persist(); ctl.close(); U.toast(`${sym} ditambahkan`, 'ok'); U.rerender(); })
        .catch((e) => { S.pref.custom = customs().filter((c) => c.id !== id); delete X.Q[id]; bt.disabled = false; msg.textContent = 'Gagal: ' + (e && e.code ? X.failText(e) : 'simbol tidak ditemukan / tanpa data.'); });
      return false;
    } }] });
  });
})(UI);

/* ===== mods8.js ===== */