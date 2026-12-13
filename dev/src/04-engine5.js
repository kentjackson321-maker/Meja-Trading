/* MEJA TRADING — mesin bagian 5: INSTRUMEN NON-SAHAM untuk menu PASAR.
 * Katalog (indeks RI & dunia, kurs, komoditas, kripto, yield AS), format angka per instrumen, statistik (kinerja, volatilitas,
 * drawdown, korelasi), analisis teknikal tanpa pembulatan tick saham & tanpa skor volume, peta sektor BEI, dan prompt untuk Claude.
 * Murni (tanpa DOM/jaringan) agar bisa diuji di Node. Data harga: Yahoo Finance (tidak resmi, tertunda) — tidak ada jaminan.
 * Alias instrumen TIDAK pernah 4 huruf (kode saham BEI 4 huruf) — satu-satunya pengecualian: IHSG, yang memang sudah ada di mesin saham. */
(function () {
  const E = MT, DAY = 86400000, isNum = (x) => typeof x === 'number' && isFinite(x);

  /* ---------- katalog ---------- */
  E.INSTR_GROUPS = [
    { id: 'idn', name: 'Indeks RI' }, { id: 'wld', name: 'Indeks dunia' }, { id: 'fx', name: 'Kurs' },
    { id: 'com', name: 'Komoditas' }, { id: 'cry', name: 'Kripto' }, { id: 'yld', name: 'Yield AS' }
  ];
  const K = (id, y, label, name, grp, dec, o) => Object.assign({ id, y, label, name, grp, dec, ppy: 252, kw: '', ccy: '', unv: false }, o || {});
  E.INSTR = [
    K('IHSG', '^JKSE', 'IHSG', 'Indeks Harga Saham Gabungan', 'idn', 2, { kw: 'IHSG', ccy: 'poin' }),
    K('IDXLQ', '^JKLQ45', 'LQ45', 'Indeks LQ45 (45 saham paling likuid)', 'idn', 2, { kw: 'indeks LQ45', ccy: 'poin', unv: true }),
    K('JII', '^JKII', 'JII', 'Jakarta Islamic Index', 'idn', 2, { kw: 'Jakarta Islamic Index', ccy: 'poin', unv: true }),
    K('SPX', '^GSPC', 'S&P 500', 'S&P 500 (AS)', 'wld', 2, { kw: 'S&P 500 Wall Street', ccy: 'poin' }),
    K('NASDQ', '^IXIC', 'Nasdaq', 'Nasdaq Composite (AS)', 'wld', 2, { kw: 'Nasdaq Wall Street', ccy: 'poin' }),
    K('DOW30', '^DJI', 'Dow Jones', 'Dow Jones Industrial (AS)', 'wld', 2, { kw: 'Dow Jones Wall Street', ccy: 'poin' }),
    K('VIX', '^VIX', 'VIX', 'Indeks volatilitas CBOE ("indeks ketakutan")', 'wld', 2, { kw: 'VIX volatilitas', ccy: 'poin' }),
    K('NKY', '^N225', 'Nikkei 225', 'Nikkei 225 (Jepang)', 'wld', 2, { kw: 'Nikkei 225', ccy: 'poin' }),
    K('HSI', '^HSI', 'Hang Seng', 'Hang Seng (Hong Kong)', 'wld', 2, { kw: 'Hang Seng', ccy: 'poin' }),
    K('SHCOM', '000001.SS', 'Shanghai', 'Shanghai Composite (Tiongkok)', 'wld', 2, { kw: 'bursa Shanghai', ccy: 'poin' }),
    K('STI', '^STI', 'STI', 'Straits Times (Singapura)', 'wld', 2, { kw: 'Straits Times Singapura', ccy: 'poin' }),
    K('KOSPI', '^KS11', 'KOSPI', 'KOSPI (Korea Selatan)', 'wld', 2, { kw: 'KOSPI Korea', ccy: 'poin' }),
    K('UKX', '^FTSE', 'FTSE 100', 'FTSE 100 (Inggris)', 'wld', 2, { kw: 'FTSE 100', ccy: 'poin' }),
    K('DAX', '^GDAXI', 'DAX', 'DAX (Jerman)', 'wld', 2, { kw: 'DAX Jerman', ccy: 'poin' }),
    K('ASX200', '^AXJO', 'ASX 200', 'S&P/ASX 200 (Australia)', 'wld', 2, { kw: 'ASX 200 Australia', ccy: 'poin' }),
    K('USDIDR', 'IDR=X', 'USD/IDR', 'Dolar AS terhadap rupiah', 'fx', 0, { kw: 'rupiah dolar AS kurs', ccy: 'Rp' }),
    K('EURUSD', 'EURUSD=X', 'EUR/USD', 'Euro terhadap dolar AS', 'fx', 4, { kw: 'euro dolar EUR/USD', ccy: 'USD' }),
    K('USDJPY', 'JPY=X', 'USD/JPY', 'Dolar AS terhadap yen', 'fx', 2, { kw: 'yen dolar USD/JPY', ccy: 'JPY' }),
    K('USDSGD', 'SGD=X', 'USD/SGD', 'Dolar AS terhadap dolar Singapura', 'fx', 4, { kw: 'dolar Singapura', ccy: 'SGD' }),
    K('AUDUSD', 'AUDUSD=X', 'AUD/USD', 'Dolar Australia terhadap dolar AS', 'fx', 4, { kw: 'dolar Australia', ccy: 'USD' }),
    K('USDCNY', 'CNY=X', 'USD/CNY', 'Dolar AS terhadap yuan', 'fx', 4, { kw: 'yuan renminbi dolar', ccy: 'CNY' }),
    K('DXY', 'DX-Y.NYB', 'Indeks USD', 'US Dollar Index (DXY)', 'fx', 2, { kw: 'indeks dolar DXY', ccy: 'poin' }),
    K('GOLDF', 'GC=F', 'Emas', 'Emas (futures COMEX, USD/oz)', 'com', 1, { kw: 'harga emas dunia', ccy: 'USD' }),
    K('SILVR', 'SI=F', 'Perak', 'Perak (futures, USD/oz)', 'com', 2, { kw: 'harga perak', ccy: 'USD' }),
    K('WTI', 'CL=F', 'Minyak WTI', 'Minyak mentah WTI (futures, USD/barel)', 'com', 2, { kw: 'harga minyak WTI', ccy: 'USD' }),
    K('BRENT', 'BZ=F', 'Minyak Brent', 'Minyak mentah Brent (futures, USD/barel)', 'com', 2, { kw: 'harga minyak Brent', ccy: 'USD' }),
    K('NATGAS', 'NG=F', 'Gas alam', 'Gas alam (futures, USD/MMBtu)', 'com', 3, { kw: 'harga gas alam', ccy: 'USD' }),
    K('COPPER', 'HG=F', 'Tembaga', 'Tembaga (futures, USD/lb)', 'com', 3, { kw: 'harga tembaga', ccy: 'USD' }),
    K('NCOAL', 'MTF=F', 'Batu bara', 'Batu bara Newcastle (futures, USD/ton)', 'com', 2, { kw: 'harga batu bara Newcastle', ccy: 'USD', unv: true }),
    K('BTC', 'BTC-USD', 'Bitcoin', 'Bitcoin (USD)', 'cry', 0, { kw: 'bitcoin', ccy: 'USD', ppy: 365 }),
    K('ETH', 'ETH-USD', 'Ethereum', 'Ethereum (USD)', 'cry', 0, { kw: 'ethereum', ccy: 'USD', ppy: 365 }),
    K('SOL', 'SOL-USD', 'Solana', 'Solana (USD)', 'cry', 2, { kw: 'solana kripto', ccy: 'USD', ppy: 365 }),
    K('BNB', 'BNB-USD', 'BNB', 'BNB (USD)', 'cry', 1, { kw: 'BNB binance', ccy: 'USD', ppy: 365 }),
    K('UST3M', '^IRX', 'T-Bill 3B', 'Yield surat utang AS tenor 13 minggu', 'yld', 3, { kw: 'yield Treasury The Fed suku bunga', ccy: '%', yld: true }),
    K('UST05', '^FVX', 'UST 5T', 'Yield obligasi AS tenor 5 tahun', 'yld', 3, { kw: 'yield obligasi AS Treasury', ccy: '%', yld: true }),
    K('UST10', '^TNX', 'UST 10T', 'Yield obligasi AS tenor 10 tahun', 'yld', 3, { kw: 'yield Treasury 10 tahun', ccy: '%', yld: true }),
    K('UST30', '^TYX', 'UST 30T', 'Yield obligasi AS tenor 30 tahun', 'yld', 3, { kw: 'yield obligasi AS 30 tahun', ccy: '%', yld: true })
  ];
  const byId = new Map(E.INSTR.map((x) => [x.id, x])), byY = new Map(E.INSTR.map((x) => [x.y, x]));
  E.instr = (id) => byId.get(String(id || '').toUpperCase()) || null;
  E.instrByY = (y) => byY.get(String(y || '').toUpperCase()) || null;
  E.isInstr = (id) => byId.has(String(id || '').toUpperCase());
  E.YSYM_RX = /^[A-Z0-9^][A-Z0-9^=.\-]{0,15}$/;   // sama dengan perantara (worker): simbol Yahoo yang boleh diminta

  /* alias untuk simbol buatan pengguna: 'Y' + 5 karakter basis-36 (selalu 6 huruf/angka), deterministik; tabrakan → geser */
  E.mkAlias = (sym, taken) => {
    const s = String(sym || '').toUpperCase(); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    const has = (a) => byId.has(a) || (taken && (taken.has ? taken.has(a) : taken.indexOf(a) >= 0));
    for (let k = 0; k < 400; k++) { const a = 'Y' + ((h + k * 7919) % 60466176).toString(36).toUpperCase().padStart(5, '0'); if (!has(a)) return a; }
    return null;
  };

  /* ---------- format angka (id-ID) ---------- */
  const nfCache = {};
  const nf = (d) => nfCache[d] || (nfCache[d] = new Intl.NumberFormat('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d }));
  E.instrFmt = (inst, v) => (isNum(v) ? nf(inst ? inst.dec : 2).format(v) : '–');
  E.instrPct = (x, d = 2) => (isNum(x) ? (x > 0 ? '+' : x < 0 ? '−' : '') + nf(d).format(Math.abs(x)) + '%' : '–');
  /* perubahan: persen untuk harga; poin (bukan persen) untuk yield — selisih yield dalam poin persentase */
  E.instrChg = (inst, px, pc) => {
    if (!isNum(px) || !isNum(pc) || pc === 0) return { abs: NaN, pct: NaN, txt: '–' };
    const abs = px - pc, pct = (px / pc - 1) * 100;
    return { abs, pct, txt: inst && inst.yld ? (abs > 0 ? '+' : abs < 0 ? '−' : '') + nf(3).format(Math.abs(abs)) + ' poin' : E.instrPct(pct) };
  };

  /* ---------- statistik ---------- */
  const closes = (b) => b.map((x) => x.c);
  const barAtOrBefore = (b, t) => { let lo = 0, hi = b.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (b[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  E.instrStats = (bars, inst) => {
    const b = (bars || []).filter((x) => x && isNum(x.c) && x.c > 0); if (b.length < 2) return null;
    const n = b.length, last = b[n - 1], ppy = (inst && inst.ppy) || 252;
    const back = (days) => { const i = barAtOrBefore(b, last.t - days * DAY); return i >= 0 && i < n - 1 ? last.c / b[i].c - 1 : NaN; };
    const ytdI = (() => { const y = new Date(last.t).getUTCFullYear(); let i = barAtOrBefore(b, Date.UTC(y, 0, 1) - 1); return i >= 0 ? i : -1; })();
    const perf = { '1H': back(1), '1M': back(30), '3M': back(91), '6M': back(182), '1T': back(365), 'YTD': ytdI >= 0 && ytdI < n - 1 ? last.c / b[ytdI].c - 1 : NaN };
    const lr = []; for (let i = 1; i < n; i++) lr.push(Math.log(b[i].c / b[i - 1].c));
    const rec = lr.slice(-Math.min(lr.length, 60)), mean = rec.reduce((s, x) => s + x, 0) / (rec.length || 1);
    const sd = rec.length > 2 ? Math.sqrt(rec.reduce((s, x) => s + (x - mean) * (x - mean), 0) / (rec.length - 1)) : NaN;
    let pk = b[0].c, dd = 0; for (const x of b) { if (x.c > pk) pk = x.c; dd = Math.min(dd, x.c / pk - 1); }
    const yr = b.slice(-Math.min(n, ppy)), hi = Math.max(...yr.map((x) => x.h || x.c)), lo = Math.min(...yr.map((x) => x.l || x.c));
    return { n, last: last.c, t: last.t, perf, vol: isNum(sd) ? sd * Math.sqrt(ppy) * 100 : NaN, maxDD: dd * 100, hi, lo, fromHi: (last.c / hi - 1) * 100, fromLo: (last.c / lo - 1) * 100 };
  };
  /* korelasi imbal-hasil harian (log) pada tanggal yang sama; n = jumlah hari kalender terakhir */
  E.instrCorr = (a, b, days = 120) => {
    if (!a || !b || a.length < 10 || b.length < 10) return { r: NaN, n: 0 };
    const tEnd = Math.min(a[a.length - 1].t, b[b.length - 1].t), t0 = tEnd - days * DAY, mb = new Map(); for (const x of b) mb.set(Math.floor(x.t / DAY), x.c);
    const xs = [], ys = []; let pa = null, pb = null;
    for (const x of a) { if (x.t < t0 || x.t > tEnd) continue; const d = Math.floor(x.t / DAY), yb = mb.get(d); if (yb === undefined) continue; if (pa !== null) { xs.push(Math.log(x.c / pa)); ys.push(Math.log(yb / pb)); } pa = x.c; pb = yb; }
    const n = xs.length; if (n < 15) return { r: NaN, n };
    const mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n; let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
    return { r: sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : NaN, n };
  };
  E.corrWord = (r) => (!isNum(r) ? 'belum cukup data' : Math.abs(r) < 0.2 ? 'hampir tak terkait' : (r > 0 ? 'searah' : 'berlawanan') + (Math.abs(r) >= 0.6 ? ' kuat' : Math.abs(r) >= 0.4 ? ' sedang' : ' lemah'));

  /* ---------- analisis teknikal instrumen ---------- */
  /* mesin saham membulatkan level ke kelipatan tick BEI dan menghitung skor volume; keduanya tidak berlaku di sini:
     bulatkan ke jumlah desimal instrumen selama analisis, dan skor teknikal dihitung tanpa kelompok volume. */
  E.analyzeInstr = (bars, inst, k) => {
    const dec = inst ? inst.dec : 2, f = Math.pow(10, Math.max(dec, 0)), orig = E.roundTick;
    E.roundTick = (p) => Math.round(p * f) / f;
    try {
      const A = E.analyze(bars, { k: k || 'd' }); if (!A) return null;
      const g = A.groups || {}, parts = [['trend', 3], ['momentum', 3], ['structure', 2], ['position', 2]].filter((p) => isNum(g[p[0]]));
      const w = parts.reduce((s, p) => s + p[1], 0);
      A.iscore = w ? Math.round(parts.reduce((s, p) => s + g[p[0]] * p[1], 0) / w) : null;
      return A;
    } finally { E.roundTick = orig; }
  };
  E.scoreWord = (s) => (!isNum(s) ? 'belum cukup data' : s >= 70 ? 'condong naik (kuat)' : s >= 55 ? 'condong naik' : s >= 45 ? 'netral / sideways' : s >= 30 ? 'condong turun' : 'condong turun (kuat)');
  /* ringkasan bahasa Indonesia dari angka mesin (bukan dari teks mesin saham) */
  E.instrSummary = (A, inst) => {
    if (!A || !A.last) return [];
    const L = A.last, out = [], f = (v) => E.instrFmt(inst, v), ok = isNum;
    if (ok(L.ma50) && ok(L.ma200)) out.push(`Harga ${L.c > L.ma50 ? 'di atas' : 'di bawah'} MA50 (${f(L.ma50)}) dan ${L.c > L.ma200 ? 'di atas' : 'di bawah'} MA200 (${f(L.ma200)}).`);
    if (ok(L.rsi)) out.push(`RSI(14) ${L.rsi.toFixed(0)}: ${L.rsi >= 70 ? 'jenuh beli (rawan koreksi)' : L.rsi <= 30 ? 'jenuh jual (rawan pantulan)' : L.rsi >= 55 ? 'momentum menguat' : L.rsi <= 45 ? 'momentum melemah' : 'netral'}.`);
    if (ok(L.macd) && ok(L.sig)) out.push(`MACD ${L.macd > L.sig ? 'di atas' : 'di bawah'} sinyal, histogram ${L.hist > L.histPrev ? 'menguat' : 'melemah'}.`);
    if (ok(L.adx)) out.push(`ADX ${L.adx.toFixed(0)}: tren ${L.adx >= 25 ? 'kuat' : L.adx >= 18 ? 'sedang' : 'lemah / sideways'}${ok(L.pdi) && ok(L.mdi) ? ` (arah ${L.pdi > L.mdi ? 'naik' : 'turun'})` : ''}.`);
    if (ok(L.atr) && L.c > 0) out.push(`ATR(14) ${f(L.atr)} (±${(L.atr / L.c * 100).toFixed(2).replace('.', ',')}% per hari).`);
    const lv = (A.levels || []).filter((x) => isNum(x.price)), sup = lv.filter((x) => x.price < L.c).sort((p, q) => q.price - p.price)[0], res = lv.filter((x) => x.price > L.c).sort((p, q) => p.price - q.price)[0];
    if (res) out.push(`Resistance terdekat ${f(res.price)} (${E.instrPct((res.price / L.c - 1) * 100, 1)}).`);
    if (sup) out.push(`Support terdekat ${f(sup.price)} (${E.instrPct((sup.price / L.c - 1) * 100, 1)}).`);
    return out;
  };

  /* ---------- peta sektor BEI dari saham yang sudah termuat (hanya data asli) ---------- */
  E.heat = (rows) => {
    const m = new Map();
    for (const r of rows || []) { if (!r || !r.sector) continue; const g = m.get(r.sector) || { sector: r.sector, n: 0, d1: [], m1: [], a50: 0, a50n: 0, a200: 0, a200n: 0, codes: [] }; g.n++; g.codes.push(r.code);
      if (isNum(r.d1)) g.d1.push(r.d1); if (isNum(r.m1)) g.m1.push(r.m1); if (typeof r.a50 === 'boolean') { g.a50n++; if (r.a50) g.a50++; } if (typeof r.a200 === 'boolean') { g.a200n++; if (r.a200) g.a200++; } m.set(r.sector, g); }
    const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
    return [...m.values()].map((g) => ({ sector: g.sector, n: g.n, d1: avg(g.d1), m1: avg(g.m1), p50: g.a50n ? g.a50 / g.a50n * 100 : NaN, p200: g.a200n ? g.a200 / g.a200n * 100 : NaN, codes: g.codes })).sort((a, b) => (isNum(b.d1) ? b.d1 : -1e9) - (isNum(a.d1) ? a.d1 : -1e9));
  };
  E.breadth = (rows) => { let up = 0, dn = 0, fl = 0, a50 = 0, a50n = 0; for (const r of rows || []) { if (!r) continue; if (isNum(r.d1)) { if (r.d1 > 0.0001) up++; else if (r.d1 < -0.0001) dn++; else fl++; } if (typeof r.a50 === 'boolean') { a50n++; if (r.a50) a50++; } } return { up, dn, fl, n: up + dn + fl, p50: a50n ? a50 / a50n * 100 : NaN }; };

  /* ---------- prompt untuk Claude (disalin pengguna; tanpa jam palsu) ---------- */
  E.instrPrompt = (inst, st, A, ctx) => {
    ctx = ctx || {}; const f = (v) => E.instrFmt(inst, v), p = (x) => E.instrPct(x, 2), L = [];
    L.push(`Analisis ${inst.label} (${inst.name}) untuk keputusan investasi saya di BEI. Gunakan bahasa Indonesia, ringkas, dan sebutkan asumsi/ketidakpastian.`);
    L.push('', `DATA (Yahoo Finance, tidak resmi & tertunda; simbol ${inst.y}; per ${ctx.asOf || 'terakhir tersedia'}):`);
    if (st) { L.push(`- Terakhir: ${f(st.last)}${inst.ccy && inst.ccy !== 'poin' ? ' ' + inst.ccy : ''} | 1H ${p(st.perf['1H'] * 100)} | 1M ${p(st.perf['1M'] * 100)} | 3M ${p(st.perf['3M'] * 100)} | 6M ${p(st.perf['6M'] * 100)} | 1T ${p(st.perf['1T'] * 100)} | YTD ${p(st.perf.YTD * 100)}`);
      L.push(`- Volatilitas tahunan (≈, 60 hari): ${isNum(st.vol) ? st.vol.toFixed(1).replace('.', ',') + '%' : '–'} | Drawdown maks. (periode data): ${st.maxDD.toFixed(1).replace('.', ',')}% | 52 mgg: ${f(st.lo)} – ${f(st.hi)} (${p(st.fromHi)} dari puncak)`); }
    if (A) { L.push(`- Teknikal: tren ${A.trend}, skor teknikal ${A.iscore == null ? '–' : A.iscore}/100 (${E.scoreWord(A.iscore)}).`); for (const s of E.instrSummary(A, inst)) L.push('  · ' + s); }
    if (ctx.corr && ctx.corr.length) L.push('- Korelasi harian ±120 hari: ' + ctx.corr.map((c) => `${c.label} ${isNum(c.r) ? c.r.toFixed(2).replace('.', ',') : '–'}`).join(', '));
    if (ctx.news && ctx.news.length) { L.push('', 'JUDUL BERITA TERKAIT (sumber otomatis; periksa sendiri):'); for (const n of ctx.news.slice(0, 6)) L.push(`- ${n}`); }
    L.push('', 'TUGAS:', `1) Kondisi ${inst.label} saat ini: tren, momentum, level kunci.`, `2) Apa dampaknya ke saham-saham BEI (sektor yang diuntungkan/dirugikan) dan ke IHSG?`, '3) Skenario naik / sideways / turun beserta pemicu yang perlu dipantau.', '4) Risiko & hal yang tidak bisa disimpulkan dari data di atas.', 'Ini bukan nasihat investasi; saya yang memutuskan.');
    return L.join('\n');
  };

  /* ---------- REKAP SESI (Sesi I / Sesi II) dari bar intraday; t = jam dinding WIB sebagai "UTC" ---------- */
  const SDAY = 86400000;
  E.sessionDef = (wd) => (wd === 5
    ? [{ id: 's1', name: 'Sesi I', a: 540, b: 690, label: '09:00–11:30' }, { id: 's2', name: 'Sesi II', a: 840, b: 950, label: '14:00–15:50' }]
    : [{ id: 's1', name: 'Sesi I', a: 540, b: 720, label: '09:00–12:00' }, { id: 's2', name: 'Sesi II', a: 810, b: 950, label: '13:30–15:50' }]);
  const agg = (arr) => {
    if (!arr.length) return null; let h = -Infinity, l = Infinity, v = 0, turn = 0;
    for (const b of arr) { if (b.h > h) h = b.h; if (b.l < l) l = b.l; v += b.v || 0; turn += (b.v || 0) * b.c; }
    return { n: arr.length, o: arr[0].o, h, l, c: arr[arr.length - 1].c, v, turn, last: arr[arr.length - 1].t };
  };
  /* day: ms awal hari WIB (opsional; default hari terakhir yang punya bar). Hasil: {day, wd, prev, sessions[], full} atau null */
  E.sessionRecap = (bars, day) => {
    if (!Array.isArray(bars) || !bars.length) return null;
    const rows = bars.filter((b) => b && E.isNum(b.t) && E.isNum(b.c) && b.c > 0 && E.isNum(b.o) && E.isNum(b.h) && E.isNum(b.l));
    if (!rows.length) return null;
    const d = E.isNum(day) ? day : Math.floor(rows[rows.length - 1].t / SDAY) * SDAY;
    const today = rows.filter((b) => Math.floor(b.t / SDAY) * SDAY === d), before = rows.filter((b) => b.t < d);
    if (!today.length) return null;
    const prev = before.length ? before[before.length - 1].c : NaN, wd = E.parts(d).wd, def = E.sessionDef(wd);
    const sessions = []; let ref = prev;
    for (const sd of def) {
      const arr = today.filter((b) => { const m = Math.round((b.t - d) / 60000); return m >= sd.a && m < sd.b; }), a = agg(arr);
      const done = !!a && Math.round((a.last - d) / 60000) >= sd.b - 20;
      const o = { id: sd.id, name: sd.name, label: sd.label, has: !!a, done, ref, pct: NaN, ptp: NaN };
      if (a) { Object.assign(o, a); o.pct = ref > 0 ? (a.c / ref - 1) * 100 : NaN; o.rng = a.l > 0 ? (a.h / a.l - 1) * 100 : NaN; ref = a.c; }
      sessions.push(o);
    }
    const f = agg(today.filter((b) => { const m = Math.round((b.t - d) / 60000); return def.some((sd) => m >= sd.a && m < sd.b); })) || agg(today);
    const full = f ? Object.assign({}, f, { pct: prev > 0 ? (f.c / prev - 1) * 100 : NaN, rng: f.l > 0 ? (f.h / f.l - 1) * 100 : NaN }) : null;
    return { day: d, wd, prev, sessions, full };
  };
  /* ringkas hasil sessionRecap banyak saham → daftar peringkat per sesi (id: s1 | s2 | full) */
  E.rankRecap = (map, which, sectorOf) => {
    const rows = [];
    for (const code of Object.keys(map || {})) {
      const r = map[code], x = which === 'full' ? r && r.full : r && r.sessions && r.sessions.find((q) => q.id === which);
      if (x && E.isNum(x.pct) && x.has !== false) rows.push({ code, pct: x.pct, turn: x.turn || 0, v: x.v || 0, c: x.c, o: x.o, h: x.h, l: x.l, sector: sectorOf ? sectorOf(code) : '' });
    }
    const up = rows.slice().sort((a, b) => b.pct - a.pct), act = rows.slice().sort((a, b) => b.turn - a.turn);
    const sec = {}; for (const r of rows) { const k = r.sector || '-'; (sec[k] = sec[k] || []).push(r); }
    const sectors = Object.entries(sec).map(([name, a]) => ({ name, n: a.length, avg: a.reduce((x, y) => x + y.pct, 0) / a.length, rows: a.slice().sort((p, q) => q.pct - p.pct) })).sort((a, b) => b.avg - a.avg);
    return { n: rows.length, up: rows.filter((r) => r.pct > 0).length, dn: rows.filter((r) => r.pct < 0).length, gain: up.slice(0, 5), lose: up.filter((r) => r.pct < 0).slice(-5).reverse(), active: act.slice(0, 5), sectors };
  };
})();

/* ===== engine6.js ===== */