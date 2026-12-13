/* MEJA TRADING — grafik canvas: candlestick interaktif (geser, cubit, crosshair), grafik garis, sparkline. */
(function (U) {
  const E = U.E, isNum = E.isNum, fx = U.fmt;
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#888';
  const colors = () => ({ up: css('--up'), dn: css('--down'), tx: css('--text'), mu: css('--muted'), ln: css('--line'), bg: css('--surface'), ac: css('--accent'), warn: css('--warn') });
  const niceStep = (range, target) => { const raw = range / target, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
  const fnt = (px, w = 500) => `${w} ${px}px "JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
  const watchTheme = (host, redraw) => { const f = () => { if (!host.isConnected) { mq.removeEventListener && mq.removeEventListener('change', f); return; } redraw(); }, mq = matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener && mq.addEventListener('change', f); U.on('theme', f); };

  U.candle = function (host, o0) {
    host.innerHTML = ''; host.classList.add('chart'); const cv = document.createElement('canvas'); cv.className = 'cv'; host.appendChild(cv);
    const zb = document.createElement('div'); zb.className = 'cz'; zb.innerHTML = '<button type="button" data-z="in" aria-label="Perbesar">＋</button><button type="button" data-z="out" aria-label="Perkecil">－</button><button type="button" data-z="reset" aria-label="Reset tampilan">⟲</button>'; host.appendChild(zb);
    const ctx = cv.getContext('2d'); let o = Object.assign({ height: 320, vol: true }, o0), W = 0, H = 0, cross = null; const PX = (x) => (o.fmtPx || fx.px)(x); const view = o.view || { n: 90, off: 0 }; view.off = view.off || 0;
    const API = { view, set: (n) => { o = Object.assign(o, n); draw(); }, redraw: () => draw(), destroy: () => { ro.disconnect(); host.innerHTML = ''; } };
    const size = () => { const r = host.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; W = Math.max(200, r.width); H = o.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    function draw() {
      if (!W) size(); const C = colors(), bars = o.bars || [], n = bars.length;
      ctx.clearRect(0, 0, W, H); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      if (n < 2) { ctx.fillStyle = C.mu; ctx.font = fnt(13); ctx.textAlign = 'center'; ctx.fillText('Tidak ada data untuk ditampilkan', W / 2, H / 2); return; }
      const axisW = 58, padT = 6, padB = 16, plotL = 4, plotR = W - axisW, plotW = plotR - plotL, inner = H - padT - padB, gap = 4;
      const hasSub = !!o.sub, volH = o.vol ? Math.round(inner * 0.14) : 0, subH = hasSub ? Math.round(inner * 0.24) : 0;
      const ph = inner - volH - subH - (o.vol ? gap : 0) - (hasSub ? gap : 0), pT = padT, vT = pT + ph + (o.vol ? gap : 0), sT = vT + volH + (hasSub ? gap : 0);
      view.n = Math.max(15, Math.min(view.n, Math.max(30, n + 20))); view.off = Math.max(0, Math.min(view.off, n - 10));
      const end = n - view.off, start = end - view.n, sw = plotW / view.n, xi = (i) => plotL + (i - start + 0.5) * sw, i0 = Math.max(0, start), i1 = end - 1;
      let hi = -Infinity, lo = Infinity; for (let i = i0; i <= i1; i++) { if (bars[i].h > hi) hi = bars[i].h; if (bars[i].l < lo) lo = bars[i].l; }
      const pd = (hi - lo) * 0.07 || hi * 0.01; hi += pd; lo -= pd; const yP = (p) => pT + (hi - p) / (hi - lo) * ph;
      ctx.font = fnt(10); ctx.textBaseline = 'middle'; ctx.lineWidth = 1;
      // grid + sumbu harga
      const st = niceStep(hi - lo, Math.max(3, Math.floor(ph / 55)));
      for (let p = Math.ceil(lo / st) * st; p < hi; p += st) { const y = Math.round(yP(p)) + 0.5; ctx.strokeStyle = C.ln; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(plotL, y); ctx.lineTo(plotR, y); ctx.stroke(); ctx.globalAlpha = 1; ctx.fillStyle = C.mu; ctx.textAlign = 'left'; ctx.fillText(PX(p), plotR + 5, y); }
      // sumbu waktu
      const intra = bars[0].t % E.DAY !== 0, every = Math.max(1, Math.ceil(70 / sw)); ctx.textAlign = 'center'; ctx.fillStyle = C.mu; let lastDay = null;
      for (let i = i0; i <= i1; i += 1) { const day = E.dayStart(bars[i].t); if (i % every === 0 || (intra && day !== lastDay && i === i0)) { const x = xi(i); if (x > plotL + 20 && x < plotR - 20) ctx.fillText(intra ? (day !== lastDay ? E.fmtDate(bars[i].t, false) : E.hm(bars[i].t)) : E.fmtDate(bars[i].t, E.parts(bars[i].t).m === 1 && E.parts(bars[i].t).d <= 7), x, H - 7); } lastDay = day; }
      ctx.save(); ctx.beginPath(); ctx.rect(plotL, pT, plotW, ph); ctx.clip();
      // zona
      for (const z of o.zones || []) { if (z.hi < lo || z.lo > hi) continue; const y1 = yP(Math.min(z.hi, hi)), y2 = yP(Math.max(z.lo, lo)); ctx.fillStyle = z.color || C.ac; ctx.globalAlpha = z.alpha || 0.14; ctx.fillRect(plotL, y1, plotW, Math.max(2, y2 - y1)); ctx.globalAlpha = 1; if (z.label) { ctx.fillStyle = z.color || C.ac; ctx.textAlign = 'left'; ctx.font = fnt(10, 700); ctx.fillText(z.label, plotL + 6, y1 + 9); ctx.font = fnt(10); } }
      // pita Bollinger
      if (o.band) { ctx.beginPath(); let started = false; for (let i = i0; i <= i1; i++) { const v = o.band.up[i]; if (isNum(v)) { if (!started) { ctx.moveTo(xi(i), yP(v)); started = true; } else ctx.lineTo(xi(i), yP(v)); } } for (let i = i1; i >= i0; i--) { const v = o.band.lo[i]; if (isNum(v)) ctx.lineTo(xi(i), yP(v)); } ctx.closePath(); ctx.fillStyle = C.ac; ctx.globalAlpha = 0.08; ctx.fill(); ctx.globalAlpha = 1; }
      // candle
      const bw = Math.max(1, Math.min(14, sw * 0.62));
      for (let i = i0; i <= i1; i++) { const b = bars[i], x = xi(i), up = b.c >= b.o, col = up ? C.up : C.dn; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, yP(b.h)); ctx.lineTo(Math.round(x) + 0.5, yP(b.l)); ctx.stroke(); const yo = yP(b.o), yc = yP(b.c); ctx.fillRect(x - bw / 2, Math.min(yo, yc), bw, Math.max(1, Math.abs(yo - yc))); }
      // overlay garis
      for (const ov of o.overlays || []) { ctx.strokeStyle = ov.color; ctx.lineWidth = ov.w || 1.4; ctx.beginPath(); let s = false; for (let i = i0; i <= i1; i++) { const v = ov.values[i]; if (isNum(v)) { if (!s) { ctx.moveTo(xi(i), yP(v)); s = true; } else ctx.lineTo(xi(i), yP(v)); } } ctx.stroke(); ctx.lineWidth = 1; }
      // penanda
      for (const m of o.marks || []) { if (m.i < i0 || m.i > i1) continue; const b = bars[m.i], x = xi(m.i), buy = m.side === 'buy'; ctx.fillStyle = buy ? C.up : m.side === 'sell' ? C.dn : C.warn; ctx.beginPath(); const y = buy ? yP(b.l) + 11 : yP(b.h) - 11; if (buy) { ctx.moveTo(x, y - 6); ctx.lineTo(x - 5, y + 4); ctx.lineTo(x + 5, y + 4); } else { ctx.moveTo(x, y + 6); ctx.lineTo(x - 5, y - 4); ctx.lineTo(x + 5, y - 4); } ctx.closePath(); ctx.fill(); if (m.text) { ctx.textAlign = 'center'; ctx.font = fnt(9, 700); ctx.fillText(m.text, x, buy ? y + 14 : y - 12); ctx.font = fnt(10); } }
      ctx.restore();
      // garis level (label di sumbu kanan)
      for (const l of o.lines || []) { if (!(l.price >= lo && l.price <= hi)) continue; const y = Math.round(yP(l.price)) + 0.5; ctx.strokeStyle = l.color || C.mu; ctx.setLineDash(l.dash === false ? [] : [5, 4]); ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.moveTo(plotL, y); ctx.lineTo(plotR, y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; if (l.label) { const t = l.label; ctx.font = fnt(9, 700); const tw = Math.min(axisW - 2, ctx.measureText(t).width + 6); ctx.fillStyle = l.color || C.mu; ctx.fillRect(plotR + 1, y - 7, tw, 14); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(t, plotR + 4, y); ctx.font = fnt(10); } }
      // harga terakhir
      if (view.off === 0) { const b = bars[n - 1], pv = bars[n - 2], y = Math.round(yP(b.c)) + 0.5, col = b.c >= pv.c ? C.up : C.dn; ctx.strokeStyle = col; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(plotL, y); ctx.lineTo(plotR, y); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = col; ctx.fillRect(plotR + 1, y - 8, axisW - 2, 16); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = fnt(10, 700); ctx.fillText(PX(b.c), plotR + 4, y); ctx.font = fnt(10); }
      // volume
      if (o.vol) { let mv = 0; for (let i = i0; i <= i1; i++) mv = Math.max(mv, bars[i].v); ctx.save(); ctx.beginPath(); ctx.rect(plotL, vT, plotW, volH); ctx.clip(); for (let i = i0; i <= i1; i++) { const b = bars[i], h = mv ? b.v / mv * (volH - 2) : 0; ctx.fillStyle = b.c >= b.o ? C.up : C.dn; ctx.globalAlpha = 0.5; ctx.fillRect(xi(i) - bw / 2, vT + volH - h, bw, h); } ctx.globalAlpha = 1; ctx.restore(); ctx.fillStyle = C.mu; ctx.textAlign = 'left'; ctx.fillText('Vol', plotL + 4, vT + 7); }
      // sub-panel
      if (hasSub && o.subData) {
        const sd = o.subData; ctx.save(); ctx.beginPath(); ctx.rect(plotL, sT, plotW, subH); ctx.clip(); ctx.strokeStyle = C.ln; ctx.strokeRect(plotL + 0.5, sT + 0.5, plotW - 1, subH - 1);
        if (o.sub === 'rsi') { const y = (v) => sT + (100 - v) / 100 * subH; ctx.setLineDash([3, 3]); [30, 70].forEach((l) => { ctx.beginPath(); ctx.moveTo(plotL, y(l)); ctx.lineTo(plotR, y(l)); ctx.stroke(); }); ctx.setLineDash([]); ctx.strokeStyle = C.ac; ctx.lineWidth = 1.5; ctx.beginPath(); let s = false; for (let i = i0; i <= i1; i++) { const v = sd.rsi[i]; if (isNum(v)) { if (!s) { ctx.moveTo(xi(i), y(v)); s = true; } else ctx.lineTo(xi(i), y(v)); } } ctx.stroke(); ctx.lineWidth = 1; }
        else { let m = 1e-9; for (let i = i0; i <= i1; i++) [sd.macd[i], sd.signal[i], sd.hist[i]].forEach((v) => { if (isNum(v)) m = Math.max(m, Math.abs(v)); }); const y = (v) => sT + subH / 2 - v / m * (subH / 2 - 3); for (let i = i0; i <= i1; i++) { const v = sd.hist[i]; if (isNum(v)) { ctx.fillStyle = v >= 0 ? C.up : C.dn; ctx.globalAlpha = 0.55; ctx.fillRect(xi(i) - bw / 2, Math.min(y(0), y(v)), bw, Math.max(1, Math.abs(y(v) - y(0)))); ctx.globalAlpha = 1; } } [[sd.macd, C.ac], [sd.signal, C.warn]].forEach(([arr, col]) => { ctx.strokeStyle = col; ctx.beginPath(); let s = false; for (let i = i0; i <= i1; i++) { const v = arr[i]; if (isNum(v)) { if (!s) { ctx.moveTo(xi(i), y(v)); s = true; } else ctx.lineTo(xi(i), y(v)); } } ctx.stroke(); }); }
        ctx.restore(); ctx.fillStyle = C.mu; ctx.textAlign = 'left'; ctx.fillText(o.sub === 'rsi' ? 'RSI 14' : 'MACD', plotL + 4, sT + 8);
      }
      // watermark
      if (o.watermark) { ctx.save(); ctx.translate(plotL + plotW / 2, pT + ph / 2); ctx.rotate(-0.28); ctx.fillStyle = C.mu; ctx.globalAlpha = 0.16; ctx.font = '800 ' + Math.min(64, plotW / 6) + 'px "Barlow Condensed", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(o.watermark, 0, 0); ctx.restore(); }
      // crosshair
      if (cross) {
        const i = Math.max(i0, Math.min(i1, Math.round((cross.x - plotL) / sw - 0.5 + start))), b = bars[i], x = xi(i); ctx.strokeStyle = C.mu; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, pT); ctx.lineTo(Math.round(x) + 0.5, H - padB); ctx.stroke();
        if (cross.y >= pT && cross.y <= pT + ph) { ctx.beginPath(); ctx.moveTo(plotL, cross.y); ctx.lineTo(plotR, cross.y); ctx.stroke(); const pv = hi - (cross.y - pT) / ph * (hi - lo); ctx.setLineDash([]); ctx.fillStyle = C.tx; ctx.fillRect(plotR + 1, cross.y - 8, axisW - 2, 16); ctx.fillStyle = C.bg; ctx.textAlign = 'left'; ctx.fillText(PX(pv), plotR + 4, cross.y); }
        ctx.setLineDash([]); const pv = bars[i - 1], chg = pv ? (b.c / pv.c - 1) * 100 : NaN;
        const rows = [`${E.fmtDate(b.t)}${intra ? ' ' + E.hm(b.t) : ''}${b.m ? ' · manual' : ''}`, `O ${PX(b.o)}  H ${PX(b.h)}`, `L ${PX(b.l)}  C ${PX(b.c)} ${isNum(chg) ? '(' + fx.pct(chg, 2) + ')' : ''}`, `Vol ${fx.vol(b.v)}`].filter((x) => o.vol !== false || !/^Vol /.test(String(x)));
        for (const ov of o.overlays || []) if (isNum(ov.values[i]) && ov.name) rows.push(`${ov.name} ${PX(ov.values[i])}`);
        if (hasSub && o.subData) { if (o.sub === 'rsi' && isNum(o.subData.rsi[i])) rows.push('RSI ' + fx.n1(o.subData.rsi[i])); if (o.sub === 'macd' && isNum(o.subData.hist[i])) rows.push('Hist ' + fx.n2(o.subData.hist[i])); }
        ctx.font = fnt(10); const tw = Math.max(...rows.map((r) => ctx.measureText(r).width)) + 12, th = rows.length * 13 + 8, bx = x > W / 2 ? plotL + 6 : plotR - tw - 6;
        ctx.fillStyle = C.bg; ctx.globalAlpha = 0.93; ctx.fillRect(bx, pT + 4, tw, th); ctx.globalAlpha = 1; ctx.strokeStyle = C.ln; ctx.strokeRect(bx + 0.5, pT + 4.5, tw - 1, th - 1); ctx.fillStyle = C.tx; ctx.textAlign = 'left'; rows.forEach((r, k) => ctx.fillText(r, bx + 6, pT + 14 + k * 13));
        if (o.onCross) o.onCross(i);
      }
    }
    const ptrs = new Map(); let dragX = null, dragOff = 0, pinchD = 0, pinchN = 0, moved = false;
    const plotW = () => Math.max(50, W - 62), maxN = () => Math.max(30, (o.bars || []).length + 20);
    cv.addEventListener('pointerdown', (e) => { try { cv.setPointerCapture(e.pointerId); } catch (x) { /* abaikan */ } ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); moved = false; if (ptrs.size === 1) { dragX = e.offsetX; dragOff = view.off; } else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinchD = Math.hypot(a.x - b.x, a.y - b.y) || 1; pinchN = view.n; dragX = null; } });
    cv.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId); if (p) { p.x = e.offsetX; p.y = e.offsetY; }
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1; view.n = Math.round(Math.max(15, Math.min(maxN(), pinchN * pinchD / d))); moved = true; draw(); return; }
      if (ptrs.size === 1 && dragX != null) { const dx = e.offsetX - dragX; if (Math.abs(dx) > 4) moved = true; if (moved) { view.off = Math.round(dragOff + dx / (plotW() / view.n)); draw(); } }
      else if (e.pointerType === 'mouse') { cross = { x: e.offsetX, y: e.offsetY }; draw(); }
    });
    cv.addEventListener('pointerup', (e) => { if (!moved && ptrs.size === 1) { cross = cross && Math.abs(cross.x - e.offsetX) < 10 && e.pointerType !== 'mouse' ? null : { x: e.offsetX, y: e.offsetY }; draw(); } ptrs.delete(e.pointerId); if (!ptrs.size) dragX = null; });
    cv.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); if (!ptrs.size) dragX = null; });
    cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && cross) { cross = null; draw(); } });
    cv.addEventListener('wheel', (e) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); view.n = Math.round(Math.max(15, Math.min(maxN(), view.n * (e.deltaY > 0 ? 1.15 : 0.87)))); draw(); }, { passive: false });
    zb.addEventListener('click', (e) => { const z = e.target.dataset.z; if (!z) return; if (z === 'in') view.n = Math.max(15, Math.round(view.n * 0.75)); else if (z === 'out') view.n = Math.min(maxN(), Math.round(view.n * 1.33)); else { view.n = o.view0 || 90; view.off = 0; cross = null; } draw(); });
    const ro = new ResizeObserver(() => { size(); draw(); }); ro.observe(host); size(); draw(); watchTheme(host, draw);
    return API;
  };

  // Grafik garis multi-seri (kurva ekuitas dsb.)
  U.lineChart = function (host, o) {
    host.innerHTML = ''; host.classList.add('chart'); const cv = document.createElement('canvas'); cv.className = 'cv'; host.appendChild(cv); const ctx = cv.getContext('2d'); let W = 0, H = o.height || 220, cross = null;
    const size = () => { const r = host.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; W = Math.max(200, r.width); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    const draw = () => {
      if (!W) size(); const C = colors(), S = o.series.filter((s) => s.values && s.values.length), n = Math.max(0, ...S.map((s) => s.values.length)); ctx.clearRect(0, 0, W, H); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); if (n < 2) return;
      const L = 6, R = W - 54, T = 22, B = H - 16; let hi = -Infinity, lo = Infinity; S.forEach((s) => s.values.forEach((v) => { if (isNum(v)) { hi = Math.max(hi, v); lo = Math.min(lo, v); } })); if (isNum(o.base)) { hi = Math.max(hi, o.base); lo = Math.min(lo, o.base); } const pd = (hi - lo) * 0.08 || 1; hi += pd; lo -= pd;
      const x = (i) => L + i / (n - 1) * (R - L), y = (v) => T + (hi - v) / (hi - lo) * (B - T); ctx.font = fnt(10); ctx.textBaseline = 'middle'; ctx.lineWidth = 1;
      const st = niceStep(hi - lo, 4); for (let p = Math.ceil(lo / st) * st; p < hi; p += st) { ctx.strokeStyle = C.ln; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(L, y(p) + 0.5); ctx.lineTo(R, y(p) + 0.5); ctx.stroke(); ctx.globalAlpha = 1; ctx.fillStyle = C.mu; ctx.textAlign = 'left'; ctx.fillText((o.fmt || fx.n0)(p), R + 5, y(p)); }
      if (isNum(o.base)) { ctx.setLineDash([4, 4]); ctx.strokeStyle = C.mu; ctx.beginPath(); ctx.moveTo(L, y(o.base)); ctx.lineTo(R, y(o.base)); ctx.stroke(); ctx.setLineDash([]); }
      S.forEach((s) => { ctx.strokeStyle = s.color; ctx.lineWidth = s.w || 1.8; ctx.beginPath(); let st_ = false; s.values.forEach((v, i) => { if (isNum(v)) { if (!st_) { ctx.moveTo(x(i), y(v)); st_ = true; } else ctx.lineTo(x(i), y(v)); } }); ctx.stroke(); ctx.lineWidth = 1; });
      (o.split ? [o.split] : []).forEach((sp) => { ctx.setLineDash([3, 3]); ctx.strokeStyle = C.warn; ctx.beginPath(); ctx.moveTo(x(sp), T); ctx.lineTo(x(sp), B); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = C.warn; ctx.textAlign = 'left'; ctx.fillText('out-of-sample →', x(sp) + 4, T + 4); });
      let lx = L; ctx.textAlign = 'left'; S.forEach((s) => { ctx.fillStyle = s.color; ctx.fillRect(lx, 5, 10, 3); ctx.fillStyle = C.tx; ctx.fillText(`${s.name}  ${(o.fmt || fx.n0)(s.values[s.values.length - 1])}`, lx + 14, 9); lx += ctx.measureText(`${s.name}  ${(o.fmt || fx.n0)(s.values[s.values.length - 1])}`).width + 32; });
      if (o.labels) { ctx.fillStyle = C.mu; ctx.textAlign = 'center'; [0, 0.5, 1].forEach((f) => { const i = Math.round(f * (n - 1)); ctx.fillText(o.labels[i] || '', Math.max(L + 28, Math.min(R - 28, x(i))), H - 6); }); }
      if (cross != null) { const i = Math.max(0, Math.min(n - 1, Math.round((cross - L) / (R - L) * (n - 1)))); ctx.strokeStyle = C.mu; ctx.beginPath(); ctx.moveTo(x(i) + 0.5, T); ctx.lineTo(x(i) + 0.5, B); ctx.stroke(); const rows = [o.labels ? o.labels[i] : '#' + i, ...S.map((s) => `${s.name} ${(o.fmt || fx.n0)(s.values[i])}`)]; const tw = Math.max(...rows.map((r) => ctx.measureText(r).width)) + 12, bx = x(i) > W / 2 ? L + 6 : R - tw - 6; ctx.fillStyle = C.bg; ctx.globalAlpha = 0.93; ctx.fillRect(bx, T + 6, tw, rows.length * 13 + 6); ctx.globalAlpha = 1; ctx.strokeStyle = C.ln; ctx.strokeRect(bx + 0.5, T + 6.5, tw - 1, rows.length * 13 + 5); ctx.fillStyle = C.tx; ctx.textAlign = 'left'; rows.forEach((r, k) => ctx.fillText(r, bx + 6, T + 17 + k * 13)); }
    };
    cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { cross = e.offsetX; draw(); } }); cv.addEventListener('pointerleave', () => { cross = null; draw(); }); cv.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') { cross = cross != null && Math.abs(cross - e.offsetX) < 10 ? null : e.offsetX; draw(); } });
    const ro = new ResizeObserver(() => { size(); draw(); }); ro.observe(host); size(); draw(); watchTheme(host, draw); return { redraw: draw };
  };

  // Sparkline SVG kecil
  U.spark = (vals, { w = 84, h = 26, color } = {}) => {
    const v = (vals || []).filter(isNum); if (v.length < 2) return ''; const lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1, up = v[v.length - 1] >= v[0];
    const pts = v.map((x, i) => `${(i / (v.length - 1) * (w - 2) + 1).toFixed(1)},${(h - 2 - (x - lo) / r * (h - 4)).toFixed(1)}`).join(' ');
    return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color || (up ? 'var(--up)' : 'var(--down)')}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  };
  // Bar horizontal CSS untuk nilai positif/negatif (net broker/flow)
  U.bar = (v, max, tone) => { const p = max ? Math.min(100, Math.abs(v) / max * 100) : 0; return `<span class="hbar ${tone || (v >= 0 ? 'up' : 'down')}"><i style="width:${p.toFixed(1)}%"></i></span>`; };
  // Bantu: konfigurasi standar grafik harga + overlay untuk satu kode
  U.priceChart = (host, code, o = {}) => {
    const bars = o.bars || U.bars(code); if (!bars) { host.innerHTML = U.empty('Belum ada data harga untuk ' + code); return null; }
    const A = E.analyze(bars, { k: o.k || 'd' }); if (A.insufficient) { host.innerHTML = U.empty('Data terlalu sedikit (butuh ≥ 5 bar).'); return null; }
    const ov = []; if (o.ma !== false) { ov.push({ name: 'MA20', values: A.ma[20], color: css('--c-ma20') || '#e8a317' }, { name: 'MA50', values: A.ma[50], color: '#3b82f6' }, { name: 'MA200', values: A.ma[200], color: '#a855f7', w: 1.2 }); }
    const lines = o.lines || [], zones = o.zones || [];
    const ch = U.candle(host, { bars, height: o.height || 340, overlays: ov, band: o.bb ? { up: A.bb.up, lo: A.bb.lo } : null, lines, zones, marks: o.marks, sub: o.sub || null, subData: o.sub === 'rsi' ? { rsi: A.rsi } : o.sub === 'macd' ? { macd: A.macd.macd, signal: A.macd.signal, hist: A.macd.hist } : null, watermark: o.watermark != null ? o.watermark : (o.slot === 'i' ? U.srcOf(code, 'i') : U.srcOf(code)) === 'demo' ? 'SIMULASI' : '', fmtPx: o.fmtPx, vol: o.vol !== false, view: o.view || { n: o.n || 90, off: 0 }, view0: o.n || 90, onCross: o.onCross });
    return ch;
  };
})(UI);

/* ===== mods1.js ===== */