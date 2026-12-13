
'use strict';
/* ===== engine.js ===== */
/* MEJA TRADING — mesin analisis (fungsi murni, tanpa DOM). Dipakai di browser dan di Node (tes). */
const MT = (function () {
  const E = {};
  const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
  const NaNs = (n) => new Array(n).fill(NaN);
  const sum = (a) => { let s = 0; for (const x of a) s += x; return s; };
  const mean = (a) => (a.length ? sum(a) / a.length : NaN);
  const std = (a, ddof = 1) => {
    if (a.length <= ddof) return NaN;
    const m = mean(a); let s = 0;
    for (const x of a) s += (x - m) * (x - m);
    return Math.sqrt(s / (a.length - ddof));
  };
  const median = (a) => {
    if (!a.length) return NaN;
    const b = [...a].sort((x, y) => x - y), m = b.length >> 1;
    return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
  };
  const pctile = (a, p) => {
    if (!a.length) return NaN;
    const b = [...a].sort((x, y) => x - y), i = (b.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
    return b[lo] + (b[hi] - b[lo]) * (i - lo);
  };
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const last = (a) => a[a.length - 1];
  Object.assign(E, { isNum, sum, mean, std, median, pctile, clamp, last });

  /* ================= WAKTU (kerangka "jam dinding WIB sebagai UTC") ================= */
  E.WIB = 7 * 3600e3;
  E.DAY = 86400000;
  E.MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  E.MONTHS_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  E.DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  E.DAYS_FULL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const P = (t) => {
    const d = new Date(t);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), wd: d.getUTCDay(), H: d.getUTCHours(), M: d.getUTCMinutes(), S: d.getUTCSeconds() };
  };
  E.parts = P;
  E.ymd = (t) => { const p = P(t); return `${p.y}-${pad(p.m)}-${pad(p.d)}`; };
  E.hms = (t) => { const p = P(t); return `${pad(p.H)}:${pad(p.M)}:${pad(p.S)}`; };
  E.hm = (t) => { const p = P(t); return `${pad(p.H)}:${pad(p.M)}`; };
  E.dayStart = (t) => Math.floor(t / E.DAY) * E.DAY;
  E.fromYMD = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  E.fmtDate = (t, withYear = true) => { const p = P(t); return `${p.d} ${E.MONTHS[p.m - 1]}${withYear ? ' ' + p.y : ''}`; };
  E.fmtDateLong = (t) => { const p = P(t); return `${E.DAYS_FULL[p.wd]}, ${p.d} ${E.MONTHS_FULL[p.m - 1]} ${p.y}`; };
  E.wibNow = (offset = 0) => Date.now() + offset + E.WIB;

  /* ================= KALENDER & JAM BURSA ================= */
  // Sumber: laman BEI via Metro TV (2026), Fortune IDN (2027, sementara). BEI dapat merevisi kalender.
  E.HOLIDAYS = {
    '2026-01-01': 'Tahun Baru 2026 Masehi', '2026-01-16': "Isra Mi'raj Nabi Muhammad SAW",
    '2026-02-16': 'Cuti Bersama Imlek', '2026-02-17': 'Tahun Baru Imlek 2577',
    '2026-03-18': 'Cuti Bersama Nyepi', '2026-03-19': 'Hari Suci Nyepi',
    '2026-03-20': 'Cuti Bersama Idulfitri', '2026-03-23': 'Cuti Bersama Idulfitri', '2026-03-24': 'Cuti Bersama Idulfitri',
    '2026-04-03': 'Wafat Yesus Kristus', '2026-05-01': 'Hari Buruh Internasional',
    '2026-05-14': 'Kenaikan Yesus Kristus', '2026-05-15': 'Cuti Bersama Kenaikan Yesus Kristus',
    '2026-05-27': 'Iduladha 1447 H', '2026-05-28': 'Cuti Bersama Iduladha',
    '2026-06-01': 'Hari Lahir Pancasila', '2026-06-16': '1 Muharam 1448 H',
    '2026-08-17': 'Proklamasi Kemerdekaan', '2026-08-25': 'Maulid Nabi Muhammad SAW',
    '2026-12-24': 'Cuti Bersama Natal', '2026-12-25': 'Natal', '2026-12-31': 'Libur Bursa',
    '2027-01-01': 'Tahun Baru 2027 Masehi', '2027-01-05': "Isra Mi'raj", '2027-02-05': 'Cuti Bersama Imlek',
    '2027-03-08': 'Hari Suci Nyepi', '2027-03-09': 'Cuti Bersama Idulfitri', '2027-03-10': 'Idulfitri 1448 H',
    '2027-03-11': 'Idulfitri 1448 H', '2027-03-12': 'Cuti Bersama Idulfitri', '2027-03-15': 'Cuti Bersama Idulfitri',
    '2027-03-25': 'Cuti Bersama Wafat Yesus Kristus', '2027-03-26': 'Wafat Yesus Kristus',
    '2027-05-06': 'Kenaikan Yesus Kristus', '2027-05-17': 'Iduladha 1448 H', '2027-05-18': 'Cuti Bersama Iduladha',
    '2027-05-19': 'Cuti Bersama Waisak', '2027-05-20': 'Hari Raya Waisak', '2027-06-01': 'Hari Lahir Pancasila',
    '2027-08-17': 'Proklamasi Kemerdekaan', '2027-12-24': 'Cuti Bersama Natal', '2027-12-31': 'Libur Bursa'
  };
  E.HOLIDAY_COVERAGE_END = '2027-12-31';
  E.holidayName = (t, extra) => { const k = E.ymd(t); return (extra && extra[k]) || E.HOLIDAYS[k] || null; };
  E.isTradingDay = (t, extra) => { const wd = P(t).wd; return wd !== 0 && wd !== 6 && !E.holidayName(t, extra); };
  E.nextTradingDay = (t, extra) => { let d = E.dayStart(t) + E.DAY; for (let i = 0; i < 40 && !E.isTradingDay(d, extra); i++) d += E.DAY; return d; };
  E.prevTradingDay = (t, extra) => { let d = E.dayStart(t) - E.DAY; for (let i = 0; i < 40 && !E.isTradingDay(d, extra); i++) d -= E.DAY; return d; };
  E.tradingDaysBetween = (a, b, extra) => { // jumlah hari bursa dalam (a, b]
    let n = 0; for (let d = E.dayStart(a) + E.DAY; d <= E.dayStart(b); d += E.DAY) if (E.isTradingDay(d, extra)) n++; return n;
  };
  // Jadwal reguler BEI (per tabel BEI yang dimuat Bareksa Jul 2025; non-cancellation period berlaku sejak 15 Des 2025)
  E.DEFAULT_SCHED = { preopen: '08:45', s1: '09:00', s1endMT: '12:00', s1endF: '11:30', s2MT: '13:30', s2F: '14:00', preclose: '15:50', closeMatchEnd: '16:02', postEnd: '16:15' };
  const hmMs = (s) => { const [h, m] = String(s).split(':').map(Number); return ((h || 0) * 60 + (m || 0)) * 60000; };
  E.market = (now, sched, extra) => {
    sched = Object.assign({}, E.DEFAULT_SCHED, sched || {});
    const day0 = E.dayStart(now), tod = now - day0, p = P(now), fri = p.wd === 5;
    const nd = E.nextTradingDay(now, extra);
    const nextOpen = (d) => d + hmMs(sched.preopen);
    const hol = E.holidayName(now, extra);
    if (p.wd === 0 || p.wd === 6 || hol) {
      return { code: hol ? 'holiday' : 'weekend', label: hol ? 'Libur bursa' : 'Akhir pekan', detail: hol || 'Tidak ada perdagangan', tone: 'off', isOpen: false, isTradingDay: false,
        next: { code: 'preopen', label: 'Pra-pembukaan', at: nextOpen(nd) } };
    }
    const T = { pre: hmMs(sched.preopen), s1: hmMs(sched.s1), s1e: hmMs(fri ? sched.s1endF : sched.s1endMT), s2: hmMs(fri ? sched.s2F : sched.s2MT), pc: hmMs(sched.preclose), cm: hmMs(sched.closeMatchEnd), pe: hmMs(sched.postEnd) };
    const segs = [
      ['closed', 0, T.pre, 'Belum buka', 'off', 'Sebelum pra-pembukaan'],
      ['preopen', T.pre, T.s1, 'Pra-pembukaan', 'pre', 'Order masuk, belum ada transaksi'],
      ['s1', T.s1, T.s1e, 'Sesi I', 'open', 'Perdagangan berlangsung'],
      ['break', T.s1e, T.s2, 'Istirahat', 'break', 'Jeda antar-sesi'],
      ['s2', T.s2, T.pc, 'Sesi II', 'open', 'Perdagangan berlangsung'],
      ['preclose', T.pc, T.cm, 'Pre-closing', 'pre', 'Penentuan harga penutupan'],
      ['post', T.cm, T.pe, 'Post-trading', 'pre', 'Transaksi di harga penutupan'],
      ['closed', T.pe, E.DAY, 'Tutup', 'off', 'Perdagangan hari ini selesai']
    ];
    for (let i = 0; i < segs.length; i++) {
      const [code, a, b, label, tone, detail] = segs[i];
      if (tod >= a && tod < b) {
        const nx = segs[i + 1];
        const next = nx ? { code: nx[0], label: nx[3], at: day0 + b } : { code: 'preopen', label: 'Pra-pembukaan', at: nextOpen(nd) };
        return { code, label, detail, tone, isOpen: code === 's1' || code === 's2', isTradingDay: true, next, nextDayOpen: nextOpen(nd) };
      }
    }
    return { code: 'closed', label: 'Tutup', detail: '', tone: 'off', isOpen: false, isTradingDay: true, next: { code: 'preopen', label: 'Pra-pembukaan', at: nextOpen(nd) } };
  };
  // Tanggal bar harian terakhir yang seharusnya sudah ada (EOD tersedia setelah post-trading selesai)
  E.expectedLastBarDay = (now, sched, extra) => {
    sched = Object.assign({}, E.DEFAULT_SCHED, sched || {});
    const day0 = E.dayStart(now);
    if (E.isTradingDay(day0, extra) && now - day0 >= hmMs(sched.postEnd)) return day0;
    return E.prevTradingDay(day0, extra);
  };

  /* ================= TICK, LOT, ARA/ARB, BIAYA ================= */
  E.LOT = 100;
  E.tick = (p) => (p < 200 ? 1 : p < 500 ? 2 : p < 2000 ? 5 : p < 5000 ? 10 : 25);
  E.roundTick = (p, mode = 'nearest') => {
    if (!isNum(p)) return NaN;
    const t = E.tick(p), q = p / t;
    const r = mode === 'down' ? Math.floor(q + 1e-9) : mode === 'up' ? Math.ceil(q - 1e-9) : Math.round(q);
    return Math.max(1, r * t);
  };
  E.stepTick = (p, n) => { let x = p; for (let i = 0; i < Math.abs(n); i++) x = n > 0 ? x + E.tick(x) : x - E.tick(x - 1 >= 1 ? x - 1 : 1); return Math.max(1, x); };
  // Aturan auto-rejection (SK Kep-00136/BEI/09-2026 via Katadata): ARB 15% s.d. 31 Des 2026, simetris dengan ARA mulai 1 Jan 2027.
  E.autoRejection = (prevClose, dayMs) => {
    const sym = (dayMs || E.dayStart(E.wibNow())) >= Date.UTC(2027, 0, 1);
    if (prevClose <= 10) return { ara: 1, arb: 1, araPx: prevClose + 1, arbPx: Math.max(1, prevClose - 1), absolute: true, sym };
    const ara = prevClose <= 200 ? 0.35 : prevClose <= 5000 ? 0.25 : 0.20;
    const arb = sym ? ara : 0.15;
    return { ara, arb, araPx: E.roundTick(prevClose * (1 + ara), 'down'), arbPx: Math.max(1, E.roundTick(prevClose * (1 - arb), 'up')), absolute: false, sym };
  };
  E.breakEven = (px, fb, fs) => px * (1 + fb / 100) / (1 - fs / 100);
  E.sizePosition = ({ capital, riskPct, entry, stop, lot = E.LOT, feeBuy = 0.15, feeSell = 0.25, cash = Infinity }) => {
    const out = { lots: 0, shares: 0, cost: 0, fee: 0, riskRp: 0, riskPctReal: 0, posPct: 0, perShareRisk: NaN, note: '' };
    if (!(entry > 0) || !(stop > 0) || !(capital > 0)) { out.note = 'Isi modal, entry, dan stop.'; return out; }
    if (stop >= entry) { out.note = 'Stop harus di bawah entry (posisi beli).'; return out; }
    const budget = capital * riskPct / 100;
    const perShare = (entry - stop) + entry * feeBuy / 100 + stop * feeSell / 100;
    out.perShareRisk = perShare;
    let lots = Math.floor(budget / perShare / lot);
    const maxByCash = Math.floor(cash / (entry * lot * (1 + feeBuy / 100)));
    if (lots > maxByCash) { lots = maxByCash; out.note = 'Dibatasi oleh kas tersedia.'; }
    lots = Math.max(0, lots);
    out.lots = lots; out.shares = lots * lot;
    out.cost = out.shares * entry; out.fee = out.cost * feeBuy / 100;
    out.riskRp = out.shares * perShare; out.riskPctReal = out.riskRp / capital * 100; out.posPct = out.cost / capital * 100;
    if (lots === 0 && !out.note) out.note = 'Anggaran risiko belum cukup untuk 1 lot pada jarak stop ini.';
    return out;
  };

  /* ================= PARSER ANGKA / TANGGAL / CSV ================= */
  E.parseNumber = (s, opt = {}) => {
    if (s == null) return NaN;
    if (typeof s === 'number') return s;
    s = String(s).trim().replace(/^["']|["']$/g, '').replace(/\s+/g, '');
    if (!s || /^(-|—|n\/?a|null|nan)$/i.test(s)) return NaN;
    s = s.replace(/^rp\.?/i, '').replace(/%$/, '');
    let mult = 1;
    if (opt.suffix) {
      const m = s.match(/^(.*?)(k|rb|m|jt|b|t)$/i);
      if (m && /[\d]/.test(m[1])) {
        const u = m[2].toLowerCase();
        mult = u === 'k' || u === 'rb' ? 1e3 : u === 'm' || u === 'jt' ? 1e6 : u === 'b' ? 1e9 : 1e12;
        s = m[1]; opt = Object.assign({}, opt, { decimal: true });
      }
    }
    let neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    if (s[0] === '-') { neg = !neg; s = s.slice(1); } else if (s[0] === '+') s = s.slice(1);
    const hasDot = s.includes('.'), hasCom = s.includes(',');
    if (hasDot && hasCom) {
      const dec = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',', th = dec === '.' ? ',' : '.';
      s = s.split(th).join('').replace(dec, '.');
    } else if (hasDot || hasCom) {
      const sep = hasDot ? '.' : ',', parts = s.split(sep);
      if (parts.length > 2) s = parts.join('');
      else if (parts[1].length === 3 && /^\d{1,3}$/.test(parts[0]) && parts[0] !== '0' && !opt.decimal) s = parts.join('');
      else s = parts[0] + '.' + parts[1];
    }
    if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return NaN;
    const v = Number(s) * mult;
    return Number.isFinite(v) ? (neg ? -v : v) : NaN;
  };
  const MONTH_IDX = { jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, agt: 8, agustus: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, nopember: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12 };
  E.parseDateTime = (s, order = 'dmy') => {
    if (s == null) return NaN;
    if (typeof s === 'number') s = String(s);
    s = String(s).trim().replace(/^["']|["']$/g, '');
    if (!s) return NaN;
    let m;
    if (/^\d{10}$/.test(s)) return Number(s) * 1000 + E.WIB;
    if (/^\d{13}$/.test(s)) return Number(s) + E.WIB;
    if (/^\d{5}(\.\d+)?$/.test(s) && Number(s) > 20000 && Number(s) < 80000) return Math.round((Number(s) - 25569) * 86400000);
    let Y, Mo, D, rest = '';
    if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(.*)$/))) { Y = +m[1]; Mo = +m[2]; D = +m[3]; rest = m[4]; }
    else if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(.*)$/))) { Y = +m[3]; if (order === 'mdy') { Mo = +m[1]; D = +m[2]; } else { D = +m[1]; Mo = +m[2]; } rest = m[4]; }
    else if ((m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]+)\.?,?[\s-]+(\d{4})(.*)$/))) { D = +m[1]; Mo = MONTH_IDX[m[2].toLowerCase()]; Y = +m[3]; rest = m[4]; }
    else if ((m = s.match(/^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})(.*)$/))) { Mo = MONTH_IDX[m[1].toLowerCase()]; D = +m[2]; Y = +m[3]; rest = m[4]; }
    else return NaN;
    if (!Mo || Mo > 12 || D < 1 || D > 31) return NaN;
    let H = 0, Mi = 0, Se = 0, shift = 0;
    rest = rest.trim().replace(/^[T,]\s*/, '');
    if (rest) {
      const tm = rest.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(AM|PM)?\s*(Z|[+-]\d{2}:?\d{2}|WIB|UTC|GMT)?/i);
      if (tm) {
        H = +tm[1]; Mi = +tm[2]; Se = +(tm[3] || 0);
        if (tm[4]) { const pm = /pm/i.test(tm[4]); if (pm && H < 12) H += 12; if (!pm && H === 12) H = 0; }
        const z = tm[5];
        if (z && /^(Z|UTC|GMT)$/i.test(z)) shift = E.WIB;
        else if (z && /^[+-]\d/.test(z)) { const sg = z[0] === '-' ? -1 : 1, zz = z.replace(/[^\d]/g, ''); const off = sg * ((+zz.slice(0, 2)) * 60 + (+zz.slice(2, 4) || 0)) * 60000; shift = E.WIB - off; }
      }
    }
    return Date.UTC(Y, Mo - 1, D, H, Mi, Se) + shift;
  };
  const splitLine = (line, delim) => {
    if (delim === 'ws') return line.trim().split(/\s+/);
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (ch === delim && !q) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out.map((x) => x.trim());
  };
  const HDR = {
    date: /^(date|datetime|time|timestamp|tanggal|tgl|waktu|day|hari)$/,
    open: /^(open|pembukaan|buka|o|pembuka)$/,
    high: /^(high|tertinggi|tinggi|h|max)$/,
    low: /^(low|terendah|rendah|l|min)$/,
    close: /^(close|penutupan|tutup|last|terakhir|price|harga|c|penutup|closeprice)$/,
    adj: /^(adjclose|adjustedclose|adj)$/,
    volume: /^(volume|vol|jumlah|v|volumelembar|volumesaham)$/,
    symbol: /^(symbol|ticker|kode|code|saham|stock|emiten)$/
  };
  E.parseOHLCV = (text, opt = {}) => {
    const warn = [];
    text = String(text || '').replace(/^﻿/, '').trim();
    if (!text) return { bars: [], warn: ['Tidak ada data.'], tf: '1d' };
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    const f = lines[0];
    const cnt = { ',': (f.match(/,/g) || []).length, ';': (f.match(/;/g) || []).length, '\t': (f.match(/\t/g) || []).length };
    let delim = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
    if (!cnt[delim]) delim = 'ws';
    let rows = lines.map((l) => splitLine(l, delim));
    const hasHeader = rows[0].some((x) => /[A-Za-z]{2,}/.test(x)) && !E.parseDateTime(rows[0][0]) ;
    let col = {};
    if (hasHeader) {
      rows[0].forEach((h, i) => {
        const k = h.toLowerCase().replace(/[^a-z]/g, '');
        for (const key of Object.keys(HDR)) if (HDR[key].test(k) && col[key] == null) col[key] = i;
      });
      rows = rows.slice(1);
      if (col.close == null && col.adj != null) col.close = col.adj;
    } else {
      const w = rows[0].length;
      if (w >= 6) col = { date: 0, open: 1, high: 2, low: 3, close: 4, volume: 5 };
      else if (w === 5) col = { date: 0, open: 1, high: 2, low: 3, close: 4 };
      else if (w === 2) col = { date: 0, close: 1 };
      else return { bars: [], warn: ['Format kolom tidak dikenali. Gunakan: Tanggal, Open, High, Low, Close, Volume.'], tf: '1d' };
    }
    if (col.date == null || col.close == null) return { bars: [], warn: ['Kolom tanggal dan close tidak ditemukan. Header yang dikenali: Date, Open, High, Low, Close, Volume.'], tf: '1d' };
    // urutan dd/mm vs mm/dd
    let order = 'dmy', amb = true;
    for (const r of rows) {
      const mm = (r[col.date] || '').match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{4}/);
      if (mm) { if (+mm[1] > 12) { order = 'dmy'; amb = false; break; } if (+mm[2] > 12) { order = 'mdy'; amb = false; break; } }
    }
    if (amb && rows.some((r) => /^\d{1,2}[-/.]\d{1,2}[-/.]\d{4}/.test(r[col.date] || ''))) warn.push('Format tanggal dd/mm/yyyy atau mm/dd/yyyy tidak pasti; dianggap dd/mm/yyyy.');
    const groups = {};
    let fixed = 0, dropped = 0, noVol = 0;
    for (const r of rows) {
      const t = E.parseDateTime(r[col.date], order);
      const c = E.parseNumber(r[col.close]);
      if (!isNum(t) || !isNum(c) || c <= 0) { dropped++; continue; }
      let o = col.open != null ? E.parseNumber(r[col.open]) : NaN, h = col.high != null ? E.parseNumber(r[col.high]) : NaN, l = col.low != null ? E.parseNumber(r[col.low]) : NaN;
      let v = col.volume != null ? E.parseNumber(r[col.volume], { suffix: true }) : NaN;
      if (!isNum(o) || o <= 0) o = c; if (!isNum(h) || h <= 0) h = Math.max(o, c); if (!isNum(l) || l <= 0) l = Math.min(o, c);
      if (h < l) { const x = h; h = l; l = x; }
      if (h < Math.max(o, c) || l > Math.min(o, c)) { h = Math.max(h, o, c); l = Math.min(l, o, c); fixed++; }
      if (!isNum(v) || v < 0) { v = 0; noVol++; }
      const sym = col.symbol != null ? String(r[col.symbol] || '').toUpperCase().replace(/\.JK$/, '').replace(/^IDX:/, '') : '_';
      (groups[sym] = groups[sym] || []).push({ t, o, h, l, c, v });
    }
    const clean = (arr) => {
      arr.sort((a, b) => a.t - b.t);
      const out = [];
      for (const b of arr) { if (out.length && out[out.length - 1].t === b.t) out[out.length - 1] = b; else out.push(b); }
      return out;
    };
    for (const k of Object.keys(groups)) groups[k] = clean(groups[k]);
    if (dropped) warn.push(`${dropped} baris dilewati (tanggal/harga tidak terbaca).`);
    if (fixed) warn.push(`${fixed} baris diperbaiki (High/Low tidak konsisten dengan Open/Close).`);
    if (noVol && col.volume == null) warn.push('Kolom volume tidak ada: indikator volume tidak akurat.');
    else if (noVol) warn.push(`${noVol} baris tanpa volume (dianggap 0).`);
    if (col.open == null || col.high == null) warn.push('Hanya harga penutupan: indikator berbasis High/Low (ATR, ADX, Stochastic, level) kurang akurat.');
    const keys = Object.keys(groups);
    const bars = groups[keys[0]] || [];
    const tf = E.guessTF(bars);
    const multi = keys.length > 1 || (keys.length === 1 && keys[0] !== '_');
    return { bars, warn, tf, groups: multi ? groups : null, columns: col };
  };
  E.guessTF = (bars) => {
    if (bars.length < 3) return '1d';
    const intraday = bars.some((b) => (b.t % E.DAY) !== 0);
    const diffs = []; for (let i = 1; i < Math.min(bars.length, 400); i++) { const d = bars[i].t - bars[i - 1].t; if (d > 0 && d < E.DAY) diffs.push(d); }
    if (intraday && diffs.length) {
      const m = Math.round(median(diffs) / 60000);
      return m <= 5 ? '5m' : m <= 15 ? '15m' : m <= 30 ? '30m' : m <= 60 ? '1h' : m <= 240 ? '4h' : '1d';
    }
    const gaps = []; for (let i = 1; i < bars.length; i++) gaps.push((bars[i].t - bars[i - 1].t) / E.DAY);
    const md = median(gaps);
    return md >= 20 ? '1mo' : md >= 5 ? '1wk' : '1d';
  };
  E.resample = (bars, kind) => { // 'W' | 'M'
    const out = []; let cur = null, key = null;
    for (const b of bars) {
      const p = P(b.t);
      let k;
      if (kind === 'M') k = p.y * 100 + p.m;
      else { const d = new Date(Date.UTC(p.y, p.m - 1, p.d)); const wd = (d.getUTCDay() + 6) % 7; k = E.ymd(d.getTime() - wd * E.DAY); }
      if (k !== key) { if (cur) out.push(cur); cur = { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v }; key = k; }
      else { cur.h = Math.max(cur.h, b.h); cur.l = Math.min(cur.l, b.l); cur.c = b.c; cur.v += b.v; cur.t = b.t; }
    }
    if (cur) out.push(cur);
    return out;
  };

  /* ================= INDIKATOR ================= */
  E.sma = (a, n) => {
    const out = NaNs(a.length); let s = 0, c = 0;
    for (let i = 0; i < a.length; i++) {
      if (isNum(a[i])) { s += a[i]; c++; }
      if (i >= n && isNum(a[i - n])) { s -= a[i - n]; c--; }
      if (i >= n - 1 && c === n) out[i] = s / n;
    }
    return out;
  };
  E.ema = (a, n) => {
    const out = NaNs(a.length), k = 2 / (n + 1); let prev = NaN, c = 0, s = 0;
    for (let i = 0; i < a.length; i++) {
      const x = a[i]; if (!isNum(x)) continue;
      if (!isNum(prev)) { s += x; c++; if (c === n) { prev = s / n; out[i] = prev; } }
      else { prev = x * k + prev * (1 - k); out[i] = prev; }
    }
    return out;
  };
  E.rsi = (c, n = 14) => {
    const out = NaNs(c.length); if (c.length <= n) return out;
    let g = 0, l = 0;
    for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; if (d >= 0) g += d; else l -= d; }
    g /= n; l /= n; out[n] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    for (let i = n + 1; i < c.length; i++) {
      const d = c[i] - c[i - 1];
      g = (g * (n - 1) + (d > 0 ? d : 0)) / n; l = (l * (n - 1) + (d < 0 ? -d : 0)) / n;
      out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    }
    return out;
  };
  E.macd = (c, f = 12, s = 26, g = 9) => {
    const ef = E.ema(c, f), es = E.ema(c, s);
    const macd = c.map((_, i) => (isNum(ef[i]) && isNum(es[i]) ? ef[i] - es[i] : NaN));
    const signal = E.ema(macd, g);
    return { macd, signal, hist: macd.map((x, i) => (isNum(x) && isNum(signal[i]) ? x - signal[i] : NaN)) };
  };
  E.tr = (h, l, c) => h.map((_, i) => (i === 0 ? h[i] - l[i] : Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]))));
  E.atr = (h, l, c, n = 14) => {
    const tr = E.tr(h, l, c), out = NaNs(c.length); if (c.length < n) return out;
    let a = mean(tr.slice(0, n)); out[n - 1] = a;
    for (let i = n; i < c.length; i++) { a = (a * (n - 1) + tr[i]) / n; out[i] = a; }
    return out;
  };
  E.adx = (h, l, c, n = 14) => {
    const len = c.length, pdi = NaNs(len), mdi = NaNs(len), adx = NaNs(len);
    if (len < 2 * n + 1) return { adx, pdi, mdi };
    const tr = E.tr(h, l, c), pdm = [0], mdm = [0];
    for (let i = 1; i < len; i++) { const up = h[i] - h[i - 1], dn = l[i - 1] - l[i]; pdm.push(up > dn && up > 0 ? up : 0); mdm.push(dn > up && dn > 0 ? dn : 0); }
    let sTR = 0, sP = 0, sM = 0;
    for (let i = 1; i <= n; i++) { sTR += tr[i]; sP += pdm[i]; sM += mdm[i]; }
    const dx = NaNs(len);
    const put = (i) => { pdi[i] = sTR ? 100 * sP / sTR : 0; mdi[i] = sTR ? 100 * sM / sTR : 0; const d = pdi[i] + mdi[i]; dx[i] = d ? 100 * Math.abs(pdi[i] - mdi[i]) / d : 0; };
    put(n);
    for (let i = n + 1; i < len; i++) { sTR = sTR - sTR / n + tr[i]; sP = sP - sP / n + pdm[i]; sM = sM - sM / n + mdm[i]; put(i); }
    let a = 0; for (let i = n; i < 2 * n; i++) a += dx[i]; a /= n; adx[2 * n - 1] = a;
    for (let i = 2 * n; i < len; i++) { a = (a * (n - 1) + dx[i]) / n; adx[i] = a; }
    return { adx, pdi, mdi };
  };
  E.stoch = (h, l, c, k = 14, d = 3, sm = 3) => {
    const raw = NaNs(c.length);
    for (let i = k - 1; i < c.length; i++) {
      let hh = -Infinity, ll = Infinity;
      for (let j = i - k + 1; j <= i; j++) { if (h[j] > hh) hh = h[j]; if (l[j] < ll) ll = l[j]; }
      raw[i] = hh === ll ? 50 : 100 * (c[i] - ll) / (hh - ll);
    }
    const K = E.sma(raw, sm); return { k: K, d: E.sma(K, d), raw };
  };
  E.cci = (h, l, c, n = 20) => {
    const tp = c.map((_, i) => (h[i] + l[i] + c[i]) / 3), ma = E.sma(tp, n), out = NaNs(c.length);
    for (let i = n - 1; i < c.length; i++) { let md = 0; for (let j = i - n + 1; j <= i; j++) md += Math.abs(tp[j] - ma[i]); md /= n; out[i] = md ? (tp[i] - ma[i]) / (0.015 * md) : 0; }
    return out;
  };
  E.roc = (c, n = 12) => c.map((x, i) => (i >= n ? (x / c[i - n] - 1) * 100 : NaN));
  E.bb = (c, n = 20, k = 2) => {
    const mid = E.sma(c, n), up = NaNs(c.length), lo = NaNs(c.length), bw = NaNs(c.length);
    for (let i = n - 1; i < c.length; i++) { let s = 0; for (let j = i - n + 1; j <= i; j++) s += (c[j] - mid[i]) ** 2; const sd = Math.sqrt(s / n); up[i] = mid[i] + k * sd; lo[i] = mid[i] - k * sd; bw[i] = (up[i] - lo[i]) / mid[i]; }
    return { mid, up, lo, bw };
  };
  E.obv = (c, v) => { const out = [0]; for (let i = 1; i < c.length; i++) out.push(out[i - 1] + (c[i] > c[i - 1] ? v[i] : c[i] < c[i - 1] ? -v[i] : 0)); return out; };
  E.mfi = (h, l, c, v, n = 14) => {
    const tp = c.map((_, i) => (h[i] + l[i] + c[i]) / 3), out = NaNs(c.length);
    for (let i = n; i < c.length; i++) {
      let pos = 0, neg = 0;
      for (let j = i - n + 1; j <= i; j++) { const mf = tp[j] * v[j]; if (tp[j] > tp[j - 1]) pos += mf; else if (tp[j] < tp[j - 1]) neg += mf; }
      out[i] = neg === 0 ? 100 : 100 - 100 / (1 + pos / neg);
    }
    return out;
  };
  E.adl = (h, l, c, v) => { const out = []; let s = 0; for (let i = 0; i < c.length; i++) { const r = h[i] - l[i]; s += r ? (((c[i] - l[i]) - (h[i] - c[i])) / r) * v[i] : 0; out.push(s); } return out; };
  E.vwapRolling = (h, l, c, v, n = 20) => {
    const out = NaNs(c.length);
    for (let i = n - 1; i < c.length; i++) { let pv = 0, vv = 0; for (let j = i - n + 1; j <= i; j++) { pv += (h[j] + l[j] + c[j]) / 3 * v[j]; vv += v[j]; } out[i] = vv ? pv / vv : NaN; }
    return out;
  };
  E.sessionVwap = (bars) => { // VWAP intraday, reset tiap hari
    const out = []; let day = null, pv = 0, vv = 0;
    for (const b of bars) { const d = E.dayStart(b.t); if (d !== day) { day = d; pv = 0; vv = 0; } pv += (b.h + b.l + b.c) / 3 * b.v; vv += b.v; out.push(vv ? pv / vv : b.c); }
    return out;
  };
  E.volumeProfile = (bars, bins = 24) => {
    if (!bars.length) return null;
    let lo = Infinity, hi = -Infinity; for (const b of bars) { if (b.l < lo) lo = b.l; if (b.h > hi) hi = b.h; }
    if (hi <= lo) return null;
    const step = (hi - lo) / bins, arr = Array.from({ length: bins }, (_, i) => ({ lo: lo + i * step, hi: lo + (i + 1) * step, vol: 0 }));
    for (const b of bars) {
      const r = b.h - b.l; if (!(b.v > 0)) continue;
      if (r === 0) { arr[Math.min(bins - 1, Math.floor((b.c - lo) / step))].vol += b.v; continue; }
      const i0 = Math.max(0, Math.floor((b.l - lo) / step)), i1 = Math.min(bins - 1, Math.floor((b.h - lo) / step));
      for (let i = i0; i <= i1; i++) { const ov = Math.min(b.h, arr[i].hi) - Math.max(b.l, arr[i].lo); if (ov > 0) arr[i].vol += b.v * ov / r; }
    }
    let pi = 0; arr.forEach((x, i) => { if (x.vol > arr[pi].vol) pi = i; });
    const total = sum(arr.map((x) => x.vol)); let a = pi, z = pi, acc = arr[pi].vol;
    while (acc < 0.7 * total && (a > 0 || z < bins - 1)) {
      const up = z < bins - 1 ? arr[z + 1].vol : -1, dn = a > 0 ? arr[a - 1].vol : -1;
      if (up >= dn) { z++; acc += arr[z].vol; } else { a--; acc += arr[a].vol; }
    }
    return { bins: arr, poc: (arr[pi].lo + arr[pi].hi) / 2, val: arr[a].lo, vah: arr[z].hi, total };
  };

  /* ================= STRUKTUR PASAR, LEVEL, ZONA, CANDLE ================= */
  E.pivots = (bars, k = 3) => {
    const out = [], n = bars.length;
    for (let i = k; i < n - k; i++) {
      let isH = true, isL = true;
      for (let j = 1; j <= k; j++) {
        if (!(bars[i].h > bars[i - j].h && bars[i].h >= bars[i + j].h)) isH = false;
        if (!(bars[i].l < bars[i - j].l && bars[i].l <= bars[i + j].l)) isL = false;
      }
      if (isH) out.push({ i, type: 'H', price: bars[i].h });
      if (isL) out.push({ i, type: 'L', price: bars[i].l });
    }
    return out;
  };
  E.zigzag = (piv) => { // buang pivot berurutan sejenis, simpan yang paling ekstrem
    const out = [];
    for (const p of piv) {
      const q = out[out.length - 1];
      if (q && q.type === p.type) { if ((p.type === 'H' && p.price > q.price) || (p.type === 'L' && p.price < q.price)) out[out.length - 1] = p; }
      else out.push(p);
    }
    return out;
  };
  E.structure = (bars, k = 3) => {
    let zz = E.zigzag(E.pivots(bars, k)), hs = zz.filter((p) => p.type === 'H'), ls = zz.filter((p) => p.type === 'L');
    if ((hs.length < 2 || ls.length < 2) && k > 2) { zz = E.zigzag(E.pivots(bars, 2)); hs = zz.filter((p) => p.type === 'H'); ls = zz.filter((p) => p.type === 'L'); }
    let windowMode = false;
    if ((hs.length < 2 || ls.length < 2) && bars.length >= 45) { // tren sangat lurus: bandingkan dua jendela 20 bar
      const n = bars.length, seg = (a, b) => { let hi = -Infinity, hiI = a, lo = Infinity, loI = a; for (let i = a; i < b; i++) { if (bars[i].h > hi) { hi = bars[i].h; hiI = i; } if (bars[i].l < lo) { lo = bars[i].l; loI = i; } } return { hi, hiI, lo, loI }; };
      const w1 = seg(n - 20, n), w2 = seg(n - 40, n - 20);
      hs = [{ i: w2.hiI, type: 'H', price: w2.hi }, { i: w1.hiI, type: 'H', price: w1.hi }]; ls = [{ i: w2.loI, type: 'L', price: w2.lo }, { i: w1.loI, type: 'L', price: w1.lo }];
      zz = [...hs, ...ls].sort((a, b) => a.i - b.i); windowMode = true;
    }
    const c = bars[bars.length - 1].c, res = { trend: 'sideways', label: 'Sideways / belum jelas', hh: null, hl: null, lastHigh: hs[hs.length - 1] || null, lastLow: ls[ls.length - 1] || null, prevHigh: hs[hs.length - 2] || null, prevLow: ls[ls.length - 2] || null, bos: null, choch: null, pivots: zz };
    if (hs.length >= 2 && ls.length >= 2) {
      res.hh = res.lastHigh.price > res.prevHigh.price; res.hl = res.lastLow.price > res.prevLow.price;
      const sfx = windowMode ? ' · jendela 20 bar' : '';
      if (res.hh && res.hl) { res.trend = 'up'; res.label = 'Uptrend (HH + HL)' + sfx; }
      else if (!res.hh && !res.hl) { res.trend = 'down'; res.label = 'Downtrend (LH + LL)' + sfx; }
      else res.label = (res.hh ? 'Transisi (HH tapi LL)' : 'Transisi (LH tapi HL)') + sfx;
    }
    res.windowMode = windowMode;
    if (res.lastHigh && res.lastLow) {
      if (res.trend === 'up' && c < res.lastLow.price) res.choch = { dir: 'bear', level: res.lastLow.price };
      else if (res.trend === 'down' && c > res.lastHigh.price) res.choch = { dir: 'bull', level: res.lastHigh.price };
      if (!res.choch) {
        if (c > res.lastHigh.price) res.bos = { dir: 'bull', level: res.lastHigh.price };
        else if (c < res.lastLow.price) res.bos = { dir: 'bear', level: res.lastLow.price };
      }
    }
    return res;
  };
  E.levels = (bars, atrArr, lookback = 250) => {
    const n = bars.length, start = Math.max(0, n - lookback), slice = bars.slice(start);
    const piv = E.pivots(slice, 3).map((p) => ({ price: p.price, i: p.i + start, type: p.type }));
    const price = bars[n - 1].c, atr = (atrArr && isNum(atrArr[n - 1]) ? atrArr[n - 1] : price * 0.02);
    const tol = Math.max(atr * 0.5, price * 0.005);
    const pts = piv.sort((a, b) => a.price - b.price), cl = [];
    for (const p of pts) {
      const c = cl[cl.length - 1];
      if (c && Math.abs(p.price - c.sum / c.n) <= tol) { c.sum += p.price; c.n++; c.last = Math.max(c.last, p.i); c.lo = Math.min(c.lo, p.price); c.hi = Math.max(c.hi, p.price); }
      else cl.push({ sum: p.price, n: 1, last: p.i, lo: p.price, hi: p.price });
    }
    return cl.map((c) => ({ price: E.roundTick(c.sum / c.n), lo: c.lo, hi: c.hi, touches: c.n, lastIdx: c.last, strength: c.n + 1.5 * ((c.last - start) / Math.max(1, n - start)) })).sort((a, b) => a.price - b.price);
  };
  E.nearest = (levels, price, n = 3) => ({
    sup: levels.filter((x) => x.price < price * 0.9995).sort((a, b) => b.price - a.price).slice(0, n),
    res: levels.filter((x) => x.price > price * 1.0005).sort((a, b) => a.price - b.price).slice(0, n)
  });
  E.zones = (bars, atrArr) => { // zona supply/demand heuristik: basis sempit sebelum impuls >= 2 ATR
    const out = { demand: [], supply: [] }, n = bars.length;
    for (let i = 3; i < n - 3; i++) {
      const b = bars[i], atr = atrArr[i]; if (!isNum(atr)) continue;
      const body = Math.abs(b.c - b.o), range = b.h - b.l;
      if (!(range <= 1.1 * atr && body <= 0.6 * range + 1e-9)) continue;
      let mx = -Infinity, mn = Infinity; for (let j = 1; j <= 3; j++) { mx = Math.max(mx, bars[i + j].h); mn = Math.min(mn, bars[i + j].l); }
      if (mx - b.h >= 2 * atr && bars[i + 3].c > b.h) out.demand.push({ lo: b.l, hi: Math.max(b.o, b.c), i });
      else if (b.l - mn >= 2 * atr && bars[i + 3].c < b.l) out.supply.push({ lo: Math.min(b.o, b.c), hi: b.h, i });
    }
    const valid = (z, dir) => { for (let j = z.i + 4; j < n; j++) { if (dir === 'd' && bars[j].c < z.lo) return false; if (dir === 's' && bars[j].c > z.hi) return false; } return true; };
    out.demand = out.demand.filter((z) => valid(z, 'd')).slice(-3);
    out.supply = out.supply.filter((z) => valid(z, 's')).slice(-3);
    return out;
  };
  E.gaps = (bars, minPct = 0.5) => {
    const out = [];
    for (let i = 1; i < bars.length; i++) {
      const a = bars[i - 1], b = bars[i];
      if (b.l > a.h && (b.l / a.h - 1) * 100 >= minPct) out.push({ i, dir: 'up', lo: a.h, hi: b.l, pct: (b.l / a.h - 1) * 100 });
      else if (b.h < a.l && (1 - b.h / a.l) * 100 >= minPct) out.push({ i, dir: 'down', lo: b.h, hi: a.l, pct: (1 - b.h / a.l) * 100 });
    }
    for (const g of out) { g.filled = false; for (let j = g.i + 1; j < bars.length; j++) { if (g.dir === 'up' && bars[j].l <= g.lo) { g.filled = true; break; } if (g.dir === 'down' && bars[j].h >= g.hi) { g.filled = true; break; } } }
    return out.slice(-6);
  };
  E.candles = (bars, A) => {
    const n = bars.length, out = []; if (n < 4) return out;
    const b = bars[n - 1], p = bars[n - 2], p2 = bars[n - 3];
    const rng = (x) => x.h - x.l, body = (x) => Math.abs(x.c - x.o), up = (x) => x.h - Math.max(x.o, x.c), lw = (x) => Math.min(x.o, x.c) - x.l;
    const bull = (x) => x.c > x.o, bear = (x) => x.c < x.o;
    const downBefore = n >= 7 && bars[n - 2].c < bars[n - 7].c, upBefore = n >= 7 && bars[n - 2].c > bars[n - 7].c;
    const atr = A && A.atr ? A.atr[n - 1] : rng(b);
    if (rng(b) > 0 && body(b) <= 0.1 * rng(b)) out.push({ name: 'Doji', dir: 'neutral', note: 'Keraguan; tunggu konfirmasi bar berikutnya' });
    if (rng(b) > 0 && lw(b) >= 2 * body(b) && up(b) <= 0.5 * Math.max(body(b), rng(b) * 0.05) && body(b) > 0) out.push(downBefore ? { name: 'Hammer', dir: 'bull', note: 'Potensi pembalikan naik setelah penurunan' } : { name: 'Hanging man', dir: 'bear', note: 'Potensi pembalikan turun setelah kenaikan' });
    if (rng(b) > 0 && up(b) >= 2 * body(b) && lw(b) <= 0.5 * Math.max(body(b), rng(b) * 0.05) && body(b) > 0) out.push(upBefore ? { name: 'Shooting star', dir: 'bear', note: 'Penolakan di atas; waspada pembalikan turun' } : { name: 'Inverted hammer', dir: 'neutral', note: 'Butuh konfirmasi naik' });
    if (bear(p) && bull(b) && b.o <= p.c && b.c >= p.o && body(b) > body(p)) out.push({ name: 'Bullish engulfing', dir: 'bull', note: 'Pembeli menelan candle turun sebelumnya' });
    if (bull(p) && bear(b) && b.o >= p.c && b.c <= p.o && body(b) > body(p)) out.push({ name: 'Bearish engulfing', dir: 'bear', note: 'Penjual menelan candle naik sebelumnya' });
    if (bear(p2) && body(p2) > 0.6 * rng(p2) && body(p) <= 0.4 * rng(p) && bull(b) && b.c > (p2.o + p2.c) / 2) out.push({ name: 'Morning star', dir: 'bull', note: 'Pola 3 candle pembalikan naik' });
    if (bull(p2) && body(p2) > 0.6 * rng(p2) && body(p) <= 0.4 * rng(p) && bear(b) && b.c < (p2.o + p2.c) / 2) out.push({ name: 'Evening star', dir: 'bear', note: 'Pola 3 candle pembalikan turun' });
    if (b.h <= p.h && b.l >= p.l) out.push({ name: 'Inside bar', dir: 'neutral', note: 'Konsolidasi; breakout arah berikutnya menentukan' });
    else if (b.h > p.h && b.l < p.l) out.push({ name: 'Outside bar', dir: 'neutral', note: 'Rentang melebar; volatilitas naik' });
    if (rng(b) > 0 && body(b) >= 0.9 * rng(b) && rng(b) >= 0.8 * atr) out.push(bull(b) ? { name: 'Marubozu hijau', dir: 'bull', note: 'Dominasi pembeli sepanjang sesi' } : { name: 'Marubozu merah', dir: 'bear', note: 'Dominasi penjual sepanjang sesi' });
    if (n >= 3 && [b, p, p2].every((x) => bull(x) && body(x) >= 0.5 * rng(x)) && b.c > p.c && p.c > p2.c) out.push({ name: 'Three white soldiers', dir: 'bull', note: 'Tiga candle naik berturut-turut' });
    if (n >= 3 && [b, p, p2].every((x) => bear(x) && body(x) >= 0.5 * rng(x)) && b.c < p.c && p.c < p2.c) out.push({ name: 'Three black crows', dir: 'bear', note: 'Tiga candle turun berturut-turut' });
    return out;
  };
  E.crosses = (ma, bars, look = 25) => {
    const n = bars.length, out = [];
    const chk = (fa, fb, up, dn) => {
      const a = ma[fa], b = ma[fb]; if (!a || !b) return;
      for (let i = n - 1; i > Math.max(1, n - look); i--) {
        if (isNum(a[i]) && isNum(b[i]) && isNum(a[i - 1]) && isNum(b[i - 1])) {
          if (a[i - 1] <= b[i - 1] && a[i] > b[i]) { out.push({ name: up, dir: 'bull', i }); return; }
          if (a[i - 1] >= b[i - 1] && a[i] < b[i]) { out.push({ name: dn, dir: 'bear', i }); return; }
        }
      }
    };
    chk(50, 200, 'Golden cross (MA50 > MA200)', 'Death cross (MA50 < MA200)');
    chk(20, 50, 'MA20 memotong naik MA50', 'MA20 memotong turun MA50');
    return out;
  };

  /* ================= ANALISIS TEKNIKAL LENGKAP + SKOR ================= */
  const CACHE = new WeakMap();
  E.analyze = (bars, opt = {}) => {
    const key = opt.k || 'd';
    let memo = CACHE.get(bars); if (!memo) { memo = {}; CACHE.set(bars, memo); }
    if (memo[key]) return memo[key];
    const n = bars.length;
    if (n < 5) return (memo[key] = { n, insufficient: true });
    const o = bars.map((b) => b.o), h = bars.map((b) => b.h), l = bars.map((b) => b.l), c = bars.map((b) => b.c), v = bars.map((b) => b.v);
    const A = { n, o, h, l, c, v };
    A.ma = {}; [5, 10, 20, 50, 100, 200].forEach((p) => { A.ma[p] = E.sma(c, p); });
    A.rsi = E.rsi(c, 14); A.macd = E.macd(c); A.stoch = E.stoch(h, l, c); A.adx = E.adx(h, l, c); A.cci = E.cci(h, l, c, 20); A.roc = E.roc(c, 12);
    A.atr = E.atr(h, l, c, 14); A.bb = E.bb(c, 20, 2); A.obv = E.obv(c, v); A.obvMA = E.sma(A.obv, 20); A.mfi = E.mfi(h, l, c, v, 14); A.adl = E.adl(h, l, c, v);
    A.vwap = E.vwapRolling(h, l, c, v, 20); A.volMA = E.sma(v, 20);
    const i = n - 1, L = {
      c: c[i], o: o[i], h: h[i], l: l[i], v: v[i], prev: c[i - 1], chg: c[i] / c[i - 1] - 1,
      ma5: A.ma[5][i], ma10: A.ma[10][i], ma20: A.ma[20][i], ma50: A.ma[50][i], ma100: A.ma[100][i], ma200: A.ma[200][i],
      rsi: A.rsi[i], macd: A.macd.macd[i], sig: A.macd.signal[i], hist: A.macd.hist[i], histPrev: A.macd.hist[i - 1],
      k: A.stoch.k[i], d: A.stoch.d[i], adx: A.adx.adx[i], adxPrev: A.adx.adx[i - 3], pdi: A.adx.pdi[i], mdi: A.adx.mdi[i], cci: A.cci[i], roc: A.roc[i],
      atr: A.atr[i], atrPct: A.atr[i] / c[i] * 100, bbUp: A.bb.up[i], bbLo: A.bb.lo[i], bbMid: A.bb.mid[i], bw: A.bb.bw[i],
      obv: A.obv[i], obvMA: A.obvMA[i], mfi: A.mfi[i], adl: A.adl[i], vwap: A.vwap[i], volMA: A.volMA[i], volRatio: A.volMA[i] ? v[i] / A.volMA[i] : NaN
    };
    A.last = L;
    const look = Math.min(n, 245);
    L.hi52 = Math.max(...h.slice(n - look)); L.lo52 = Math.min(...l.slice(n - look));
    L.fromHi = (c[i] / L.hi52 - 1) * 100; L.fromLo = (c[i] / L.lo52 - 1) * 100;
    const bwArr = A.bb.bw.slice(Math.max(0, n - 120)).filter(isNum);
    L.bwPct = bwArr.length > 20 ? bwArr.filter((x) => x <= L.bw).length / bwArr.length : NaN;
    const hh20 = Math.max(...h.slice(Math.max(0, n - 21), n - 1)), ll20 = Math.min(...l.slice(Math.max(0, n - 21), n - 1));
    L.hh20 = hh20; L.ll20 = ll20;
    const vs = v.slice(Math.max(0, n - 60), n - 1).filter((x) => x > 0), vm = mean(vs), vsd = std(vs);
    L.volZ = vs.length > 10 && vsd > 0 ? (v[i] - vm) / vsd : NaN;
    A.struct = E.structure(bars, 3); A.levels = E.levels(bars, A.atr); A.zones = E.zones(bars, A.atr);
    A.patterns = E.candles(bars, A); A.gaps = E.gaps(bars); A.cross = E.crosses(A.ma, bars);
    const sc = E.techScore(bars, A); A.score = sc.score; A.groups = sc.groups; A.reasons = sc.reasons; A.trend = sc.trend; A.trendTone = sc.tone;
    return (memo[key] = A);
  };
  E.techScore = (bars, A) => {
    const L = A.last, n = A.n, st = A.struct, reasons = [];
    const G = { trend: { w: 30, e: 0, a: 0 }, momentum: { w: 25, e: 0, a: 0 }, structure: { w: 20, e: 0, a: 0 }, volume: { w: 15, e: 0, a: 0 }, position: { w: 10, e: 0, a: 0 } };
    const chk = (g, w, v, text) => { // v: true/false/null(tidak berlaku)/angka 0..1
      if (v == null) return; const part = v === true ? 1 : v === false ? 0 : clamp(v, 0, 1);
      G[g].a += w; G[g].e += w * part; reasons.push({ g, w, part, text });
    };
    const ok = (x) => isNum(x);
    chk('trend', 3, ok(L.ma20) ? L.c > L.ma20 : null, 'Harga di atas MA20');
    chk('trend', 4, ok(L.ma50) ? L.c > L.ma50 : null, 'Harga di atas MA50');
    chk('trend', 5, ok(L.ma200) ? L.c > L.ma200 : null, 'Harga di atas MA200');
    chk('trend', 3, ok(L.ma20) && ok(L.ma50) ? L.ma20 > L.ma50 : null, 'MA20 di atas MA50');
    chk('trend', 4, ok(L.ma50) && ok(L.ma200) ? L.ma50 > L.ma200 : null, 'MA50 di atas MA200');
    chk('trend', 3, ok(L.ma20) && ok(A.ma[20][n - 6]) ? L.ma20 > A.ma[20][n - 6] : null, 'MA20 menanjak');
    chk('trend', 3, ok(L.ma50) && ok(A.ma[50][n - 6]) ? L.ma50 > A.ma[50][n - 6] : null, 'MA50 menanjak');
    chk('trend', 2, ok(L.ma200) && ok(A.ma[200][n - 11]) ? L.ma200 > A.ma[200][n - 11] : null, 'MA200 menanjak');
    chk('momentum', 4, ok(L.rsi) ? (L.rsi >= 50 && L.rsi <= 70 ? 1 : L.rsi > 70 ? 0.5 : L.rsi >= 40 ? 0.35 : 0) : null, ok(L.rsi) ? `RSI ${L.rsi.toFixed(0)} ${L.rsi >= 50 && L.rsi <= 70 ? 'di zona sehat 50–70' : L.rsi > 70 ? 'jenuh beli (>70)' : L.rsi >= 40 ? 'netral-lemah (40–50)' : 'lemah (<40)'}` : '');
    chk('momentum', 4, ok(L.hist) ? L.hist > 0 : null, 'Histogram MACD positif');
    chk('momentum', 3, ok(L.hist) && ok(L.histPrev) ? L.hist > L.histPrev : null, 'Histogram MACD menguat');
    chk('momentum', 2, ok(L.macd) ? L.macd > 0 : null, 'MACD di atas nol');
    chk('momentum', 4, ok(L.adx) ? (L.adx >= 20 ? (L.pdi > L.mdi ? 1 : 0) : 0.3) : null, ok(L.adx) ? (L.adx >= 20 ? `ADX ${L.adx.toFixed(0)} — tren ${L.pdi > L.mdi ? 'naik' : 'turun'} kuat` : `ADX ${L.adx.toFixed(0)} — tren lemah`) : '');
    chk('momentum', 2, ok(L.k) && ok(L.d) ? (L.k > L.d && L.k < 80 ? 1 : L.k > L.d ? 0.4 : 0) : null, 'Stochastic %K di atas %D');
    chk('momentum', 3, ok(L.roc) ? L.roc > 0 : null, 'ROC-12 positif');
    chk('structure', 8, st.hh != null ? st.trend === 'up' : null, st.label);
    chk('structure', 4, st.choch ? false : (st.hh != null ? true : null), st.choch ? `CHoCH ${st.choch.dir === 'bear' ? 'bearish' : 'bullish'} terdeteksi` : 'Belum ada CHoCH bearish');
    chk('structure', 4, st.bos || st.choch ? (st.bos && st.bos.dir === 'bull' ? true : st.choch && st.choch.dir === 'bull' ? true : false) : null, st.bos ? `BOS ${st.bos.dir === 'bull' ? 'naik' : 'turun'} di ${E.roundTick(st.bos.level).toLocaleString('id-ID')}` : 'Struktur terbalik');
    chk('structure', 4, ok(L.fromHi) ? clamp(1 + L.fromHi / 25, 0, 1) : null, `Jarak ke high 52 minggu ${L.fromHi.toFixed(1)}%`);
    chk('volume', 4, ok(L.obv) && ok(L.obvMA) ? L.obv > L.obvMA : null, 'OBV di atas rata-ratanya (akumulasi)');
    const a20 = A.adl[n - 1] - A.adl[Math.max(0, n - 21)];
    chk('volume', 3, n > 25 ? a20 > 0 : null, 'Garis A/D naik 20 bar');
    chk('volume', 3, ok(L.mfi) ? (L.mfi >= 50 && L.mfi <= 80 ? 1 : L.mfi > 80 ? 0.4 : L.mfi >= 40 ? 0.4 : 0) : null, ok(L.mfi) ? `MFI ${L.mfi.toFixed(0)}` : '');
    let upV = 0, dnV = 0; for (let j = Math.max(1, n - 20); j < n; j++) { if (A.c[j] > A.c[j - 1]) upV += A.v[j]; else if (A.c[j] < A.c[j - 1]) dnV += A.v[j]; }
    chk('volume', 3, upV + dnV > 0 ? upV > dnV : null, 'Volume hari naik > hari turun (20 bar)');
    chk('volume', 2, ok(L.volRatio) ? (L.chg > 0 ? L.volRatio >= 1 : L.volRatio < 1.3) : null, ok(L.volRatio) ? `Volume ${L.volRatio.toFixed(1)}× rata-rata 20 hari` : '');
    chk('position', 3, ok(L.ma20) && ok(L.atr) ? (L.c - L.ma20) < 2.5 * L.atr : null, 'Harga tidak terlalu jauh di atas MA20 (<2,5 ATR)');
    chk('position', 2, ok(L.rsi) ? L.rsi < 75 : null, 'RSI belum ekstrem');
    const nr = E.nearest(A.levels, L.c, 1), r1 = nr.res[0], s1 = nr.sup[0];
    chk('position', 3, ok(L.atr) ? (!r1 || r1.price - L.c >= 1.5 * L.atr || L.c > L.hh20) : null, r1 ? `Resistance terdekat ${r1.price.toLocaleString('id-ID')} (${((r1.price / L.c - 1) * 100).toFixed(1)}% di atas)` : 'Tidak ada resistance historis di atas');
    chk('position', 2, ok(L.atr) ? (!!s1 && L.c - s1.price <= 2.5 * L.atr) : null, s1 ? `Support terdekat ${s1.price.toLocaleString('id-ID')} (${((1 - s1.price / L.c) * 100).toFixed(1)}% di bawah)` : 'Tidak ada support historis dekat');
    let tw = 0, te = 0;
    for (const g of Object.values(G)) if (g.a > 0) { tw += g.w; te += g.w * g.e / g.a; }
    const score = tw ? Math.round(100 * te / tw) : NaN;
    let trend = 'Netral', tone = 'neutral';
    if (score >= 72 && st.trend !== 'down') { trend = 'Uptrend kuat'; tone = 'up'; }
    else if (score >= 58) { trend = 'Uptrend'; tone = 'up'; }
    else if (score >= 42) { trend = 'Sideways / netral'; tone = 'neutral'; }
    else if (score >= 28) { trend = 'Downtrend'; tone = 'down'; }
    else { trend = 'Downtrend kuat'; tone = 'down'; }
    return { score, groups: Object.fromEntries(Object.entries(G).map(([k, g]) => [k, g.a ? Math.round(100 * g.e / g.a) : null])), reasons, trend, tone };
  };

  /* ================= KUANT (Bagian 24) ================= */
  E.logRet = (c) => c.slice(1).map((x, i) => Math.log(x / c[i]));
  E.perf = (c, n) => (c.length > n ? (c[c.length - 1] / c[c.length - 1 - n] - 1) * 100 : NaN);
  E.maxDD = (eq) => {
    let peak = eq[0], pi = 0, best = 0, bp = 0, bt = 0;
    for (let i = 0; i < eq.length; i++) { if (eq[i] > peak) { peak = eq[i]; pi = i; } const dd = eq[i] / peak - 1; if (dd < best) { best = dd; bp = pi; bt = i; } }
    return { mdd: best * 100, peakIdx: bp, troughIdx: bt, current: (eq[eq.length - 1] / peak - 1) * 100 };
  };
  E.annVol = (r) => std(r) * Math.sqrt(245) * 100;
  E.sharpe = (r, rf = 0) => { const s = std(r); return s > 0 ? ((mean(r) - rf / 245) / s) * Math.sqrt(245) : NaN; };
  E.sortino = (r, rf = 0) => {
    const t = rf / 245, d = r.map((x) => Math.min(0, x - t)), dd = Math.sqrt(mean(d.map((x) => x * x)));
    return dd > 0 ? ((mean(r) - t) / dd) * Math.sqrt(245) : NaN;
  };
  E.align = (a, b) => { // gabungkan dua deret bar berdasar tanggal
    const m = new Map(b.map((x) => [x.t, x])), A = [], B = [];
    for (const x of a) { const y = m.get(x.t); if (y) { A.push(x); B.push(y); } }
    return [A, B];
  };
  E.beta = (ra, rb) => {
    const n = Math.min(ra.length, rb.length); if (n < 20) return null;
    const a = ra.slice(-n), b = rb.slice(-n), mb = mean(b), ma = mean(a);
    let cov = 0, vb = 0, va = 0; for (let i = 0; i < n; i++) { cov += (a[i] - ma) * (b[i] - mb); vb += (b[i] - mb) ** 2; va += (a[i] - ma) ** 2; }
    const beta = cov / vb, corr = cov / Math.sqrt(va * vb);
    return { beta, corr, r2: corr * corr, alpha: (ma - beta * mb) * 245 * 100, n };
  };
  E.varHist = (r, p = 0.95) => { if (r.length < 30) return null; const q = pctile(r, 1 - p), tail = r.filter((x) => x <= q); return { var: Math.expm1(q) * 100, cvar: tail.length ? Math.expm1(mean(tail)) * 100 : NaN }; };
  E.quant = (bars, bench, rf = 0) => {
    const c = bars.map((b) => b.c), r = E.logRet(c), n = c.length, out = { n };
    if (n < 30) { out.insufficient = true; return out; }
    const yrs = (bars[n - 1].t - bars[0].t) / (365.25 * E.DAY);
    out.totalRet = (c[n - 1] / c[0] - 1) * 100; out.cagr = yrs >= 0.5 ? (Math.pow(c[n - 1] / c[0], 1 / yrs) - 1) * 100 : NaN; out.years = yrs;
    out.vol = E.annVol(r); out.vol20 = r.length >= 20 ? E.annVol(r.slice(-20)) : NaN; out.vol60 = r.length >= 60 ? E.annVol(r.slice(-60)) : NaN;
    out.sharpe = E.sharpe(r, rf / 100); out.sortino = E.sortino(r, rf / 100);
    out.dd = E.maxDD(c); out.var = E.varHist(r);
    const p = P(bars[n - 1].t), ytdI = bars.findIndex((b) => P(b.t).y === p.y);
    out.perf = { '1M': E.perf(c, 21), '3M': E.perf(c, 63), '6M': E.perf(c, 126), '1T': E.perf(c, 245), YTD: ytdI > 0 ? (c[n - 1] / c[ytdI - 1] - 1) * 100 : NaN };
    if (bench && bench.length > 30) {
      const [a, b] = E.align(bars, bench);
      if (a.length > 30) {
        const ra = E.logRet(a.map((x) => x.c)), rb = E.logRet(b.map((x) => x.c));
        out.beta = E.beta(ra, rb);
        const ca = a.map((x) => x.c), cb = b.map((x) => x.c);
        out.rel = { '1M': E.perf(ca, 21) - E.perf(cb, 21), '3M': E.perf(ca, 63) - E.perf(cb, 63), '6M': E.perf(ca, 126) - E.perf(cb, 126) };
        out.benchN = a.length;
      }
    }
    const lr = r.slice(-60), m = mean(lr), s = std(lr), vv = bars.slice(-60).map((b) => b.v), vm = mean(vv), vs = std(vv);
    out.anomalies = [];
    for (let i = Math.max(1, n - 60); i < n; i++) {
      const z = s > 0 ? (r[i - 1] - m) / s : 0, zv = vs > 0 ? (bars[i].v - vm) / vs : 0;
      if (Math.abs(z) >= 2.5 || zv >= 2.5) out.anomalies.push({ t: bars[i].t, ret: (Math.exp(r[i - 1]) - 1) * 100, z, zv });
    }
    out.anomalies = out.anomalies.slice(-6);
    out.worstGap = Math.min(...bars.slice(-245).map((b, i, a) => (i ? (b.o / a[i - 1].c - 1) * 100 : 0)));
    return out;
  };
  E.forwardStats = (idx, c, hs = [1, 5, 10, 20]) => hs.map((h) => {
    const r = idx.filter((i) => i + h < c.length).map((i) => (c[i + h] / c[i] - 1) * 100);
    return { h, n: r.length, mean: mean(r), median: median(r), hit: r.length ? r.filter((x) => x > 0).length / r.length * 100 : NaN, worst: r.length ? Math.min(...r) : NaN, best: r.length ? Math.max(...r) : NaN };
  });
  E.corr = (a, b) => {
    const n = Math.min(a.length, b.length); if (n < 20) return NaN;
    const x = a.slice(-n), y = b.slice(-n), mx = mean(x), my = mean(y); let c = 0, vx = 0, vy = 0;
    for (let i = 0; i < n; i++) { c += (x[i] - mx) * (y[i] - my); vx += (x[i] - mx) ** 2; vy += (y[i] - my) ** 2; }
    return c / Math.sqrt(vx * vy);
  };
  E.corrMatrix = (map) => { // {KODE: bars}
    const keys = Object.keys(map), ret = {};
    for (const k of keys) { const m = new Map(); const b = map[k]; for (let i = 1; i < b.length; i++) m.set(b[i].t, Math.log(b[i].c / b[i - 1].c)); ret[k] = m; }
    const M = keys.map(() => keys.map(() => NaN));
    keys.forEach((ka, i) => keys.forEach((kb, j) => {
      if (i === j) { M[i][j] = 1; return; }
      const xs = [], ys = []; for (const [t, v] of ret[ka]) if (ret[kb].has(t)) { xs.push(v); ys.push(ret[kb].get(t)); }
      M[i][j] = E.corr(xs, ys);
    }));
    return { keys, M };
  };

  return E;
})();

/* ===== data.js ===== */
/* Data statis. Daftar broker: Bisnis.com (11 Sep 2023) & IDX Channel (2023). Anggota bursa dapat berubah — cek daftar resmi BEI.
   Tipe broker = heuristik awal yang bisa diubah pengguna (bukan identitas investor). */
(function () {
  const RAW = 'AF=Harita Kencana Sekuritas;AG=Kiwoom Sekuritas Indonesia;AH=Shinhan Sekuritas Indonesia;AI=UOB Kay Hian Sekuritas;AK=UBS Sekuritas Indonesia;AN=Wanteg Sekuritas;AO=Erdikha Elit Sekuritas;AP=Pacific Sekuritas Indonesia;AR=Binaartha Sekuritas;AT=Phintraco Sekuritas;AZ=Sucor Sekuritas;BB=Verdhana Sekuritas Indonesia;BF=Inti Fikasa Sekuritas;BK=J.P. Morgan Sekuritas Indonesia;BQ=Korea Investment and Sekuritas Indonesia;BR=Trust Sekuritas;BS=Equity Sekuritas Indonesia;CC=Mandiri Sekuritas;CD=Mega Capital Sekuritas;CP=KB Valbury Sekuritas;CS=Credit Suisse Sekuritas Indonesia;DD=Makindo Sekuritas;DH=Sinarmas Sekuritas;DM=Masindo Artha Sekuritas;DP=DBS Vickers Sekuritas Indonesia;DR=RHB Sekuritas Indonesia;DU=KAF Sekuritas Indonesia;DX=Bahana Sekuritas;EL=Evergreen Sekuritas Indonesia;EP=MNC Sekuritas;ES=Ekokapital Sekuritas;FO=Forte Global Sekuritas;FS=Yuanta Sekuritas Indonesia;FZ=Waterfront Sekuritas Indonesia;GA=BNC Sekuritas Indonesia;GI=Webull Sekuritas Indonesia;GR=Panin Sekuritas;GW=HSBC Sekuritas Indonesia;HD=KGI Sekuritas Indonesia;HP=Henan Putihrai Sekuritas;ID=Anugerah Sekuritas Indonesia;IF=Samuel Sekuritas Indonesia;IH=Pacific 2000 Sekuritas;II=Danatama Makmur Sekuritas;IN=Investindo Nusantara Sekuritas;IP=Yugen Bertumbuh Sekuritas;IT=Inti Teladan Sekuritas;IU=Indo Capital Sekuritas;KI=Ciptadana Sekuritas Asia;KK=Phillip Sekuritas Indonesia;KZ=CLSA Sekuritas Indonesia;LG=Trimegah Sekuritas Indonesia;LS=Reliance Sekuritas Indonesia;MG=Semesta Indovest Sekuritas;MI=Victoria Sekuritas Indonesia;MK=Ekuator Swarna Sekuritas;MU=Minna Padi Investama Sekuritas;NI=BNI Sekuritas;OD=BRI Danareksa Sekuritas;OK=Net Sekuritas;PC=FAC Sekuritas Indonesia;PD=Indo Premier Sekuritas;PF=Danasakti Sekuritas Indonesia;PG=Panca Global Sekuritas;PO=Pilarmas Investindo Sekuritas;PP=Aldiracita Sekuritas Indonesia;PS=Paramitra Alfa Sekuritas;RB=Ina/Nikko Sekuritas Indonesia;RF=Buana Capital Sekuritas;RG=Profindo Sekuritas Indonesia;RO=Nilai Inti Sekuritas;RS=Yulie Sekuritas Indonesia;RX=Macquarie Sekuritas Indonesia;SA=Elit Sukses Sekuritas;SC=IMG Sekuritas;SF=Surya Fajar Sekuritas;SH=Artha Sekuritas Indonesia;SQ=BCA Sekuritas;SS=Supra Sekuritas Indonesia;TF=Universal Broker Indonesia Sekuritas;TP=OCBC Sekuritas Indonesia;TS=Dwidana Sakti Sekuritas;XA=NH Korindo Sekuritas Indonesia;XC=Ajaib Sekuritas Asia;XL=Stockbit Sekuritas Digital;YB=Jasa Utama Capital Sekuritas;YJ=Lotus Andalan Sekuritas;YO=Amantara Sekuritas Indonesia;YP=Mirae Asset Sekuritas Indonesia;YU=CGS-CIMB Sekuritas Indonesia;ZP=Maybank Sekuritas Indonesia;ZR=Bumiputera Sekuritas';
  const FOREIGN = ['AK', 'BK', 'CS', 'GW', 'KZ', 'RX', 'YU', 'ZP', 'DP', 'AI'];
  const BUMN = ['CC', 'NI', 'OD', 'DX'];
  const map = {};
  RAW.split(';').forEach((p) => { const [c, n] = p.split('='); map[c] = { n, t: FOREIGN.includes(c) ? 'asing' : BUMN.includes(c) ? 'bumn' : 'domestik' }; });
  MT.BROKERS = map;
  MT.BROKER_SRC = 'Bisnis.com (11 Sep 2023), IDX Channel (2023)';
})();

/* ===== engine2.js ===== */