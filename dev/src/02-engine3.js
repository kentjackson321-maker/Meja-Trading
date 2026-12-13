/* MEJA TRADING — mesin bagian 3: berita, broker, foreign flow, fundamental & valuasi, skor 16 aspek, risiko, red team, paket data/prompt. */
(function () {
  const E = MT;
  const { isNum, sum, mean, clamp } = E;
  const dv = (a, b) => (isNum(a) && isNum(b) && b !== 0 ? a / b : NaN);
  const n1 = E.n1, n0 = E.n0, n2 = E.n2;

  /* ================= BERITA & AKSI KORPORASI (Bagian 14, 18) ================= */
  const TG = (id, name, re, o) => Object.assign({ id, name, re }, o);
  E.NEWS_TAGS = [
    TG('dividen', 'Dividen', /dividen|dividend|payout/i, { imp: ['▬', '▬', '▼', '▲', '▲'], temp: 'sementara', tone: 0.3, note: 'Positif bagi pemegang saham; periksa rasio pembayaran terhadap arus kas bebas dan tanggal cum/ex.' }),
    TG('split', 'Stock split', /stock split|pemecahan saham|split saham/i, { imp: ['▬', '▬', '▬', '▬', '▬'], temp: 'sementara', tone: 0, note: 'Tidak mengubah nilai perusahaan; biasanya menambah likuiditas ritel.' }),
    TG('rsplit', 'Reverse split', /reverse (stock )?split|penggabungan saham/i, { imp: ['▬', '▬', '▬', '▬', '▼'], temp: 'jangka panjang', tone: -0.3, note: 'Sering menandakan harga sangat rendah; cek alasan dan kualitas bisnis.' }),
    TG('buyback', 'Buyback', /buy ?back|pembelian kembali saham/i, { imp: ['▬', '▬', '▼', '▲', '▲'], temp: 'sementara', tone: 0.3, note: 'Sinyal manajemen menilai harga murah; dampak tergantung nilai buyback vs kapitalisasi.' }),
    TG('rights', 'Right issue (HMETD)', /right ?issue|HMETD|hak memesan efek terlebih dahulu/i, { imp: ['▬', '▬', '▲', '▼', '▼'], temp: 'jangka panjang', tone: -0.3, dilutive: true, note: 'Dilusi kepemilikan & EPS bila tidak ikut menebus; periksa tujuan penggunaan dana.' }),
    TG('placement', 'Private placement / PMTHMETD', /private placement|PMTHMETD|penambahan modal tanpa HMETD/i, { imp: ['▬', '▬', '▲', '▼', '▼'], temp: 'jangka panjang', tone: -0.2, dilutive: true, note: 'Dilusi tanpa hak memesan; periksa harga pelaksanaan terhadap harga pasar & siapa investornya.' }),
    TG('warrant', 'Waran / obligasi konversi', /waran|warrant|obligasi konversi|convertible|\bMCB\b/i, { imp: ['▬', '▬', '▬', '▼', '▼'], temp: 'jangka panjang', tone: -0.1, dilutive: true, note: 'Potensi dilusi saat dikonversi/dilaksanakan; cek jadwal & harga pelaksanaan.' }),
    TG('akuisisi', 'Akuisisi / merger / tender offer', /akuisisi|mengakuisisi|pengambilalihan|merger|penggabungan usaha|take ?over|tender offer|\bMTO\b|penawaran tender/i, { imp: ['▲', '▬', '▼', '▬', '▲'], temp: 'jangka panjang', tone: 0, note: 'Dampak bergantung pada harga, pendanaan (utang/saham baru), dan sinergi; spekulatif sampai ada perjanjian mengikat.' }),
    TG('divestasi', 'Divestasi / penjualan aset', /divestasi|menjual (anak usaha|aset)|pelepasan (aset|saham)/i, { imp: ['▼', '▬', '▲', '▬', '▬'], temp: 'jangka panjang', tone: 0, note: 'Dana masuk, tetapi sumber pendapatan berkurang; lihat penggunaan dana.' }),
    TG('delisting', 'Delisting / go private', /delisting|go private|voluntary delisting/i, { imp: ['▬', '▬', '▬', '▬', '▼'], temp: 'jangka panjang', tone: -0.4, note: 'Likuiditas hilang; pelajari harga penawaran dan hak pemegang saham publik.' }),
    TG('suspensi', 'Suspensi / UMA', /suspen|\bUMA\b|unusual market activity|penghentian sementara perdagangan/i, { imp: ['▬', '▬', '▬', '▬', '▼'], temp: 'sementara', tone: -0.5, note: 'Dana bisa terkunci; UMA berarti pergerakan tidak wajar — hati-hati.' }),
    TG('pkpu', 'PKPU / pailit / gagal bayar', /\bPKPU\b|pailit|bangkrut|gagal bayar|\bdefault\b|restrukturisasi utang/i, { imp: ['▼', '▼', '▼', '▼', '▼'], temp: 'jangka panjang', tone: -0.7, note: 'Risiko kelangsungan usaha; prioritaskan perlindungan modal.' }),
    TG('hukum', 'Kasus hukum / sanksi', /gugatan|digugat|tersangka|korupsi|kasus hukum|sanksi|\bdenda\b|penyelidikan|dipanggil kejaksaan/i, { imp: ['▬', '▼', '▼', '▼', '▼'], temp: 'jangka panjang', tone: -0.4, note: 'Nilai dampak tergantung besaran denda dan keterkaitan dengan operasi inti.' }),
    TG('kinerja', 'Kinerja keuangan', /laba|rugi|pendapatan|penjualan|kinerja|earnings|profit|revenue|laporan keuangan/i, { imp: 'ctx', temp: 'jangka panjang', tone: 0, note: 'Bandingkan dengan konsensus/ekspektasi, bukan hanya naik-turun yoy.' }),
    TG('kontrak', 'Kontrak / proyek baru', /kontrak|proyek|pesanan|order book|backlog|memenangkan|tender dimenangkan/i, { imp: ['▲', '▲', '▲', '▲', '▲'], temp: 'jangka panjang', tone: 0.3, note: 'Cek nilai terhadap pendapatan tahunan, margin, dan kepastian (kontrak mengikat vs rencana).' }),
    TG('ekspansi', 'Ekspansi / belanja modal', /ekspansi|pabrik baru|penambahan kapasitas|belanja modal|\bcapex\b/i, { imp: ['▲', '▬', '▼', '▬', '▲'], temp: 'jangka panjang', tone: 0.15, note: 'Kas keluar sekarang, manfaat nanti; risiko eksekusi dan pendanaan.' }),
    TG('insider', 'Transaksi insider / pengendali', /direksi|komisaris|pengendali|pemegang saham (utama|pengendali)|insider/i, { imp: 'ctx', temp: 'sementara', tone: 0, note: 'Pembelian oleh insider lebih informatif daripada penjualan; transaksi kustodian bukan sinyal keyakinan.' }),
    TG('rating', 'Rating / rekomendasi analis', /rating|peringkat|upgrade|downgrade|target harga|rekomendasi|overweight|underweight/i, { imp: 'ctx', temp: 'sementara', tone: 0, note: 'Pendapat pihak ketiga, bukan fakta perusahaan; cek konflik kepentingan.' }),
    TG('regulasi', 'Regulasi / kebijakan', /regulasi|peraturan|kebijakan|tarif|bea keluar|royalti|\bDMO\b|larangan ekspor|insentif|pajak/i, { imp: 'ctx', temp: 'jangka panjang', tone: 0, note: 'Dampak bergantung sektor; cek jadwal berlaku dan masa transisi.' }),
    TG('komoditas', 'Harga komoditas', /harga (batu ?bara|nikel|cpo|emas|minyak|timah|tembaga)|komoditas/i, { imp: 'ctx', temp: 'sementara', tone: 0, note: 'Siklikal — jangan ekstrapolasi satu pergerakan harga.' }),
    TG('indeks', 'Indeks / MSCI / FTSE', /\bMSCI\b|\bFTSE\b|LQ45|IDX30|rebalanc|kocok ulang/i, { imp: ['▬', '▬', '▬', '▬', 'ctx'], temp: 'sementara', tone: 0, note: 'Arus dana pasif bersifat sementara di sekitar tanggal efektif.' }),
    TG('rups', 'RUPS / paparan publik', /\bRUPS\b|rapat umum pemegang saham|public expose|paparan publik/i, { imp: ['▬', '▬', '▬', '▬', '▬'], temp: 'sementara', tone: 0, note: 'Periksa agenda: dividen, pergantian direksi, aksi korporasi.' })
  ];
  const POS = ['naik', 'melonjak', 'melesat', 'menguat', 'tumbuh', 'meningkat', 'laba', 'untung', 'surplus', 'rekor', 'tertinggi', 'dividen', 'buyback', 'kontrak', 'memenangkan', 'ekspansi', 'upgrade', 'outperform', 'positif', 'optimis', 'cerah', 'pulih', 'rebound', 'lonjakan', 'bertambah', 'mendorong', 'dinaikkan', 'kolaborasi', 'efisiensi', 'surge', 'rally', 'record', 'growth', 'profit', 'beat'];
  const NEG = ['turun', 'anjlok', 'merosot', 'melemah', 'jatuh', 'rugi', 'defisit', 'gagal', 'sanksi', 'denda', 'suspensi', 'pkpu', 'pailit', 'gugatan', 'digugat', 'tersangka', 'korupsi', 'downgrade', 'underperform', 'negatif', 'pesimis', 'tertekan', 'tekanan', 'koreksi', 'penurunan', 'berkurang', 'dilusi', 'delisting', 'default', 'gagal bayar', 'bangkrut', 'kerugian', 'dihentikan', 'memburuk', 'lesu', 'ancaman', 'loss', 'plunge', 'slump', 'miss', 'fraud'];
  const mkRx = (w) => new RegExp('(^|[^a-z])(' + w.replace(/ /g, '\\s+') + ')(?![a-z])', 'i');
  const POSX = POS.map(mkRx), NEGX = NEG.map(mkRx), NEGATE = /(tidak|bukan|belum|tanpa|batal)\s+(\w+\s+)?$/i;
  const SPEC = /rencana|\bakan\b|berpotensi|potensi|diperkirakan|kabarnya|dikabarkan|rumor|\bisu\b|menurut sumber|menjajaki|mengincar|wacana|kemungkinan|diprediksi|proyeksi/i;
  const PRIMER = /\bIDX\b|\bBEI\b|\bOJK\b|keterbukaan informasi|laporan keuangan|annual report|siaran pers|press release|investor relations|\bRUPS\b|emiten|perusahaan/i;
  E.sentiment = (text) => {
    const low = String(text).toLowerCase(); let pos = 0, neg = 0;
    const hit = (rx, isPos) => { const m = rx.exec(low); if (!m) return; const at = m.index + m[1].length, neg_ = NEGATE.test(low.slice(Math.max(0, at - 14), at)); if (isPos !== neg_) pos++; else neg++; };
    POSX.forEach((rx) => hit(rx, true)); NEGX.forEach((rx) => hit(rx, false));
    return { pos, neg, s: (pos - neg) / (pos + neg + 1) };
  };
  E.newsItem = (it) => {
    const text = it.title || '', tags = E.NEWS_TAGS.filter((t) => t.re.test(text)), se = E.sentiment(text);
    let s = se.s; for (const t of tags) s += t.tone || 0;
    if (tags.some((t) => ['suspensi', 'pkpu', 'delisting'].includes(t.id))) s = Math.min(s, -0.5);
    s = clamp(s, -1, 1);
    const ctx = s >= 0.2 ? '▲' : s <= -0.2 ? '▼' : '▬', imp = { rev: '▬', earn: '▬', cash: '▬', val: '▬', price: '▬' }, keys = ['rev', 'earn', 'cash', 'val', 'price'];
    const main = tags[0]; let temp = main ? main.temp : 'sementara';
    if (main) keys.forEach((k, i) => { const a = main.imp === 'ctx' ? ctx : main.imp[i]; imp[k] = a === 'ctx' ? ctx : a; });
    else if (Math.abs(s) >= 0.2) imp.price = ctx;
    const primer = PRIMER.test((it.src || '') + ' ' + (it.url || '')), spec = SPEC.test(text);
    const cat = tags.length && primer && !spec ? 'terkonfirmasi' : spec ? 'spekulatif' : 'informasi';
    return { t: it.t, src: it.src || '', title: text, url: it.url || '', auto: it.auto ? 1 : 0, d: it.d || '', via: it.v || '', ts: it.ts || 0, tags, s, imp, temp, srcType: primer ? 'primer' : it.src ? 'sekunder' : 'tidak diketahui', rel: primer ? 1 : it.src ? 0.7 : 0.5, cat, dilutive: tags.some((t) => t.dilutive), notes: tags.map((t) => t.note) };
  };
  E.parseNewsText = (text, now) => {
    const items = [], warn = []; let nodate = 0;
    for (const raw of String(text || '').split(/\r?\n/)) {
      const line = raw.trim(); if (!line) continue;
      const parts = line.split(/\s*[|\t]\s*/); let t = NaN, src = '', title = line, url = '';
      if (parts.length >= 3) { t = E.parseDateTime(parts[0]); src = parts[1]; title = parts[2]; url = parts[3] || ''; }
      else if (parts.length === 2 && isNum(E.parseDateTime(parts[0]))) { t = E.parseDateTime(parts[0]); title = parts[1]; }
      const um = (title + ' ' + url).match(/https?:\/\/\S+/); if (um) { if (!url) url = um[0]; title = title.replace(um[0], '').trim(); }
      if (!isNum(t)) { t = E.dayStart(now); nodate++; }
      if (title) items.push({ t: E.dayStart(t), src, title, url });
    }
    if (nodate) warn.push(`${nodate} berita tanpa tanggal dianggap hari ini.`);
    return { items, warn };
  };
  E.analyzeNews = (items, now, days = 30) => {
    const day0 = E.dayStart(now), out = { items: [], idx: NaN, n: 0, days };
    for (const it of items || []) { const age = (day0 - E.dayStart(it.t)) / E.DAY; if (age > days || age < -1) continue; const a = E.newsItem(it); a.age = age; a.w = Math.exp(-Math.max(0, age) / 14) * a.rel; out.items.push(a); }
    out.items.sort((x, y) => y.t - x.t); out.n = out.items.length;
    const sw = sum(out.items.map((x) => x.w)); out.idx = sw ? sum(out.items.map((x) => x.w * x.s)) / sw : NaN;
    out.label = !isNum(out.idx) ? 'Tidak ada berita' : out.idx >= 0.25 ? 'Positif' : out.idx <= -0.25 ? 'Negatif' : 'Netral / campuran';
    out.confirmed = out.items.filter((x) => x.cat === 'terkonfirmasi'); out.speculative = out.items.filter((x) => x.cat === 'spekulatif');
    out.dilution = out.items.filter((x) => x.dilutive); out.negative = out.items.filter((x) => x.s <= -0.4);
    out.tagCount = {}; out.items.forEach((x) => x.tags.forEach((t) => { out.tagCount[t.name] = (out.tagCount[t.name] || 0) + 1; }));
    return out;
  };

  /* ================= BROKER SUMMARY (Bagian 10) ================= */
  E.parseBrokerRows = (text) => {
    const rows = [], warn = []; let skipped = 0;
    for (const raw of String(text || '').split(/\r?\n/)) {
      const l = raw.trim(); if (!l) continue;
      const m = l.match(/^([A-Za-z]{2})(?![A-Za-z])[\s,;:|\t-]*(.*)$/); if (!m) { skipped++; continue; }
      const toks = m[2].split(/[\s;|\t]+/).filter(Boolean), nums = toks.map((s) => E.parseNumber(s, { suffix: true })).filter(isNum);
      if (!nums.length) { skipped++; continue; }
      let lot = nums[0], val = NaN, avg = NaN;
      if (nums.length === 2) avg = nums[1]; else if (nums.length >= 3) { val = nums[1]; avg = nums[2]; }
      if (!(lot > 0)) { skipped++; continue; }
      if (!isNum(val) && isNum(avg)) val = lot * E.LOT * avg; else if (isNum(val) && !isNum(avg)) avg = val / (lot * E.LOT);
      rows.push({ code: m[1].toUpperCase(), lot, val, avg });
    }
    if (skipped) warn.push(`${skipped} baris dilewati (bukan format "KODE LOT [NILAI] AVG").`);
    const unk = [...new Set(rows.map((r) => r.code))].filter((c) => !E.BROKERS[c]); if (unk.length) warn.push(`Kode tidak ada di daftar: ${unk.join(', ')} (dianggap domestik).`);
    return { rows, warn };
  };
  E.brokerAnalysis = ({ buy, sell, price, chg, types, period }) => {
    const T = (c) => (types && types[c]) || (E.BROKERS[c] && E.BROKERS[c].t) || 'domestik', out = { warn: [], period: period || '' };
    if (!(buy && buy.length) && !(sell && sell.length)) return { empty: true };
    buy = buy || []; sell = sell || [];
    const tb = sum(buy.map((r) => r.lot)), ts = sum(sell.map((r) => r.lot)), bs = [...buy].sort((a, b) => b.lot - a.lot), ss = [...sell].sort((a, b) => b.lot - a.lot);
    out.tb = tb; out.ts = ts; out.imb = tb + ts ? (tb - ts) / (tb + ts) : 0;
    out.top3Buy = tb ? sum(bs.slice(0, 3).map((r) => r.lot)) / tb : NaN; out.top3Sell = ts ? sum(ss.slice(0, 3).map((r) => r.lot)) / ts : NaN;
    const wavg = (rows) => { const l = sum(rows.filter((r) => isNum(r.avg)).map((r) => r.lot)); return l ? sum(rows.filter((r) => isNum(r.avg)).map((r) => r.lot * r.avg)) / l : NaN; };
    out.avgBuy = wavg(buy); out.avgSell = wavg(sell);
    const net = new Map(); const slot = (c) => { if (!net.has(c)) net.set(c, { code: c, type: T(c), buy: 0, sell: 0 }); return net.get(c); };
    buy.forEach((r) => { slot(r.code).buy += r.lot; }); sell.forEach((r) => { slot(r.code).sell += r.lot; });
    out.byBroker = [...net.values()].map((x) => Object.assign(x, { net: x.buy - x.sell })).sort((a, b) => b.net - a.net);
    out.split = {}; for (const ty of ['asing', 'bumn', 'domestik']) out.split[ty] = { buy: sum(buy.filter((r) => T(r.code) === ty).map((r) => r.lot)), sell: sum(sell.filter((r) => T(r.code) === ty).map((r) => r.lot)) };
    for (const ty in out.split) out.split[ty].net = out.split[ty].buy - out.split[ty].sell;
    const i = out.imb; let label = 'Netral';
    if (i >= 0.2 && out.top3Buy >= 0.4) label = 'Strong Accumulation'; else if (i >= 0.08) label = 'Accumulation'; else if (i <= -0.2 && out.top3Sell >= 0.4) label = 'Strong Distribution'; else if (i <= -0.08) label = 'Distribution';
    out.label = label; out.tone = /Accum/.test(label) ? 'up' : /Distr/.test(label) ? 'down' : 'neutral';
    if (isNum(chg)) {
      out.chg = chg;
      out.pattern = i >= 0.08 && chg <= 1 ? 'Absorption — akumulasi saat harga tertahan/turun' : i >= 0.08 && chg > 3 ? 'Mark-up — akumulasi diikuti kenaikan harga' : i <= -0.08 && chg >= 1 ? 'Distribusi saat naik — waspada' : i <= -0.08 && chg < -3 ? 'Mark-down — distribusi diikuti penurunan' : 'Tidak ada pola khas';
    }
    if (isNum(price) && isNum(out.avgBuy)) out.posture = price < out.avgBuy * 0.98 ? 'Pembeli utama sedang floating loss (harga di bawah rata-rata beli mereka)' : price > out.avgBuy * 1.03 ? 'Pembeli utama sudah untung (potensi ambil untung)' : 'Harga dekat rata-rata beli pembeli utama';
    if (buy.length < 5 || sell.length < 5) out.warn.push(`Daftar hanya ${buy.length} pembeli / ${sell.length} penjual — simpulan lemah (idealnya ≥ 5 per sisi).`);
    if (/^1\s*H/i.test(out.period || '')) out.warn.push('Net buy/sell satu hari belum berarti akumulasi/distribusi — lihat konsistensi 5–20 hari.');
    out.warn.push('Kode broker bukan identitas investor: satu broker memuat banyak nasabah. Jangan menyebut "bandar".');
    return out;
  };
  E.brokerConsistency = (periods) => { // {'1H': analisis, '5H': ...}
    const ks = Object.keys(periods).filter((k) => periods[k] && !periods[k].empty); if (ks.length < 2) return { n: ks.length, label: 'Butuh ≥ 2 periode untuk menilai konsistensi' };
    const sg = (k) => (periods[k].imb >= 0.08 ? 1 : periods[k].imb <= -0.08 ? -1 : 0), acc = ks.filter((k) => sg(k) > 0).length, dis = ks.filter((k) => sg(k) < 0).length;
    let label = 'Campuran / tidak konsisten'; if (acc >= Math.max(3, Math.ceil(ks.length * 0.75))) label = 'Konsisten akumulasi'; else if (dis >= Math.max(3, Math.ceil(ks.length * 0.75))) label = 'Konsisten distribusi';
    const short = ks.filter((k) => /^(1|5)\s*H/i.test(k)), long = ks.filter((k) => /^(20|30|60)\s*H/i.test(k));
    if (short.length && long.length && short.every((k) => sg(k) < 0) && long.every((k) => sg(k) > 0)) label = 'Re-akumulasi? (jangka panjang akumulasi, jangka pendek ambil untung)';
    const top = (k) => new Set(periods[k].byBroker.filter((x) => x.net > 0).slice(0, 5).map((x) => x.code));
    let rot = null; if (short.length && long.length) { const a = top(short[short.length - 1]), b = top(long[long.length - 1]); const inter = [...a].filter((x) => b.has(x)).length, uni = new Set([...a, ...b]).size; rot = uni ? inter / uni : null; }
    return { n: ks.length, acc, dis, label, overlap: rot, rotation: rot != null && rot < 0.3 ? 'Rotasi: pembeli utama jangka pendek berbeda dari jangka panjang' : null };
  };

  /* ================= FOREIGN FLOW (Bagian 9) ================= */
  E.parseFlowRows = (text, now) => {
    const rows = [], warn = []; let bad = 0;
    for (const raw of String(text || '').split(/\r?\n/)) {
      const l = raw.trim(); if (!l) continue;
      const parts = l.split(/\s*[,;\t|]\s*|\s{2,}/).filter(Boolean); let t, v;
      if (parts.length >= 2) { t = E.parseDateTime(parts[0]); v = E.parseNumber(parts[parts.length - 1], { suffix: true }); }
      if (!isNum(t) || !isNum(v)) { const m = l.match(/^(\S+)\s+(\S+)$/); if (m) { t = E.parseDateTime(m[1]); v = E.parseNumber(m[2], { suffix: true }); } }
      if (!isNum(t) || !isNum(v)) { bad++; continue; }
      rows.push({ t: E.dayStart(t), net: v });
    }
    rows.sort((a, b) => a.t - b.t); const out = []; for (const r of rows) { if (out.length && out[out.length - 1].t === r.t) out[out.length - 1] = r; else out.push(r); }
    if (bad) warn.push(`${bad} baris dilewati (format "tanggal net").`);
    return { rows: out, warn };
  };
  E.flowAnalysis = (rows, bars) => {
    const n = rows.length, out = { n, warn: [], win: {} };
    if (n < 5) { out.insufficient = true; out.warn.push(`Hanya ${n} hari data — butuh ≥ 5 hari untuk memberi label (jangan menyimpulkan dari net buy satu hari).`); }
    if (!n) return out;
    for (const w of [1, 5, 10, 20, 60, 120, 250]) out.win[w] = n >= w ? sum(rows.slice(-w).map((r) => r.net)) : null;
    const yr = E.parts(rows[n - 1].t).y; out.ytd = sum(rows.filter((r) => E.parts(r.t).y === yr).map((r) => r.net));
    let streak = 0; const sg = Math.sign(rows[n - 1].net); for (let i = n - 1; i >= 0 && Math.sign(rows[i].net) === sg && sg !== 0; i--) streak++; out.streak = streak * sg;
    const l20 = rows.slice(-20); out.posRatio = l20.length ? l20.filter((r) => r.net > 0).length / l20.length : NaN;
    if (bars && bars.length > 5) {
      const pm = new Map(); for (let i = 1; i < bars.length; i++) pm.set(bars[i].t, bars[i].c / bars[i - 1].c - 1);
      const xs = [], ys = []; let accDown = 0, distUp = 0; for (const r of rows.slice(-60)) if (pm.has(r.t)) { xs.push(r.net); ys.push(pm.get(r.t)); }
      for (const r of rows.slice(-20)) if (pm.has(r.t)) { if (pm.get(r.t) < 0 && r.net > 0) accDown++; if (pm.get(r.t) > 0 && r.net < 0) distUp++; }
      out.corr = xs.length >= 20 ? E.corr(xs, ys) : NaN; out.accDown = accDown; out.distUp = distUp;
    }
    if (!out.insufficient) {
      const s5 = out.win[5], s20 = out.win[20];
      out.label = s5 > 0 && s20 > 0 && out.posRatio >= 0.6 ? 'Net buy konsisten' : s5 < 0 && s20 < 0 && out.posRatio <= 0.4 ? 'Net sell konsisten' : 'Campuran';
      out.tone = out.label === 'Net buy konsisten' ? 'up' : out.label === 'Net sell konsisten' ? 'down' : 'neutral';
      if (s5 != null && s20 != null && Math.sign(s5) !== Math.sign(s20)) out.warn.push('Arah 5 hari berlawanan dengan 20 hari — bisa jadi hanya fluktuasi sementara.');
    }
    return out;
  };

  /* ================= FUNDAMENTAL (Bagian 5, 6) ================= */
  E.SECTORS = ['Umum', 'Bank', 'Komoditas', 'Teknologi', 'Properti', 'Konsumer', 'Telko', 'Energi', 'Kesehatan', 'Infrastruktur', 'Material', 'Ritel', 'Otomotif'];
  E.FUND_FIELDS = [['rev', 'Pendapatan'], ['cogs', 'Beban pokok'], ['gp', 'Laba kotor (opsional)'], ['ebit', 'Laba usaha (EBIT)'], ['int', 'Beban bunga'], ['ni', 'Laba bersih (pemilik)'], ['dep', 'Depresiasi & amortisasi'], ['sga', 'Beban umum & penjualan'],
    ['ca', 'Aset lancar'], ['cash', 'Kas & setara'], ['rec', 'Piutang usaha'], ['ppe', 'Aset tetap (neto)'], ['ta', 'Total aset'], ['cl', 'Liabilitas lancar'], ['debt', 'Utang berbunga total'], ['ltd', 'Utang jangka panjang'], ['tl', 'Total liabilitas'], ['eq', 'Ekuitas (pemilik)'], ['re', 'Laba ditahan'],
    ['ocf', 'Arus kas operasi'], ['capex', 'Belanja modal'], ['div', 'Dividen dibayar'], ['shares', 'Saham beredar']];
  E.SECTOR_KPI = {
    Bank: ['NIM', 'NPL gross/net', 'CAR', 'LDR', 'CASA ratio', 'Cost of credit', 'BOPO', 'Coverage ratio'], Komoditas: ['Harga jual rata-rata (ASP)', 'Cash cost / strip ratio', 'Volume produksi & penjualan', 'Cadangan', 'Biaya royalti/DMO', 'Utang bersih/EBITDA'],
    Konsumer: ['Volume vs harga', 'Gross margin', 'Same-store sales growth', 'Pangsa pasar', 'Harga bahan baku'], Telko: ['ARPU', 'Pelanggan', 'Capex/pendapatan', 'EBITDA margin', 'Utang bersih/EBITDA'],
    Properti: ['Marketing sales', 'Backlog/pra-penjualan', 'Landbank', 'Net gearing', 'Recurring income'], Teknologi: ['GMV/pengguna aktif', 'Take rate', 'Arus kas operasi', 'Burn rate & kas', 'Jalur menuju laba'],
    Energi: ['Produksi & lifting', 'Biaya per unit', 'Harga realisasi', 'Cadangan & umur'], Kesehatan: ['Pertumbuhan resep/volume', 'Kapasitas', 'Regulasi harga'], Infrastruktur: ['Lalu lintas/volume', 'Tarif & jadwal penyesuaian', 'Utang & jatuh tempo'], Ritel: ['SSSG', 'Jumlah gerai', 'Perputaran persediaan'], Material: ['Utilisasi pabrik', 'Harga jual', 'Biaya energi'], Otomotif: ['Pangsa pasar', 'Volume penjualan', 'Margin per unit']
  };
  E.fundamentals = (F) => {
    const ys = ((F && F.years) || []).filter((y) => y && isNum(y.y)).sort((a, b) => a.y - b.y), out = { rows: [], n: ys.length, flags: [], raw: ys };
    if (!ys.length) return out;
    const u = F.unit || 1e9, su = F.su || 1e6;
    ys.forEach((y, i) => {
      const p = ys[i - 1], gp = isNum(y.gp) ? y.gp : isNum(y.rev) && isNum(y.cogs) ? y.rev - y.cogs : NaN, debt = isNum(y.debt) ? y.debt : isNum(y.ltd) ? y.ltd : NaN;
      const avg = (k) => (p && isNum(p[k]) && isNum(y[k]) ? (p[k] + y[k]) / 2 : y[k]);
      const fcf = isNum(y.ocf) && isNum(y.capex) ? y.ocf - Math.abs(y.capex) : NaN, ebitda = isNum(y.ebit) && isNum(y.dep) ? y.ebit + Math.abs(y.dep) : NaN;
      const sharesAbs = isNum(y.shares) ? y.shares * su : NaN, ic = (isNum(y.eq) ? y.eq : NaN) + (isNum(debt) ? debt : 0) - (isNum(y.cash) ? y.cash : 0);
      const r = {
        y: y.y, gp, debt, fcf, ebitda, sharesAbs, gm: dv(gp, y.rev) * 100, om: dv(y.ebit, y.rev) * 100, nm: dv(y.ni, y.rev) * 100, roe: dv(y.ni, avg('eq')) * 100, roa: dv(y.ni, avg('ta')) * 100,
        roic: dv(isNum(y.ebit) ? y.ebit * 0.78 : NaN, ic) * 100, cr: dv(y.ca, y.cl), der: dv(debt, y.eq), icr: dv(y.ebit, Math.abs(y.int)), ndE: dv(isNum(debt) && isNum(y.cash) ? debt - y.cash : NaN, ebitda),
        fcfm: dv(fcf, y.rev) * 100, cfoNi: dv(y.ocf, y.ni), accr: dv(isNum(y.ni) && isNum(y.ocf) ? y.ni - y.ocf : NaN, y.ta) * 100, dso: dv(y.rec, y.rev) * 365,
        eps: isNum(y.ni) && sharesAbs > 0 ? y.ni * u / sharesAbs : NaN, bvps: isNum(y.eq) && sharesAbs > 0 ? y.eq * u / sharesAbs : NaN, dps: isNum(y.div) && sharesAbs > 0 ? Math.abs(y.div) * u / sharesAbs : NaN, payout: dv(isNum(y.div) ? Math.abs(y.div) : NaN, y.ni) * 100,
        revG: p ? (dv(y.rev, p.rev) - 1) * 100 : NaN, niG: p && p.ni > 0 ? (dv(y.ni, p.ni) - 1) * 100 : NaN, fcfG: p && isNum(p.ocf) && isNum(p.capex) && (p.ocf - Math.abs(p.capex)) > 0 ? (dv(fcf, p.ocf - Math.abs(p.capex)) - 1) * 100 : NaN
      };
      out.rows.push(r);
    });
    const R = out.rows, L = R[R.length - 1], P = R[R.length - 2];
    if (R.length >= 2 && R[R.length - 1].cfoNi < 0.7 && R[R.length - 2].cfoNi < 0.7) out.flags.push('Arus kas operasi < 70% laba bersih dua tahun berturut-turut (kualitas laba rendah).');
    if (P && isNum(L.dso) && isNum(P.dso) && L.dso > P.dso * 1.2) out.flags.push(`Hari piutang naik ${n0((L.dso / P.dso - 1) * 100)}% (piutang tumbuh lebih cepat dari pendapatan).`);
    if (P && isNum(L.gm) && isNum(P.gm) && L.gm < P.gm - 3) out.flags.push(`Margin kotor turun ${n1(P.gm - L.gm)} poin.`);
    if (R.length >= 2 && R.slice(-2).every((r) => isNum(r.fcf) && r.fcf < 0)) out.flags.push('Arus kas bebas negatif dua tahun berturut-turut.');
    if (isNum(L.icr) && L.icr < 2) out.flags.push(`Cakupan bunga ${n1(L.icr)}× (< 2×).`);
    if (P && isNum(L.sharesAbs) && isNum(P.sharesAbs) && L.sharesAbs > P.sharesAbs * 1.05) out.flags.push(`Saham beredar naik ${n1((L.sharesAbs / P.sharesAbs - 1) * 100)}% (dilusi).`);
    out.last = L; return out;
  };
  E.piotroski = (ys) => {
    if (!ys || ys.length < 2) return { insufficient: true, note: 'Butuh 2 tahun data.' };
    const c = ys[ys.length - 1], p = ys[ys.length - 2], has = (...v) => v.every(isNum);
    const lev = (y) => dv(isNum(y.ltd) ? y.ltd : y.debt, y.ta), cr = (y) => dv(y.ca, y.cl), gm = (y) => dv(isNum(y.gp) ? y.gp : isNum(y.rev) && isNum(y.cogs) ? y.rev - y.cogs : NaN, y.rev), at = (y) => dv(y.rev, y.ta), roa = (y) => dv(y.ni, y.ta);
    const T = [
      ['ROA positif', isNum(roa(c)) ? roa(c) > 0 : null], ['Arus kas operasi positif', isNum(c.ocf) ? c.ocf > 0 : null], ['ROA naik', has(roa(c), roa(p)) ? roa(c) > roa(p) : null],
      ['CFO > laba bersih', has(c.ocf, c.ni) ? c.ocf > c.ni : null], ['Leverage turun', has(lev(c), lev(p)) ? lev(c) < lev(p) : null], ['Rasio lancar naik', has(cr(c), cr(p)) ? cr(c) > cr(p) : null],
      ['Tidak ada saham baru', has(c.shares, p.shares) ? c.shares <= p.shares : null], ['Margin kotor naik', has(gm(c), gm(p)) ? gm(c) > gm(p) : null], ['Perputaran aset naik', has(at(c), at(p)) ? at(c) > at(p) : null]
    ].map(([name, ok]) => ({ name, ok }));
    const avail = T.filter((x) => x.ok !== null).length, score = T.filter((x) => x.ok === true).length, ratio = avail ? score / avail : NaN;
    return { score, avail, tests: T, label: !avail ? 'Tidak dapat dihitung' : ratio >= 0.77 ? 'Kuat' : ratio >= 0.43 ? 'Sedang' : 'Lemah' };
  };
  E.altman = (y) => { // Z'' non-manufaktur/EM; tidak berlaku untuk bank
    if (!y) return { insufficient: true };
    const tl = isNum(y.tl) ? y.tl : isNum(y.ta) && isNum(y.eq) ? y.ta - y.eq : NaN, need = { ca: y.ca, cl: y.cl, ta: y.ta, re: y.re, ebit: y.ebit, eq: y.eq, tl };
    const miss = Object.keys(need).filter((k) => !isNum(need[k])); if (miss.length) return { insufficient: true, miss };
    const x1 = (y.ca - y.cl) / y.ta, x2 = y.re / y.ta, x3 = y.ebit / y.ta, x4 = y.eq / tl, z = 6.56 * x1 + 3.26 * x2 + 6.72 * x3 + 1.05 * x4;
    return { z, x: [x1, x2, x3, x4], zone: z > 2.6 ? 'Aman' : z >= 1.1 ? 'Abu-abu' : 'Distress', tone: z > 2.6 ? 'up' : z >= 1.1 ? 'neutral' : 'down' };
  };
  E.beneish = (ys) => {
    if (!ys || ys.length < 2) return { insufficient: true, miss: ['2 tahun data'] };
    const c = ys[ys.length - 1], p = ys[ys.length - 2], gm = (y) => dv(isNum(y.gp) ? y.gp : isNum(y.rev) && isNum(y.cogs) ? y.rev - y.cogs : NaN, y.rev);
    const dbt = (y) => (isNum(y.ltd) ? y.ltd : y.debt), miss = [], need = (y, k, lab) => { if (!isNum(y[k])) miss.push(`${lab} ${y.y}`); };
    for (const y of [c, p]) { need(y, 'rev', 'Pendapatan'); need(y, 'rec', 'Piutang'); need(y, 'ca', 'Aset lancar'); need(y, 'ppe', 'Aset tetap'); need(y, 'ta', 'Total aset'); need(y, 'dep', 'Depresiasi'); need(y, 'sga', 'Beban umum'); need(y, 'cl', 'Liab. lancar'); if (!isNum(dbt(y))) miss.push(`Utang ${y.y}`); if (!isNum(gm(y))) miss.push(`Laba kotor ${y.y}`); }
    need(c, 'ni', 'Laba bersih'); need(c, 'ocf', 'Arus kas operasi');
    if (miss.length) return { insufficient: true, miss: [...new Set(miss)] };
    const dsri = (c.rec / c.rev) / (p.rec / p.rev), gmi = gm(p) / gm(c), aq = (y) => 1 - (y.ca + y.ppe) / y.ta, aqi = aq(c) / aq(p), sgi = c.rev / p.rev;
    const depi = (p.dep / (p.dep + p.ppe)) / (c.dep / (c.dep + c.ppe)), sgai = (c.sga / c.rev) / (p.sga / p.rev), lv = (y) => (y.cl + dbt(y)) / y.ta, lvgi = lv(c) / lv(p), tata = (c.ni - c.ocf) / c.ta;
    const m = -4.84 + 0.92 * dsri + 0.528 * gmi + 0.404 * aqi + 0.892 * sgi + 0.115 * depi - 0.172 * sgai + 4.679 * tata - 0.327 * lvgi;
    return { m, vars: { DSRI: dsri, GMI: gmi, AQI: aqi, SGI: sgi, DEPI: depi, SGAI: sgai, LVGI: lvgi, TATA: tata }, zone: m > -1.78 ? 'Indikasi manipulasi (zona merah)' : m > -2.22 ? 'Abu-abu' : 'Rendah', tone: m > -1.78 ? 'down' : m > -2.22 ? 'neutral' : 'up' };
  };

  /* ================= VALUASI (Bagian 7) ================= */
  E.valuation = (F, price, as = {}) => {
    const fu = E.fundamentals(F), R = fu.rows, L = R[R.length - 1], out = { notes: [], limits: [], assum: [] };
    if (!L) return { empty: true };
    const u = F.unit || 1e9, sh = L.sharesAbs, bank = F.sector === 'Bank';
    if (!(sh > 0)) { out.noShares = true; out.notes.push('Isi jumlah saham beredar untuk menghitung per saham.'); return out; }
    const ps = (x) => x * u / sh, N = as.N || 5, rs = as.r || [0.14, 0.12, 0.11], gts = as.gT || [0.03, 0.04, 0.05], gm = as.gmul || [0.5, 1, 1.3];
    const m = out.multiples = { per: dv(price, L.eps), pbv: dv(price, L.bvps), dy: dv(L.dps, price) * 100, pfcf: isNum(L.fcf) ? dv(price * sh, L.fcf * u) : NaN };
    const mcap = price * sh;
    const last = fu.raw[fu.raw.length - 1], cash = isNum(last.cash) ? last.cash : 0, debt = isNum(L.debt) ? L.debt : 0;
    m.evEbitda = isNum(L.ebitda) && L.ebitda > 0 ? (mcap + (debt - cash) * u) / (L.ebitda * u) : NaN;
    const cagr = (k) => { const a = fu.raw[0][k], b = last[k], yrs = last.y - fu.raw[0].y; return a > 0 && b > 0 && yrs >= 1 ? Math.pow(b / a, 1 / yrs) - 1 : NaN; };
    const g0 = isNum(as.g0) ? as.g0 : isNum(cagr('rev')) ? clamp(cagr('rev'), 0, 0.15) : 0.05;
    out.assum.push(`Pertumbuhan awal ${n1(g0 * 100)}%/tahun (${isNum(as.g0) ? 'input Anda' : isNum(cagr('rev')) ? 'CAGR pendapatan historis, dibatasi 0–15%' : 'asumsi default 5% — data historis kurang'}), menurun linear ke pertumbuhan terminal.`);
    const nig = cagr('ni'); m.peg = isNum(m.per) && isNum(nig) && nig > 0.01 ? m.per / (nig * 100) : NaN;
    const roe0 = isNum(L.roe) ? L.roe / 100 : NaN, payout = isNum(L.payout) ? clamp(L.payout / 100, 0, 1) : 0.3, rB = rs[1], gB = clamp(isNum(roe0) ? roe0 * (1 - payout) : 0.04, 0, 0.08);
    m.justPBV = isNum(roe0) && rB > gB ? (roe0 - gB) / (rB - gB) : NaN;
    // DCF (FCFE-style: arus kas bebas dikurangi utang bersih)
    let fcf0 = L.fcf; const posF = R.slice(-3).map((r) => r.fcf).filter((x) => isNum(x) && x > 0);
    if (!(fcf0 > 0) && posF.length) { fcf0 = mean(posF); out.assum.push('FCF terakhir ≤ 0: DCF memakai rata-rata FCF positif 3 tahun terakhir.'); }
    const dcf = (g, r, gT) => { if (!(fcf0 > 0) || r <= gT + 0.005) return NaN; let f = fcf0, pv = 0; for (let t = 1; t <= N; t++) { f *= 1 + (N > 1 ? g + (gT - g) * (t - 1) / (N - 1) : g); pv += f / Math.pow(1 + r, t); } pv += f * (1 + gT) / (r - gT) / Math.pow(1 + r, N); return ps(pv - (debt - cash)); };
    const ri = (roe, r) => { if (!isNum(roe) || !(L.bvps > 0)) return NaN; let bv = L.bvps, pv = 0; for (let t = 1; t <= N; t++) { const re = roe + (r - roe) * (t - 1) / Math.max(1, N - 1), eps = bv * re; pv += (re - r) * bv / Math.pow(1 + r, t); bv += eps * (1 - payout); } return L.bvps + pv; };
    const ddm = (g, r) => (L.dps > 0 && r > g + 0.01 ? L.dps * (1 + g) / (r - g) : NaN);
    out.scen = ['bear', 'base', 'bull'].map((k, i) => {
      const r = rs[i], gT = gts[i], g = g0 * gm[i], s = { k, r, gT, g };
      s.dcf = bank ? NaN : dcf(g, r, gT); s.ri = ri(isNum(roe0) ? roe0 * [0.85, 1, 1.1][i] : NaN, r); s.ddm = ddm(Math.min(gB * [0.6, 1, 1.2][i], r - 0.02), r);
      const vals = (bank ? [s.ri, s.ddm] : [s.dcf]).filter((x) => isNum(x) && x > 0); s.fair = vals.length ? mean(vals) : NaN;
      s.mos = isNum(s.fair) ? (s.fair - price) / s.fair * 100 : NaN; return s;
    });
    const base = out.scen[1]; out.fair = base.fair; out.mos = base.mos;
    if (!bank && isNum(base.dcf)) { const up = dcf(g0, rB + 0.01, gts[1]); out.sens = isNum(up) ? (up / base.dcf - 1) * 100 : NaN; }
    out.method = bank ? 'Residual income + DDM (bank: DCF berbasis FCF tidak sesuai)' : 'DCF arus kas bebas (3 skenario)';
    if (!isNum(out.fair)) out.notes.push(bank ? 'Nilai wajar bank butuh ROE, BVPS, dan dividen.' : 'DCF tidak dapat dihitung (FCF tidak positif / data kurang). Gunakan multiple relatif terhadap sektor.');
    out.limits.push('Nilai wajar adalah hasil asumsi (diskonto, pertumbuhan, terminal) — sangat sensitif; bukan prediksi harga.', 'Skenario default berlabel ASUMSI; ubah sesuai pandangan Anda.', 'Tidak memakai data peer/historis multiple karena tidak dimuat.');
    return out;
  };

  /* ================= SKOR 16 ASPEK (Bagian 25) ================= */
  E.ASPECTS = [['BQ', 'Business Quality'], ['FUND', 'Fundamental'], ['EQ', 'Earnings Quality'], ['FH', 'Financial Health'], ['VAL', 'Valuation'], ['GOV', 'Management & Governance'], ['FF', 'Foreign Flow'], ['BR', 'Broker Activity'], ['TECH', 'Technical Structure'], ['LIQ', 'Liquidity'], ['IND', 'Industry Outlook'], ['NEWS', 'News & Catalyst'], ['RISK', 'Risk Profile'], ['MKT', 'Market Regime'], ['RS', 'Relative Strength'], ['EVT', 'Event Calendar']];
  const WK = ['BQ', 'FUND', 'EQ', 'FH', 'VAL', 'GOV', 'FF', 'BR', 'TECH', 'LIQ', 'IND', 'NEWS', 'RISK', 'MKT', 'RS', 'EVT'], wo = (a) => { const t = a.reduce((x, y) => x + y, 0); return Object.fromEntries(WK.map((k, i) => [k, a[i] * 100 / t])); };
  E.WEIGHTS = { investasi: wo([12, 12, 10, 10, 14, 8, 4, 3, 4, 5, 7, 4, 7, 3, 2, 1]), position: wo([9, 10, 8, 8, 11, 6, 8, 6, 10, 5, 6, 6, 7, 5, 6, 2]), swing: wo([3, 4, 3, 4, 4, 3, 12, 12, 22, 8, 4, 9, 12, 7, 9, 3]), trading: wo([1, 2, 1, 2, 2, 2, 12, 14, 28, 14, 0, 10, 12, 8, 10, 3]) };
  E.GOALS = { trading: 'Trading', swing: 'Swing', position: 'Position / evaluasi', investasi: 'Investasi jangka panjang' };
  E.SECTOR_MULT = { Komoditas: { IND: 1.6, RISK: 1.2 }, Bank: { FH: 1.3, GOV: 1.2, VAL: 1.1 }, Teknologi: { BQ: 1.2, FH: 1.3, VAL: 0.8 }, Properti: { FH: 1.2, IND: 1.3 } };
  E.weightsFor = (goal, sector) => { const W = Object.assign({}, E.WEIGHTS[goal] || E.WEIGHTS.swing), M = E.SECTOR_MULT[sector] || {}; for (const k in M) W[k] *= M[k]; const LM = E.LEARN && E.LEARN.on !== false ? E.LEARN.mult : null; if (LM) for (const k in LM) if (W[k] > 0 && LM[k] > 0) W[k] *= LM[k]; const t = sum(Object.values(W)); for (const k in W) W[k] = W[k] / t * 100; return W; };
  const totalFor = (scores, goal, sector) => { const W = E.weightsFor(goal, sector), a = WK.filter((k) => isNum(scores[k]) && W[k] > 0), wa = sum(a.map((k) => W[k])); return { total: wa ? sum(a.map((k) => W[k] * scores[k])) / wa : NaN, coverage: wa }; };
  E.scoreAspects = (scores, goal = 'swing', sector = '') => {
    const W = E.weightsFor(goal, sector), { total, coverage } = totalFor(scores, goal, sector);
    const rows = E.ASPECTS.map(([k, name]) => ({ k, name, w: W[k], s: isNum(scores[k]) ? scores[k] : null, contrib: isNum(scores[k]) ? W[k] * scores[k] / 100 : null }));
    const avail = rows.filter((r) => r.s != null && r.w > 0), miss = rows.filter((r) => r.s == null && r.w > 0);
    const out = { total, coverage, rows, missing: miss.map((r) => r.name), goal, sector };
    out.conf = !isNum(total) ? 'Tidak ada' : coverage >= 85 ? 'Tinggi' : coverage >= 60 ? 'Sedang' : 'Rendah';
    out.pros = [...avail].filter((r) => r.s >= 65).sort((a, b) => b.w * b.s - a.w * a.s).slice(0, 4).map((r) => `${r.name} ${n0(r.s)}`);
    out.cons = [...avail].filter((r) => r.s < 45).sort((a, b) => b.w * (100 - b.s) - a.w * (100 - a.s)).slice(0, 4).map((r) => `${r.name} ${n0(r.s)}`);
    out.suit = Object.fromEntries(Object.keys(E.WEIGHTS).map((g) => [g, totalFor(scores, g, sector).total]));
    out.category = E.categorize(scores, total, coverage);
    return out;
  };
  E.categorize = (S, total, coverage) => {
    if (!isNum(total) || coverage < 50) return { name: null, note: 'Cakupan data < 50% — rekomendasi tidak dipaksakan. Lengkapi data terlebih dulu.' };
    const av = (...k) => { const v = k.map((x) => S[x]).filter(isNum); return v.length ? mean(v) : NaN; }, fund = av('BQ', 'FUND', 'EQ', 'FH'), tech = S.TECH, risk = S.RISK;
    const low = (k, x) => isNum(S[k]) && S[k] <= x;
    if (total < 40 || low('EQ', 25) || low('FH', 25) || low('GOV', 25)) return { name: 'Avoid Based on Current Evidence', note: 'Skor total rendah atau ada aspek kritis (kualitas laba/kesehatan keuangan/tata kelola) sangat lemah.', tone: 'down' };
    if (low('VAL', 30) && (isNaN(fund) || fund >= 50)) return { name: 'Overvalued', note: 'Valuasi sangat mahal terhadap nilai wajar hitungan.', tone: 'down' };
    if ((isNum(risk) && risk < 40) || (isNum(fund) && fund < 45 && isNum(tech) && tech >= 55)) return { name: 'Speculative / High Risk', note: 'Profil risiko tinggi atau harga naik tanpa dukungan fundamental.', tone: 'warn' };
    if (isNum(fund) && fund >= 65 && isNum(tech) && tech < 45) return { name: 'Fundamentally Strong, Technically Weak', note: 'Bisnis kuat tetapi struktur harga belum mendukung — tunggu konfirmasi teknikal.', tone: 'neutral' };
    if (total >= 75 && coverage >= 70 && !WK.some((k) => low(k, 35)) && (!isNum(tech) || tech >= 55)) return { name: 'Strong Candidate for Further Research', note: 'Skor tinggi dan merata dengan cakupan data memadai — lanjutkan riset mendalam, bukan sinyal beli.', tone: 'up' };
    if (total >= 62) return { name: 'Attractive Watchlist', note: 'Layak dipantau; tunggu setup/valuasi yang sesuai.', tone: 'up' };
    return { name: null, note: 'Bukti belum cukup untuk kategori tegas — jangan memaksakan rekomendasi.' };
  };
  E.aspectScores = (c) => {
    const S = {}, A = c.A && !c.A.insufficient ? c.A : null, q = c.quant && !c.quant.insufficient ? c.quant : null, fu = c.fund, man = c.manual || {};
    if (A) S.TECH = A.score;
    const r5 = (x) => (isNum(x) ? clamp((x - 1) / 4 * 100, 0, 100) : null);
    S.BQ = r5(man.bq); S.IND = r5(man.ind);
    /* perkiraan OTOMATIS bila penilaian manual kosong (dibatasi 25–80 agar tidak ekstrem; ditandai di c.autoAsp) */
    c.autoAsp = {};
    if (!isNum(S.BQ) && fu && fu.rows.length >= 2) {
      const rs = fu.rows.slice(-4), roe = rs.map((x) => x.roe).filter(isNum), gm = rs.map((x) => x.gm).filter(isNum), rg = rs.map((x) => x.revG).filter(isNum), nm = rs.map((x) => x.nm).filter(isNum), parts = [];
      if (roe.length >= 2) parts.push(clamp(mean(roe) * 4, 0, 100));
      if (gm.length >= 3) { const m = mean(gm), sd = Math.sqrt(mean(gm.map((x) => (x - m) * (x - m)))); parts.push(clamp(100 - sd * 8, 0, 100)); }
      if (rg.length >= 2) parts.push(clamp(50 + mean(rg) * 3, 0, 100));
      if (nm.length >= 2) parts.push(nm.filter((x) => x > 0).length / nm.length * 100);
      if (parts.length >= 2) { S.BQ = clamp(mean(parts), 25, 80); c.autoAsp.BQ = `dari ${rs.length} tahun laporan: ROE rata-rata ${roe.length ? n0(mean(roe)) + '%' : '–'}, konsistensi margin, pertumbuhan pendapatan, tahun laba`; }
    }
    if (!isNum(S.IND) && c.indAuto && isNum(c.indAuto.score)) { S.IND = clamp(c.indAuto.score, 25, 80); c.autoAsp.IND = c.indAuto.why; } S.GOV = r5(man.gov); if (isNum(S.GOV) && c.govFlags) S.GOV = clamp(S.GOV - 15 * c.govFlags, 0, 100);
    if (c.adv > 0) { const b = c.adv / 1e9; S.LIQ = b >= 50 ? 100 : b >= 10 ? 80 : b >= 2 ? 60 : b >= 0.5 ? 35 : 10; }
    if (q) { const vs = clamp(100 - (q.vol - 15) * 2, 0, 100), ds = clamp(100 - (-q.dd.mdd - 10) * 2, 0, 100), ws = q.var ? clamp(100 - (-q.var.var - 1) * 20, 0, 100) : vs; S.RISK = 0.4 * vs + 0.4 * ds + 0.2 * ws; }
    if (fu && fu.rows.length) {
      const L = fu.last, P = fu.rows[fu.rows.length - 2], bank = c.sector === 'Bank', parts = [];
      if (isNum(L.roe)) parts.push(clamp(L.roe * 5, 0, 100)); if (isNum(L.revG)) parts.push(clamp(50 + L.revG * 3, 0, 100));
      if (P && isNum(L.nm) && isNum(P.nm)) parts.push(clamp(50 + (L.nm - P.nm) * 5, 0, 100)); if (isNum(L.nm)) parts.push(L.nm > 0 ? 80 : 20);
      if (parts.length) S.FUND = mean(parts);
      const e = [];
      if (isNum(L.cfoNi)) e.push(L.cfoNi >= 1 ? 100 : L.cfoNi >= 0.8 ? 75 : L.cfoNi >= 0.5 ? 40 : L.cfoNi >= 0 ? 20 : 0);
      if (isNum(L.accr)) e.push(clamp(100 - Math.max(0, L.accr) * 8, 0, 100));
      const bn = c.beneish; if (bn && !bn.insufficient) e.push(bn.m <= -2.22 ? 90 : bn.m <= -1.78 ? 50 : 15);
      if (e.length) { S.EQ = mean(e); if (bn && !bn.insufficient && bn.m > -1.78) S.EQ = Math.min(S.EQ, 30); }
      const h = [];
      if (!bank) {
        if (c.altman && !c.altman.insufficient) h.push(c.altman.z > 2.6 ? 95 : c.altman.z >= 1.1 ? 50 : 15);
        if (isNum(L.der)) h.push(L.der <= 0.5 ? 100 : L.der <= 1 ? 75 : L.der <= 2 ? 40 : 10); if (isNum(L.icr)) h.push(L.icr >= 5 ? 100 : L.icr >= 2 ? 55 : L.icr >= 1 ? 25 : 0); if (isNum(L.cr)) h.push(L.cr >= 1.5 ? 100 : L.cr >= 1 ? 60 : 20);
      } else if (c.bankKpi) { const k = c.bankKpi; if (isNum(k.car)) h.push(k.car >= 20 ? 100 : k.car >= 15 ? 70 : k.car >= 12 ? 45 : 20); if (isNum(k.npl)) h.push(k.npl <= 2 ? 100 : k.npl <= 3 ? 75 : k.npl <= 5 ? 35 : 10); }
      if (h.length) S.FH = mean(h);
    }
    const v = c.val; if (v && isNum(v.mos)) S.VAL = clamp(50 + v.mos, 5, 95);
    else if (v && v.multiples && isNum(v.multiples.per) && v.multiples.per > 0) { const p = v.multiples.per; S.VAL = p <= 10 ? 75 : p <= 15 ? 62 : p <= 25 ? 42 : p <= 40 ? 25 : 12; }
    const f = c.flow; if (f && !f.insufficient && isNum(f.posRatio)) S.FF = clamp(20 + 80 * f.posRatio + (f.win[20] > 0 ? 5 : -5), 0, 100);
    const b = c.broker; if (b && !b.empty) { S.BR = { 'Strong Accumulation': 90, Accumulation: 72, Netral: 50, Distribution: 30, 'Strong Distribution': 12 }[b.label]; const bc = c.brokerCons; if (bc && bc.label === 'Konsisten akumulasi') S.BR = Math.min(100, S.BR + 5); else if (bc && bc.label === 'Konsisten distribusi') S.BR = Math.max(0, S.BR - 5); }
    const nw = c.news; if (nw && nw.n > 0) S.NEWS = clamp(50 + 50 * nw.idx - Math.min(20, nw.dilution.length * 10) + Math.min(10, nw.confirmed.filter((x) => x.s > 0.2).length * 5), 0, 100);
    /* PROKSI otomatis untuk tata kelola, aliran asing, aktivitas broker bila tidak diisi (bukan data sebenarnya; dibatasi sempit) */
    if (!isNum(S.GOV)) {
      const sig = [], ni = c.news && c.news.items ? c.news.items : [], red = ni.filter((x) => (x.tags || []).some((t) => ['suspensi', 'pkpu', 'delisting'].includes(t.id)) || /sanksi|gugatan|korupsi|penipuan|manipulasi|pailit|disclaimer|tidak menyatakan pendapat|denda/i.test(x.title || ''));
      let g = 60, have = false;
      const bn = c.beneish; if (bn && !bn.insufficient) { have = true; if (bn.m <= -2.22) { g += 10; sig.push('laporan keuangan lolos uji manipulasi (Beneish)'); } else if (bn.m > -1.78) { g -= 25; sig.push('uji Beneish menandai risiko manipulasi laporan'); } }
      if (c.fundFlags && c.fundFlags.some((f) => /dilusi/i.test(f))) { have = true; g -= 10; sig.push('saham beredar naik >5% setahun (dilusi)'); }
      if (c.altman && !c.altman.insufficient && c.altman.zone === 'Distress') { g -= 10; sig.push('risiko kebangkrutan tinggi (Altman)'); }
      if (c.news && c.news.n > 0) { have = true; if (red.length) { g -= Math.min(40, 20 * red.length); sig.push(red.length + ' berita bernada sanksi/suspensi/gugatan'); } else sig.push('tidak ada berita sanksi/suspensi dalam 90 hari'); }
      if (have) { S.GOV = clamp(g, 25, 75); c.autoAsp.GOV = 'proksi dari: ' + sig.join('; ') + ' — bukan penilaian manajemen sesungguhnya'; }
    }
    const bb = c.bars, nb = bb ? bb.length : 0;
    if (nb >= 40 && A) {
      if (!isNum(S.FF)) { let up = 0, tot = 0; for (let i = nb - 20; i < nb; i++) { const v = bb[i].v || 0; tot += v; if (bb[i].c >= bb[i - 1].c) up += v; } const L = A.last || {};
        if (tot > 0) { const ur = up / tot; S.FF = clamp(50 + (L.obv > L.obvMA ? 10 : -10) + (ur - 0.5) * 60, 35, 65); c.autoAsp.FF = `proksi dari harga & volume (${Math.round(ur * 100)}% volume 20 hari terjadi saat harga naik, OBV ${L.obv > L.obvMA ? 'di atas' : 'di bawah'} rata-ratanya) — BUKAN data jual-beli asing sebenarnya`; } }
      if (!isNum(S.BR)) { const L = A.last || {}, a = A.adl, vw = L.vwap; if (a && a.length > 21 && isNum(vw)) { const sl = a[a.length - 1] - a[a.length - 21], up = sl > 0, ab = L.c > vw; S.BR = clamp(50 + (up ? 10 : -10) + (ab ? 8 : -8), 35, 65); c.autoAsp.BR = `proksi dari akumulasi/distribusi harga-volume (${up ? 'naik' : 'turun'} 20 hari) dan posisi terhadap VWAP (${ab ? 'di atas' : 'di bawah'}) — BUKAN broker summary sebenarnya`; } }
    }
    if (c.mkt && isNum(c.mkt.score)) { S.MKT = c.mkt.score; (c.calcAsp = c.calcAsp || {}).MKT = c.mkt.why; }
    if (c.rs && isNum(c.rs.score)) { S.RS = c.rs.score; (c.calcAsp = c.calcAsp || {}).RS = c.rs.why; }
    if (c.evt && isNum(c.evt.score)) { S.EVT = c.evt.score; (c.calcAsp = c.calcAsp || {}).EVT = c.evt.why; }
    for (const k in S) if (!isNum(S[k])) delete S[k];
    return S;
  };

  /* ================= MATRIKS RISIKO (Bagian 17) ================= */
  E.RISK_TYPES = [
    ['business', 'Business Risk', 'Model bisnis, persaingan, disrupsi'], ['financial', 'Financial Risk', 'Utang, arus kas, kemampuan bayar bunga'], ['liquidity', 'Liquidity Risk', 'Nilai transaksi harian, kemudahan keluar'], ['market', 'Market Risk', 'Volatilitas, drawdown, korelasi pasar'],
    ['operational', 'Operational Risk', 'Gangguan operasi, K3, rantai pasok'], ['regulatory', 'Regulatory Risk', 'Perubahan aturan/tarif/perizinan'], ['governance', 'Governance Risk', 'Pengendali, transaksi pihak berelasi, kualitas laporan'], ['legal', 'Legal Risk', 'Gugatan, sanksi, sengketa'],
    ['currency', 'Currency Risk', 'Pendapatan/utang dalam valuta asing'], ['rate', 'Interest Rate Risk', 'Sensitivitas biaya bunga & valuasi'], ['commodity', 'Commodity Risk', 'Ketergantungan harga komoditas'], ['customer', 'Customer Concentration Risk', 'Porsi pelanggan terbesar'],
    ['supplier', 'Supplier Concentration Risk', 'Ketergantungan pemasok tunggal'], ['dilution', 'Dilution Risk', 'Right issue, placement, waran'], ['valuation', 'Valuation Risk', 'Harga sudah mencerminkan ekspektasi tinggi'], ['execution', 'Execution Risk', 'Proyek/ekspansi/akuisisi gagal dieksekusi'], ['geopolitical', 'Geopolitical Risk', 'Konflik, perang dagang, sanksi']
  ].map(([id, name, hint]) => ({ id, name, hint }));
  E.riskLevel = (p, i) => { if (!p || !i) return null; const x = p * i; return x >= 6 ? 'Tinggi' : x >= 3 ? 'Sedang' : 'Rendah'; };
  E.riskAuto = (c) => {
    const o = {}, q = c.quant && !c.quant.insufficient ? c.quant : null, set = (id, p, i, why) => { o[id] = { p, i, why }; };
    if (q) { set('market', q.vol >= 45 ? 3 : q.vol >= 28 ? 2 : 1, q.dd.mdd <= -45 ? 3 : 2, `Volatilitas ${n0(q.vol)}%/tahun; drawdown maks ${n0(q.dd.mdd)}%`); }
    if (c.adv > 0) { const b = c.adv / 1e9; set('liquidity', b < 1 ? 3 : b < 5 ? 2 : 1, b < 1 ? 3 : 2, `Nilai transaksi rata-rata ${E.rpShort(c.adv)}/hari`); }
    if (c.val && isNum(c.val.mos)) set('valuation', c.val.mos < 0 ? 3 : c.val.mos < 20 ? 2 : 1, 2, `Margin of safety ${n0(c.val.mos)}% terhadap nilai wajar hitungan`);
    const nd = c.news && c.news.dilution ? c.news.dilution.length : 0, sg = c.fundFlags && c.fundFlags.some((f) => /dilusi/i.test(f));
    if (nd || sg) set('dilution', nd ? 3 : 2, 2, nd ? `${nd} berita aksi korporasi yang berpotensi dilusi` : 'Saham beredar naik > 5% setahun');
    if (c.altman && !c.altman.insufficient) set('financial', c.altman.zone === 'Distress' ? 3 : c.altman.zone === 'Abu-abu' ? 2 : 1, c.altman.zone === 'Distress' ? 3 : 2, `Altman Z'' ${n1(c.altman.z)} (${c.altman.zone})`);
    if (isNum(c.manual && c.manual.gov)) set('governance', c.manual.gov <= 2 ? 3 : c.manual.gov === 3 ? 2 : 1, 2, `Penilaian tata kelola Anda ${c.manual.gov}/5`);
    if (c.sector === 'Komoditas') set('commodity', 2, 3, 'Sektor komoditas — pendapatan mengikuti harga');
    if (c.sector === 'Bank') set('rate', 2, 2, 'Bank sensitif terhadap suku bunga & kualitas kredit');
    return o;
  };

  /* ================= RED TEAM (Bagian 26) ================= */
  E.RED_QS = ['Apa kemungkinan analisis ini salah?', 'Data apa yang belum tersedia?', 'Apa argumen terkuat untuk tidak membeli saham ini?', 'Apakah ada berita negatif yang belum diperhitungkan?', 'Apakah valuasi sudah terlalu optimistis?', 'Apakah foreign flow hanya sementara?', 'Apakah broker summary dapat disalahartikan?', 'Apakah terdapat risiko dilusi?', 'Apakah ada ketergantungan pada satu pelanggan atau komoditas?', 'Apa yang bisa membuat seluruh tesis investasi batal?'];
  E.redTeam = (c) => {
    const sc = c.score || {}, S = c.scores || {}, qs = E.RED_QS, A = c.A && !c.A.insufficient ? c.A : null, out = [];
    const push = (i, a, flag) => out.push({ q: qs[i], a, flag });
    const fundAvg = (() => { const v = ['BQ', 'FUND', 'EQ', 'FH'].map((k) => S[k]).filter(isNum); return v.length ? mean(v) : NaN; })();
    push(0, `Cakupan data ${n0(sc.coverage || 0)}% (keyakinan ${sc.conf || '–'}). ` + (isNum(fundAvg) && isNum(S.TECH) && Math.abs(fundAvg - S.TECH) > 30 ? `Fundamental (${n0(fundAvg)}) dan teknikal (${n0(S.TECH)}) berselisih jauh — sinyal bertentangan. ` : '') + 'Skor memakai ambang heuristik dan data yang Anda muat; satu data buruk yang belum dimuat dapat membalik kesimpulan.', (sc.coverage || 0) < 70 ? 'warn' : 'ok');
    push(1, sc.missing && sc.missing.length ? 'Belum ada: ' + sc.missing.join(', ') + '.' : 'Semua aspek berbobot sudah terisi (tetap periksa kualitas sumbernya).', sc.missing && sc.missing.length ? 'warn' : 'ok');
    const worst = (sc.rows || []).filter((r) => r.s != null && r.w > 0).sort((a, b) => (a.s - 50) * a.w - (b.s - 50) * b.w)[0];
    push(2, worst ? `Aspek terlemah berbobot: ${worst.name} (${n0(worst.s)}). ` + (A && A.struct.trend === 'down' ? 'Struktur harga masih downtrend. ' : '') + ((c.val && isNum(c.val.mos) && c.val.mos < 0) ? 'Harga di atas nilai wajar hitungan.' : '') : 'Belum ada aspek berskor.', worst && worst.s < 45 ? 'warn' : 'ok');
    const nw = c.news; push(3, !nw || !nw.n ? 'Tidak ada berita dimuat — periksa keterbukaan informasi IDX/OJK dan berita 90 hari terakhir sebelum bertindak.' : nw.negative.length ? `${nw.negative.length} berita bernada negatif: ` + nw.negative.slice(0, 3).map((x) => x.title).join(' | ') : `${nw.n} berita dimuat, tidak ada yang sangat negatif — tetap cek yang belum Anda masukkan.`, !nw || !nw.n || (nw.negative && nw.negative.length) ? 'warn' : 'ok');
    const v = c.val; push(4, v && isNum(v.fair) ? `Nilai wajar basis Rp${n0(v.fair)} (MoS ${n0(v.mos)}%). ` + (isNum(v.sens) ? `Menaikkan diskonto 1 poin mengubah nilai wajar ${n1(v.sens)}%. ` : '') + 'Asumsi pertumbuhan/terminal adalah tebakan terstruktur; uji skenario bear.' : 'Belum ada nilai wajar — valuasi tidak bisa dinilai optimis/pesimis. Isi data fundamental.', v && isNum(v.mos) && v.mos < 20 ? 'warn' : v && isNum(v.fair) ? 'ok' : 'unknown');
    const f = c.flow; push(5, !f || f.insufficient ? `Data foreign flow ${f ? f.n : 0} hari — tidak cukup untuk menyimpulkan.` : `${f.label}. ` + (f.warn.join(' ') || 'Arus asing bisa berbalik cepat (rebalancing indeks, sentimen global); jangan menjadikannya satu-satunya alasan.'), !f || f.insufficient || f.warn.length ? 'warn' : 'ok');
    push(6, 'Satu kode broker memuat banyak nasabah (ritel, institusi, asing); net buy bisa berupa pindah kustodian/crossing. ' + (c.broker && !c.broker.empty ? c.broker.warn.join(' ') : 'Broker summary belum dimuat.'), 'warn');
    const dl = nw && nw.dilution ? nw.dilution.length : 0, fl = (c.fundFlags || []).filter((x) => /dilusi|arus kas bebas negatif|cakupan bunga/i.test(x));
    push(7, dl || fl.length ? [dl ? `${dl} berita berpotensi dilusi.` : '', ...fl].filter(Boolean).join(' ') : 'Tidak ada indikasi dilusi dari data yang dimuat; arus kas bebas negatif + utang tinggi biasanya mendahului penerbitan saham baru — pantau.', dl || fl.length ? 'warn' : 'unknown');
    push(8, c.sector === 'Komoditas' ? 'Ya — sektor komoditas: pendapatan & laba sangat bergantung harga komoditas dan siklusnya.' : 'Konsentrasi pelanggan/pemasok tidak dapat dinilai dari data yang dimuat; cek laporan tahunan (pelanggan > 10% pendapatan wajib diungkap).', c.sector === 'Komoditas' ? 'warn' : 'unknown');
    const inv = []; if (A && A.struct.lastLow) inv.push(`close di bawah swing low ${n0(A.struct.lastLow.price)}`); if (A && isNum(A.last.ma50)) inv.push(`close berturut-turut di bawah MA50 (${n0(A.last.ma50)})`); inv.push('berita dilusi/suspensi/PKPU', 'arus kas operasi < laba bersih berulang', 'tesis fundamental yang menjadi alasan membeli tidak lagi berlaku');
    push(9, 'Tesis batal bila: ' + inv.join('; ') + '.', 'ok');
    return out;
  };

  /* ================= PAKET DATA & PROMPT MASTER (Bagian 28) ================= */
  const rowTxt = (a) => a.map((x) => (isNum(x) ? (Math.abs(x) >= 1000 ? n0(x) : n2(x)) : '–')).join(' | ');
  E.dataPack = (c) => {
    const L = [], H = (h) => L.push('\n## ' + h), now = c.now, bars = c.bars || [];
    L.push(`PAKET DATA — dibuat Meja Trading, ${now ? E.fmtDateLong(now) + ' ' + E.hm(now) + ' WIB' : ''}`);
    L.push(`Kode: ${c.code || '–'} | Sumber harga: ${c.label || '–'}${c.label === 'SIMULASI' ? ' — DATA SIMULASI, BUKAN HARGA PASAR; jangan dipakai sebagai fakta' : ''}`);
    if (!bars.length) { L.push('DATA HARGA TIDAK TERSEDIA'); return L.join('\n'); }
    const A = c.A && !c.A.insufficient ? c.A : null, last = bars[bars.length - 1];
    H('Harga & bar terakhir (tanggal | open | high | low | close | volume)');
    bars.slice(-25).forEach((b) => L.push(`${E.ymd(b.t)}${b.t % E.DAY ? ' ' + E.hm(b.t) : ''} | ${rowTxt([b.o, b.h, b.l, b.c, b.v])}`));
    L.push(`Jumlah bar tersedia: ${bars.length} (${E.ymd(bars[0].t)} s.d. ${E.ymd(last.t)})${c.fresh ? ' — ' + c.fresh.label : ''}`);
    if (A) {
      const l = A.last; H('Teknikal (harian)');
      L.push(`Close ${n0(l.c)} (${E.pct(l.chg * 100, 2)}); MA5/10/20/50/100/200: ${rowTxt([l.ma5, l.ma10, l.ma20, l.ma50, l.ma100, l.ma200])}`);
      L.push(`RSI14 ${n1(l.rsi)}; MACD ${n2(l.macd)} sinyal ${n2(l.sig)} hist ${n2(l.hist)}; Stoch %K/%D ${n0(l.k)}/${n0(l.d)}; ADX ${n0(l.adx)} (+DI ${n0(l.pdi)} / −DI ${n0(l.mdi)}); CCI ${n0(l.cci)}; ATR ${n0(l.atr)} (${n1(l.atrPct)}%)`);
      L.push(`Bollinger atas/tengah/bawah ${rowTxt([l.bbUp, l.bbMid, l.bbLo])}; lebar persentil ${isNum(l.bwPct) ? n0(l.bwPct * 100) : '–'}; OBV vs MA20: ${l.obv > l.obvMA ? 'di atas' : 'di bawah'}; MFI ${n0(l.mfi)}; volume ${n1(l.volRatio)}× rata-rata 20 hari`);
      L.push(`Struktur: ${A.struct.label}${A.struct.choch ? '; CHoCH ' + A.struct.choch.dir : ''}${A.struct.bos ? '; BOS ' + A.struct.bos.dir : ''}; High 52M ${n0(l.hi52)} (${n1(l.fromHi)}%), Low 52M ${n0(l.lo52)}`);
      const nr = E.nearest(A.levels, l.c, 3); L.push(`Support: ${nr.sup.map((x) => n0(x.price) + ' (' + x.touches + '×)').join(', ') || '–'}; Resistance: ${nr.res.map((x) => n0(x.price) + ' (' + x.touches + '×)').join(', ') || '–'}`);
      L.push(`Zona demand: ${A.zones.demand.map((z) => n0(z.lo) + '–' + n0(z.hi)).join(', ') || '–'}; supply: ${A.zones.supply.map((z) => n0(z.lo) + '–' + n0(z.hi)).join(', ') || '–'}`);
      L.push(`Pola candle: ${A.patterns.map((p) => p.name).join(', ') || '–'}; persilangan: ${A.cross.map((x) => x.name).join(', ') || '–'}; skor teknikal ${A.score}/100 (${A.trend})`);
    }
    const q = c.quant && !c.quant.insufficient ? c.quant : null;
    if (q) { H('Kuantitatif'); L.push(`Return 1B/3B/6B/1T/YTD: ${rowTxt([q.perf['1M'], q.perf['3M'], q.perf['6M'], q.perf['1T'], q.perf.YTD])}%; vol tahunan ${n1(q.vol)}% (20h ${n1(q.vol20)}%, 60h ${n1(q.vol60)}%); Sharpe ${n2(q.sharpe)}; Sortino ${n2(q.sortino)}; MDD ${n1(q.dd.mdd)}% (saat ini ${n1(q.dd.current)}%); VaR95 ${q.var ? n2(q.var.var) : '–'}%; beta ${q.beta ? n2(q.beta.beta) : 'tidak tersedia (IHSG belum dimuat)'}`); }
    if (c.plans && c.plans.length) { H('Rencana entry (dihitung aplikasi)'); c.plans.forEach((p) => L.push(`${p.name}: ` + (p.need ? 'DATA TIDAK CUKUP — ' + p.need : p.best ? `${p.best.name} — zona ${n0(p.best.zone[0])}–${n0(p.best.zone[1])}, entry ${n0(p.best.entry)}, stop ${n0(p.best.stop)}, target ${p.best.targets.map((t) => n0(t.px)).join('/')}, R/R ${n1(p.best.rr)}, status: ${p.best.statusText}` : 'tidak ada setup yang memenuhi syarat'))); }
    const fu = c.fund; H('Fundamental');
    if (fu && fu.rows.length) {
      L.push(`Satuan: Rp ${c.fundUnit || 'miliar'}; tahun ${fu.rows.map((r) => r.y).join(', ')}`);
      [['Pendapatan', 'rev'], ['Laba bersih', 'ni']].forEach(([n, k]) => L.push(`${n}: ${fu.raw.map((y) => (isNum(y[k]) ? n0(y[k]) : '–')).join(' | ')}`));
      [['Margin kotor %', 'gm'], ['Margin usaha %', 'om'], ['Margin bersih %', 'nm'], ['ROE %', 'roe'], ['DER', 'der'], ['Cakupan bunga', 'icr'], ['CFO/Laba', 'cfoNi'], ['FCF', 'fcf'], ['EPS', 'eps'], ['BVPS', 'bvps']].forEach(([n, k]) => L.push(`${n}: ${fu.rows.map((r) => (isNum(r[k]) ? n1(r[k]) : '–')).join(' | ')}`));
      if (c.pio && !c.pio.insufficient) L.push(`Piotroski F ${c.pio.score}/${c.pio.avail} (${c.pio.label})`); if (c.altman && !c.altman.insufficient) L.push(`Altman Z'' ${n2(c.altman.z)} (${c.altman.zone})`); if (c.beneish && !c.beneish.insufficient) L.push(`Beneish M ${n2(c.beneish.m)} (${c.beneish.zone})`);
      fu.flags.forEach((f) => L.push('Catatan: ' + f));
    } else L.push('DATA TIDAK TERSEDIA (belum diisi).');
    const v = c.val; H('Valuasi');
    if (v && v.scen) { L.push(`Metode: ${v.method}. Per/PBV/dividen yield: ${rowTxt([v.multiples.per, v.multiples.pbv, v.multiples.dy])}; EV/EBITDA ${n1(v.multiples.evEbitda)}`); v.scen.forEach((s) => L.push(`Skenario ${s.k} (ASUMSI r=${n1(s.r * 100)}% gT=${n1(s.gT * 100)}% g=${n1(s.g * 100)}%): DCF ${n0(s.dcf)}; RI ${n0(s.ri)}; DDM ${n0(s.ddm)}; nilai wajar ${n0(s.fair)}; MoS ${n0(s.mos)}%`)); v.assum.forEach((a) => L.push('Asumsi: ' + a)); } else L.push('DATA TIDAK TERSEDIA.');
    const f = c.flow; H('Foreign flow'); if (f && f.n) { L.push(`Hari data ${f.n}; net 1/5/10/20/60/YTD: ${[1, 5, 10, 20, 60].map((w) => (f.win[w] == null ? '–' : n1(f.win[w]))).join(' / ')} / ${n1(f.ytd)}; streak ${f.streak}; label: ${f.label || 'data belum cukup'}`); } else L.push('DATA TIDAK TERSEDIA.');
    const b = c.broker; H('Broker summary'); if (b && !b.empty) { L.push(`Periode ${b.period || '–'}: ${b.label}${b.pattern ? ' — ' + b.pattern : ''}; imbalance ${n2(b.imb)}; top3 beli ${n0(b.top3Buy * 100)}% / jual ${n0(b.top3Sell * 100)}%; rata-rata beli ${n0(b.avgBuy)} vs jual ${n0(b.avgSell)}; net asing/BUMN/domestik (lot): ${n0(b.split.asing.net)}/${n0(b.split.bumn.net)}/${n0(b.split.domestik.net)}`); L.push('Net terbesar: ' + b.byBroker.slice(0, 3).map((x) => `${x.code} ${n0(x.net)}`).join(', ') + '; terendah: ' + b.byBroker.slice(-3).map((x) => `${x.code} ${n0(x.net)}`).join(', ')); } else L.push('DATA TIDAK TERSEDIA.');
    const nw = c.news; H('Berita & aksi korporasi'); if (nw && nw.n) { L.push(`Indeks sentimen ${n2(nw.idx)} (${nw.label}); ${nw.n} berita; terkonfirmasi ${nw.confirmed.length}, spekulatif ${nw.speculative.length}, berpotensi dilusi ${nw.dilution.length}`); nw.items.slice(0, 15).forEach((x) => L.push(`${E.ymd(x.t)} | ${x.src || '–'} | ${x.title} | ${x.tags.map((t) => t.name).join(', ') || '–'} | ${x.cat}`)); } else L.push('DATA TIDAK TERSEDIA.');
    if (c.pos) { H('Posisi saat ini'); L.push(`Average ${n0(c.pos.entry)}; ${c.pos.lots} lot${c.exit ? `; P&L bersih ${n1(c.exit.pnlPct)}% (${n1(c.exit.R)}R); saran: ${c.exit.reco}` : ''}`); }
    if (c.score && isNum(c.score.total)) { H('Skor aplikasi'); L.push(`Total ${n0(c.score.total)}/100, cakupan ${n0(c.score.coverage)}%, keyakinan ${c.score.conf}; ` + c.score.rows.map((r) => `${r.name} ${r.s == null ? '–' : n0(r.s)}`).join('; ')); if (c.score.category && c.score.category.name) L.push('Kategori usulan: ' + c.score.category.name); }
    return L.join('\n');
  };
  const setField = (txt, label, value) => txt.replace(new RegExp('^(' + label + '\\s*:)[^\\n]*$', 'm'), (_, a) => `${a} ${value}`);
  E.buildPrompt = (master, inp, pack, mode) => {
    let t = String(master || '');
    t = setField(t, 'Kode saham', inp.code || '[ISI KODE]'); t = setField(t, 'Harga terakhir', inp.price ? inp.price : '[CARI DATA TERBARU]'); t = setField(t, 'Average price', inp.avg || '[ISI JIKA SUDAH PUNYA]');
    t = setField(t, 'Jumlah lot', inp.lots || '[ISI JIKA SUDAH PUNYA]'); t = setField(t, 'Tujuan', inp.goal || '[TRADING / SWING / INVESTASI / EVALUASI]'); t = setField(t, 'Horizon waktu', inp.horizon || '[ISI]');
    t = setField(t, 'Profil risiko', inp.risk || '[RENDAH / SEDANG / TINGGI]'); t = setField(t, 'Kondisi portofolio', inp.portfolio || '[ISI JIKA RELEVAN]');
    const head = mode === 'offline'
      ? 'MODE TANPA INTERNET: kamu TIDAK memiliki akses internet/pencarian. Gunakan HANYA data pada "PAKET DATA" di bawah. Untuk setiap data yang tidak ada tulis "DATA TIDAK TERSEDIA" — jangan mengarang. Abaikan instruksi "lakukan pencarian" dan "berikan sumber"; sebut sumbernya sebagai "paket data pengguna (tanggal tertera)". Tetap ikuti seluruh struktur, tabel, dan aturan lain. Jawab dalam Bahasa Indonesia.\n\n'
      : 'Gunakan "PAKET DATA" di bawah sebagai data awal dari saya (sudah berisi tanggal & sumbernya). Verifikasi dan lengkapi dengan pencarian terbaru; tandai bila ada selisih dengan data saya. Jawab dalam Bahasa Indonesia.\n\n';
    return head + t.trim() + '\n\n=== PAKET DATA ===\n' + pack + '\n';
  };
})();

/* ===== engine4.js ===== */