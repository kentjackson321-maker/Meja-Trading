/* MEJA TRADING — ANALYST (1/2): cangkang modul + tab Ringkasan, Data (validasi sumber), Teknikal, Kuant.
   Bagian 2/2 (Fundamental, Valuasi, Flow & Broker, Skor, Red Team, Prompt) ada di mods6.js. */
(function (U) {
  const { E, S, $, esc, fmt: F, chip } = U, isNum = E.isNum, MOD = U.MOD, n0 = E.n0, n1 = E.n1, n2 = E.n2;
  const px2 = (x) => (isNum(x) ? F.px(x) : '–'), pc = (x, d = 1) => (isNum(x) ? F.pct(x, d) : '–'), D = (t) => (isNum(t) ? E.fmtDate(t) : '–');
  const tcls = (x) => (x > 0 ? 'up' : x < 0 ? 'down' : ''), toneOf = (s) => (s >= 65 ? 'up' : s >= 45 ? 'warn' : 'down');
  const GOALS = E.GOALS;
  const TABS = [['sum', 'Ringkasan'], ['data', 'Data'], ['ta', 'Teknikal'], ['qt', 'Kuant'], ['fd', 'Fundamental'], ['val', 'Valuasi'], ['fl', 'Flow & Broker'], ['sk', 'Skor'], ['rt', 'Red Team'], ['pr', 'Prompt']];
  const GOAL_TABS = ['sum', 'sk', 'rt', 'pr'];
  const REG = {}, goalOf = () => (GOALS[S.pref.anGoal] ? S.pref.anGoal : 'swing'), tabOf = () => (TABS.some((t) => t[0] === S.pref.anTab) ? S.pref.anTab : 'sum');
  U.an = { reg: (id, fn) => { REG[id] = fn; }, TABS, goalOf, tabOf };
  const btn = (label, act, extra = '', cls = 'btn sm') => `<button class="${cls}" data-act="${act}" ${extra}>${esc(label)}</button>`;
  const goTab = (label, k) => btn(label, 'an.tab', `data-k="${k}"`);
  const goMod = (label, to) => btn(label, 'nav', `data-to="${to}"`);

  /* ---------- konteks analisis (dihitung ulang setiap render) ---------- */
  U.an.build = () => {
    const code = S.active, goal = goalOf(), ctx = U.ctxFor(code), scores = E.aspectScores(ctx), sc = E.scoreAspects(scores, goal, ctx.sector);
    return { code, goal, ctx, scores, sc, now: U.wib() };
  };
  const commitNote = () => {
    const k = U.ui.anNoteFor; if (!k || U.ui.anNote == null) return;
    const v = String(U.ui.anNote).slice(0, 4000); if ((S.notes[k] || '') === v) return;
    if (v.trim()) S.notes[k] = v; else delete S.notes[k];
    U.save();
  };
  U.an.commitNote = commitNote;

  MOD('analyst', {
    render(root) {
      commitNote();
      const code = S.active, tab = tabOf(), goal = goalOf();
      if (U.ui.anNoteFor !== code) { U.ui.anNoteFor = code; U.ui.anNote = S.notes[code] || ''; }
      let body = '', after = null;
      try {
        const c = U.an.build(), fn = REG[tab], r = fn ? fn(c) : '';
        if (r && typeof r === 'object') { body = r.html; after = r.after; } else body = r || '';
      } catch (err) {
        console.error(err);
        body = `<div class="note"><b>Terjadi galat saat menyusun tab ini.</b> ${esc((err && err.message) || String(err))}<br>Coba pindah tab atau muat ulang halaman; data Anda tidak berubah.</div>`;
      }
      if (U.fundAutoKick) U.fundAutoKick(code);
      root.innerHTML = `${U.head('analyst')}<div class="pad">${U.tickerBar()}${U.simBanner(code)}
        ${U.bars(code) ? '' : `<div class="banner"><b>Belum ada data harga ${esc(code)}.</b> Aspek teknikal, likuiditas, risiko, dan valuasi relatif tidak dapat dihitung. <button class="btn sm" data-act="tk.load">Muat data</button></div>`}
        <div class="tabs" role="tablist" aria-label="Bagian analisis">${TABS.map(([k, l]) => `<button class="tab${k === tab ? ' on' : ''}" role="tab" aria-selected="${k === tab}" data-act="an.tab" data-k="${k}">${esc(l)}</button>`).join('')}</div>
        ${GOAL_TABS.includes(tab) ? `<div class="seg" role="tablist" aria-label="Tujuan analisis">${Object.entries(GOALS).map(([k, l]) => `<button class="${k === goal ? 'on' : ''}" data-act="an.goal" data-k="${k}">${esc(l)}</button>`).join('')}</div>` : ''}
        ${body}
        <div class="note"><b>Bukan nasihat keuangan.</b> Skor, kategori, dan nilai wajar adalah ringkasan heuristik dari data yang Anda muat — bukan prediksi atau rekomendasi beli/jual. Periksa ulang angka di sumber resmi (idx.co.id, laporan keuangan emiten) sebelum bertindak. Dihitung ${E.hms(U.wib())} WIB.</div></div>`;
      const on = root.querySelector('.tabs .tab.on'), tb = root.querySelector('.tabs');
      if (on && tb) tb.scrollLeft = Math.max(0, on.offsetLeft - (tb.clientWidth - on.offsetWidth) / 2);
      if (after) { try { after(root); } catch (err) { console.error(err); } }
    }
  });
  U.act('an.tab', (el) => { commitNote(); S.pref.anTab = el.dataset.k; U.save(); U.rerender(); });
  U.act('an.goal', (el) => { commitNote(); S.pref.anGoal = el.dataset.k; U.save(); U.rerender(); });
  U.act('an.note', (el) => { U.ui.anNote = el.value; commitNote(); });
  const FIX = { BQ: 'sk', IND: 'sk', GOV: 'sk', FUND: 'fd', EQ: 'fd', FH: 'fd', VAL: 'fd', FF: 'fl', BR: 'fl' };
  U.act('an.fix', (el) => {
    const k = el.dataset.k; commitNote();
    if (k === 'NEWS') { U.go('news'); return; }
    if (k === 'TECH' || k === 'LIQ' || k === 'RISK') { if (U.ACT['tk.load']) U.ACT['tk.load'](el); return; }
    S.pref.anTab = k === 'VAL' && S.fund[S.active] ? 'val' : FIX[k] || 'sum'; U.save(); U.rerender();
  });
  U.act('an.sub', (el) => { S.pref.anSub = el.dataset.k; U.save(); U.rerender(); });
  U.act('an.bb', () => { S.pref.anBB = S.pref.anBB === false; U.save(); U.rerender(); });
  U.act('an.tf', (el) => { S.pref.anTf = el.dataset.k; U.save(); U.rerender(); });

  /* ================= RINGKASAN ================= */
  const aspRow = (r) => {
    if (!(r.w > 0)) return '';
    return `<div class="asp"><span class="an">${esc(r.name)}</span><span class="aw" title="Bobot untuk tujuan ini">${n0(r.w)}%</span>${r.s == null
      ? `<span class="ab mu">${esc((U.pipe && U.pipe.reason(S.active, r.k)) || 'belum ada data')}</span><span class="as">${btn('Isi', 'an.fix', `data-k="${r.k}"`)}</span>`
      : `<span class="ab">${U.bar(r.s, 100, toneOf(r.s))}</span><b class="as ${toneOf(r.s)}">${n0(r.s)}</b>`}</div>`;
  };
  const sumTab = (c) => {
    const { code, goal, ctx, sc } = c, has = isNum(sc.total), cat = sc.category || {}, A = ctx.A && !ctx.A.insufficient ? ctx.A : null, L = A ? A.last : null;
    const missing = sc.rows.filter((r) => r.s == null && r.w > 0), hidden = sc.rows.filter((r) => !(r.w > 0));
    const confTone = sc.conf === 'Tinggi' ? 'ok' : sc.conf === 'Sedang' ? 'warn' : 'bad', pf = U.pfRows().rows.find((r) => r.code === code);
    const suit = Object.entries(GOALS).map(([g, l]) => { const s = sc.suit[g], ok = isNum(s); return `<div class="asp${g === goal ? ' cur' : ''}"><span class="an">${esc(l)}</span><span class="aw"></span><span class="ab">${ok ? U.bar(s, 100, toneOf(s)) : '<span class="mu">–</span>'}</span><b class="as ${ok ? toneOf(s) : 'mu'}">${ok ? n0(s) : '–'}</b></div>`; }).join('');
    const list = (a, tone) => (a.length ? `<ul class="pl">${a.map((x) => `<li class="${tone}">${esc(x)}</li>`).join('')}</ul>` : '<p class="mu">–</p>');
    return `<section class="card"><div class="ch"><h3>Skor ${esc(code)}</h3><span>${U.srcChip(code)}</span></div>
      <div class="verdict ${esc(cat.tone || '')}"><b>${has ? n0(sc.total) : '–'}</b><span><strong class="vt">${esc(cat.name || (has ? 'Belum ada kategori tegas' : 'Belum bisa dinilai'))}</strong><br>${esc(cat.note || 'Muat data harga dan isi aspek lain agar skor bisa dihitung.')}</span></div>
      <div>${chip('Keyakinan ' + (sc.conf || '–'), confTone)}${chip('Cakupan data ' + n0(sc.coverage || 0) + '%', (sc.coverage || 0) >= 70 ? 'ok' : (sc.coverage || 0) >= 50 ? 'warn' : 'bad')}${chip(GOALS[goal])}${ctx.sector ? chip(ctx.sector) : ''}${pf ? chip(`Di portofolio: ${n0(pf.p.lots)} lot · ${pc(pf.pnlPct)}`, pf.pnlPct >= 0 ? 'up' : 'down') : ''}</div>
      ${missing.length ? `<p class="mu">Belum terisi: ${esc(missing.map((r) => r.name).join(', '))}. Skor total dihitung hanya dari aspek yang terisi (bobot dinormalisasi) — tidak ada aspek yang diisi dengan tebakan.</p>` : ''}</section>
      ${U.pipe ? U.pipe.panel(code) : ''}
      <section class="card"><div class="ch"><h3>16 aspek</h3><span class="mu">bobot untuk ${esc(GOALS[goal])}</span></div><div class="asps">${sc.rows.map(aspRow).join('')}</div>
        ${hidden.length ? `<p class="mu">Tidak berbobot untuk tujuan ini: ${esc(hidden.map((r) => r.name).join(', '))}.</p>` : ''}</section>
      <section class="card"><div class="ch"><h3>Cocok untuk tujuan apa?</h3></div><div class="asps">${suit}</div><p class="mu">Skor total dihitung ulang dengan bobot tiap tujuan; aspek yang belum terisi diabaikan. Bandingkan, jangan dikejar angkanya.</p></section>
      <div class="col2"><section class="card"><h4>Pendukung</h4>${list(sc.pros, 'up')}</section><section class="card"><h4>Pelemah</h4>${list(sc.cons, 'down')}</section></div>
      ${A ? `<section class="card"><div class="ch"><h3>Cuplikan teknikal</h3><span class="t ${A.trendTone || ''}">${esc(A.trend)}</span></div>${U.row('Harga terakhir', px2(L.c) + ` <small class="${tcls(L.chg)}">${pc(L.chg * 100, 2)}</small>`)}${U.row('RSI 14', n0(L.rsi))}${U.row('Struktur', esc(A.struct.label))}${isNum(L.ma50) ? U.row('Terhadap MA50', `<span class="${tcls(L.c - L.ma50)}">${pc((L.c / L.ma50 - 1) * 100)}</span>`) : ''}<div class="row">${goTab('Teknikal lengkap', 'ta')}${goMod('Rencana di ENTRY', 'entry')}${pf ? goMod('Evaluasi di EXIT', 'exit') : ''}${goMod('Risiko', 'risk')}</div></section>` : ''}
      <section class="card"><div class="ch"><h3>Catatan riset ${esc(code)}</h3></div><textarea class="ta" rows="4" maxlength="4000" data-bind="anNote" data-chg="an.note" spellcheck="false" placeholder="Tesis, hal yang perlu dicek, level penting…">${esc(U.ui.anNote || '')}</textarea><p class="mu">Tersimpan otomatis di perangkat ini (dan di akun bila tersedia). Ikut masuk ke Paket Data pada tab Prompt.</p></section>`;
  };
  U.an.reg('sum', sumTab);

  /* ================= DATA (Bagian 1: sumber, tanggal, kesegaran, konsistensi) ================= */
  const ST = { ok: ['Ada', 'ok'], warn: ['Perlu dicek', 'warn'], bad: ['Kosong', 'bad'], sim: ['SIMULASI', 'sim'], opt: ['Opsional', ''] };
  const lgRow = (name, st, detail, act) => `<div><div class="m"><b>${esc(name)}</b><small>${esc(detail)}</small></div><div class="r">${chip(ST[st][0], ST[st][1])}${act || ''}</div></div>`;
  const MAP = [
    [1, 'Pengumpulan & validasi data', 'ANALYST › Data', 'hit'], [2, 'Profil perusahaan & bisnis', 'ANALYST › Skor (Business Quality) + Prompt', 'part'], [3, 'Manajemen & tata kelola', 'ANALYST › Skor (penilaian + red flag)', 'part'],
    [4, 'Kepemilikan & pemegang saham', 'PELOSI (transaksi insider BEI) + Prompt', 'part'], [5, 'Analisis fundamental', 'ANALYST › Fundamental', 'hit'], [6, 'Forensik akuntansi', 'ANALYST › Fundamental (Beneish, Altman, Piotroski)', 'hit'],
    [7, 'Valuasi', 'ANALYST › Valuasi', 'hit'], [8, 'Sektor & industri', 'ANALYST › Fundamental (KPI sektor) + Skor (Industry)', 'part'], [9, 'Foreign flow', 'BROKER + ANALYST › Flow & Broker', 'hit'],
    [10, 'Broker summary', 'BROKER + ANALYST › Flow & Broker', 'hit'], [11, 'Orderbook & mikrostruktur', 'Butuh data orderbook real-time — tempel lewat Prompt', 'ext'], [12, 'Analisis teknikal', 'ANALYST › Teknikal + SCANNER + ENTRY', 'hit'],
    [13, 'Momentum, sentimen & psikologi pasar', 'ANALYST › Teknikal + NEWS', 'part'], [14, 'Berita & aksi korporasi', 'NEWS', 'hit'], [15, 'Makro & global', 'Tidak ada data bawaan — lewat Prompt (pencarian web)', 'ext'],
    [16, 'Arus indeks & dana pasif', 'Tidak ada data bawaan — lewat Prompt', 'ext'], [17, 'Analisis risiko', 'RISK (matriks 17 risiko, ukuran posisi)', 'hit'], [18, 'Katalis & kalender peristiwa', 'NEWS (tag aksi korporasi) + ALERTS (jam) — kalender emiten lewat Prompt', 'part'],
    [19, 'Analisis skenario', 'ANALYST › Valuasi (bear/base/bull)', 'hit'], [20, 'Rencana trading & investasi', 'ENTRY (zona, stop, target, ukuran posisi)', 'hit'], [21, 'Evaluasi posisi portofolio', 'EXIT + BUDGET', 'hit'],
    [22, 'Analisis khusus IPO', 'Butuh prospektus — lewat Prompt', 'ext'], [23, 'Pendalaman khusus sektor', 'ANALYST › Fundamental (KPI sektor, input bank)', 'part'], [24, 'Kuantitatif & statistik', 'ANALYST › Kuant + TIME MACHINE', 'hit'],
    [25, 'Sistem skor akhir', 'ANALYST › Ringkasan + Skor', 'hit'], [26, 'Red Team', 'ANALYST › Red Team', 'hit'], [27, 'Ringkasan eksekutif', 'ANALYST › Ringkasan + Prompt (Claude menyusun narasi)', 'part'], [28, 'Input data dari saya', 'ANALYST › Prompt (Paket Data otomatis)', 'hit']
  ];
  const MAPST = { hit: ['Dihitung di Meja', 'ok'], part: ['Sebagian / input manual', 'warn'], ext: ['Lewat Prompt', 'info'] };
  const unitName = (u) => ({ 1e6: 'juta', 1e9: 'miliar', 1e12: 'triliun' }[u] || (isNum(u) ? n0(u) : 'miliar'));
  const dataTab = (c) => {
    const { code, ctx, now } = c, ser = U.seriesOf(code), d = ser.d, it = ser.i, b = d ? d.bars : null, hol = S.set.hol, R = [];
    const bf = U.brokerFor(code, true), pk = Object.keys(bf.periods), realP = pk.filter((k) => !bf.periods[k].ex), flow = S.flow[code] || [], nw = ctx.news, F0 = S.fund[code], fu = ctx.fund, man = ctx.manual || {};
    // harga harian
    if (!b) R.push(lgRow('Harga harian', 'bad', 'Belum ada. Tanpa harga tidak ada analisis teknikal, kuant, likuiditas, atau valuasi per saham.', btn('Muat data', 'tk.load')));
    else {
      const s = U.srcLabel(code), fr = U.fresh(code), last = b[b.length - 1], st = s === 'SIMULASI' ? 'sim' : fr && fr.lag ? (fr.tone === 'bad' ? 'bad' : 'warn') : 'ok';
      R.push(lgRow('Harga harian', st, `${s}${s === 'OTOMATIS' ? ' (Yahoo Finance, tertunda ±10–15 mnt, tidak resmi)' : ''} · ${n0(b.length)} bar · ${D(b[0].t)} – ${D(last.t)} · ${fr ? fr.label : ''}${d.mAt ? ' · harga terakhir diperbarui manual ' + E.hm(d.mAt) + ' WIB' : ''}${s === 'SIMULASI' ? ' · data acak, BUKAN harga pasar' : ''}`));
    }
    // intraday
    if (it && it.bars && it.bars.length) { const so = U.srcOf(code, 'i'), s = so === 'demo' ? 'SIMULASI' : so === 'live' ? 'OTOMATIS' : 'CSV', fr = U.fresh(code, 'i'), lb = it.bars[it.bars.length - 1]; R.push(lgRow('Harga intraday', s === 'SIMULASI' ? 'sim' : fr && fr.lag ? 'warn' : 'ok', `${s} · ${n0(it.bars.length)} bar${it.tf ? ' · ' + it.tf : ''} · terakhir ${D(lb.t)} ${E.hm(lb.t)} WIB · ${fr ? fr.label : ''}`)); }
    else R.push(lgRow('Harga intraday', 'opt', 'Tidak ada. Hanya dibutuhkan untuk rencana scalping/day trading di ENTRY.', U.autoOn && U.autoOn() ? btn('Ambil otomatis', 'live.intra') : ''));
    // IHSG
    const ih = U.bars('IHSG'); R.push(ih && ih.length ? lgRow('Pembanding IHSG', U.srcOf('IHSG') === 'demo' ? 'sim' : 'ok', `${n0(ih.length)} bar · terakhir ${D(ih[ih.length - 1].t)} — dipakai untuk beta & kinerja relatif`) : lgRow('Pembanding IHSG', 'opt', 'Belum dimuat — beta dan kinerja relatif terhadap IHSG tidak dihitung. ' + (U.autoOn && U.autoOn() ? 'Akan dimuat otomatis.' : 'Muat CSV dengan kode IHSG.')));
    // fundamental
    if (!F0 || !fu || !fu.n) R.push(lgRow('Laporan keuangan', 'bad', 'Belum diisi. Salin angka dari laporan keuangan resmi (idx.co.id / situs emiten) di tab Fundamental.', goTab('Isi', 'fd')));
    else {
      const last = fu.raw[fu.raw.length - 1], filled = E.FUND_FIELDS.filter(([k]) => isNum(last[k])).length, tot = E.FUND_FIELDS.length, yr = E.parts(now).y, stale = last.y < yr - 1;
      R.push(lgRow('Laporan keuangan', F0.ex ? 'sim' : fu.n < 2 || filled / tot < 0.6 || stale ? 'warn' : 'ok', `${fu.n} tahun (${fu.raw[0].y}–${last.y}) · ${filled}/${tot} kolom terisi pada ${last.y} · satuan Rp ${unitName(F0.unit)}${stale ? ` · tahun terakhir ${last.y}: laporan tahunan ${yr - 1} seharusnya sudah terbit` : ''}${fu.n < 2 ? ' · butuh ≥ 2 tahun untuk Piotroski/Beneish' : ''}`, goTab('Ubah', 'fd')));
    }
    // berita
    if (!nw || !nw.n) R.push(lgRow('Berita & aksi korporasi', 'bad', 'Tidak ada berita dalam 90 hari. Tempel judul berita / keterbukaan informasi di NEWS.', goMod('NEWS', 'news')));
    else { const t0 = nw.items[0].t, age = Math.round((E.dayStart(now) - E.dayStart(t0)) / E.DAY), prim = nw.items.filter((x) => x.srcType === 'primer').length; R.push(lgRow('Berita & aksi korporasi', age <= 7 ? 'ok' : 'warn', `${nw.n} berita (90 hari) · terbaru ${D(t0)} (${age <= 0 ? 'hari ini' : age + ' hari lalu'}) · sumber primer ${prim}/${nw.n} · potensi dilusi ${nw.dilution.length}`, goMod('NEWS', 'news'))); }
    // broker
    if (!pk.length) R.push(lgRow('Broker summary', 'bad', 'Belum ada. Salin Top Buyer/Seller dari aplikasi sekuritas Anda di BROKER.', goMod('BROKER', 'broker')));
    else if (!realP.length) R.push(lgRow('Broker summary', 'sim', 'Hanya contoh format — TIDAK dipakai di skor. Ganti dengan data nyata di BROKER.', goMod('BROKER', 'broker')));
    else { const ages = realP.map((k) => { const dd = bf.periods[k].d; return isNum(dd) ? E.tradingDaysBetween(dd, now, hol) : null; }); R.push(lgRow('Broker summary', ages.some((a) => a == null) || Math.min(...ages.filter((a) => a != null)) > 3 ? 'warn' : 'ok', `Periode ${realP.join(', ')} · ${realP.map((k) => `${k}: ${isNum(bf.periods[k].d) ? D(bf.periods[k].d) : 'tanggal belum diisi'}`).join(' · ')}`, goMod('BROKER', 'broker'))); }
    // foreign flow
    if (!flow.length) R.push(lgRow('Foreign flow', 'bad', 'Belum ada. Isi net foreign harian di BROKER (bagian Foreign flow).', goMod('BROKER', 'broker')));
    else { const lt = flow[flow.length - 1].t, age = E.tradingDaysBetween(lt, now, hol); R.push(lgRow('Foreign flow', flow.length >= 20 && age <= 3 ? 'ok' : 'warn', `${n0(flow.length)} hari · terakhir ${D(lt)} (${age <= 0 ? 'hari ini' : age + ' hari bursa lalu'})${flow.length < 20 ? ' · < 20 hari: belum cukup untuk label' : ''}`, goMod('BROKER', 'broker'))); }
    // insider
    const ins = U.insAnalysis ? U.insAnalysis(code, 180) : null;
    R.push(ins && ins.n ? lgRow('Transaksi insider (180 hari)', 'ok', `${ins.n} catatan · konvensional ${ins.nConv}, kustodian ${ins.nCust} (kustodian tidak dihitung sebagai keyakinan insider)`, goMod('PELOSI', 'pelosi')) : lgRow('Transaksi insider (180 hari)', 'opt', 'Tidak ada catatan. Opsional — melengkapi Bagian 4 (kepemilikan). Isi di PELOSI dari laporan kepemilikan resmi.', goMod('PELOSI', 'pelosi')));
    // manual
    const mset = ['bq', 'ind', 'gov'].filter((k) => isNum(man[k])).length; R.push(lgRow('Penilaian manual Anda', mset === 3 ? 'ok' : mset ? 'warn' : 'bad', `Business Quality ${isNum(man.bq) ? man.bq + '/5' : 'kosong'} · Industry ${isNum(man.ind) ? man.ind + '/5' : 'kosong'} · Governance ${isNum(man.gov) ? man.gov + '/5' : 'kosong'} — tidak bisa diambil dari data pasar; hanya Anda yang menilai`, goTab('Isi', 'sk')));
    // valuasi
    const v = ctx.val; R.push(v && isNum(v.fair) ? lgRow('Valuasi (nilai wajar)', 'ok', `Basis Rp${n0(v.fair)} per saham · ${v.method} · asumsi berlabel ASUMSI`, goTab('Lihat', 'val')) : lgRow('Valuasi (nilai wajar)', F0 ? 'warn' : 'bad', F0 ? 'Belum bisa dihitung — lengkapi saham beredar, arus kas, atau ekuitas.' : 'Butuh laporan keuangan.', goTab('Isi', 'fd')));
    const nOk = R.filter((x) => /chip ok/.test(x)).length;
    // konsistensi antar-sumber
    const K = [], price = ctx.price, lastBar = b ? b[b.length - 1].t : NaN, main = bf.main;
    if (main && !main.ex && isNum(price) && isNum(main.avgBuy)) { const dif = (price / main.avgBuy - 1) * 100; K.push({ ok: Math.abs(dif) <= 15, text: `Harga terakhir ${px2(price)} berbeda ${pc(dif)} dari rata-rata beli broker (${main.period}: ${px2(main.avgBuy)})${Math.abs(dif) > 15 ? ' — selisih besar; pastikan periode & tanggal data broker sama dengan data harga' : ''}.` }); }
    if (main && !main.ex && isNum(main.d) && isNum(lastBar)) { const g = E.tradingDaysBetween(Math.min(main.d, lastBar), Math.max(main.d, lastBar), hol); K.push({ ok: g <= 2, text: `Tanggal data broker (${D(main.d)}) ${g <= 2 ? 'sejalan' : 'berselisih ' + g + ' hari bursa'} dengan bar harga terakhir (${D(lastBar)}).` }); }
    if (flow.length && isNum(lastBar)) { const g = E.tradingDaysBetween(Math.min(flow[flow.length - 1].t, lastBar), Math.max(flow[flow.length - 1].t, lastBar), hol); K.push({ ok: g <= 2, text: `Data foreign flow terakhir (${D(flow[flow.length - 1].t)}) ${g <= 2 ? 'sejalan' : 'berselisih ' + g + ' hari bursa'} dengan bar harga terakhir.` }); }
    if (fu && fu.n) {
      const y = fu.raw[fu.raw.length - 1];
      if (isNum(y.ta) && isNum(y.tl) && isNum(y.eq)) { const dif = Math.abs(y.ta - y.tl - y.eq) / y.ta * 100; K.push({ ok: dif <= 3, text: `Neraca ${y.y}: aset ${n0(y.ta)} vs liabilitas + ekuitas ${n0(y.tl + y.eq)} (selisih ${n1(dif)}%)${dif > 3 ? ' — mungkin ada kepentingan non-pengendali atau salah ketik; periksa' : ''}.` }); }
      if (isNum(y.rev) && isNum(y.cogs) && isNum(y.gp)) { const dif = Math.abs(y.rev - y.cogs - y.gp) / Math.abs(y.rev) * 100; K.push({ ok: dif <= 1, text: `Laba kotor ${y.y}: pendapatan − beban pokok = ${n0(y.rev - y.cogs)} vs input ${n0(y.gp)}${dif > 1 ? ' — tidak cocok; periksa input' : ' — cocok'}.` }); }
      if (isNum(ctx.price) && ctx.val && ctx.val.multiples && isNum(ctx.val.multiples.per) && ctx.val.multiples.per > 80) K.push({ ok: false, text: `PER dihitung ${n0(ctx.val.multiples.per)}× — ekstrem; periksa satuan angka (juta/miliar) dan jumlah saham beredar.` });
    }
    return `<section class="card"><div class="ch"><h3>Sumber data ${esc(code)}</h3><span>${chip(nOk + '/' + R.length + ' data nyata', nOk >= 7 ? 'ok' : nOk >= 4 ? 'warn' : 'bad')}</span></div>
      <p class="mu">${U.autoOn && U.autoOn() ? 'Harga &amp; berita dapat terisi <b>otomatis</b> dari sumber tidak resmi (Yahoo Finance, Google Berita; harga tertunda ±10–15 menit). Selebihnya' : 'Meja <b>tidak punya umpan data pasar</b>. Semua angka'} berasal dari yang Anda muat (CSV, tempel, ketik); sumber, tanggal, dan kesegarannya ditampilkan di sini agar bisa diperiksa. Data berlabel SIMULASI / CONTOH bukan fakta pasar.</p>
      <div class="lg">${R.join('')}</div></section>
      <section class="card"><div class="ch"><h3>Konsistensi antar-sumber</h3></div>${K.length ? U.checksHtml(K) : '<p class="mu">Belum ada pasangan data yang bisa dibandingkan (mis. harga + broker, atau neraca lengkap). Muat lebih banyak data.</p>'}
        <p class="mu">Bila dokumen resmi (laporan keuangan, keterbukaan informasi) berbeda dengan sumber lain, pakai dokumen resmi.</p></section>
      <details class="how"><summary>Aturan Bagian 1 dan cara Meja memenuhinya</summary><ul>
        <li><b>Sumber & tanggal</b> — setiap data di atas membawa label sumber dan tanggal; berita dan broker menyimpan tanggalnya.</li>
        <li><b>Real-time vs delayed vs historis</b> — Meja hanya memegang data historis/tertunda (yang Anda muat atau diambil otomatis); "Terkini / Tertinggal N hari bursa" dihitung dari jam WIB dan kalender bursa (termasuk libur).</li>
        <li><b>Konsistensi antar-sumber</b> — pemeriksaan di atas membandingkan harga, broker, flow, dan neraca.</li>
        <li><b>Dokumen resmi diprioritaskan</b> — ambil angka dari <a href="https://www.idx.co.id" target="_blank" rel="noopener noreferrer">idx.co.id</a>, situs emiten, atau <a href="https://www.ojk.go.id" target="_blank" rel="noopener noreferrer">ojk.go.id</a>.</li>
        <li><b>Data yang belum ada dinyatakan</b> — baris "Kosong"; aspek tanpa data tidak masuk skor, bukan diisi tebakan.</li>
        <li><b>Tidak mengarang</b> — asumsi (diskonto, pertumbuhan) selalu berlabel ASUMSI dan bisa Anda ubah.</li></ul></details>
      <details class="how"><summary>Peta 28 bagian Master Prompt → fitur Meja</summary><div class="tw"><table class="tb"><thead><tr><th class="num">#</th><th>Bagian</th><th>Dikerjakan di</th></tr></thead><tbody>${MAP.map(([n, nm, where, k]) => `<tr><td class="num">${n}</td><td>${esc(nm)}<br>${chip(MAPST[k][0], MAPST[k][1])}</td><td>${esc(where)}</td></tr>`).join('')}</tbody></table></div>
        <p class="mu">Bagian bertanda "Lewat Prompt" butuh data yang tidak dimiliki Meja (orderbook, makro, prospektus IPO). Tab Prompt menyusun prompt lengkap + Paket Data agar Claude (dengan pencarian web) mengerjakannya.</p></details>`;
  };
  U.an.reg('data', dataTab);

  /* ================= TEKNIKAL (Bagian 12–13) ================= */
  const reading = (v, rules) => { for (const [test, text, tone] of rules) if (test(v)) return [text, tone]; return ['', '']; };
  const taTab = (c) => {
    const { code, ctx } = c, daily = U.bars(code); if (!daily) return U.needData(code);
    const tf = S.pref.anTf === 'w' ? 'w' : 'd', sub = S.pref.anSub || 'rsi', bb = S.pref.anBB !== false;
    let bars = daily, A = ctx.A, k = 'd';
    if (tf === 'w') { bars = E.resample(daily, 'W'); A = bars.length >= 30 ? E.analyze(bars, { k: 'w' }) : null; k = 'an-w'; }
    const ctl = `<div class="seg" role="tablist" aria-label="Kerangka waktu"><button class="${tf === 'd' ? 'on' : ''}" data-act="an.tf" data-k="d">Harian</button><button class="${tf === 'w' ? 'on' : ''}" data-act="an.tf" data-k="w">Mingguan</button></div>`;
    if (!A || A.insufficient) return ctl + `<div class="note">Data ${tf === 'w' ? 'mingguan' : 'harian'} belum cukup (${n0(bars.length)} bar; butuh ${tf === 'w' ? '≥ 30 minggu' : '≥ 5 bar, idealnya ≥ 200'}). Muat riwayat harga yang lebih panjang.</div>`;
    const L = A.last, st = A.struct, nr = E.nearest(A.levels, L.c, 3);
    const rows = [];
    const R = (n, v, [t, tone]) => rows.push(`<tr><td>${esc(n)}</td><td class="num">${v}</td><td class="${tone || ''}">${esc(t)}</td></tr>`);
    for (const m of [5, 10, 20, 50, 100, 200]) { const v = L['ma' + m]; if (isNum(v)) R('MA' + m, px2(v), [`harga ${L.c >= v ? 'di atas' : 'di bawah'} (${pc((L.c / v - 1) * 100)})`, L.c >= v ? 'up' : 'down']); }
    R('RSI 14', n1(L.rsi), reading(L.rsi, [[(x) => x >= 70, 'jenuh beli', 'warn'], [(x) => x <= 30, 'jenuh jual', 'warn'], [(x) => x >= 50, 'momentum sehat', 'up'], [() => true, 'momentum lemah', 'down']]));
    R('MACD / sinyal', `${n2(L.macd)} / ${n2(L.sig)}`, [`histogram ${n2(L.hist)} (${L.hist > 0 ? 'positif' : 'negatif'}${isNum(L.histPrev) ? ', ' + (L.hist > L.histPrev ? 'menguat' : 'melemah') : ''})`, L.hist > 0 ? 'up' : 'down']);
    R('Stochastic %K / %D', `${n0(L.k)} / ${n0(L.d)}`, reading(L.k, [[(x) => x >= 80, 'zona jenuh beli', 'warn'], [(x) => x <= 20, 'zona jenuh jual', 'warn'], [() => true, L.k > L.d ? '%K di atas %D' : '%K di bawah %D', L.k > L.d ? 'up' : 'down']]));
    R('ADX (+DI / −DI)', `${n0(L.adx)} (${n0(L.pdi)} / ${n0(L.mdi)})`, [L.adx >= 25 ? `tren kuat ${L.pdi > L.mdi ? 'naik' : 'turun'}` : L.adx >= 20 ? 'tren mulai terbentuk' : 'tren lemah / sideways', L.adx >= 20 ? (L.pdi > L.mdi ? 'up' : 'down') : '']);
    R('CCI 20', n0(L.cci), reading(L.cci, [[(x) => x >= 100, 'di atas +100 (kuat/jenuh)', 'warn'], [(x) => x <= -100, 'di bawah −100 (lemah/jenuh)', 'warn'], [() => true, 'netral', '']]));
    R('ATR 14', `${n0(L.atr)} (${n1(L.atrPct)}%)`, ['rentang gerak harian rata-rata — dasar jarak stop', '']);
    if (isNum(L.bbUp) && isNum(L.bbLo)) { const pb = (L.c - L.bbLo) / ((L.bbUp - L.bbLo) || 1); R('Bollinger (20,2)', `${px2(L.bbLo)} – ${px2(L.bbUp)}`, [`%B ${n2(pb)} · ${pb > 1 ? 'di atas band atas' : pb < 0 ? 'di bawah band bawah' : pb > 0.8 ? 'dekat band atas' : pb < 0.2 ? 'dekat band bawah' : 'di tengah band'}${isNum(L.bwPct) && L.bwPct <= 0.2 ? ' · lebar band sempit (squeeze)' : ''}`, '']); }
    if (isNum(L.mfi)) R('MFI 14', n0(L.mfi), reading(L.mfi, [[(x) => x >= 80, 'jenuh beli', 'warn'], [(x) => x <= 20, 'jenuh jual', 'warn'], [() => true, 'netral', '']]));
    if (isNum(L.volRatio)) R('Volume vs rata-rata 20', n1(L.volRatio) + '×', [L.volRatio >= 1.5 ? 'volume tinggi' : L.volRatio < 0.7 ? 'volume sepi' : 'normal', '']);
    if (isNum(L.hi52)) R('High / Low 52 minggu', `${px2(L.hi52)} / ${px2(L.lo52)}`, [`${pc(L.fromHi)} dari high`, L.fromHi > -10 ? 'up' : '']);
    const zn = (a, up) => a.filter((z) => (up ? z.lo >= L.c * 0.99 : z.hi <= L.c * 1.01)).slice(up ? 0 : -2, up ? 2 : undefined);
    const lv = (a) => (a.length ? a.map((x) => `<div class="kv"><span>${px2(x.price)}</span><b>${x.touches}× sentuh · <span class="${tcls(x.price - L.c)}">${pc((x.price / L.c - 1) * 100)}</span></b></div>`).join('') : '<p class="mu">–</p>');
    const dem = zn(A.zones.demand, false), sup = zn(A.zones.supply, true), zt = (a) => (a.length ? a.map((z) => `${px2(z.lo)}–${px2(z.hi)}`).join(' · ') : '–');
    const g = A.groups || {}, GN = { trend: ['Tren', 30], momentum: ['Momentum', 25], structure: ['Struktur', 20], volume: ['Volume', 15], position: ['Posisi', 10] };
    const reasons = [...(A.reasons || [])].filter((r) => r.text).sort((a, b) => b.w - a.w).slice(0, 14);
    return {
      html: `${ctl}<section class="card"><div class="ch"><h3>${esc(code)} · ${tf === 'w' ? 'mingguan' : 'harian'}</h3><span class="t ${A.trendTone || ''}">${esc(A.trend)} · skor ${isNum(A.score) ? A.score : '–'}</span></div>
        <div class="seg" role="tablist" aria-label="Panel indikator"><button class="${sub === 'rsi' ? 'on' : ''}" data-act="an.sub" data-k="rsi">RSI</button><button class="${sub === 'macd' ? 'on' : ''}" data-act="an.sub" data-k="macd">MACD</button><button class="${sub === 'none' ? 'on' : ''}" data-act="an.sub" data-k="none">Tanpa panel</button><button class="${bb ? 'on' : ''}" data-act="an.bb">Bollinger</button></div>
        <div id="an-ch"></div><p class="mu">Garis: MA20 / MA50 / MA200. Data ${U.srcLabel(code)} · bar terakhir ${D(bars[bars.length - 1].t)}.</p></section>
        <section class="card"><div class="ch"><h3>Indikator</h3></div><div class="tw"><table class="tb"><thead><tr><th>Indikator</th><th class="num">Nilai</th><th>Bacaan</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></section>
        <section class="card"><div class="ch"><h3>Struktur, support & resistance</h3></div>${U.row('Struktur harga', esc(st.label))}${st.bos ? U.row('Break of structure', `${st.bos.dir === 'bull' ? 'naik' : 'turun'} di ${px2(st.bos.level)}`) : ''}${st.choch ? U.row('Change of character', st.choch.dir === 'bear' ? '<span class="down">bearish</span>' : '<span class="up">bullish</span>') : ''}
          <div class="col2"><div><h4>Support terdekat</h4>${lv(nr.sup)}</div><div><h4>Resistance terdekat</h4>${lv(nr.res)}</div></div>
          <h4>Zona (heuristik)</h4>${U.row('Demand di bawah harga', zt(dem))}${U.row('Supply di atas harga', zt(sup))}
          ${(A.patterns && A.patterns.length) || (A.cross && A.cross.length) ? `<h4>Pola & persilangan terbaru</h4><div>${[...(A.patterns || []), ...(A.cross || [])].map((p) => chip(p.name)).join('')}</div>` : ''}</section>
        <section class="card"><div class="ch"><h3>Skor teknikal ${isNum(A.score) ? A.score : '–'}/100</h3></div><div class="asps">${Object.entries(GN).map(([key, [nm, w]]) => `<div class="asp"><span class="an">${nm}</span><span class="aw">${w}%</span><span class="ab">${isNum(g[key]) ? U.bar(g[key], 100, toneOf(g[key])) : '<span class="mu">–</span>'}</span><b class="as ${isNum(g[key]) ? toneOf(g[key]) : 'mu'}">${isNum(g[key]) ? n0(g[key]) : '–'}</b></div>`).join('')}</div>
          <ul class="chk-l">${reasons.map((r) => `<li class="${r.part >= 0.66 ? 'ok' : r.part <= 0.34 ? 'no' : 'no mid'}"><i>${r.part >= 0.66 ? '✓' : r.part <= 0.34 ? '✕' : '~'}</i><span>${esc(r.text)}</span></li>`).join('')}</ul>
          <p class="mu">Skor = rata-rata tertimbang dari pemeriksaan di lima kelompok (tren 30, momentum 25, struktur 20, volume 15, posisi 10). Ini bukti pendukung, bukan prediksi arah.</p></section>`,
      after: (root) => { const host = $('#an-ch', root); if (host) U.priceChart(host, code, { bars, k, bb, sub: sub === 'none' ? null : sub, height: 360, n: tf === 'w' ? 80 : 110 }); }
    };
  };
  U.an.reg('ta', taTab);

  /* ================= KUANT (Bagian 24) ================= */
  const qtTab = (c) => {
    const { code, ctx } = c, q = ctx.quant, bars = ctx.bars; if (!bars) return U.needData(code);
    if (!q || q.insufficient) return `<div class="note">Statistik butuh ≥ 30 bar harian (tersedia ${n0(bars.length)}). Muat riwayat yang lebih panjang.</div>`;
    const rf = S.set.rf, bt = q.beta;
    const perf = [['1 bulan', '1M'], ['3 bulan', '3M'], ['6 bulan', '6M'], ['1 tahun', '1T'], ['Tahun berjalan', 'YTD']].map(([l, k]) => `<tr><td>${l}</td><td class="num ${tcls(q.perf[k])}">${pc(q.perf[k])}</td><td class="num ${q.rel && isNum(q.rel[k]) ? tcls(q.rel[k]) : ''}">${q.rel && isNum(q.rel[k]) ? pc(q.rel[k]) : '–'}</td></tr>`).join('');
    const sharpeT = !isNum(q.sharpe) ? '' : q.sharpe >= 1 ? 'imbal hasil per risiko baik' : q.sharpe >= 0 ? 'imbal hasil per risiko sedang' : `kinerja di bawah suku bunga bebas risiko (${n1(rf)}%)`;
    const an = (q.anomalies || []).slice().reverse();
    return {
      html: `<section class="card"><div class="ch"><h3>Statistik ${esc(code)}</h3><span class="mu">${n0(q.n)} bar · ${n1(q.years)} tahun</span></div>
        <div class="stats"><div><b>${n1(q.vol)}%</b><small>volatilitas / tahun</small></div><div><b class="${tcls(q.sharpe)}">${n2(q.sharpe)}</b><small>Sharpe</small></div><div><b class="down">${n1(q.dd.mdd)}%</b><small>drawdown maks</small></div><div><b class="down">${q.var ? n2(q.var.var) + '%' : '–'}</b><small>VaR 95% harian</small></div></div>
        ${U.row('Return total', `<span class="${tcls(q.totalRet)}">${pc(q.totalRet)}</span>`)}${U.row('CAGR', isNum(q.cagr) ? `<span class="${tcls(q.cagr)}">${pc(q.cagr)}</span>` : 'butuh ≥ 6 bulan data')}${U.row('Volatilitas 20 / 60 hari', `${n1(q.vol20)}% / ${n1(q.vol60)}%`)}${U.row('Sortino', n2(q.sortino))}${U.row('Drawdown saat ini', `<span class="${tcls(q.dd.current)}">${n1(q.dd.current)}%</span>`)}${U.row('CVaR 95% (rata-rata hari terburuk)', q.var ? n2(q.var.cvar) + '%' : '–')}${U.row('Gap turun terburuk (1 tahun)', pc(q.worstGap))}
        ${sharpeT ? `<p class="mu">Sharpe ${n2(q.sharpe)}: ${esc(sharpeT)}. Sortino ${n2(q.sortino)} hanya menghukum volatilitas turun. VaR 95%: pada 5% hari terburuk, kerugian harian sekitar ${q.var ? n2(Math.abs(q.var.var)) : '–'}% atau lebih (historis, bukan batas).</p>` : ''}</section>
        <section class="card"><div class="ch"><h3>Kinerja</h3></div><div class="tw"><table class="tb"><thead><tr><th>Periode</th><th class="num">${esc(code)}</th><th class="num">vs IHSG</th></tr></thead><tbody>${perf}</tbody></table></div>
          ${bt ? `<h4>Terhadap IHSG (${n0(q.benchN)} hari bersama)</h4>${U.row('Beta', `${n2(bt.beta)} <small class="mu">${Math.abs(bt.corr) < 0.3 ? 'korelasi rendah — beta kurang bermakna' : bt.beta > 1.2 ? 'lebih bergejolak dari indeks' : bt.beta < 0.8 ? 'lebih defensif dari indeks' : 'sekitar indeks'}</small>`)}${U.row('Korelasi / R²', `${n2(bt.corr)} / ${n2(bt.r2)}`)}${U.row('Alpha tahunan (kasar)', pc(bt.alpha))}` : '<p class="mu">Beta & kinerja relatif butuh data IHSG (muat CSV dengan kode IHSG).</p>'}</section>
        <section class="card"><div class="ch"><h3>Kinerja indeks 100</h3></div><div id="qt-ix"></div><div class="ch"><h3>Drawdown dari puncak</h3></div><div id="qt-dd"></div></section>
        <section class="card"><div class="ch"><h3>Hari tidak biasa (60 hari terakhir)</h3></div>${an.length ? `<div class="tw"><table class="tb"><thead><tr><th>Tanggal</th><th class="num">Return</th><th class="num">z-return</th><th class="num">z-volume</th></tr></thead><tbody>${an.map((a) => `<tr><td>${D(a.t)}</td><td class="num ${tcls(a.ret)}">${pc(a.ret, 2)}</td><td class="num">${n1(a.z)}</td><td class="num">${n1(a.zv)}</td></tr>`).join('')}</tbody></table></div><p class="mu">Ditandai bila |z| ≥ 2,5 terhadap 60 hari terakhir. Cocokkan dengan berita pada tanggal itu.</p>` : '<p class="mu">Tidak ada hari dengan return atau volume ekstrem (|z| ≥ 2,5) dalam 60 hari terakhir.</p>'}</section>
        <div class="note">Semua angka dihitung dari data harga yang Anda muat (historis); tidak memprediksi masa depan. Suku bunga bebas risiko ${n1(rf)}% (ubah di Pengaturan). Backtest strategi ada di TIME MACHINE.</div>`,
      after: (root) => {
        const N = Math.min(bars.length, 250), sl = bars.slice(-N), ih = U.bars('IHSG');
        let a = sl, bb = null; if (ih && ih.length) { const [x, y] = E.align(sl, ih); if (x.length > 20) { a = x; bb = y; } }
        const series = [{ name: code, values: a.map((x) => x.c / a[0].c * 100), color: '#7C6BFF', w: 2 }]; if (bb) series.push({ name: 'IHSG', values: bb.map((x) => x.c / bb[0].c * 100), color: '#8F99AE', w: 1.4 });
        const h1 = $('#qt-ix', root); if (h1) U.lineChart(h1, { series, labels: a.map((x) => F.date(x.t)), base: 100, height: 210, fmt: n0 });
        let pk = -Infinity; const all = bars.slice(-500), dd = all.map((x) => { pk = Math.max(pk, x.c); return (x.c / pk - 1) * 100; });
        const h2 = $('#qt-dd', root); if (h2) U.lineChart(h2, { series: [{ name: 'Drawdown %', values: dd, color: '#E5484D', w: 1.6 }], labels: all.map((x) => F.date(x.t)), base: 0, height: 150, fmt: n0 });
      }
    };
  };
  U.an.reg('qt', qtTab);
})(UI);

/* ===== mods6.js ===== */