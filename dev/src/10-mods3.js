/* MEJA TRADING — TIME MACHINE (replay · backtest · studi sinyal), RISK, BUDGET + util portofolio/disiplin/Claude. */
(function (U) {
  const { E, S, $, $$, esc, fmt: F, chip, row } = U, isNum = E.isNum, mean = E.mean, MOD = U.MOD, rp = U.rp, n0 = E.n0, n1 = E.n1, n2 = E.n2;
  const fb = () => S.set.feeBuy, fs = () => S.set.feeSell, sum = (a) => a.reduce((x, y) => x + (isNum(y) ? y : 0), 0);
  const px2 = (x) => (isNum(x) ? F.px(x) : '–'), pc = (x, d = 1) => (isNum(x) ? F.pct(x, d) : '–');
  const rpc = (x) => (isNum(x) ? F.rp(x) : '–'), small = (x) => (x < 0.1 ? '< 0,1' : n1(x));
  const RSHORT = { business: 'Bisnis', financial: 'Keuangan', liquidity: 'Likuiditas', market: 'Pasar', operational: 'Operasi', regulatory: 'Regulasi', governance: 'Tata kelola', legal: 'Hukum', currency: 'Kurs', rate: 'Suku bunga', commodity: 'Komoditas', customer: 'Pelanggan', supplier: 'Pemasok', dilution: 'Dilusi', valuation: 'Valuasi', execution: 'Eksekusi', geopolitical: 'Geopolitik' };

  /* ---------- util bersama ---------- */
  U.pfRows = () => {
    const cap = S.set.capital || 1;
    const rows = S.pf.map((p) => {
      const px = U.price(p.code), A = U.analysis(p.code), atr = A && !A.insufficient ? A.last.atr : NaN, sh = p.lots * E.LOT, cur = isNum(px) ? px : p.avg, value = sh * cur;
      const cost = sh * p.avg * (1 + fb() / 100), net = isNum(px) ? sh * px * (1 - fs() / 100) : NaN, hasStop = p.stop > 0, stop = hasStop ? p.stop : (isNum(atr) ? cur - 2 * atr : cur * 0.9);
      return { p, code: p.code, px, cur, sh, value, cost, pnl: net - cost, pnlPct: (net - cost) / cost * 100, sector: p.sector || U.sectorOf(p.code) || 'Lainnya', stop, stopAssumed: !hasStop, riskRp: Math.max(0, sh * (cur - stop)), w: value / cap * 100, live: isNum(px) };
    });
    const value = sum(rows.map((r) => r.value)), cost = sum(rows.map((r) => r.cost)), pnl = sum(rows.map((r) => (isNum(r.pnl) ? r.pnl : 0))), openRisk = sum(rows.map((r) => r.riskRp));
    const sectors = {}; rows.forEach((r) => { sectors[r.sector] = (sectors[r.sector] || 0) + r.w; });
    return { rows, value, cost, pnl, openRisk, openRiskPct: openRisk / cap * 100, sectors, cap };
  };
  U.discipline = () => {
    const d = S.man._disc || {}, t0 = U.todayKey(), cap = S.set.capital, limit = cap * (S.set.maxDayLossPct || 3) / 100, sells = S.paper.log.filter((x) => x.side === 'JUAL' && isNum(x.pnl));
    const todayPnl = sum(sells.filter((x) => E.ymd(x.t) === t0).map((x) => x.pnl)), lossToday = Math.max(0, -todayPnl) + (d.dayLoss > 0 ? d.dayLoss : 0);
    let streak = 0; for (const x of sells) { if (x.pnl < 0) streak++; else break; } streak = Math.max(streak, d.streak || 0);
    const maxS = S.set.maxLossStreak || 3, notes = [];
    let label = 'DISIPLIN OK', tone = 'up';
    if (lossToday >= limit) { label = 'BERHENTI HARI INI'; tone = 'down'; notes.push(`Rugi hari ini ${rp(lossToday)} ≥ batas ${rp(limit)} (${n1(S.set.maxDayLossPct)}% modal). Tutup layar, evaluasi besok.`); }
    else if (streak >= maxS) { label = 'JEDA — RUGI BERUNTUN'; tone = 'down'; notes.push(`${streak} transaksi rugi beruntun (batas ${maxS}). Kurangi ukuran atau berhenti dulu.`); }
    else if (lossToday >= 0.6 * limit || streak === maxS - 1) { label = 'WASPADA'; tone = 'warn'; notes.push(lossToday >= 0.6 * limit ? `Rugi hari ini sudah ${n0(lossToday / limit * 100)}% dari batas harian.` : `Satu rugi lagi mencapai batas ${maxS} beruntun.`); }
    return { label, tone, lossToday, limit, streak, maxS, notes };
  };
  U.ctxFor = (code) => {
    const bars = U.bars(code), A = bars ? U.analysis(code) : null, man = S.man[code] || {}, F0 = S.fund[code], fu = F0 ? E.fundamentals(F0) : null, sector = (F0 && F0.sector) || U.sectorOf(code) || '', price = U.price(code);
    const ys = fu ? fu.raw : [], altman = fu && ys.length && sector !== 'Bank' ? E.altman(ys[ys.length - 1]) : null, beneish = fu && ys.length >= 2 ? E.beneish(ys) : null, pio = fu && ys.length >= 2 ? E.piotroski(ys) : null;
    const val = F0 && isNum(price) ? E.valuation(F0, price, man.val || {}) : null, bf = U.brokerFor ? U.brokerFor(code) : { main: null, cons: null }, flowRows = S.flow[code] || [];
    const quant = bars ? E.quant(bars, U.bars('IHSG'), S.set.rf) : null;
    let indAuto = null;
    try { /* Industry Outlook otomatis: momentum 60 hari sektor ini vs IHSG + porsi saham sektor di atas MA50 (hanya data harga ASLI) */
      const peers = (E.UNIVERSE || []).filter((u) => u[2] === sector && u[0]).map((u) => U.seriesOf(u[0]).d).filter((d) => d && d.src && d.src !== 'demo' && d.bars && d.bars.length >= 61), ih = U.bars('IHSG');
      if (sector && peers.length >= 2 && ih && ih.length >= 61) {
        const ret = (b) => (b[b.length - 1].c / b[b.length - 61].c - 1) * 100, avg = (a) => a.reduce((x, y) => x + y, 0) / a.length, sr = avg(peers.map((d) => ret(d.bars))), rel = sr - ret(ih);
        const sh = peers.filter((d) => { const b = d.bars, n = b.length; if (n < 50) return false; let t = 0; for (let i = n - 50; i < n; i++) t += b[i].c; return b[n - 1].c > t / 50; }).length / peers.length;
        indAuto = { score: 50 + rel * 2 + (sh - 0.5) * 30, why: `${peers.length} saham sektor ${sector}: ${sr >= 0 ? '+' : ''}${sr.toFixed(1)}% dalam 60 hari (${rel >= 0 ? 'unggul' : 'tertinggal'} ${Math.abs(rel).toFixed(1)} poin dari IHSG), ${Math.round(sh * 100)}% di atas MA50` };
      }
    } catch (e) { indAuto = null; }
    let mkt = null, rs = null, evt = null;
    try { /* aspek baru: rezim pasar & kekuatan relatif (hanya data harga ASLI), kalender event (bila Kalender termuat) */
      const ihB = U.bars('IHSG'), real = U.srcOf('IHSG') && U.srcOf('IHSG') !== 'demo' && U.srcOf(code) && U.srcOf(code) !== 'demo';
      if (real && E.regime) { mkt = E.regime(ihB); rs = bars ? E.relStr(bars, ihB) : null; }
      if (real && U.cal && U.cal.ok && U.cal.ok()) {
        const evs = U.cal.upcoming(7).filter((e) => e.code === code || e.kind === 'batas'), dv = evs.filter((e) => e.kind === 'div' && e.code === code), bt = evs.filter((e) => e.kind === 'batas');
        evt = dv.length ? { score: 40, why: 'ex-dividen diperkirakan dalam 7 hari — harga biasanya turun sebesar dividen' } : bt.length ? { score: 52, why: 'tenggat laporan keuangan dalam 7 hari — volatilitas bisa naik' } : evs.length ? { score: 55, why: 'ada agenda Anda dalam 7 hari' } : { score: 65, why: 'tidak ada event terjadwal dalam 7 hari' };
      }
    } catch (e) { mkt = rs = evt = null; }
    return { code, mkt, rs, evt, bars, A, quant, adv: bars ? U.adv(code) : NaN, fund: fu, altman, beneish, piotroski: pio, val, fundFlags: fu ? fu.flags : [], manual: man, indAuto, sector, price, news: E.analyzeNews(S.news[code] || [], U.wib(), 90), flowRows, flow: flowRows.length ? E.flowAnalysis(flowRows, bars) : null, broker: bf.main, brokerCons: bf.cons, brokerPeriods: bf.periods || {}, govFlags: man.govFlags || 0, bankKpi: man.bankKpi || null };
  };
  // Minta Claude (kapabilitas sample) menjawab; dialog menampilkan hasil bertahap.
  U.askClaude = async (title, prompt) => {
    const body = document.createElement('div'), out = document.createElement('div'); out.className = 'md'; body.appendChild(out); let ac = null, last = '';
    const ctl = U.modal({ title, body, wide: true, actions: [{ label: 'Salin hasil', keep: true, onClick: () => { if (last) U.copy(last); } }, { label: 'Salin prompt', keep: true, onClick: () => { U.copy(prompt); } }, { label: 'Tutup' }], onClose: () => { if (ac) ac.abort(); } });
    out.innerHTML = '<p class="mu">Menghubungi Claude…</p>';
    let sample = null; try { sample = window.claude && window.claude.use ? await window.claude.use('sample') : null; } catch (e) { sample = null; }
    if (!sample) { out.innerHTML = '<p><b>Analisis Claude hanya tersedia saat halaman dibuka lewat Claude.</b> Di situs web atau berkas offline, gunakan tombol <b>Salin prompt</b>, lalu tempel ke Claude (claude.ai) untuk mendapat analisis yang sama.</p>'; return; }
    ac = new AbortController();
    try {
      const r = await sample(prompt, { signal: ac.signal, cache: false, modelTier: 'default', onText: ({ text }) => { last = text; out.innerHTML = U.md(text); } });
      last = r.text; out.innerHTML = U.md(r.text) + (r.truncated ? '<p class="mu">(jawaban terpotong oleh batas panjang)</p>' : '') + '<p class="mu">Jawaban dibuat AI dari data yang Anda berikan; periksa ulang angkanya. Bukan rekomendasi investasi.</p>';
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      const code = e && e.code; out.innerHTML = `<p class="warn">${code === 'not_granted' ? 'Izin ditolak. Anda bisa menyalin prompt dan menempelkannya ke Claude.' : code === 'rate_limited' ? 'Terlalu banyak permintaan. Coba lagi beberapa saat lagi.' : 'Gagal mendapat jawaban: ' + esc((e && e.message) || String(e))}</p>` + (last ? `<hr>${U.md(last)}` : '');
    }
    return ctl;
  };

  /* ================= TIME MACHINE ================= */
  const TABS = [['rp', 'Replay'], ['bt', 'Backtest'], ['sg', 'Studi sinyal']];
  const rpGet = (code, n) => { let r = U.ui.rp; if (!r || r.code !== code) r = U.ui.rp = { code, idx: Math.max(Math.min(79, n - 1), Math.floor(n * 0.6)), play: false, speed: 1, cash: S.set.capital, lots: 0, avg: 0, trades: [] }; r.idx = Math.max(Math.min(79, n - 1), Math.min(r.idx, n - 1)); return r; };
  const cols = (cs, rows) => `<div class="tw"><table class="tb"><thead><tr><th></th>${cs.map((c) => `<th class="num">${esc(c.h)}</th>`).join('')}</tr></thead><tbody>${rows.map(([l, f]) => `<tr><td>${l}</td>${cs.map((c) => `<td class="num">${f(c.r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const replayTab = (code, bars) => {
    if (bars.length < 90) return `<div class="note">Replay butuh ≥ 90 bar harian (tersedia ${bars.length}). Muat riwayat lebih panjang.</div>`;
    const r = rpGet(code, bars.length), sl = bars.slice(0, r.idx + 1), b = sl[sl.length - 1], pb = sl[sl.length - 2], A = E.analyze(sl, { k: 'rp' }), L = A.last;
    const pl = E.entryPlan(sl, 'swing', { minRR: S.set.minRR, minLiq: 0, feeBuy: fb(), feeSell: fs() }), best = pl.best, eq = r.cash + r.lots * E.LOT * b.c, pnl = eq - S.set.capital;
    const wins = r.trades.filter((t) => t.side === 'sell');
    return `<div class="banner">Hanya data sampai <b>${esc(F.date(b.t))}</b> yang tampil; ${bars.length - 1 - r.idx} bar setelahnya disembunyikan. Latihan: putuskan dulu, baru geser maju.</div>
      <div class="row c"><button class="btn sm" data-act="tm.step" data-d="-5">−5</button><button class="btn sm" data-act="tm.step" data-d="-1">−1</button><button class="btn ${r.play ? 'dng' : 'pri'} sm" data-act="tm.play">${r.play ? '⏸ Jeda' : '▶ Putar'}</button><button class="btn sm" data-act="tm.step" data-d="1">+1</button><button class="btn sm" data-act="tm.step" data-d="5">+5</button>
        <select class="in sm" data-chg="tm.speed" aria-label="Kecepatan">${[1, 2, 5].map((s) => `<option value="${s}" ${r.speed === s ? 'selected' : ''}>${s} bar/dtk</option>`).join('')}</select></div>
      <input type="range" id="f-rpIdx" min="${Math.min(79, bars.length - 1)}" max="${bars.length - 1}" value="${r.idx}" data-chg="tm.seek" aria-label="Posisi tanggal replay">
      <div class="gl"><small>${esc(F.date(bars[Math.min(79, bars.length - 1)].t))}</small><b>${esc(F.date(b.t))}</b><small>${esc(F.date(bars[bars.length - 1].t))}</small></div>
      <div id="tm-ch"></div>
      <div class="stats"><div><b>${px2(b.c)}</b><small>close</small></div><div><b class="${F.tone(b.c - pb.c)}">${pc((b.c / pb.c - 1) * 100, 2)}</b><small>hari ini</small></div><div><b>${isNum(L.rsi) ? n0(L.rsi) : '–'}</b><small>RSI</small></div><div><b>${A.score}</b><small>skor teknikal</small></div></div>
      <p class="mu">Tren: <b class="${A.trendTone}">${esc(A.trend)}</b> · MA20 ${px2(L.ma20)} · MA50 ${px2(L.ma50)} · ATR ${px2(L.atr)} · Vol ${isNum(L.volRatio) ? n1(L.volRatio) + '×' : '–'}</p>
      <section class="card"><div class="ch"><h3>Rencana swing pada tanggal ini</h3></div>${best ? `<p><b>${esc(best.name)}</b> ${chip(best.verdict, best.verdict === 'SIAP' ? 'ok' : 'warn')}</p><p class="mu">Zona ${px2(best.zone[0])}–${px2(best.zone[1])} · Stop ${px2(best.stop)} · T1 ${px2(best.targets[0].px)} · R/R ${n1(best.rr)}</p>` : '<p class="mu">Tidak ada setup yang memenuhi syarat pada tanggal ini.</p>'}</section>
      <section class="card"><div class="ch"><h3>Latihan transaksi</h3><button class="btn sm" data-act="tm.reset">Reset</button></div>
        <div class="row">${U.inp('rpLots', 'Lot', '1', { cls: 's', nochg: 1 })}<button class="btn pri" data-act="tm.buy">Beli di close</button><button class="btn dng" data-act="tm.sell" ${r.lots ? '' : 'disabled'}>Jual semua</button></div>
        <div class="stats"><div><b>${n0(r.lots)}</b><small>lot dimiliki${r.lots ? ' @ ' + px2(r.avg) : ''}</small></div><div><b>${rpc(r.cash)}</b><small>kas</small></div><div><b class="${F.tone(pnl)}">${rpc(pnl)}</b><small>P&amp;L (mark-to-market)</small></div><div><b>${wins.length}</b><small>penjualan</small></div></div>
        ${r.trades.length ? `<div class="tw"><table class="tb"><thead><tr><th>Tanggal</th><th>Aksi</th><th class="num">Lot</th><th class="num">Harga</th><th class="num">P&amp;L</th></tr></thead><tbody>${r.trades.slice().reverse().map((t) => `<tr><td>${esc(F.date(t.t))}</td><td>${chip(t.side === 'buy' ? 'BELI' : 'JUAL', t.side === 'buy' ? 'info' : '')}</td><td class="num">${n0(t.lots)}</td><td class="num">${px2(t.px)}</td><td class="num ${F.tone(t.pnl)}">${isNum(t.pnl) ? rp(t.pnl) : '–'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mu">Belum ada transaksi latihan. Eksekusi di harga close tanggal ini + slippage; biaya beli/jual dari Pengaturan.</p>'}</section>`;
  };
  const btRes = (code, bars) => {
    const key = S.pref.btKey || 'ma_cross', st = E.STRATS[key], params = {}; st.params.forEach(([k, , lo, hi]) => { const v = U.val(`bt_${key}_${k}`, st.defaults[k]); params[k] = Math.max(lo, Math.min(hi, v)); });
    const stopAtr = U.val('btStop', 0), split = S.pref.btSplit === false ? 0 : 0.7;
    return { key, st, params, res: E.backtest(bars, key, params, { feeBuy: fb(), feeSell: fs(), slip: S.set.slip, capital: S.set.capital, stopAtr: stopAtr > 0 ? stopAtr : 0, split }) };
  };
  const backtestTab = (code, bars) => {
    const { key, st, params, res } = btRes(code, bars);
    const sel = `<select class="in" data-chg="tm.bt" aria-label="Strategi">${Object.entries(E.STRATS).map(([k, s]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`;
    let out = '';
    if (res.error) out = `<div class="note">${esc(res.error)}</div>`;
    else {
      const f = res.full, c = [{ h: 'Strategi', r: f }, { h: 'Buy & Hold', r: res.bh }]; if (res.ins) c.push({ h: 'In-sample', r: res.ins }, { h: 'Out-of-sample', r: res.oos }, { h: 'B&H OOS', r: res.bhOos });
      out = `<div class="stats"><div><b class="${F.tone(f.total)}">${pc(f.total)}</b><small>total return</small></div><div><b class="${F.tone(f.total - res.bh.total)}">${pc(f.total - res.bh.total)}</b><small>vs buy &amp; hold (poin)</small></div><div><b class="down">${pc(f.mdd)}</b><small>drawdown maks</small></div><div><b>${f.nTrades}</b><small>transaksi</small></div></div>
        <div id="bt-ch"></div>
        ${cols(c, [['Total return', (r) => pc(r.total)], ['CAGR', (r) => pc(r.cagr)], ['Drawdown maks', (r) => pc(r.mdd)], ['Sharpe', (r) => (isNum(r.sharpe) ? n2(r.sharpe) : '–')], ['Win rate', (r) => (isNum(r.win) ? n0(r.win) + '%' : '–')], ['Profit factor', (r) => (r.pf === Infinity ? '∞' : isNum(r.pf) ? n2(r.pf) : '–')], ['Rata-rata/transaksi', (r) => pc(r.avg, 2)], ['Eksposur', (r) => (isNum(r.exposure) ? n0(r.exposure) + '%' : '–')], ['Transaksi', (r) => r.nTrades]])}
        ${res.warn.map((w) => `<p class="${/Backtest memakai/.test(w) ? 'mu' : 'warn'}">${/Backtest memakai/.test(w) ? '' : '⚠ '}${esc(w)}</p>`).join('')}
        <h4>Transaksi terakhir</h4><div class="tw"><table class="tb"><thead><tr><th>Masuk</th><th>Keluar</th><th class="num">Harga masuk</th><th class="num">Harga keluar</th><th class="num">Return</th><th class="num">Bar</th></tr></thead><tbody>${f.trades.slice(-12).reverse().map((t) => `<tr><td>${esc(F.date(t.t0))}</td><td>${t.open ? chip('masih terbuka', 'info') : esc(F.date(t.t1)) + (t.why === 'stop' ? ' ' + chip('stop', 'bad') : '')}</td><td class="num">${px2(t.px0)}</td><td class="num">${px2(t.px1)}</td><td class="num ${F.tone(t.ret)}">${pc(t.ret, 1)}</td><td class="num">${t.bars}</td></tr>`).join('') || '<tr><td colspan="6" class="mu">Tidak ada transaksi.</td></tr>'}</tbody></table></div>`;
    }
    return `<section class="card"><div class="ch"><h3>Strategi</h3></div>${sel}<p class="mu">${esc(st.desc)}</p>
      <div class="row">${st.params.map(([k, label]) => U.inp(`bt_${key}_${k}`, label, params[k], { cls: 's' })).join('')}${U.inp('btStop', 'Stop ATR (×; 0 = tanpa)', 0, { cls: 's' })}</div>
      <label class="chk"><input type="checkbox" data-chg="tm.split" ${S.pref.btSplit === false ? '' : 'checked'}> Pisahkan 70% in-sample / 30% out-of-sample (deteksi overfit)</label>
      <p class="mu">Sinyal dihitung di penutupan, eksekusi di <b>open bar berikutnya</b> (tanpa melihat masa depan), biaya ${n2(fb())}% / ${n2(fs())}%, slippage ${n0(S.set.slip)} tick, hanya posisi beli.</p></section>${out}`;
  };
  const signalTab = (code, bars) => {
    const key = S.pref.sgKey || 'breakout20', r = E.signalStudy(bars, key);
    const sel = `<select class="in" data-chg="tm.sg" aria-label="Sinyal">${Object.entries(E.SIGNALS).map(([k, s]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`;
    let out = '';
    if (r.error) out = `<div class="note">${esc(r.error)}</div>`;
    else out = `<p>Ditemukan <b>${r.n}</b> kejadian independen (jarak ≥ 5 bar) pada ${esc(code)}.</p>${r.n < 20 ? '<p class="warn">⚠ Sampel kecil (< 20): angka di bawah belum andal.</p>' : ''}
      <div class="tw"><table class="tb"><thead><tr><th>Horizon</th><th class="num">n</th><th class="num">Rata-rata</th><th class="num">Median</th><th class="num">Hit rate</th><th class="num">Terburuk</th><th class="num">Terbaik</th><th class="num">Dasar*</th><th class="num">Selisih</th></tr></thead><tbody>${r.fwd.map((x, i) => `<tr><td>${x.h} hari</td><td class="num">${x.n}</td><td class="num ${F.tone(x.mean)}">${pc(x.mean, 2)}</td><td class="num">${pc(x.median, 2)}</td><td class="num">${isNum(x.hit) ? n0(x.hit) + '%' : '–'}</td><td class="num down">${pc(x.worst, 1)}</td><td class="num up">${pc(x.best, 1)}</td><td class="num mu">${pc(r.base[i].mean, 2)}</td><td class="num ${F.tone(x.mean - r.base[i].mean)}">${pc(x.mean - r.base[i].mean, 2)}</td></tr>`).join('')}</tbody></table></div>
      <p class="mu">*Dasar = rata-rata return semua hari pada saham yang sama. Selisih positif berarti sinyal lebih baik dari sekadar membeli di hari acak, bukan jaminan ke depan. Tanpa biaya transaksi; kejadian yang tumpang-tindih sudah dibuang.</p>`;
    return `<section class="card"><div class="ch"><h3>Statistik return setelah sinyal</h3></div>${sel}</section>${out}`;
  };
  MOD('replay', {
    render(root) {
      const code = S.active, bars = U.bars(code), tab = S.pref.tmTab || 'rp';
      let body = !bars ? U.needData(code) : tab === 'rp' ? replayTab(code, bars) : tab === 'bt' ? backtestTab(code, bars) : signalTab(code, bars);
      root.innerHTML = `${U.head('replay')}<div class="pad">${U.tickerBar()}${U.simBanner(code)}<div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button class="tab${k === tab ? ' on' : ''}" data-act="tm.tab" data-k="${k}">${l}</button>`).join('')}</div>${body}
        <div class="note">Time Machine melatih penilaian dengan data masa lalu. Hasil historis tidak menjamin masa depan; strategi yang bagus di satu saham/periode sering gagal di tempat lain.</div></div>`;
      if (!bars) return;
      if (tab === 'rp' && bars.length >= 90) { const r = rpGet(code, bars.length), host = $('#tm-ch', root); if (host) U.priceChart(host, code, { bars: bars.slice(0, r.idx + 1), k: 'rp', marks: r.trades.map((t) => ({ i: t.i, side: t.side })), sub: 'rsi', height: 330, n: 70 }); }
      if (tab === 'bt') { const { res } = btRes(code, bars), host = $('#bt-ch', root); if (host && !res.error) U.lineChart(host, { series: [{ name: 'Strategi', values: res.full.eq, color: '#7C6BFF', w: 2 }, { name: 'Buy&Hold', values: res.bh.eq, color: '#8F99AE', w: 1.4 }], labels: bars.map((b) => F.date(b.t)), base: 100, split: res.sp, height: 220, fmt: n0 }); }
    },
    tick() { const r = U.ui.rp; if (!r || !r.play || (S.pref.tmTab || 'rp') !== 'rp') return; const b = U.bars(r.code); if (!b || r.idx >= b.length - 1) { r.play = false; U.rerender(); return; } r.idx = Math.min(b.length - 1, r.idx + r.speed); U.rerender(); }
  });
  U.act('tm.tab', (el) => { S.pref.tmTab = el.dataset.k; if (U.ui.rp) U.ui.rp.play = false; U.save(); U.rerender(); });
  U.act('tm.step', (el) => { const b = U.bars(S.active); if (!b) return; const r = rpGet(S.active, b.length); r.play = false; r.idx += +el.dataset.d; U.rerender(); });
  U.act('tm.seek', (el) => { const b = U.bars(S.active); if (!b) return; const r = rpGet(S.active, b.length); r.idx = +el.value; U.rerender(); });
  U.act('tm.play', () => { const b = U.bars(S.active); if (!b) return; const r = rpGet(S.active, b.length); if (r.idx >= b.length - 1) r.idx = Math.floor(b.length * 0.6); r.play = !r.play; U.rerender(); });
  U.act('tm.speed', (el) => { const b = U.bars(S.active); if (!b) return; rpGet(S.active, b.length).speed = +el.value; });
  U.act('tm.reset', () => { delete U.ui.rp; U.rerender(); });
  U.act('tm.buy', () => {
    const b = U.bars(S.active); if (!b) return; const r = rpGet(S.active, b.length), bar = b[r.idx], lots = Math.floor(U.fval('rpLots', 1)), px = U.slipBuy(bar.c), cost = lots * E.LOT * px * (1 + fb() / 100);
    if (!(lots > 0)) { U.toast('Isi jumlah lot.', 'warn'); return; } if (cost > r.cash) { U.toast(`Kas latihan tidak cukup (butuh ${rp(cost)}).`, 'warn'); return; }
    r.avg = (r.avg * r.lots + px * lots) / (r.lots + lots); r.lots += lots; r.cash -= cost; r.trades.push({ i: r.idx, t: bar.t, side: 'buy', px, lots }); U.rerender();
  });
  U.act('tm.sell', () => {
    const b = U.bars(S.active); if (!b) return; const r = rpGet(S.active, b.length); if (!r.lots) return; const bar = b[r.idx], px = U.slipSell(bar.c), proceeds = r.lots * E.LOT * px * (1 - fs() / 100), basis = r.lots * E.LOT * r.avg * (1 + fb() / 100);
    r.trades.push({ i: r.idx, t: bar.t, side: 'sell', px, lots: r.lots, pnl: proceeds - basis }); r.cash += proceeds; r.lots = 0; r.avg = 0; U.rerender();
  });
  U.act('tm.bt', (el) => { S.pref.btKey = el.value; U.save(); U.rerender(); });
  U.act('tm.sg', (el) => { S.pref.sgKey = el.value; U.save(); U.rerender(); });
  U.act('tm.split', (el) => { S.pref.btSplit = !!el.checked; U.save(); U.rerender(); });

  /* ================= RISK ================= */
  const lvChip = (l) => chip(l || '–', l === 'Tinggi' ? 'bad' : l === 'Sedang' ? 'warn' : l === 'Rendah' ? 'ok' : '');
  const L3 = ['', 'Rendah', 'Sedang', 'Tinggi'];
  MOD('risk', {
    render(root) {
      const code = S.active, bars = U.bars(code), A = bars ? U.analysis(code) : null, L = A && !A.insufficient ? A.last : null, px = U.price(code), atr = L ? L.atr : NaN, man = S.man[code] = S.man[code] || {};
      const defEntry = isNum(px) ? px : '', defStop = isNum(px) && isNum(atr) ? E.roundTick(px - 2 * atr, 'down') : '';
      const cap = U.val('rkCap', S.set.capital), rk = U.val('rkRisk', S.set.riskPct), entry = U.val('rkEntry_' + code, defEntry), stop = U.val('rkStop_' + code, defStop);
      const sz = E.sizePosition({ capital: cap, riskPct: rk, entry, stop, feeBuy: fb(), feeSell: fs(), cash: S.set.cash });
      const net = (p) => sz.shares * (p * (1 - fs() / 100) - entry * (1 + fb() / 100)), R1 = entry - stop, adv = bars ? U.adv(code) : NaN, posVal = sz.shares * entry;
      const calc = `<section class="card"><div class="ch"><h3>Kalkulator ukuran posisi</h3></div><div class="row">${U.inp('rkCap', 'Modal (Rp)', n0(S.set.capital))}${U.inp('rkRisk', 'Risiko/trade (%)', S.set.riskPct, { cls: 's' })}</div><div class="row">${U.inp('rkEntry_' + code, 'Entry', defEntry)}${U.inp('rkStop_' + code, 'Stop', defStop)}</div>
        <div class="row"><button class="btn sm" data-act="rk.fromEntry">Isi dari ENTRY (swing)</button>${[1, 1.5, 2, 3].map((k) => `<button class="btn sm" data-act="rk.atr" data-k="${k}">Stop −${k} ATR</button>`).join('')}</div>
        ${sz.lots ? `<div class="stats"><div><b>${n0(sz.lots)}</b><small>lot (${n0(sz.shares)} lembar)</small></div><div><b>${rpc(sz.cost)}</b><small>nilai beli</small></div><div><b>${rpc(sz.riskRp)}</b><small>risiko (${n2(sz.riskPctReal)}% modal)</small></div><div><b>${n1(sz.posPct)}%</b><small>dari modal</small></div></div>
        <div class="tw"><table class="tb"><thead><tr><th>Skenario</th><th class="num">Harga</th><th class="num">P&amp;L bersih</th></tr></thead><tbody><tr><td>Kena stop</td><td class="num">${px2(stop)}</td><td class="num down">${rp(sz.shares * (stop * (1 - fs() / 100) - entry * (1 + fb() / 100)))}</td></tr>${[1, 2, 3].map((k) => `<tr><td>${k}R</td><td class="num">${px2(E.roundTick(entry + k * R1, 'down'))}</td><td class="num up">${rp(net(E.roundTick(entry + k * R1, 'down')))}</td></tr>`).join('')}</tbody></table></div>
        <p class="mu">Harga impas ${px2(E.roundTick(E.breakEven(entry, fb(), fs()), 'up'))} (biaya ${n2(fb() + fs())}% pulang-pergi). ${sz.note ? esc(sz.note) : ''}</p>
        ${sz.posPct > S.set.maxPosPct ? `<p class="warn">⚠ ${n1(sz.posPct)}% modal melewati batas ${n0(S.set.maxPosPct)}% per saham.</p>` : ''}
        ${isNum(adv) && posVal > 0 ? `<p class="${posVal / adv > 0.05 ? 'warn' : 'mu'}">Likuiditas: nilai transaksi rata-rata ${U.fmt.rp(adv)}/hari; posisi ini ${small(posVal / adv * 100)}% darinya, ≈ ${small(posVal / (0.1 * adv))} hari untuk keluar di 10% volume.</p>` : ''}` : `<p class="warn">${esc(sz.note || 'Isi entry dan stop.')}</p>`}</section>`;
      // risiko saham
      let quant = '', Q = null; if (bars) { Q = E.quant(bars, U.bars('IHSG'), S.set.rf); }
      if (!bars) quant = U.needData(code);
      else if (Q.insufficient) quant = '<div class="note">Data terlalu sedikit untuk statistik risiko (butuh ≥ 30 bar).</div>';
      else { const vt = (v, hi, md) => (v >= hi ? 'down' : v >= md ? 'warn' : 'up');
        quant = `<div class="stats"><div><b class="${vt(Q.vol, 45, 28)}">${n0(Q.vol)}%</b><small>volatilitas/tahun</small></div><div><b>${isNum(atr) && isNum(px) ? n1(atr / px * 100) + '%' : '–'}</b><small>ATR/harga</small></div><div><b class="down">${pc(Q.dd.mdd, 0)}</b><small>drawdown maks</small></div><div><b>${Q.var ? pc(Q.var.var, 1) : '–'}</b><small>VaR 95% 1 hari</small></div></div>
        <p class="mu">Vol 20/60 hari: ${isNum(Q.vol20) ? n0(Q.vol20) : '–'}% / ${isNum(Q.vol60) ? n0(Q.vol60) : '–'}% · CVaR ${Q.var ? pc(Q.var.cvar, 1) : '–'} · gap turun terburuk 1 tahun ${pc(Q.worstGap, 1)}${Q.beta ? ` · beta vs IHSG ${n2(Q.beta.beta)} (korelasi ${n2(Q.beta.corr)}, ${Q.beta.n} hari)` : ' · beta: butuh data IHSG'}.</p>`; }
      // portofolio
      const PF = U.pfRows(), flagRows = PF.rows.filter((r) => r.w > S.set.maxPosPct), secBad = Object.entries(PF.sectors).filter(([, w]) => w > S.set.maxSectorPct), orl = S.set.maxOpenRiskPct || 6;
      let corr = '';
      { const codes = [...new Set(S.pf.map((p) => p.code))].filter((c) => (U.bars(c) || []).length >= 60); if (codes.length >= 2) { const map = {}; codes.forEach((c) => { map[c] = U.bars(c); }); const cm = E.corrMatrix(map), hi = [];
        cm.keys.forEach((a, i) => cm.keys.forEach((b, j) => { if (j > i && cm.M[i][j] >= 0.8) hi.push(`${a}–${b} (${n2(cm.M[i][j])})`); }));
        corr = `<h4>Korelasi return harian</h4><div class="tw"><table class="tb cm"><thead><tr><th></th>${cm.keys.map((k) => `<th class="num">${esc(k)}</th>`).join('')}</tr></thead><tbody>${cm.keys.map((a, i) => `<tr><td><b>${esc(a)}</b></td>${cm.M[i].map((v, j) => `<td class="num" style="background:color-mix(in srgb,var(--${v >= 0 ? 'down' : 'up'}) ${isNum(v) && i !== j ? Math.round(Math.abs(v) * 45) : 0}%,var(--surface))">${isNum(v) ? n2(v) : '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${hi.length ? `<p class="warn">⚠ Korelasi tinggi (≥ 0,8): ${esc(hi.join(', '))} — diversifikasi semu; risiko bergerak bersamaan.</p>` : '<p class="mu">Tidak ada pasangan dengan korelasi ≥ 0,8.</p>'}`; } }
      const pfHtml = PF.rows.length ? `<div class="stats"><div><b>${U.fmt.rp(PF.value)}</b><small>nilai posisi</small></div><div><b class="${PF.openRiskPct > orl ? 'down' : ''}">${n1(PF.openRiskPct)}%</b><small>risiko terbuka (batas ${n0(orl)}%)</small></div><div><b>${n0(PF.rows.length)}</b><small>posisi</small></div><div><b>${n0(Object.keys(PF.sectors).length)}</b><small>sektor</small></div></div>
        <div class="tw"><table class="tb"><thead><tr><th>Kode</th><th>Sektor</th><th class="num">Bobot</th><th class="num">Risiko ke stop</th></tr></thead><tbody>${PF.rows.map((r) => `<tr><td><b>${esc(r.code)}</b></td><td>${esc(r.sector)}</td><td class="num ${r.w > S.set.maxPosPct ? 'down' : ''}">${n1(r.w)}%</td><td class="num">${rp(r.riskRp)}<br><small class="mu">${n2(r.riskRp / PF.cap * 100)}% modal${r.stopAssumed ? ' · stop asumsi 2×ATR' : ''}</small></td></tr>`).join('')}</tbody></table></div>
        ${flagRows.length ? `<p class="warn">⚠ Melewati batas per saham ${n0(S.set.maxPosPct)}%: ${esc(flagRows.map((r) => r.code).join(', '))}.</p>` : ''}${secBad.length ? `<p class="warn">⚠ Sektor melewati ${n0(S.set.maxSectorPct)}%: ${esc(secBad.map(([s, w]) => `${s} ${n0(w)}%`).join(', '))}.</p>` : ''}${PF.openRiskPct > orl ? `<p class="warn">⚠ Risiko terbuka ${n1(PF.openRiskPct)}% melewati batas ${n0(orl)}% modal.</p>` : ''}${corr}` : U.empty('Portofolio kosong. Tambahkan posisi di BUDGET.', '<button class="btn pri" data-act="nav" data-to="budget">Buka BUDGET</button>');
      // matriks risiko Bagian 17
      const ctx = bars ? U.ctxFor(code) : null, auto = ctx ? E.riskAuto(ctx) : {}, risks = man.risks || {};
      const items = E.RISK_TYPES.map((t) => { const u = risks[t.id] || {}, a = auto[t.id] || {}, p = u.p || 0, i = u.i || 0; return { t, p, i, a, lv: E.riskLevel(p, i), note: u.note || '' }; });
      const cnt = { Tinggi: 0, Sedang: 0, Rendah: 0 }; items.forEach((x) => { if (x.lv) cnt[x.lv]++; });
      const rated = items.filter((x) => x.lv), top = rated.slice().sort((a, b) => b.p * b.i - a.p * a.i).filter((x) => x.p * x.i >= 6).slice(0, 4);
      const heat = `<div class="hm" role="img" aria-label="Peta panas risiko: probabilitas terhadap dampak">${[3, 2, 1].map((p) => `<div class="ax">${L3[p]}</div>${[1, 2, 3].map((i) => { const here = rated.filter((x) => x.p === p && x.i === i), lv = E.riskLevel(p, i); return `<div class="cell ${lv === 'Tinggi' ? 'hi' : lv === 'Sedang' ? 'md' : 'lo'}">${here.map((x) => `<span>${esc(RSHORT[x.t.id] || x.t.name)}</span>`).join('')}</div>`; }).join('')}`).join('')}<div class="ax"></div><div class="xl">Dampak rendah</div><div class="xl">sedang</div><div class="xl">tinggi</div></div><p class="mu hm-cap">Sumbu tegak: probabilitas. Tingkat = probabilitas × dampak (≥ 6 tinggi, 3–4 sedang, ≤ 2 rendah).</p>`;
      const sel = (id, f, v, label) => `<select class="in" aria-label="${label}" data-chg="rk.set" data-id="${id}" data-f="${f}"><option value="">${label}</option>${[1, 2, 3].map((n) => `<option value="${n}" ${v === n ? 'selected' : ''}>${label} ${L3[n].toLowerCase()}</option>`).join('')}</select>`;
      const matrix = `<div class="row c"><button class="btn sm pri" data-act="rk.auto">Isi otomatis dari data</button><button class="btn sm" data-act="rk.clear">Kosongkan</button></div>
        <p class="mu">Tinggi <b>${cnt.Tinggi}</b> · Sedang <b>${cnt.Sedang}</b> · Rendah <b>${cnt.Rendah}</b> · belum dinilai <b>${items.length - rated.length}</b></p>
        ${rated.length ? heat : ''}${top.length ? `<p class="warn"><b>Prioritas:</b> ${top.map((x) => esc((RSHORT[x.t.id] || x.t.name) + (x.note ? ' (' + x.note + ')' : ''))).join(', ')}. ${top.some((x) => !x.note) ? 'Tulis mitigasi untuk tiap risiko tinggi.' : ''}</p>` : ''}
        ${items.map((x) => `<div class="rk"><div class="rk-h"><b>${esc(x.t.name)}</b>${lvChip(x.lv)}</div><small class="mu">${esc(x.t.hint)}${x.a.why ? ' · <i>saran data: ' + esc(x.a.why) + '</i>' : ''}</small>
          <div class="rk-c">${sel(x.t.id, 'p', x.p, 'Prob.')}${sel(x.t.id, 'i', x.i, 'Dampak')}</div>${x.p || x.i || x.note ? `<input class="in rk-n" aria-label="Mitigasi ${esc(x.t.name)}" data-chg="rk.set" data-id="${x.t.id}" data-f="note" value="${esc(x.note)}" placeholder="Mitigasi / catatan (mis. batasi 10% portofolio)">` : ''}</div>`).join('')}`;
      // disiplin
      const D = U.discipline(), dd = S.man._disc || {};
      const disc = `<div class="verdict ${D.tone === 'up' ? 'up' : D.tone === 'down' ? 'down' : 'warn'}"><b>${esc(D.label)}</b><span>Rugi hari ini ${rp(D.lossToday)} dari batas ${rp(D.limit)} · rugi beruntun ${D.streak}/${D.maxS}</span></div>${D.notes.map((n) => `<p class="warn">${esc(n)}</p>`).join('')}
        <div class="row"><label class="fld">Rugi hari ini di luar PAPER (Rp)<input class="in" id="f-dsLoss" inputmode="decimal" data-chg="rk.disc" data-k="dayLoss" value="${esc(dd.dayLoss || '')}" placeholder="0"></label><label class="fld s">Rugi beruntun<input class="in" id="f-dsStreak" inputmode="numeric" data-chg="rk.disc" data-k="streak" value="${esc(dd.streak || '')}" placeholder="0"></label></div>
        <p class="mu">Batas diatur di Pengaturan (rugi harian ${n1(S.set.maxDayLossPct)}% modal, ${S.set.maxLossStreak} rugi beruntun). Transaksi PAPER yang rugi dihitung otomatis.</p>`;
      root.innerHTML = `${U.head('risk')}<div class="pad">${U.tickerBar()}${U.simBanner(code)}${calc}
        <section class="card"><div class="ch"><h3>Risiko ${esc(code)}</h3></div>${quant}</section>
        <section class="card"><div class="ch"><h3>Risiko portofolio</h3></div>${pfHtml}</section>
        <section class="card"><div class="ch"><h3>Matriks risiko ${esc(code)} (Bagian 17)</h3></div>${bars ? matrix : U.needData(code)}</section>
        <section class="card"><div class="ch"><h3>Disiplin</h3></div>${disc}</section>
        <div class="note">Ukuran posisi memakai risiko tetap per transaksi: lot = (modal × risiko%) ÷ (jarak ke stop + biaya). Stop adalah batas rencana, bukan jaminan: gap dan ARB bisa membuat rugi lebih besar dari rencana.</div></div>`;
    }
  });
  U.act('rk.fromEntry', () => {
    const b = U.bars(S.active); if (!b) return; const pl = E.entryPlan(b, 'swing', { minRR: S.set.minRR, minLiq: 0 }), s = pl.best || (pl.setups || []).find((x) => x.valid);
    if (!s) { U.toast('Tidak ada setup swing yang valid saat ini.', 'warn'); return; } U.ui['rkEntry_' + S.active] = s.entry; U.ui['rkStop_' + S.active] = s.stop; U.rerender();
  });
  U.act('rk.atr', (el) => { const A = U.analysis(S.active); if (!A || A.insufficient) return; const e = U.fval('rkEntry_' + S.active, U.price(S.active)); U.ui['rkStop_' + S.active] = E.roundTick(e - (+el.dataset.k) * A.last.atr, 'down'); U.rerender(); });
  U.act('rk.set', (el) => { const m = S.man[S.active] = S.man[S.active] || {}; m.risks = m.risks || {}; const r = m.risks[el.dataset.id] = m.risks[el.dataset.id] || {}, f = el.dataset.f; if (f === 'note') r.note = el.value; else r[f] = +el.value || 0; U.save(); U.rerender(); });
  U.act('rk.auto', () => { const m = S.man[S.active] = S.man[S.active] || {}; m.risks = m.risks || {}; const auto = E.riskAuto(U.ctxFor(S.active)); let k = 0; for (const id in auto) { const r = m.risks[id] = m.risks[id] || {}; if (!r.p && !r.i) { r.p = auto[id].p; r.i = auto[id].i; k++; } } U.save(); U.toast(k ? `${k} risiko diisi dari data (periksa & sesuaikan)` : 'Tidak ada isian baru; data belum cukup atau sudah terisi', k ? 'ok' : 'info'); U.rerender(); });
  U.act('rk.clear', async () => { if (await U.confirm('Kosongkan semua penilaian risiko untuk ' + S.active + '?', 'Kosongkan')) { (S.man[S.active] = S.man[S.active] || {}).risks = {}; U.save(); U.rerender(); } });
  U.act('rk.disc', (el) => { const d = S.man._disc = S.man._disc || {}, v = U.num(el.value); d[el.dataset.k] = isNum(v) && v > 0 ? v : 0; U.save(); U.rerender(); });

  /* ================= BUDGET ================= */
  const SETF = [['capital', 'Modal total (Rp)'], ['cash', 'Kas tersedia (Rp)'], ['riskPct', 'Risiko per trade (%)'], ['feeBuy', 'Fee beli (%)'], ['feeSell', 'Fee jual (%)'], ['slip', 'Slippage (tick)'], ['maxPosPct', 'Maks. per saham (% modal)'], ['maxSectorPct', 'Maks. per sektor (% modal)']];
  const HOR = [['trading', 'Trading (intraday)'], ['swing', 'Swing (hari–minggu)'], ['position', 'Position (bulan)'], ['investasi', 'Investasi (> 1 tahun)']];
  MOD('budget', {
    render(root) {
      const code = U.fval('bdCode', S.active) === S.active ? S.active : S.active, px = U.price(S.active), PF = U.pfRows();
      const bcode = String(U.ui.bdCode || S.active).toUpperCase().trim(), bpx = U.val('bdPx_' + bcode, isNum(U.price(bcode)) ? U.price(bcode) : NaN), blots = U.val('bdLots', 1), stopPct = U.val('bdStopPct', 5), tpPct = U.val('bdTpPct', 10);
      const val = bpx * blots * E.LOT, feeB = val * fb() / 100, total = val + feeB, be = isNum(bpx) ? E.breakEven(bpx, fb(), fs()) : NaN, afford = isNum(bpx) && bpx > 0 ? Math.floor(S.set.cash / (bpx * E.LOT * (1 + fb() / 100))) : NaN;
      const pnlAt = (pct) => blots * E.LOT * (bpx * (1 + pct / 100) * (1 - fs() / 100) - bpx * (1 + fb() / 100));
      const calc = `<section class="card"><div class="ch"><h3>Kalkulator beli</h3></div><div class="row"><label class="fld s">Kode<input class="in code" id="f-bdCode" data-bind="bdCode" data-chg="redraw" value="${esc(bcode)}" maxlength="6"></label>${U.inp('bdPx_' + bcode, 'Harga', isNum(U.price(bcode)) ? U.price(bcode) : '')}${U.inp('bdLots', 'Lot', 1, { cls: 's' })}</div>
        ${isNum(bpx) && blots > 0 ? `<div class="stats"><div><b>${rpc(val)}</b><small>nilai transaksi</small></div><div><b>${rpc(feeB)}</b><small>fee beli ${n2(fb())}%</small></div><div><b>${rpc(total)}</b><small>total dibayar</small></div><div><b>${n1(total / S.set.capital * 100)}%</b><small>dari modal</small></div></div>
        <p class="mu">Harga impas ${px2(E.roundTick(be, 'up'))} (+${n2((be / bpx - 1) * 100)}%). Kas Anda cukup untuk maks. <b>${n0(afford)} lot</b>${total > S.set.cash ? ' — <b class="warn">dana tidak cukup untuk jumlah ini</b>' : ''}.</p>
        <div class="row">${U.inp('bdStopPct', 'Stop (−%)', 5, { cls: 's' })}${U.inp('bdTpPct', 'Target (+%)', 10, { cls: 's' })}</div><p class="mu">Bersih setelah biaya: kena stop <b class="down">${rp(pnlAt(-stopPct))}</b> (${n2(pnlAt(-stopPct) / S.set.capital * 100)}% modal) · capai target <b class="up">${rp(pnlAt(tpPct))}</b> · R/R ${n1(tpPct / stopPct)}.</p>` : '<p class="mu">Isi kode, harga, dan lot.</p>'}</section>`;
      const setf = `<section class="card"><div class="ch"><h3>Modal &amp; aturan</h3></div><div class="grid2">${SETF.map(([k, l]) => `<label class="fld">${l}<input class="in" id="f-set_${k}" inputmode="decimal" data-chg="bd.set" data-k="${k}" value="${esc(k === 'capital' || k === 'cash' ? n0(S.set[k]) : String(S.set[k]).replace('.', ','))}"></label>`).join('')}</div><p class="mu">Dipakai oleh ENTRY, RISK, PAPER, dan EXIT. Fee default 0,15% beli / 0,25% jual perkiraan umum broker; sesuaikan dengan broker Anda.</p></section>`;
      const tbl = PF.rows.length ? `<div class="tw"><table class="tb"><thead><tr><th>Kode</th><th class="num">Lot</th><th class="num">Avg</th><th class="num">Harga</th><th class="num">Nilai</th><th class="num">P&amp;L</th><th class="num">Bobot</th><th></th></tr></thead><tbody>${PF.rows.map((r) => `<tr><td><b>${esc(r.code)}</b><br><small class="mu">${esc(r.sector)}${r.p.horizon ? ' · ' + esc(r.p.horizon) : ''}</small></td><td class="num">${n0(r.p.lots)}</td><td class="num">${px2(r.p.avg)}</td><td class="num">${r.live ? px2(r.px) : '–'}</td><td class="num">${U.fmt.rp(r.value)}</td><td class="num ${F.tone(r.pnl)}">${r.live ? pc(r.pnlPct, 1) + '<br><small>' + rp(r.pnl) + '</small>' : '–'}</td><td class="num">${n1(r.w)}%</td><td class="nw"><button class="btn sm" data-act="bd.edit" data-id="${r.p.id}">Ubah</button> <button class="btn sm" data-act="bd.exit" data-c="${esc(r.code)}">EXIT</button></td></tr>`).join('')}<tr class="tot"><td>Total</td><td></td><td></td><td></td><td class="num">${U.fmt.rp(PF.value)}</td><td class="num ${F.tone(PF.pnl)}">${rp(PF.pnl)}</td><td class="num">${n1(PF.value / PF.cap * 100)}%</td><td></td></tr></tbody></table></div>
        <p class="mu">P&amp;L bersih biaya jual ${n2(fs())}%. Risiko terbuka ${rp(PF.openRisk)} (${n1(PF.openRiskPct)}% modal; stop tidak diisi dianggap 2×ATR). Harga memakai data yang dimuat: ${PF.rows.some((r) => U.srcOf(r.code) === 'demo') ? '<b class="warn">sebagian SIMULASI</b>' : PF.rows.some((r) => U.srcOf(r.code) === 'live') ? 'otomatis (tertunda ±10–15 mnt) / CSV / manual' : 'CSV/manual'}.</p>` : U.empty('Belum ada posisi. Tambah satu per satu atau tempel daftar.');
      root.innerHTML = `${U.head('budget')}<div class="pad">${setf}${calc}
        <section class="card"><div class="ch"><h3>Portofolio</h3><button class="btn pri sm" data-act="bd.edit" data-id="">+ Posisi</button></div>${tbl}
          <details class="how" ${U.ui.bdImp ? 'open' : ''}><summary>Tempel daftar posisi</summary><p class="mu">Satu baris per posisi: <code>KODE LOT HARGA_RATA2 [STOP]</code>, mis. <code>BBCA 100 9250</code> atau <code>TLKM 50 3200 stop 3000</code>. Kode yang sama diganti.</p><textarea class="ta" rows="4" data-bind="bdImp" placeholder="BBCA 100 9250&#10;TLKM 50 3200 stop 3000" spellcheck="false">${esc(U.ui.bdImp || '')}</textarea><div class="row"><button class="btn pri" data-act="bd.import">Impor</button></div></details></section>
        <div class="note">Portofolio disimpan di perangkat ini (dan akun Claude Anda bila tersedia). Bukan saldo broker: angka dihitung dari input Anda.</div></div>`;
    }
  });
  U.act('bd.set', (el) => { const v = U.num(el.value), k = el.dataset.k; if (isNum(v) && v >= 0) { S.set[k] = v; U.save(); } else U.toast('Angka tidak valid.', 'warn'); U.rerender(); });
  U.act('bd.exit', (el) => { S.active = el.dataset.c; S.pref.exitSrc = 'pf'; U.save(); U.go('exit'); });
  U.act('bd.edit', (el) => {
    const id = el.dataset.id, cur = S.pf.find((p) => p.id === id) || { code: S.active, lots: '', avg: '', stop: '', horizon: 'swing', thesis: '', sector: '' }, body = document.createElement('div');
    body.innerHTML = `<div class="row"><label class="fld s">Kode<input class="in code" data-f="code" value="${esc(cur.code)}" maxlength="6"></label><label class="fld s">Lot<input class="in" data-f="lots" inputmode="numeric" value="${esc(cur.lots)}"></label><label class="fld">Harga rata-rata<input class="in" data-f="avg" inputmode="decimal" value="${esc(cur.avg)}"></label></div>
      <div class="row"><label class="fld">Stop (opsional)<input class="in" data-f="stop" inputmode="decimal" value="${esc(cur.stop || '')}"></label><label class="fld">Sektor<select class="in" data-f="sector"><option value="">Otomatis${U.sectorOf(cur.code) ? ' (' + esc(U.sectorOf(cur.code)) + ')' : ''}</option>${E.SECTORS.map((s) => `<option ${cur.sector === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label></div>
      <div class="row"><label class="fld">Horizon<select class="in" data-f="horizon">${HOR.map(([k, l]) => `<option value="${k}" ${cur.horizon === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div><label class="fld">Tesis singkat (mengapa dibeli, apa yang membatalkannya)<textarea class="ta" rows="3" data-f="thesis">${esc(cur.thesis || '')}</textarea></label>`;
    const acts = [{ label: 'Batal' }, { label: 'Simpan', primary: true, onClick: () => {
      const g = (f) => $(`[data-f=${f}]`, body).value, code = g('code').toUpperCase().trim(), lots = Math.floor(U.num(g('lots'))), avg = U.num(g('avg')), stop = U.num(g('stop'));
      if (!/^[A-Z0-9]{2,6}$/.test(code) || !(lots > 0) || !(avg > 0)) { U.toast('Isi kode, lot, dan harga rata-rata dengan benar.', 'warn'); return false; }
      if (stop > 0 && stop >= avg) { U.toast('Stop harus di bawah harga rata-rata (posisi beli).', 'warn'); return false; }
      const rec = Object.assign(S.pf.find((p) => p.id === id) || { id: U.uid(), openT: U.wib() }, { code, lots, avg, stop: stop > 0 ? stop : 0, sector: g('sector'), horizon: g('horizon'), thesis: g('thesis') });
      if (!S.pf.includes(rec)) S.pf.push(rec); U.save(); U.rerender(); } }];
    if (id) acts.unshift({ label: 'Hapus', danger: true, onClick: () => { S.pf.splice(S.pf.findIndex((p) => p.id === id), 1); U.save(); U.rerender(); } });
    U.modal({ title: id ? 'Ubah posisi' : 'Tambah posisi', body, actions: acts });
  });
  U.act('bd.import', () => {
    const lines = String(U.ui.bdImp || '').split(/\n/).map((s) => s.trim()).filter(Boolean); let ok = 0; const bad = [];
    for (const ln of lines) {
      const t = ln.replace(/[,;]/g, ' ').split(/\s+/), code = (t[0] || '').toUpperCase(); let lots = U.num(t[1]), avg = U.num(t[2]), stop = NaN; const si = t.findIndex((x) => /^stop$/i.test(x)); stop = si >= 0 ? U.num(t[si + 1]) : U.num(t[3]);
      if (!/^[A-Z0-9]{2,6}$/.test(code) || !(lots > 0) || !(avg > 0)) { bad.push(ln); continue; }
      const cur = S.pf.find((p) => p.code === code), rec = Object.assign(cur || { id: U.uid(), openT: U.wib() }, { code, lots: Math.floor(lots), avg, stop: stop > 0 && stop < avg ? stop : (cur ? cur.stop : 0) }); if (!cur) S.pf.push(rec); ok++;
    }
    U.save(); U.ui.bdImp = bad.join('\n'); U.toast(`${ok} posisi diimpor` + (bad.length ? `; ${bad.length} baris tidak terbaca (dibiarkan di kotak)` : ''), ok ? 'ok' : 'warn', 5000); U.rerender();
  });
})(UI);

/* ===== mods4.js ===== */