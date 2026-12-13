/* MEJA TRADING — mesin bagian 6: aspek baru (rezim pasar, kekuatan relatif), penilaian hasil prediksi, uji ulang historis (backtest),
   korelasi skor→hasil (IC) dan kalibrasi bobot. Murni (tanpa DOM) agar bisa diuji. Edukasi, bukan rekomendasi investasi.
   Prinsip belajar: bobot HANYA bergeser bila (1) sampel cukup, (2) hubungan signifikan, (3) tanda sama di paruh awal & akhir data
   (uji luar-sampel sederhana), dan (4) dibatasi 0,5×–1,5× agar tidak overfit pada data yang sedikit. */
(function (E) {
  const isNum = E.isNum, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

  /* indeks bar terakhir dengan t <= waktu (biner); -1 bila tak ada */
  E.idxAt = (bars, t) => { let lo = 0, hi = bars.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (bars[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };

  /* ---------- aspek baru ---------- */
  E.regime = (ih) => {
    if (!ih || ih.length < 60) return null;
    const n = ih.length, c = ih.map((b) => b.c), L = c[n - 1], ma = (p) => { if (n < p) return NaN; let s = 0; for (let i = n - p; i < n; i++) s += c[i]; return s / p; };
    const ma50 = ma(50), ma200 = ma(200); let ma50p = NaN; if (n >= 70) { let s = 0; for (let i = n - 70; i < n - 20; i++) s += c[i]; ma50p = s / 50; }
    let sc = 50; const w = [];
    if (L > ma50) { sc += 14; w.push('di atas MA50'); } else { sc -= 14; w.push('di bawah MA50'); }
    if (isNum(ma200)) { if (L > ma200) { sc += 12; w.push('di atas MA200'); } else { sc -= 12; w.push('di bawah MA200'); } }
    if (isNum(ma50p)) { if (ma50 > ma50p) { sc += 8; w.push('MA50 menanjak'); } else { sc -= 8; w.push('MA50 menurun'); } }
    const r20 = (L / c[n - 21] - 1) * 100; sc += clamp(r20 * 1.5, -14, 14);
    const hi = Math.max(...c.slice(-60)), dd = (L / hi - 1) * 100; if (dd < -8) { sc -= 10; w.push(`turun ${Math.abs(dd).toFixed(1)}% dari puncak 60 hari`); }
    sc = clamp(sc, 5, 95);
    const state = sc >= 62 ? 'naik' : sc <= 40 ? 'turun' : 'sideways';
    return { score: sc, state, r20, dd, why: `IHSG ${w.join(', ')}; ${r20 >= 0 ? '+' : ''}${r20.toFixed(1)}% dalam 20 hari → pasar ${state}` };
  };
  E.relStr = (bars, ih) => {
    if (!bars || !ih || bars.length < 61 || ih.length < 61) return null;
    const n = bars.length, t1 = bars[n - 1].t, ret = (k) => { const j1 = E.idxAt(ih, t1), j0 = E.idxAt(ih, bars[n - 1 - k].t); if (j0 < 0 || j1 <= j0) return NaN; return [(bars[n - 1].c / bars[n - 1 - k].c - 1) * 100, (ih[j1].c / ih[j0].c - 1) * 100]; };
    const a = ret(60), b = ret(20); if (!Array.isArray(a) || !Array.isArray(b)) return null;
    const r60 = a[0] - a[1], r20 = b[0] - b[1], sc = clamp(50 + clamp(r60 * 1.2, -30, 30) + clamp(r20 * 1.0, -15, 15), 5, 95);
    return { score: sc, r60, r20, why: `${a[0] >= 0 ? '+' : ''}${a[0].toFixed(1)}% dalam 60 hari vs IHSG ${a[1] >= 0 ? '+' : ''}${a[1].toFixed(1)}% (${r60 >= 0 ? 'unggul' : 'tertinggal'} ${Math.abs(r60).toFixed(1)} poin); 20 hari ${r20 >= 0 ? 'unggul' : 'tertinggal'} ${Math.abs(r20).toFixed(1)} poin` };
  };
  /* skor aspek yang bisa dihitung ulang untuk tanggal lampau (hanya dari harga): TECH, RISK, LIQ, MKT, RS + proksi FF/BR */
  E.priceAspects = (bars, ih, rf) => {
    const A = E.analyze(bars, { k: 'bt' }); if (!A || A.insufficient) return null;
    const dl = bars.slice(-20), adv = dl.length ? mean(dl.map((b) => b.c * b.v)) : 0, quant = E.quant(bars, ih || null, rf == null ? 6 : rf);
    return E.aspectScores({ A, quant, adv, bars, sector: '', manual: {}, mkt: E.regime(ih), rs: E.relStr(bars, ih) });
  };

  /* ---------- hasil nyata sebuah prediksi ---------- */
  E.outcome = (bars, i0, opt = {}) => {
    const n = bars.length, p0 = bars[i0].c, stop = isNum(opt.stop) && opt.stop < p0 && opt.stop > 0 ? opt.stop : p0 * 0.94, tp = isNum(opt.tp) && opt.tp > p0 ? opt.tp : null;
    const o = { p0, stop, tp, n: n - 1 - i0, r: {}, b: {} };
    let mfe = 0, mae = 0;
    for (let j = 1; j <= 20 && i0 + j < n; j++) {
      const b = bars[i0 + j]; mfe = Math.max(mfe, (b.h / p0 - 1) * 100); mae = Math.min(mae, (b.l / p0 - 1) * 100);
      if (o.stopDay == null && b.l <= stop) o.stopDay = j;
      if (o.tpDay == null && tp && b.h >= tp) o.tpDay = j;
      if (j === 5 || j === 10 || j === 20) { o.r[j] = (b.c / p0 - 1) * 100; if (opt.ih) { const k0 = E.idxAt(opt.ih, bars[i0].t), k1 = E.idxAt(opt.ih, b.t); if (k0 >= 0 && k1 > k0) o.b[j] = (opt.ih[k1].c / opt.ih[k0].c - 1) * 100; } }
    }
    o.mfe = mfe; o.mae = mae; if (isNum(o.r[10]) && isNum(o.b[10])) o.a10 = o.r[10] - o.b[10];
    return o;
  };
  /* label menang/kalah. bull = layak dicicil/teknikal bagus; bear = hindari; netral tidak diberi label (hanya untuk korelasi) */
  E.judge = (call, o) => {
    if (!o || !isNum(o.r[10])) return null;
    const r10 = o.r[10], stopped = o.stopDay != null && o.stopDay <= 10, tpHit = o.tpDay != null && o.tpDay <= 10 && (!stopped || o.tpDay < o.stopDay);
    if (call === 'bull') return tpHit ? 'win' : stopped || r10 < -3 ? 'loss' : r10 >= 2 ? 'win' : 'flat';
    if (call === 'bear') return r10 <= -2 ? 'win' : r10 >= 4 ? 'loss' : 'flat';
    return null;
  };
  E.callOf = (vk) => (vk === 'buy' ? 'bull' : vk === 'avoid' ? 'bear' : vk === 'wait' || vk === 'late' || vk === 'watch' ? 'neu' : null);

  /* ---------- statistik ---------- */
  const rank = (a) => { const ix = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = new Array(a.length); let i = 0; while (i < ix.length) { let j = i; while (j + 1 < ix.length && ix[j + 1][0] === ix[i][0]) j++; const av = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[ix[k][1]] = av; i = j + 1; } return r; };
  E.spearman = (x, y) => {
    const n = x.length; if (n < 8) return NaN; const a = rank(x), b = rank(y), ma = mean(a), mb = mean(b); let sab = 0, saa = 0, sbb = 0;
    for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
    return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : NaN;
  };
  /* pts: [{t, s:{aspek:skor}, a10 (return lebih dari IHSG, %), r10}] → IC per aspek, dipisah paruh awal (60%) & akhir (40%) menurut waktu */
  E.icStats = (pts, keys) => {
    const P = pts.filter((p) => isNum(p.a10)).sort((a, b) => a.t - b.t), cut = Math.floor(P.length * 0.6), out = {};
    for (const k of keys) {
      const q = P.filter((p) => p.s && isNum(p.s[k])), n = q.length; if (n < 8) { out[k] = { n, ic: NaN }; continue; }
      const ic = E.spearman(q.map((p) => p.s[k]), q.map((p) => p.a10)), qa = q.filter((p) => P.indexOf(p) < cut), qb = q.filter((p) => P.indexOf(p) >= cut);
      const icTr = E.spearman(qa.map((p) => p.s[k]), qa.map((p) => p.a10)), icTe = E.spearman(qb.map((p) => p.s[k]), qb.map((p) => p.a10));
      const sig = Math.abs(ic) >= 3 / Math.sqrt(n), cons = isNum(icTr) && isNum(icTe) && Math.sign(icTr) === Math.sign(icTe) && Math.sign(icTe) === Math.sign(ic);
      out[k] = { n, ic, icTr, icTe, sig, cons };
    }
    return out;
  };
  /* pengali bobot dari IC: hanya bila signifikan & konsisten di dua paruh; menyusut ke 1 bila sampel kecil; batas 0,5–1,5 */
  E.learnMult = (st) => { const m = {}; for (const k in st) { const x = st[k]; if (x && x.sig && x.cons && x.n >= 60) m[k] = clamp(1 + 3 * x.ic * (x.n / (x.n + 100)), 0.5, 1.5); } return m; };

  /* tingkat menang menurut ambang skor total (untuk 'bull' = skor ≥ ambang); memilih ambang 55–70 dengan selisih terbaik terhadap dasar */
  E.bestThreshold = (pts, cur) => {
    const L = pts.filter((p) => isNum(p.tot) && isNum(p.r10)), base = L.length ? L.filter((p) => p.r10 > 0).length / L.length : NaN; let best = { thr: cur, edge: -9, n: 0, rate: NaN };
    if (L.length < 40) return { thr: cur, base, n: L.length, note: 'sampel belum cukup' };
    for (const thr of [55, 60, 65, 70]) { const q = L.filter((p) => p.tot >= thr); if (q.length < 20) continue; const rate = q.filter((p) => p.r10 > 0).length / q.length, edge = rate - base - Math.abs(thr - cur) * 0.002; if (edge > best.edge) best = { thr, edge, n: q.length, rate }; }
    if (best.edge < 0.03) best = { thr: cur, edge: best.edge, n: best.n, rate: best.rate }; /* tanpa keunggulan jelas: ambang tidak diubah */
    best.base = base; if (Math.abs(best.thr - cur) > 5) best.thr = cur + Math.sign(best.thr - cur) * 5; return best;
  };

  /* ---------- satu titik uji ulang ---------- */
  E.btPoint = (bars, ih, i, opt = {}) => {
    const sl = bars.slice(0, i + 1), j = ih ? E.idxAt(ih, bars[i].t) : -1, ihs = j >= 59 ? ih.slice(0, j + 1) : null, S = E.priceAspects(sl, ihs, opt.rf);
    if (!S) return null;
    const sc = E.scoreAspects(S, 'swing', ''), tot = sc.total; if (!isNum(tot)) return null;
    let b = null; try { const pl = E.entryPlan(sl, 'swing', { minRR: opt.minRR || 1.5, minLiq: opt.minLiq || 0, feeBuy: 0.15, feeSell: 0.25 }); b = pl && pl.best && pl.best.valid ? pl.best : null; } catch (e) { b = null; }
    const tech = S.TECH, thr = opt.thr || 60, call = b && b.status === 'in' && tot >= thr && !(isNum(tech) && tech < 45) ? 'bull' : tot < 45 ? 'bear' : 'neu';
    const o = E.outcome(bars, i, { stop: b ? b.stop : NaN, tp: b && b.targets && b.targets[0] ? b.targets[0].px : NaN, ih }), lab = E.judge(call, o);
    const s = {}; for (const k in S) s[k] = Math.round(S[k] * 10) / 10;
    return { t: bars[i].t, s, tot: Math.round(tot * 10) / 10, call, lab, r10: isNum(o.r[10]) ? o.r[10] : NaN, a10: isNum(o.a10) ? o.a10 : NaN, mae: o.mae };
  };
  /* ringkasan hit-rate dari titik uji */
  E.hitStats = (pts) => {
    const g = (call) => { const q = pts.filter((p) => p.call === call && p.lab), w = q.filter((p) => p.lab === 'win').length, l = q.filter((p) => p.lab === 'loss').length; return { n: q.length, win: w, loss: l, flat: q.length - w - l, rate: q.length ? w / q.length * 100 : NaN, avg: q.length ? mean(q.map((p) => p.r10)) : NaN }; };
    const all = pts.filter((p) => isNum(p.r10));
    return { bull: g('bull'), bear: g('bear'), base: { n: all.length, up: all.length ? all.filter((p) => p.r10 > 0).length / all.length * 100 : NaN, avg: all.length ? mean(all.map((p) => p.r10)) : NaN } };
  };
})(MT);

/* ===== core.js ===== */