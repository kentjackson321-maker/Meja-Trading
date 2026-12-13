/* MEJA TRADING — mesin bagian 2: data simulasi, backtest, studi sinyal, rencana entry/exit, alert. Fungsi murni, tanpa DOM. */
(function () {
  const E = MT;
  const { isNum, sum, mean, median, clamp } = E;
  const P = E.parts;
  const R2 = (x) => E.roundTick(x), RD = (x) => E.roundTick(x, 'down'), RU = (x) => E.roundTick(x, 'up');

  /* ---------- format teks (Indonesia: koma desimal, titik ribuan) ---------- */
  const nf = (d) => (x) => (isNum(x) ? x.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  E.n0 = nf(0); E.n1 = nf(1); E.n2 = nf(2);
  E.pct = (x, d = 1) => (isNum(x) ? (x > 0 ? '+' : '') + nf(d)(x) + '%' : '–');
  E.rpShort = (x) => {
    if (!isNum(x)) return '–';
    const a = Math.abs(x), s = x < 0 ? '−' : '';
    if (a >= 1e12) return s + 'Rp' + nf(2)(a / 1e12) + ' T';
    if (a >= 1e9) return s + 'Rp' + nf(2)(a / 1e9) + ' M';
    if (a >= 1e6) return s + 'Rp' + nf(1)(a / 1e6) + ' jt';
    return s + 'Rp' + nf(0)(a);
  };

  /* ================= DATA SIMULASI (selalu berlabel SIMULASI di UI) ================= */
  E.hash = (s) => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  E.rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const gauss = (r) => { let u = 0; while (u === 0) u = r(); const v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  // [kode, nama, sektor, harga ilustrasi (BUKAN harga pasar), volume ilustrasi (juta lembar/hari)]
  E.UNIVERSE = [
    ['BBCA', 'Bank Central Asia', 'Bank', 9000, 60], ['BBRI', 'Bank Rakyat Indonesia', 'Bank', 4000, 150], ['BMRI', 'Bank Mandiri', 'Bank', 5000, 90], ['BBNI', 'Bank Negara Indonesia', 'Bank', 4200, 40], ['BRIS', 'Bank Syariah Indonesia', 'Bank', 2500, 20],
    ['TLKM', 'Telkom Indonesia', 'Telko', 3000, 100], ['EXCL', 'XL Axiata', 'Telko', 2200, 20], ['ISAT', 'Indosat', 'Telko', 2300, 5], ['TOWR', 'Sarana Menara Nusantara', 'Telko', 600, 40],
    ['ASII', 'Astra International', 'Otomotif', 5000, 40], ['UNVR', 'Unilever Indonesia', 'Konsumer', 2000, 30], ['ICBP', 'Indofood CBP', 'Konsumer', 11000, 5], ['INDF', 'Indofood Sukses Makmur', 'Konsumer', 7000, 8], ['CPIN', 'Charoen Pokphand', 'Konsumer', 4800, 20],
    ['AMRT', 'Sumber Alfaria Trijaya', 'Ritel', 2300, 60], ['MAPI', 'Mitra Adiperkasa', 'Ritel', 1500, 15], ['KLBF', 'Kalbe Farma', 'Kesehatan', 1400, 60],
    ['ADRO', 'Adaro', 'Komoditas', 2500, 70], ['PTBA', 'Bukit Asam', 'Komoditas', 2600, 25], ['ITMG', 'Indo Tambangraya', 'Komoditas', 25000, 1], ['ANTM', 'Aneka Tambang', 'Komoditas', 2800, 90], ['INCO', 'Vale Indonesia', 'Komoditas', 4000, 15], ['MDKA', 'Merdeka Copper Gold', 'Komoditas', 2200, 50],
    ['MEDC', 'Medco Energi', 'Energi', 1300, 50], ['PGAS', 'Perusahaan Gas Negara', 'Energi', 1600, 40],
    ['GOTO', 'GoTo Gojek Tokopedia', 'Teknologi', 70, 2000], ['BUKA', 'Bukalapak', 'Teknologi', 150, 100],
    ['SMGR', 'Semen Indonesia', 'Material', 3000, 15], ['BSDE', 'Bumi Serpong Damai', 'Properti', 1000, 50], ['CTRA', 'Ciputra Development', 'Properti', 1100, 30], ['JSMR', 'Jasa Marga', 'Infrastruktur', 4500, 10]
  ];
  E.sectorOf = (code) => { const u = E.UNIVERSE.find((x) => x[0] === String(code).toUpperCase()); return u ? u[2] : ''; };
  E.nameOf = (code) => { const u = E.UNIVERSE.find((x) => x[0] === String(code).toUpperCase()); return u ? u[1] : ''; };

  E.demoBars = (code, n = 520, endDay) => {
    code = String(code).toUpperCase();
    const u = E.UNIVERSE.find((x) => x[0] === code), seed = E.hash(code + '#mt1'), r = E.rng(seed), isIdx = code === 'IHSG';
    const base = isIdx ? 7200 : u ? u[3] : 300 + (seed % 7000), vBase = (isIdx ? 1500 : u ? u[4] : 10) * 1e6;
    const q = (x, m) => (isIdx ? Math.round(x * 100) / 100 : E.roundTick(x, m));
    endDay = E.dayStart(endDay == null ? E.expectedLastBarDay(E.wibNow()) : endDay);
    const days = []; for (let d = endDay; days.length < n; d -= E.DAY) if (E.isTradingDay(d)) days.push(d);
    days.reverse();
    const sigma = isIdx ? 0.008 : 0.011 + r() * 0.012, drifts = [0.0013, -0.0011, 0.0001];
    let reg = r() < 0.5 ? 0 : 2, left = 20 + Math.floor(r() * 60), px = 100; const raw = [];
    for (let i = 0; i < n; i++) {
      if (left <= 0) { const x = r(); reg = x < 0.42 ? 0 : x < 0.72 ? 1 : 2; left = 25 + Math.floor(r() * 70); }
      left--;
      const ret = drifts[reg] * (0.6 + r() * 0.8) + sigma * gauss(r) * (reg === 2 ? 0.8 : 1);
      const o = px * (1 + 0.3 * sigma * gauss(r)), c = o * (1 + ret);
      raw.push({ o, c, h: Math.max(o, c) * (1 + Math.abs(gauss(r)) * 0.45 * sigma), l: Math.min(o, c) * (1 - Math.abs(gauss(r)) * 0.45 * sigma), ret });
      px = c;
    }
    const k = base * (0.92 + r() * 0.16) / raw[n - 1].c;
    return raw.map((x, i) => {
      const o = q(x.o * k), c = q(x.c * k), h = Math.max(q(x.h * k, 'up'), o, c), l = Math.max(isIdx ? 1 : 1, Math.min(q(x.l * k, 'down'), o, c));
      const v = Math.round(vBase * Math.exp(0.35 * gauss(r)) * (1 + 7 * Math.abs(x.ret)) * (r() < 0.05 ? 2.5 : 1) / 100) * 100;
      return { t: days[i], o, h, l, c, v };
    });
  };
  // Intraday SIMULASI (sesi sesuai jadwal BEI; Jumat jeda lebih panjang) dibangun dari bar harian simulasi
  E.demoIntraday = (code, daily, days = 5, step = 15) => {
    const r = E.rng(E.hash(code + '#intra')), out = [];
    for (const d of daily.slice(-days)) {
      const fri = P(d.t).wd === 5, mins = [], add = (a, b) => { for (let m = a; m < b; m += step) mins.push(m); };
      add(9 * 60, fri ? 11 * 60 + 30 : 12 * 60); add(fri ? 14 * 60 : 13 * 60 + 30, 15 * 60 + 50);
      const m = mins.length, range = Math.max(d.h - d.l, E.tick(d.c)); if (m < 2) continue;
      const noise = [0]; for (let i = 1; i <= m; i++) noise.push(noise[i - 1] + gauss(r));
      const bridge = noise.map((x, i) => x - (i / m) * noise[m]);
      const scale = range * 0.28 / (Math.max(...bridge.map(Math.abs)) || 1);
      const path = bridge.map((x, i) => d.o + (d.c - d.o) * (i / m) + x * scale);
      const hiK = Math.floor(r() * m), loK = Math.floor(r() * m);
      for (let i = 0; i < m; i++) {
        const o = clamp(path[i], d.l, d.h), c = clamp(path[i + 1], d.l, d.h);
        let h = Math.max(o, c) + Math.abs(gauss(r)) * range * 0.03, l = Math.min(o, c) - Math.abs(gauss(r)) * range * 0.03;
        h = Math.min(h, d.h); l = Math.max(l, d.l);
        if (i === hiK) h = d.h; if (i === loK) l = d.l;
        const ro = R2(o), rc = R2(c), rh = Math.max(RU(h), ro, rc), rl = Math.max(1, Math.min(RD(l), ro, rc));
        out.push({ t: d.t + mins[i] * 60000, o: ro, h: rh, l: rl, c: rc, v: Math.round(d.v / m * Math.exp(0.5 * gauss(r)) * (i < 3 || i > m - 4 ? 1.6 : 0.85) / 100) * 100 });
      }
    }
    return out;
  };
  // Kesegaran data terhadap jam & kalender bursa
  E.freshness = (bars, now, sched, extra) => {
    if (!bars || !bars.length) return { lag: null, label: 'Belum ada data', tone: 'bad' };
    const lastT = bars[bars.length - 1].t, lastDay = E.dayStart(lastT), exp = E.expectedLastBarDay(now, sched, extra);
    const lag = lastDay >= exp ? 0 : E.tradingDaysBetween(lastDay, exp, extra);
    return { lastT, lastDay, exp, lag, intra: lastT % E.DAY !== 0, label: lag === 0 ? 'Terkini' : `Tertinggal ${lag} hari bursa`, tone: lag === 0 ? 'ok' : lag <= 1 ? 'warn' : 'bad' };
  };

  /* ================= BACKTEST ================= */
  const ones = (n) => new Array(n).fill(1);
  E.STRATS = {
    ma_cross: {
      name: 'Persilangan MA', desc: 'Beli saat MA cepat di atas MA lambat; keluar saat sebaliknya.', defaults: { fast: 20, slow: 50 },
      params: [['fast', 'MA cepat', 2, 100], ['slow', 'MA lambat', 5, 300]],
      make: (bars, p) => { const c = bars.map((b) => b.c), a = E.sma(c, p.fast), b = E.sma(c, p.slow); return c.map((_, i) => (isNum(a[i]) && isNum(b[i]) && a[i] > b[i] ? 1 : 0)); }
    },
    breakout: {
      name: 'Breakout Donchian', desc: 'Beli saat close menembus high N bar; keluar saat close di bawah low M bar.', defaults: { n: 20, exit: 10 },
      params: [['n', 'Tembus high N bar', 5, 100], ['exit', 'Keluar low M bar', 3, 60]],
      make: (bars, p) => {
        const w = []; let st = 0;
        for (let i = 0; i < bars.length; i++) {
          if (i >= p.n) {
            let hh = -Infinity, ll = Infinity; const m = Math.min(p.exit, i);
            for (let j = i - p.n; j < i; j++) hh = Math.max(hh, bars[j].h);
            for (let j = i - m; j < i; j++) ll = Math.min(ll, bars[j].l);
            if (!st && bars[i].c > hh) st = 1; else if (st && bars[i].c < ll) st = 0;
          }
          w.push(st);
        }
        return w;
      }
    },
    rsi_rev: {
      name: 'RSI pantulan (mean-reversion)', desc: 'Beli saat RSI naik melewati batas bawah; keluar saat RSI > batas atas atau batas waktu.', defaults: { n: 14, lo: 30, hi: 55, hold: 15 },
      params: [['n', 'Periode RSI', 5, 30], ['lo', 'Batas bawah', 10, 45], ['hi', 'Batas keluar', 45, 80], ['hold', 'Maks. tahan (bar)', 3, 60]],
      make: (bars, p) => {
        const rs = E.rsi(bars.map((b) => b.c), p.n), w = []; let st = 0, since = 0;
        for (let i = 0; i < bars.length; i++) {
          if (isNum(rs[i]) && isNum(rs[i - 1])) {
            if (!st && rs[i - 1] < p.lo && rs[i] >= p.lo) { st = 1; since = i; } else if (st && (rs[i] > p.hi || i - since >= p.hold)) st = 0;
          }
          w.push(st);
        }
        return w;
      }
    },
    macd_cross: {
      name: 'MACD histogram', desc: 'Beli saat histogram MACD positif; keluar saat negatif.', defaults: { f: 12, s: 26, g: 9 },
      params: [['f', 'EMA cepat', 3, 30], ['s', 'EMA lambat', 10, 60], ['g', 'Sinyal', 3, 20]],
      make: (bars, p) => { const m = E.macd(bars.map((b) => b.c), p.f, p.s, p.g); return bars.map((_, i) => (isNum(m.hist[i]) && m.hist[i] > 0 ? 1 : 0)); }
    },
    buyhold: { name: 'Buy & Hold', desc: 'Beli di awal, tahan sampai akhir (pembanding).', defaults: {}, params: [], make: (bars) => ones(bars.length) }
  };

  const simulate = (bars, want, from, to, o = {}) => {
    const fb = (o.feeBuy != null ? o.feeBuy : 0.15) / 100, fs = (o.feeSell != null ? o.feeSell : 0.25) / 100, slip = o.slip != null ? o.slip : 1, cap0 = o.capital || 100e6;
    let cash = cap0, sh = 0, stopPx = 0, blocked = false, ent = null; const eq = [], pos = [], trades = [];
    const buy = (i, px0) => {
      const px = E.roundTick(px0 + slip * E.tick(px0), 'up'), lots = Math.floor(cash / (px * E.LOT * (1 + fb))); if (lots <= 0) return;
      sh = lots * E.LOT; cash -= sh * px * (1 + fb); ent = { i0: i, px0: px, t0: bars[i].t };
      stopPx = o.stopAtr && o.atr && isNum(o.atr[i - 1]) ? px - o.stopAtr * o.atr[i - 1] : 0;
    };
    const sell = (i, px0, why) => {
      if (!sh) return;
      const px = Math.max(1, E.roundTick(px0 - slip * E.tick(px0), 'down')); cash += sh * px * (1 - fs);
      trades.push({ i0: ent.i0, i1: i, t0: ent.t0, t1: bars[i].t, px0: ent.px0, px1: px, ret: (px * (1 - fs) / (ent.px0 * (1 + fb)) - 1) * 100, bars: i - ent.i0, why }); sh = 0; ent = null;
    };
    for (let i = from; i <= to; i++) {
      const b = bars[i];
      if (i > from) {
        const w = want[i - 1];
        if (w && !sh && !blocked) buy(i, b.o); else if (!w && sh) sell(i, b.o, 'sinyal');
        if (!w) blocked = false;
      }
      if (sh && stopPx && b.l <= stopPx) { sell(i, Math.min(b.o, stopPx), 'stop'); blocked = true; }
      eq.push(cash + sh * b.c); pos.push(sh ? 1 : 0);
    }
    let open = null;
    if (sh) open = { i0: ent.i0, i1: to, t0: ent.t0, t1: bars[to].t, px0: ent.px0, px1: bars[to].c, ret: (bars[to].c * (1 - fs) / (ent.px0 * (1 + fb)) - 1) * 100, bars: to - ent.i0, open: true };
    const ret = []; for (let i = 1; i < eq.length; i++) ret.push(Math.log(eq[i] / eq[i - 1]));
    const yrs = (bars[to].t - bars[from].t) / (365.25 * E.DAY), wins = trades.filter((t) => t.ret > 0), losses = trades.filter((t) => t.ret <= 0);
    const gw = sum(wins.map((t) => t.ret)), gl = -sum(losses.map((t) => t.ret));
    return {
      eq: eq.map((x) => x / cap0 * 100), trades: open ? trades.concat([open]) : trades, nTrades: trades.length + (open ? 1 : 0), from, to, years: yrs,
      total: (eq[eq.length - 1] / cap0 - 1) * 100, cagr: yrs >= 0.5 ? (Math.pow(eq[eq.length - 1] / cap0, 1 / yrs) - 1) * 100 : NaN,
      mdd: E.maxDD(eq).mdd, sharpe: E.sharpe(ret), win: trades.length ? wins.length / trades.length * 100 : NaN,
      pf: gl > 0 ? gw / gl : gw > 0 ? Infinity : NaN, avg: trades.length ? mean(trades.map((t) => t.ret)) : NaN, exposure: mean(pos) * 100
    };
  };
  E.simulate = simulate;
  E.backtest = (bars, key, params, opt = {}) => {
    const S = E.STRATS[key], n = bars.length;
    if (!S || n < 60) return { error: 'Butuh minimal 60 bar harian untuk backtest.' };
    const p = Object.assign({}, S.defaults, params || {}), want = S.make(bars, p);
    const atr = opt.stopAtr ? E.atr(bars.map((b) => b.h), bars.map((b) => b.l), bars.map((b) => b.c), 14) : null;
    const so = Object.assign({}, opt, { atr });
    const res = { key, p, name: S.name, n, want, full: simulate(bars, want, 0, n - 1, so), bh: simulate(bars, ones(n), 0, n - 1, so), warn: [] };
    if (n >= 150 && opt.split !== 0) {
      const sp = Math.floor(n * (opt.split || 0.7));
      res.sp = sp; res.ins = simulate(bars, want, 0, sp - 1, so); res.oos = simulate(bars, want, sp, n - 1, so); res.bhOos = simulate(bars, ones(n), sp, n - 1, so);
    }
    const f = res.full;
    if (f.nTrades < 20) res.warn.push(`Hanya ${f.nTrades} transaksi — hasil belum bermakna secara statistik (idealnya ≥ 30).`);
    if (key !== 'buyhold' && f.total < res.bh.total) res.warn.push('Tidak mengalahkan buy & hold pada periode ini.');
    if (res.oos) {
      if (res.oos.nTrades < 5) res.warn.push('Sampel out-of-sample sangat kecil (< 5 transaksi) — kesimpulan tidak andal.');
      if (isNum(res.ins.sharpe) && res.ins.sharpe > 0.5 && (!isNum(res.oos.sharpe) || res.oos.sharpe < 0.5 * res.ins.sharpe)) res.warn.push('Kinerja turun tajam di data out-of-sample — indikasi overfit parameter.');
    }
    if (f.exposure < 15 && key !== 'buyhold') res.warn.push('Eksposur pasar sangat rendah — kurva ekuitas didominasi kas.');
    res.warn.push('Backtest memakai harga historis tanpa dividen dan tanpa kendala likuiditas; hasil masa lalu tidak menjamin hasil di masa depan.');
    return res;
  };

  /* ================= STUDI SINYAL (statistik return ke depan) ================= */
  E.SIGNALS = {
    breakout20: { name: 'Breakout 20 bar + volume ≥ 1,5×', find: (A) => { const o = []; for (let i = 21; i < A.n; i++) { let hh = -Infinity; for (let j = i - 20; j < i; j++) hh = Math.max(hh, A.h[j]); if (A.c[i] > hh && A.volMA[i] > 0 && A.v[i] >= 1.5 * A.volMA[i]) o.push(i); } return o; } },
    rsi30: { name: 'RSI naik melewati 30', find: (A) => { const o = []; for (let i = 15; i < A.n; i++) if (A.rsi[i - 1] < 30 && A.rsi[i] >= 30) o.push(i); return o; } },
    golden: { name: 'MA50 memotong naik MA200', find: (A) => { const o = []; for (let i = 201; i < A.n; i++) if (A.ma[50][i - 1] <= A.ma[200][i - 1] && A.ma[50][i] > A.ma[200][i]) o.push(i); return o; } },
    macd_up: { name: 'MACD memotong naik sinyal', find: (A) => { const o = []; for (let i = 35; i < A.n; i++) if (A.macd.hist[i - 1] <= 0 && A.macd.hist[i] > 0) o.push(i); return o; } },
    pull_ma20: { name: 'Pullback ke MA20 (MA20 > MA50)', find: (A) => { const o = []; for (let i = 51; i < A.n; i++) if (A.ma[20][i] > A.ma[50][i] && A.l[i] <= A.ma[20][i] && A.c[i] > A.ma[20][i]) o.push(i); return o; } },
    vol_spike_up: { name: 'Lonjakan volume (≥ 2,5×) di hari naik', find: (A) => { const o = []; for (let i = 21; i < A.n; i++) if (A.volMA[i] > 0 && A.v[i] >= 2.5 * A.volMA[i] && A.c[i] > A.c[i - 1]) o.push(i); return o; } },
    new_high52: { name: 'Close di atas high 245 bar sebelumnya', find: (A) => { const o = []; for (let i = 120; i < A.n; i++) { let hh = -Infinity; for (let j = Math.max(0, i - 245); j < i; j++) hh = Math.max(hh, A.h[j]); if (A.c[i] > hh) o.push(i); } return o; } }
  };
  E.signalStudy = (bars, key) => {
    const S = E.SIGNALS[key]; if (!S || bars.length < 80) return { error: 'Butuh minimal 80 bar harian.' };
    const A = E.analyze(bars, { k: 'sig' }), raw = S.find(A), idx = []; // buang kejadian berdekatan (< 5 bar) agar tidak dobel
    for (const i of raw) if (!idx.length || i - idx[idx.length - 1] >= 5) idx.push(i);
    const hs = [1, 5, 10, 20], all = []; for (let i = 0; i < bars.length - 1; i++) all.push(i);
    return { key, name: S.name, n: idx.length, idx, fwd: E.forwardStats(idx, A.c, hs), base: E.forwardStats(all, A.c, hs) };
  };

  /* ================= RENCANA ENTRY (Bagian 20) ================= */
  E.STYLES = {
    scalp: { name: 'Scalping', tf: 'Intraday 1–5m', hold: 'Menit–jam (selesai hari itu)' },
    day: { name: 'Day Trading', tf: 'Intraday 5–15m', hold: 'Dalam 1 hari bursa' },
    swing: { name: 'Swing', tf: 'Harian', hold: '3–15 hari bursa' },
    position: { name: 'Position', tf: 'Mingguan', hold: '1–6 bulan' },
    long: { name: 'Jangka Panjang', tf: 'Mingguan + valuasi', hold: '> 1 tahun' }
  };
  const gradeOf = (checks) => { const ok = checks.filter((c) => c.ok).length / Math.max(1, checks.length); return ok >= 0.85 ? 'A' : ok >= 0.65 ? 'B' : 'C'; };
  const finish = (s, A, opt) => {
    const L = A.last, a = L.atr, px = L.c, minRR = opt.minRR || 2;
    s.checks = s.checks || []; s.notes = s.notes || [];
    s.zone = [R2(s.zone[0]), R2(Math.max(s.zone[1], s.zone[0]))]; s.entry = clamp(R2(s.entry), s.zone[0], s.zone[1]); s.stop = RD(s.stop); s.valid = true;
    s.risk = s.entry - s.stop;
    if (!(s.risk > 0)) { s.valid = false; s.why = 'Stop tidak berada di bawah entry — level tidak dibuat.'; return s; }
    s.riskPct = s.risk / s.entry * 100;
    const cand = [];
    E.nearest(A.levels, s.entry, 3).res.forEach((x) => { if (x.price >= s.entry + 0.5 * s.risk) cand.push({ px: x.price, src: x.touches > 1 ? `Resistance (${x.touches}× sentuh)` : 'Level harga sebelumnya' }); });
    (s.extraT || []).forEach((x) => { if (x.px >= s.entry + 0.5 * s.risk) cand.push(x); });
    cand.push({ px: s.entry + 2 * s.risk, src: '2R' }, { px: s.entry + 3 * s.risk, src: '3R' });
    cand.sort((x, y) => x.px - y.px);
    const T = []; for (const c of cand) { const p = RD(c.px); if (!T.length || p >= T[T.length - 1].px + 0.35 * s.risk) T.push({ px: p, src: c.src }); }
    s.targets = T.slice(0, 3).map((t) => ({ px: t.px, src: t.src, r: (t.px - s.entry) / s.risk, pct: (t.px / s.entry - 1) * 100 }));
    s.rr1 = s.targets[0].r; s.rr = (s.targets[1] || s.targets[0]).r;
    const z = s.zone;
    if (px <= s.stop) { s.status = 'broken'; s.valid = false; s.why = 'Harga sudah di/bawah level stop: setup batal.'; s.statusText = 'Batal'; }
    else if (s.approach === 'up') {
      if (px < z[0]) { s.status = 'wait'; s.statusText = `Menunggu tembus ${E.n0(z[0])} (${E.n1((z[0] / px - 1) * 100)}% lagi)`; }
      else if (px <= z[1]) { s.status = 'in'; s.statusText = 'Harga di zona breakout'; }
      else { s.status = 'late'; s.statusText = `Sudah ${E.n1((px / z[1] - 1) * 100)}% di atas zona — jangan mengejar, tunggu retest`; }
    } else if (px > z[1]) { s.status = 'wait'; s.statusText = `Menunggu harga turun ke zona (${E.n1((px / z[1] - 1) * 100)}% lagi)`; }
    else if (px >= z[0]) { s.status = 'in'; s.statusText = 'Harga berada di dalam zona entry'; }
    else { s.status = 'below'; s.statusText = 'Harga di bawah zona tapi di atas stop — tunggu pantulan/konfirmasi'; }
    s.checks.push({ ok: s.rr >= minRR, text: `R/R ${E.n1(s.rr)} ${s.rr >= minRR ? '≥' : '<'} minimum ${E.n1(minRR)}` });
    if (isNum(a)) s.checks.push({ ok: s.risk <= 3 * a, text: `Jarak stop ${E.n1(s.risk / a)} ATR ${s.risk <= 3 * a ? '(≤ 3 ATR)' : '— terlalu lebar, kecilkan ukuran posisi atau lewati'}` });
    if (opt.adv > 0) s.checks.push({ ok: opt.adv >= (opt.minLiq || 1e9), text: `Likuiditas: nilai transaksi rata-rata ${E.rpShort(opt.adv)}/hari ${opt.adv >= (opt.minLiq || 1e9) ? '' : '— di bawah batas ' + E.rpShort(opt.minLiq || 1e9)}` });
    if (opt.mos != null) s.checks.push({ ok: opt.mos >= 20, text: `Margin of safety vs nilai wajar Anda ${E.n1(opt.mos)}% ${opt.mos >= 20 ? '(≥ 20%)' : '(< 20%)'}` });
    s.grade = gradeOf(s.checks);
    s.verdict = s.status === 'in' && s.rr >= minRR && s.grade !== 'C' ? 'SIAP' : s.status === 'late' ? 'JANGAN KEJAR' : s.status === 'in' ? 'IKUTI HATI-HATI' : 'TUNGGU';
    return s;
  };
  const invalid = (s, why) => Object.assign(s, { valid: false, why, checks: [], notes: [] });

  const pullback = (A, opt) => {
    const L = A.last, a = L.atr, s = { type: 'pullback', name: 'Pullback ke MA20', approach: 'down', checks: [], notes: [] };
    if (!isNum(L.ma20) || !isNum(L.ma50) || !isNum(a)) return invalid(s, 'Data belum cukup untuk MA20/MA50/ATR.');
    if (!(L.ma20 > L.ma50 && L.c > L.ma50)) return invalid(s, 'Tren belum mendukung pullback (syarat: MA20 > MA50 dan harga > MA50).');
    s.zone = [L.ma20 - 0.6 * a, L.ma20 + 0.3 * a]; s.entry = s.zone[0] + 0.65 * (s.zone[1] - s.zone[0]);
    s.stop = Math.min(A.struct.lastLow ? A.struct.lastLow.price : Infinity, s.zone[0]) - 0.25 * a;
    s.checks.push({ ok: A.struct.trend === 'up', text: 'Struktur: ' + A.struct.label });
    s.checks.push({ ok: isNum(L.rsi) && L.rsi >= 40 && L.rsi <= 65, text: `RSI ${E.n0(L.rsi)} ${L.rsi >= 40 && L.rsi <= 65 ? 'sehat untuk pullback (40–65)' : 'di luar 40–65'}` });
    let dv = [], uv = []; for (let j = Math.max(1, A.n - 8); j < A.n; j++) (A.c[j] < A.c[j - 1] ? dv : uv).push(A.v[j]);
    s.checks.push({ ok: dv.length ? mean(dv) <= (uv.length ? mean(uv) : Infinity) : true, text: 'Volume hari turun ≤ volume hari naik (pullback sehat/mengering)' });
    s.checks.push({ ok: isNum(L.adx) && L.adx >= 18, text: `ADX ${E.n0(L.adx)} ${L.adx >= 18 ? '— tren cukup kuat' : '— tren lemah'}` });
    return finish(s, A, opt);
  };
  const breakout = (A, opt) => {
    const L = A.last, a = L.atr, R = L.hh20, s = { type: 'breakout', name: 'Breakout high 20 bar', approach: 'up', checks: [], notes: [] };
    if (!isNum(R) || !isNum(a)) return invalid(s, 'Data belum cukup untuk high 20 bar/ATR.');
    if (L.c < R * 0.94) return invalid(s, `Harga ${E.n1((1 - L.c / R) * 100)}% di bawah high 20 bar (${E.n0(R)}) — belum dekat titik breakout (syarat ≤ 6%).`);
    s.zone = [R + E.tick(R), R + 0.5 * a]; s.entry = R + 0.25 * a; s.stop = R - 1.0 * a;
    const H = R - L.ll20; s.extraT = H > 0 ? [{ px: R + 0.5 * H, src: 'Measured move 50%' }, { px: R + H, src: 'Measured move 100%' }] : [];
    s.checks.push({ ok: A.struct.trend !== 'down', text: 'Struktur: ' + A.struct.label });
    s.checks.push({ ok: isNum(L.volRatio) && L.volRatio >= 1.5, text: L.c > R ? `Volume saat tembus ${E.n1(L.volRatio)}× rata-rata ${L.volRatio >= 1.5 ? '(terkonfirmasi)' : '(belum ≥ 1,5× — waspada false breakout)'}` : 'Konfirmasi: butuh volume ≥ 1,5× rata-rata saat menembus' });
    s.checks.push({ ok: isNum(L.bwPct) ? L.bwPct <= 0.35 : false, text: isNum(L.bwPct) ? `Lebar Bollinger di persentil ${E.n0(L.bwPct * 100)} ${L.bwPct <= 0.35 ? '(konsolidasi sempit)' : ''}` : 'Lebar Bollinger belum terhitung' });
    s.checks.push({ ok: isNum(L.ma50) ? L.c > L.ma50 : false, text: 'Harga di atas MA50' });
    return finish(s, A, opt);
  };
  const reversal = (A, opt) => {
    const L = A.last, a = L.atr, s = { type: 'reversal', name: 'Pantulan di zona demand/support', approach: 'down', checks: [], notes: [] };
    if (!isNum(a)) return invalid(s, 'ATR belum terhitung.');
    const cands = [];
    A.zones.demand.forEach((z) => cands.push({ lo: z.lo, hi: Math.max(z.hi, z.lo + 0.4 * a), src: 'Zona demand' }));
    E.nearest(A.levels, L.c + 0.5 * a, 2).sup.forEach((x) => cands.push({ lo: x.price - 0.3 * a, hi: x.price + 0.3 * a, src: `Support (${x.touches}× sentuh)` }));
    const near = cands.filter((z) => L.c >= z.lo - 0.5 * a && L.c <= z.hi + 2 * a).sort((x, y) => Math.abs(L.c - (x.lo + x.hi) / 2) - Math.abs(L.c - (y.lo + y.hi) / 2))[0];
    if (!near) return invalid(s, 'Tidak ada zona demand/support dalam jarak 2 ATR dari harga.');
    s.zone = [near.lo, near.hi]; s.entry = near.lo + 0.75 * (near.hi - near.lo); s.stop = near.lo - 0.5 * a; s.zoneSrc = near.src;
    const bull = A.patterns.find((p) => p.dir === 'bull'), n = A.n, rsiUp = isNum(A.rsi[n - 1]) && isNum(A.rsi[n - 2]) && A.rsi[n - 1] > A.rsi[n - 2] && A.rsi[n - 2] < 40;
    s.checks.push({ ok: !!bull || rsiUp, text: bull ? `Konfirmasi: ${bull.name}` : rsiUp ? 'Konfirmasi: RSI berbalik naik dari < 40' : 'Belum ada konfirmasi pembalikan (candle bullish / RSI berbalik) — tunggu' });
    s.checks.push({ ok: isNum(L.rsi) && L.rsi < 45, text: `RSI ${E.n0(L.rsi)} ${L.rsi < 45 ? '(harga sudah tertekan)' : '(belum tertekan)'}` });
    s.checks.push({ ok: isNum(L.ma200) ? L.c > L.ma200 : false, text: isNum(L.ma200) ? (L.c > L.ma200 ? 'Pantulan searah tren besar (di atas MA200)' : 'Counter-trend: harga di bawah MA200 — risiko lebih tinggi') : 'MA200 belum tersedia' });
    s.extraT = isNum(L.ma20) && L.ma20 > s.entry ? [{ px: L.ma20, src: 'MA20 (mean reversion)' }] : [];
    return finish(s, A, opt);
  };

  E.entryPlan = (daily, style, opt = {}) => {
    const ST = E.STYLES[style] || E.STYLES.swing, out = { style, name: ST.name, hold: ST.hold, tfName: ST.tf, setups: [], notes: [], need: null };
    if (style === 'scalp' || style === 'day') return E.intradayPlan(style, opt.intraday, daily, opt, out);
    let B = daily, tfName = 'harian', needN = 60;
    if (style === 'position') { B = E.resample(daily, 'W'); tfName = 'mingguan'; needN = 40; }
    else if (style === 'long') { B = E.resample(daily, 'W'); tfName = 'mingguan'; needN = 52; }
    out.tfName = tfName; out.nBars = B.length;
    if (B.length < needN) { out.need = `Butuh ≥ ${needN} bar ${tfName} (tersedia ${B.length}). Muat riwayat lebih panjang; level tidak dibuat tanpa data cukup.`; return out; }
    const A = E.analyze(B, { k: 'plan-' + style }); out.A = A; out.price = A.last.c; out.atr = A.last.atr;
    const dl = daily.slice(-20), adv = dl.length ? mean(dl.map((b) => b.c * b.v)) : 0, o = Object.assign({}, opt, { adv });
    if (style === 'long' && opt.fair > 0) { o.mos = (opt.fair - A.last.c) / opt.fair * 100; out.mos = o.mos; }
    out.setups = [pullback(A, o), breakout(A, o), reversal(A, o)];
    const rank = (s) => (s.valid ? 0 : 5) + ({ in: 0, wait: 1, below: 2, late: 3, broken: 4 }[s.status] || 0) + ({ A: 0, B: 0.3, C: 0.6 }[s.grade] || 0);
    out.setups.sort((a, b) => rank(a) - rank(b));
    out.best = out.setups.find((s) => s.valid && s.status !== 'late') || null;
    out.bias = A.trend;
    if (style === 'long') out.notes.push(opt.fair > 0 ? `Nilai wajar Anda Rp${E.n0(opt.fair)} → margin of safety ${E.n1(out.mos)}%.` : 'Nilai wajar belum diisi: entry jangka panjang hanya berdasar teknikal. Isi valuasi di ANALYST.', 'Cicil beli 2–3 tahap; tesis jangka panjang bergantung pada fundamental, bukan hanya grafik.');
    if (style === 'position') out.notes.push('Stop dan target memakai ATR mingguan (lebih lebar) — ukuran posisi harus lebih kecil agar risiko tetap sama.');
    if (!out.best) out.notes.push('Tidak ada setup yang memenuhi syarat saat ini. Menunggu itu sah — jangan memaksakan entry.');
    return out;
  };

  E.intradayPlan = (style, intra, daily, opt, out) => {
    const fb = opt.feeBuy != null ? opt.feeBuy : 0.15, fs = opt.feeSell != null ? opt.feeSell : 0.25;
    if (!intra || intra.length < 12) { out.need = 'Butuh data intraday (5m/15m/1j) minimal 1 sesi penuh. Muat lewat "Muat data" (CSV intraday) atau pakai tombol data simulasi intraday. Tanpa itu level scalping/day trading tidak dibuat.'; return out; }
    const byDay = new Map(); for (const b of intra) { const k = E.dayStart(b.t); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(b); }
    const keys = [...byDay.keys()].sort((x, y) => x - y), d0 = keys[keys.length - 1], today = byDay.get(d0);
    const vw = E.sessionVwap(intra), vwT = vw.slice(intra.length - today.length);
    const atrA = E.atr(intra.map((b) => b.h), intra.map((b) => b.l), intra.map((b) => b.c), 14), atrI = atrA[atrA.length - 1];
    const gaps = []; for (let i = 1; i < Math.min(intra.length, 300); i++) { const d = intra[i].t - intra[i - 1].t; if (d > 0 && d < E.DAY / 2) gaps.push(d); }
    const tfMin = gaps.length ? Math.round(median(gaps) / 60000) : 15;
    const last = today[today.length - 1], px = last.c, vwap = vwT[vwT.length - 1];
    if (!isNum(atrI)) { out.need = 'Data intraday terlalu sedikit untuk menghitung ATR (butuh ≥ 15 bar).'; return out; }
    out.price = px; out.atr = atrI; out.vwap = vwap; out.tfMin = tfMin; out.nBars = intra.length; out.sessionDay = d0;
    let pH, pL, pC; const pd = keys.length > 1 ? byDay.get(keys[keys.length - 2]) : null;
    if (pd) { pH = Math.max(...pd.map((b) => b.h)); pL = Math.min(...pd.map((b) => b.l)); pC = pd[pd.length - 1].c; }
    else if (daily && daily.length) { const q = daily.filter((b) => b.t < d0), b = q[q.length - 1]; if (b) { pH = b.h; pL = b.l; pC = b.c; } }
    out.prev = { h: pH, l: pL, c: pC };
    const orMin = style === 'scalp' ? 15 : 30, orEnd = d0 + (9 * 60 + orMin) * 60000, orBars = today.filter((b) => b.t < orEnd);
    const orDone = today.some((b) => b.t >= orEnd) || last.t + tfMin * 60000 >= orEnd;
    const ORH = Math.max(...orBars.map((b) => b.h)), ORL = Math.min(...orBars.map((b) => b.l)), hod = Math.max(...today.map((b) => b.h)), lod = Math.min(...today.map((b) => b.l));
    out.or = { h: ORH, l: ORL, done: orDone, min: orMin }; out.hod = hod; out.lod = lod;
    out.ar = pC ? E.autoRejection(pC, d0) : null;
    const levels = [pH, hod, pC].filter(isNum).map((p) => ({ price: p, touches: 1 })), A = { last: { c: px, atr: atrI }, levels };
    const costR = (fb + fs);
    const common = (s) => {
      s.checks = s.checks || []; s.notes = s.notes || [];
      return s;
    };
    const post = (s) => {
      if (!s.valid) return s;
      s.checks.push({ ok: s.riskPct > 0 && costR / s.riskPct <= 0.25, text: `Biaya pulang-pergi ${E.n2(costR)}% = ${E.n0(costR / s.riskPct * 100)}% dari risiko ${E.n2(s.riskPct)}% ${costR / s.riskPct <= 0.25 ? '(wajar)' : '— biaya memakan terlalu banyak R'}` });
      s.checks.push({ ok: s.risk / E.tick(s.entry) >= 3, text: `Jarak stop ${E.n0(s.risk / E.tick(s.entry))} tick ${s.risk / E.tick(s.entry) >= 3 ? '' : '— terlalu sempit, mudah tersapu spread'}` });
      if (out.ar && s.entry >= out.ar.araPx * 0.97) s.notes.push('Entry dekat batas ARA hari ini — ruang kenaikan terbatas.');
      s.grade = gradeOf(s.checks); return s;
    };
    const orb = common({ type: 'orb', name: `Opening Range Breakout (${orMin} menit)`, approach: 'up' });
    if (!orDone) { orb.valid = false; orb.why = `Opening range ${orMin} menit belum selesai (09:00–09:${orMin}).`; }
    else {
      orb.zone = [ORH + E.tick(ORH), ORH + 0.3 * atrI]; orb.entry = orb.zone[0]; orb.stop = Math.max(ORL, ORH - 1.5 * atrI) - E.tick(ORL);
      orb.extraT = pH && pH > ORH ? [{ px: pH, src: 'High kemarin' }] : [];
      orb.checks.push({ ok: px > vwap, text: 'Harga di atas VWAP sesi' });
      orb.checks.push({ ok: ORH - ORL <= 2.5 * atrI, text: `Rentang opening range ${E.n1((ORH - ORL) / atrI)} ATR ${ORH - ORL <= 2.5 * atrI ? '' : '(terlalu lebar)'}` });
      post(finish(orb, A, opt));
    }
    const vp = common({ type: 'vwap', name: 'Pullback ke VWAP', approach: 'down' });
    const slope = vwT.length > 4 ? vwT[vwT.length - 1] - vwT[vwT.length - 4] : 0;
    if (today.length < 4) { vp.valid = false; vp.why = 'Sesi hari ini baru berjalan — VWAP belum stabil (butuh ≥ 4 bar).'; }
    else if (!(px > vwap && slope > 0)) { vp.valid = false; vp.why = 'Syarat: harga di atas VWAP dan VWAP menanjak. Saat ini tidak terpenuhi.'; }
    else {
      vp.zone = [vwap - 0.3 * atrI, vwap + 0.2 * atrI]; vp.entry = vwap + 0.05 * atrI; vp.stop = vwap - 0.8 * atrI; vp.extraT = hod > vp.entry ? [{ px: hod, src: 'High hari ini' }] : [];
      vp.checks.push({ ok: px - vwap <= 1.5 * atrI, text: `Jarak ke VWAP ${E.n1((px - vwap) / atrI)} ATR ${px - vwap <= 1.5 * atrI ? '' : '(terlalu jauh)'}` });
      post(finish(vp, A, opt));
    }
    out.setups = [orb, vp].sort((x, y) => (x.valid ? 0 : 1) - (y.valid ? 0 : 1) || (style === 'scalp' ? 0 : 0));
    out.best = out.setups.find((s) => s.valid && s.status !== 'late') || null;
    out.notes.push('Hindari entry di 5 menit pertama (09:00–09:05) dan setelah pre-closing (15:50). Jumat: jeda 11:30–14:00 — jangan tahan order lewat jeda tanpa alasan.', 'Fraksi harga dan biaya 0,40% pulang-pergi membuat target kecil sering tidak layak — cek centang biaya pada tiap setup.');
    if (!out.best) out.notes.push('Tidak ada setup intraday yang memenuhi syarat sekarang — jangan memaksakan.');
    return out;
  };

  /* ================= EXIT (Bagian 21) ================= */
  E.averaging = ({ entry, lots, px, addLots, feeBuy = 0.15, feeSell = 0.25, stop }) => {
    const sh = lots * E.LOT, add = addLots * E.LOT, ns = sh + add;
    if (!(ns > 0)) return null;
    const newAvg = (entry * sh + px * add) / ns, be = E.breakEven(newAvg, feeBuy, feeSell);
    return { newLots: lots + addLots, newAvg, extra: px * add * (1 + feeBuy / 100), be, needRise: (be / px - 1) * 100, curLossPct: (px / entry - 1) * 100, lossAtStop: stop > 0 ? ns * (newAvg - stop) : NaN };
  };
  E.exitEval = (bars, pos, opt = {}) => {
    const n = bars.length;
    if (!(pos && pos.entry > 0)) return { error: 'Isi harga rata-rata (entry) dan jumlah lot.' };
    if (n < 25) return { error: 'Butuh ≥ 25 bar harian untuk evaluasi keluar.' };
    const A = E.analyze(bars, { k: 'exit' }), L = A.last, px = L.c, a = L.atr, fb = opt.feeBuy != null ? opt.feeBuy : 0.15, fs = opt.feeSell != null ? opt.feeSell : 0.25;
    const entry = pos.entry, shares = (pos.lots || 0) * E.LOT, out = { px, entry, lots: pos.lots || 0, shares, A };
    const cost = entry * shares * (1 + fb / 100), val = px * shares * (1 - fs / 100);
    out.pnlRp = val - cost; out.pnlPct = cost ? out.pnlRp / cost * 100 : (px / entry - 1) * 100; out.grossPct = (px / entry - 1) * 100;
    const hasStop = pos.stop > 0 && pos.stop < entry, risk = hasStop ? entry - pos.stop : 2 * a;
    out.risk = risk; out.riskSrc = hasStop ? 'stop Anda' : '2×ATR (asumsi — stop belum diisi)'; out.R = (px - entry) / risk;
    let i0 = pos.openT ? bars.findIndex((b) => b.t >= pos.openT) : -1; if (i0 < 0) i0 = Math.max(0, n - 22);
    const hh = Math.max(...A.h.slice(i0)); out.hh = hh; out.sinceBars = n - i0;
    out.be = RU(E.breakEven(entry, fb, fs));
    const initial = hasStop ? pos.stop : entry - risk, cands = [{ name: hasStop ? 'Stop awal' : 'Stop awal (2×ATR)', v: R2(initial), on: true }];
    cands.push({ name: 'Break-even + biaya', v: out.be, on: out.R >= 1 });
    cands.push({ name: 'Chandelier (high − 3×ATR)', v: RD(hh - 3 * a), on: out.R >= 1.5 });
    if (isNum(L.ma20)) cands.push({ name: 'MA20', v: RD(L.ma20), on: out.R >= 0.5 });
    if (A.struct.lastLow) cands.push({ name: 'Swing low terakhir', v: RD(A.struct.lastLow.price), on: out.R >= 0.5 });
    out.stops = cands;
    const okC = cands.filter((c) => c.on && c.v < px - 0.3 * a);
    out.stopSuggest = okC.length ? Math.max(...okC.map((c) => c.v), R2(initial)) : R2(initial);
    const mult = [1, 2, 3], share = [30, 30, 40];
    out.tps = mult.map((m, k) => { const p = RU(entry + m * risk); return { r: m, px: p, share: share[k], hit: hh >= p, gain: (p / entry - 1) * 100 }; });
    const S = []; out.signals = S; const add = (sev, text) => S.push({ sev, text });
    if (hasStop && px <= pos.stop) add('bad', `Harga ${E.n0(px)} sudah di/bawah stop ${E.n0(pos.stop)}`);
    const ct = opt.setup === 'reversal', ctn = ct ? ' (wajar untuk pantulan counter-trend; stop yang menentukan)' : '';
    if (isNum(L.ma20) && px < L.ma20) add(ct ? 'info' : 'warn', 'Penutupan di bawah MA20' + ctn);
    if (isNum(L.ma50) && px < L.ma50) add(ct ? 'info' : 'bad', 'Penutupan di bawah MA50' + ctn);
    { const h = A.macd.hist; for (let j = n - 1; j >= n - 3 && j > 0; j--) if (h[j] < 0 && h[j - 1] >= 0) { add('warn', 'MACD memotong turun garis sinyal (≤ 3 bar lalu)'); break; } }
    if (A.struct.choch && A.struct.choch.dir === 'bear') add('bad', 'CHoCH bearish: struktur uptrend patah');
    else if (A.struct.trend === 'down') add(ct ? 'info' : 'bad', 'Struktur downtrend (LH + LL)' + ctn);
    let dd = 0; for (let j = Math.max(1, n - 20); j < n; j++) if (A.c[j] < A.c[j - 1] * 0.998 && A.v[j] > A.v[j - 1] && A.volMA[j] > 0 && A.v[j] >= 1.1 * A.volMA[j]) dd++;
    if (dd >= 4) add('bad', `${dd} hari distribusi dalam 20 bar (turun dengan volume lebih besar)`); else if (dd === 3) add('warn', '3 hari distribusi dalam 20 bar');
    { const hs = A.struct.pivots.filter((p) => p.type === 'H').slice(-2); if (hs.length === 2 && hs[1].price > hs[0].price && isNum(A.rsi[hs[1].i]) && isNum(A.rsi[hs[0].i]) && A.rsi[hs[1].i] < A.rsi[hs[0].i] - 3 && n - hs[1].i <= 15) add('warn', 'Divergensi bearish RSI (harga HH, RSI lebih rendah)'); }
    if (isNum(L.volRatio) && L.volRatio >= 3 && L.h - Math.max(L.o, L.c) >= 0.5 * (L.h - L.l)) add('warn', 'Volume klimaks dengan ekor atas panjang (penolakan)');
    if (n > 2 && L.o < A.l[n - 2] && (L.o / A.c[n - 2] - 1) * 100 <= -2) add('warn', `Gap turun ${E.n1((L.o / A.c[n - 2] - 1) * 100)}% di bawah low sebelumnya`);
    const stretched = (isNum(L.rsi) && L.rsi >= 78) || (isNum(L.ma20) && px - L.ma20 >= 3.5 * a);
    if (stretched) add('info', 'Harga jenuh / terlalu jauh dari MA20 — pertimbangkan ambil untung sebagian');
    const fl = opt.flags || {};
    if (fl.fund) add('bad', 'Fundamental memburuk (menurut penilaian Anda)');
    if (fl.thesis) add('bad', 'Katalis/tesis gagal atau batal');
    if (fl.dist) add('bad', 'Distribusi besar oleh broker/asing (menurut Anda)');
    if (isNum(L.ma20) && px >= L.ma20 && A.struct.trend === 'up' && !S.some((s) => s.sev === 'bad')) add('good', 'Tren naik masih utuh (harga di atas MA20, struktur HH + HL)');
    const bad = S.filter((s) => s.sev === 'bad').length, warn = S.filter((s) => s.sev === 'warn').length, stopHit = hasStop && px <= pos.stop;
    if (stopHit || fl.thesis || bad >= 2) { out.reco = 'KELUAR'; out.tone = 'down'; out.why = stopHit ? 'Stop tersentuh — disiplin pada rencana.' : fl.thesis ? 'Tesis batal — alasan membeli sudah tidak berlaku.' : 'Dua atau lebih sinyal buruk bersamaan.'; }
    else if (bad === 1 || warn >= 2) { out.reco = 'KURANGI / KETATKAN STOP'; out.tone = 'warn'; out.why = 'Ada sinyal peringatan; amankan sebagian atau naikkan stop ke level saran.'; }
    else if (stretched && out.R >= 1.5) { out.reco = 'AMBIL UNTUNG SEBAGIAN'; out.tone = 'up'; out.why = 'Untung sudah ≥ 1,5R dan harga jenuh; kunci sebagian, sisanya ikuti trailing stop.'; }
    else if (stretched) { out.reco = 'TAHAN — WASPADA JENUH'; out.tone = 'neutral'; out.why = 'Harga jenuh tetapi belum ada sinyal rusak; ketatkan stop.'; }
    else { out.reco = 'TAHAN'; out.tone = 'neutral'; out.why = 'Tidak ada sinyal keluar; ikuti trailing stop.'; }
    return out;
  };

  /* ================= ALERT ================= */
  E.ALERT_TYPES = {
    price_above: { name: 'Harga naik ke ≥', unit: 'Rp', num: true }, price_below: { name: 'Harga turun ke ≤', unit: 'Rp', num: true },
    chg_up: { name: 'Naik hari ini ≥', unit: '%', num: true }, chg_dn: { name: 'Turun hari ini ≥', unit: '%', num: true },
    rsi_above: { name: 'RSI ≥', unit: '', num: true }, rsi_below: { name: 'RSI ≤', unit: '', num: true },
    vol_x: { name: 'Volume ≥ … × rata-rata 20 bar', unit: '×', num: true },
    ma_up: { name: 'Harga di atas MA…', unit: 'periode', ma: true }, ma_dn: { name: 'Harga di bawah MA…', unit: 'periode', ma: true },
    new_high20: { name: 'Mencetak high baru 20 bar', unit: '' }, new_low20: { name: 'Mencetak low baru 20 bar', unit: '' },
    in_zone: { name: 'Harga masuk zona (bawah–atas)', unit: 'Rp', zone: true }, stop_hit: { name: 'Harga ≤ level stop', unit: 'Rp', num: true }
  };
  E.alertCond = (a, ctx) => {
    const A = ctx.A, L = A && !A.insufficient ? A.last : null, px = ctx.px, v = a.v;
    switch (a.type) {
      case 'price_above': return px >= v;
      case 'price_below': case 'stop_hit': return px <= v;
      case 'chg_up': return ctx.prev > 0 && (px / ctx.prev - 1) * 100 >= v;
      case 'chg_dn': return ctx.prev > 0 && (px / ctx.prev - 1) * 100 <= -v;
      case 'rsi_above': return !!L && isNum(L.rsi) && L.rsi >= v;
      case 'rsi_below': return !!L && isNum(L.rsi) && L.rsi <= v;
      case 'vol_x': return !!L && isNum(L.volRatio) && L.volRatio >= v;
      case 'ma_up': case 'ma_dn': { const m = A && A.ma && A.ma[a.n || v]; const x = m ? m[m.length - 1] : NaN; return isNum(x) && (a.type === 'ma_up' ? px > x : px < x); }
      case 'new_high20': return !!L && px > L.hh20;
      case 'new_low20': return !!L && px < L.ll20;
      case 'in_zone': return px >= Math.min(a.v, a.v2) && px <= Math.max(a.v, a.v2);
    }
    return false;
  };
  E.alertText = (a, px) => {
    const T = E.ALERT_TYPES[a.type] || { name: a.type };
    const val = a.type === 'in_zone' ? `${E.n0(a.v)}–${E.n0(a.v2)}` : T.ma ? `MA${a.n || a.v}` : T.num ? `${E.n2(a.v).replace(/,00$/, '')}${T.unit === '%' ? '%' : T.unit === '×' ? '×' : ''}` : '';
    return `${a.code ? a.code + ': ' : ''}${T.name} ${val}`.trim() + (isNum(px) ? ` (harga ${E.n0(px)})` : '');
  };
  E.sessionTimes = (now, sched) => {
    sched = Object.assign({}, E.DEFAULT_SCHED, sched || {}); const fri = P(now).wd === 5;
    const m = (s) => { const [h, mi] = String(s).split(':').map(Number); return ((h || 0) * 60 + (mi || 0)) * 60000; };
    return [
      { key: 'preopen', label: 'Pra-pembukaan', ms: m(sched.preopen) }, { key: 's1', label: 'Sesi I dibuka', ms: m(sched.s1) },
      { key: 's1end', label: 'Sesi I ditutup (istirahat)', ms: m(fri ? sched.s1endF : sched.s1endMT) }, { key: 's2', label: 'Sesi II dibuka', ms: m(fri ? sched.s2F : sched.s2MT) },
      { key: 'preclose', label: 'Pre-closing', ms: m(sched.preclose) }, { key: 'post', label: 'Post-trading (harga penutupan)', ms: m(sched.closeMatchEnd) }, { key: 'end', label: 'Bursa tutup', ms: m(sched.postEnd) }
    ];
  };
  // alert waktu: {type:'time', sess:'preclose'|'custom', hm:'15:30', before:5}. Hanya hari bursa. Jendela 5 menit agar tab yang sempat tertidur tetap terkejar.
  E.timeAlertDue = (a, now, sched, extra) => {
    if (!E.isTradingDay(now, extra)) return null;
    const day0 = E.dayStart(now); let target;
    if (a.sess && a.sess !== 'custom') { const s = E.sessionTimes(now, sched).find((x) => x.key === a.sess); if (!s) return null; target = day0 + s.ms; }
    else { const [h, m] = String(a.hm || '').split(':').map(Number); if (!isFinite(h)) return null; target = day0 + ((h || 0) * 60 + (m || 0)) * 60000; }
    const at = target - (a.before || 0) * 60000;
    if (now >= at && now < at + 5 * 60000) return { key: E.ymd(now) + '#' + at, at, target, late: now - at };
    return null;
  };
})();

/* ===== engine3.js ===== */