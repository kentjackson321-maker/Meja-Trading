/* MEJA TRADING — BERITA LINTAS-SUMBER (melengkapi live.js; memakai L.i).
 * Satu pekerjaan berita tiap ±20 detik; setiap sumber punya status & jeda-mundur sendiri, jadi satu sumber rusak tidak mengganggu yang lain:
 *  (1) mesin pencari lewat perantara: Bing, GDELT, Yahoo Finance, Google          (/api/news?src=…)
 *  (2) feed RSS/Atom media — preset + buatan sendiri                               (/api/raw?url=…)
 *  (3) tautan artikel / halaman apa pun yang ditempel pengguna                      (/api/raw → metadata og:*)
 * Hasil disaring relevansinya (E.newsMeta), dipetakan ke saham yang disebut, lalu masuk S.news[kode] dan kolam "Berita pasar".
 * Hanya JUDUL (+ringkasan pendek bila feed memberinya). Isi artikel tidak disalin; tautan menuju sumber aslinya. */
(function (U) {
  const L = U.live, I = L && L.i; if (!L || !I) return;
  const { E, S, esc } = U, st = L.st, { DAY, WIB } = I, CODE = /^[A-Z0-9]{2,6}$/;

  /* ---------- katalog sumber ---------- */
  const ENG = [['bing', 'Bing Berita'], ['gdelt', 'GDELT'], ['yahoo', 'Yahoo Finance (berita)'], ['google', 'Google Berita']];
  // src 'dir' = alamat tercatat di direktori feed pihak ketiga (belum diuji langsung dari server); 'tebak' = tebakan alamat, BELUM terverifikasi.
  const PRESETS = [
    { id: 'cnbc-market', name: 'CNBC Indonesia — Market', url: 'https://www.cnbcindonesia.com/market/rss/', def: 1, src: 'dir' },
    { id: 'cnbc', name: 'CNBC Indonesia — Umum', url: 'https://www.cnbcindonesia.com/rss', def: 1, src: 'dir' },
    { id: 'antara-eko', name: 'ANTARA — Ekonomi', url: 'https://www.antaranews.com/rss/ekonomi', def: 1, src: 'dir' },
    { id: 'fed-moneter', name: 'The Fed — Kebijakan moneter (resmi, Inggris)', url: 'https://www.federalreserve.gov/feeds/press_monetary.xml', def: 1, src: 'dir', glob: 1 },
    { id: 'cnbc-int', name: 'CNBC Internasional — Top News (Inggris)', url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114', def: 1, src: 'dir', glob: 1 },
    { id: 'bbc-biz', name: 'BBC — Business (Inggris)', url: 'https://feeds.bbci.co.uk/news/business/rss.xml', def: 1, src: 'dir', glob: 1 },
    { id: 'marketwatch', name: 'MarketWatch — Top Stories (Inggris)', url: 'https://feeds.marketwatch.com/marketwatch/topstories', def: 1, src: 'dir', glob: 1 },
    { id: 'yahoo-fin', name: 'Yahoo Finance — Berita (Inggris)', url: 'https://finance.yahoo.com/news/rssindex', def: 0, src: 'tebak', glob: 1 },
    { id: 'guardian-biz', name: 'The Guardian — Business (Inggris)', url: 'https://www.theguardian.com/business/rss', def: 0, src: 'dir', glob: 1 },
    { id: 'ecb', name: 'ECB — Siaran pers (resmi, Inggris)', url: 'https://www.ecb.europa.eu/rss/press.html', def: 0, src: 'tebak', glob: 1 },
    { id: 'detik-fin', name: 'detikFinance', url: 'https://finance.detik.com/rss', def: 0, src: 'tebak' },
    { id: 'kontan', name: 'Kontan — Investasi', url: 'https://investasi.kontan.co.id/rss', def: 0, src: 'tebak' },
    { id: 'bisnis-market', name: 'Bisnis.com — Market', url: 'https://market.bisnis.com/rss', def: 0, src: 'tebak' },
    { id: 'cnni-eko', name: 'CNN Indonesia — Ekonomi', url: 'https://www.cnnindonesia.com/ekonomi/rss', def: 0, src: 'tebak' },
    { id: 'tempo-bisnis', name: 'Tempo — Bisnis', url: 'https://rss.tempo.co/bisnis', def: 0, src: 'tebak' }
  ];
  const TOPICS = [
    { id: 'ihsg', q: 'IHSG OR "Bursa Efek Indonesia" saham when:2d' },
    { id: 'makro', q: '("Bank Indonesia" OR rupiah OR inflasi OR "suku bunga") ekonomi when:3d' },
    { id: 'emiten', q: 'emiten (laba OR dividen OR akuisisi OR "right issue") when:3d' },
    { id: 'fed', q: '("Federal Reserve" OR Fed OR FOMC) (rates OR inflation OR "rate hike" OR "rate cut") when:3d' },
    { id: 'global', q: '("Wall Street" OR "Treasury yields" OR "oil prices" OR tariffs OR "China economy") markets when:2d' },
    { id: 'komoditas', q: '("batu bara" OR nikel OR CPO OR emas OR minyak) harga when:3d' }
  ];
  const BLOCKED = /captcha|unusual traffic|access denied|attention required|just a moment|enable javascript|are you a robot|cf-chl|checking your browser/i;

  /* ---------- pengaturan pengguna (S.pref.feeds) ---------- */
  const cfg = () => { const f = S.pref.feeds = S.pref.feeds && typeof S.pref.feeds === 'object' ? S.pref.feeds : {}; if (!f.eng || typeof f.eng !== 'object') f.eng = {}; if (!f.on || typeof f.on !== 'object') f.on = {}; if (!Array.isArray(f.custom)) f.custom = []; return f; };
  const feedList = () => PRESETS.map((p) => ({ id: p.id, name: p.name, url: p.url, on: p.id in cfg().on ? !!cfg().on[p.id] : !!p.def, preset: p })).concat(cfg().custom.filter((c) => c && c.url).map((c) => ({ id: c.id, name: c.name || c.url, url: c.url, on: c.on !== false, custom: true })));
  L.feedList = feedList;

  /* ---------- kesehatan per sumber ---------- */
  const H = (st.fh = {}); let hTimer = 0;
  try { const j = JSON.parse(localStorage.getItem('mt.live.fh') || '{}'); if (j && typeof j === 'object') Object.keys(j).slice(0, 60).forEach((k) => { const h = j[k]; if (h && typeof h === 'object') H[k] = { ok: !!h.ok, at: +h.at || 0, okAt: +h.okAt || 0, n: +h.n || 0, kept: h.kept == null ? null : +h.kept, ms: +h.ms || 0, err: String(h.err || '').slice(0, 40), status: +h.status || 0, fails: +h.fails || 0, next: +h.next || 0 }; }); } catch (e) { /* abaikan */ }
  const persistH = () => { if (hTimer) return; hTimer = setTimeout(() => { hTimer = 0; try { localStorage.setItem('mt.live.fh', JSON.stringify(H)); } catch (e) { /* abaikan */ } }, 1500); };
  const BASE = { rate_limited: 600e3, blocked: 1800e3, timeout: 180e3, network: 180e3, format: 900e3, not_found: 21600e3, http_404: 21600e3, http_403: 3600e3, tipe_tidak_didukung: 21600e3, url_tidak_valid: 21600e3, no_data: 600e3 };
  const backoff = (err, fails) => Math.min(6 * 3600e3, (BASE[err] || (/^http_/.test(err) ? 600e3 : 300e3)) * Math.pow(2, Math.min(Math.max(fails, 1) - 1, 5)));
  const hok = (id, o) => { const h = H[id] = H[id] || { fails: 0 }; h.ok = true; h.at = h.okAt = Date.now(); h.fails = 0; h.next = 0; h.err = ''; h.status = 0; h.n = o.n || 0; h.kept = o.kept == null ? null : o.kept; h.ms = o.ms || 0; persistH(); };
  const hbad = (id, err, status, ms) => { const h = H[id] = H[id] || { fails: 0 }; h.ok = false; h.at = Date.now(); h.fails = (h.fails || 0) + 1; h.err = err; h.status = status || 0; h.ms = ms || 0; h.next = Date.now() + backoff(err, h.fails); persistH(); };
  const srcErr = (id, err) => {
    if (!err) return 'galat tidak diketahui';
    if (id === 'google' && /^(rate_limited|blocked|http_429|http_403)$/.test(err)) return 'Google menolak permintaan dari server perantara (umum untuk server cloud) — mesin lain dipakai sebagai gantinya';
    if (id === 'gdelt' && err === 'rate_limited') return 'GDELT membatasi permintaan (maks. 1 per 5 detik)';
    return I.errText(err);
  };
  const dur = (t) => I.age(Date.now() - Math.max(0, t));         // lama sampai waktu t di masa depan, dalam teks
  const engOn = (id) => cfg().eng[id] !== false;
  const legacy = () => st.avail === 'yes' && (st.ver || 0) < 3;      // perantara lama (v1/v2): hanya satu pintu berita ('auto'); tanpa feed RSS & tempel tautan
  L.legacy = legacy;
  const engines = (t) => legacy() ? (((H.auto || {}).next > t) ? [] : ['auto']) : ENG.map((x) => x[0]).filter((id) => engOn(id) && !((H[id] || {}).next > t));

  /* ---------- decode teks (charset dari header sumber / deklarasi XML / meta) ---------- */
  const decodeText = (buf, hint) => {
    if (!buf) return ''; const u8 = new Uint8Array(buf); let label = '';
    const m = /charset\s*=\s*["']?([\w.:-]+)/i.exec(hint || ''); if (m) label = m[1];
    if (!label) {
      if (u8[0] === 0xEF && u8[1] === 0xBB && u8[2] === 0xBF) label = 'utf-8'; else if (u8[0] === 0xFF && u8[1] === 0xFE) label = 'utf-16le'; else if (u8[0] === 0xFE && u8[1] === 0xFF) label = 'utf-16be';
      else { let head = ''; for (let i = 0; i < Math.min(u8.length, 1024); i++) head += String.fromCharCode(u8[i]); const x = /<\?xml[^>]*encoding\s*=\s*["']([\w.:-]+)/i.exec(head) || /<meta[^>]*charset\s*=\s*["']?([\w.:-]+)/i.exec(head); if (x) label = x[1]; }
    }
    try { return new TextDecoder(label || 'utf-8').decode(u8); } catch (e) { try { return new TextDecoder('utf-8').decode(u8); } catch (e2) { return ''; } }
  };
  const getText = async (url) => {
    const r = await I.rawCall('raw?url=' + encodeURIComponent(url), 18000);
    if (!r.ok) throw Object.assign(I.fail((r.j && r.j.err) || 'http_' + r.status), { status: r.j && r.j.status });
    return { text: decodeText(r.buf, r.headers.get('x-src-type')), url: r.headers.get('x-final-url') || url, type: r.headers.get('x-src-type') || '' };
  };

  /* ---------- penyimpanan hasil ---------- */
  const trackedCodes = () => { const out = []; const add = (c) => { c = String(c || '').toUpperCase(); if (c !== 'IHSG' && CODE.test(c) && !out.includes(c)) out.push(c); }; E.UNIVERSE.forEach((x) => add(x[0])); S.watch.forEach(add); add(S.active); return out; };
  const isTarget = (c) => c === S.active || S.watch.includes(c);
  const mergeCode = (code, recs) => {
    const have = S.news[code] || [], keys = new Set(have.map((x) => E.normTitle(x.title))), wib = U.wib(), fresh = [];
    for (const r of recs) {
      const k = E.normTitle(r.title); if (!k || keys.has(k)) continue;
      const ms = r.t > 0 ? r.t : U.nowMs(), t = Math.floor((ms + WIB) / DAY) * DAY; if ((wib - t) / DAY > 45) continue;
      keys.add(k); const o = { t, src: r.src || 'Berita', title: r.title, url: r.link, auto: 1 }; if (r.d) o.d = r.d; if (r.v) o.v = r.v; if (r.t > 0) o.ts = r.t; fresh.push(o);
    }
    if (!fresh.length) return 0;
    const manual = have.filter((x) => !x.auto), auto = have.filter((x) => x.auto && (wib - x.t) / DAY <= 45).concat(fresh).sort((a, b) => (b.ts || b.t) - (a.ts || a.t)).slice(0, 40);
    S.news[code] = manual.concat(auto).sort((a, b) => b.t - a.t).slice(0, 300);
    return fresh.length;
  };
  const poolAdd = (recs) => {
    if (!recs.length) return 0; const m = st.mkt && Array.isArray(st.mkt.items) ? st.mkt : { at: 0, items: [] }, before = new Set(m.items.map((x) => E.normTitle(x.title)));
    m.items = E.mergePool(m.items, recs.map((r) => ({ title: r.title, link: r.link, src: r.src, t: r.t, d: r.d, sc: r.sc, g: r.g, c: r.c, k: r.k, v: r.v })), U.nowMs(), { max: 80, days: 3 }); m.at = Date.now(); st.mkt = m;
    try { localStorage.setItem('mt.live.mkt', JSON.stringify(m)); } catch (e) { /* abaikan */ }
    return recs.filter((r) => !before.has(E.normTitle(r.title))).length;
  };
  const fromPool = (code) => {
    const m = st.mkt; if (!m || !Array.isArray(m.items)) return 0;
    const rs = m.items.filter((x) => Array.isArray(x.c) && x.c.includes(code)).map((x) => ({ title: x.title, link: x.link, src: x.src, t: x.t, d: x.d, v: x.v }));
    return rs.length ? mergeCode(code, rs) : 0;
  };
  /* Saring + petakan ke saham. ctx.code = hasil kueri khusus satu kode (dipercaya kecuali derau jelas). */
  const ingest = (items, via, ctx) => {
    ctx = ctx || {}; const mn = E.buildMentions(trackedCodes()), recs = []; let kept = 0;
    for (const it of items) {
      const title = String(it.title || '').replace(/\s+/g, ' ').trim().slice(0, 300); if (!title) continue;
      const meta = E.newsMeta({ title, desc: it.desc }, mn);
      if (!meta.rel && !(ctx.code && meta.sc > -2)) continue;
      kept++; recs.push({ title, link: I.safeUrl(it.link), src: String(it.src || '').slice(0, 60), t: +it.t > 0 ? +it.t : 0, d: String(it.desc || '').slice(0, 180), v: via, sc: meta.sc, g: meta.grp, c: meta.codes.slice(0, 6), k: meta.tags.concat(meta.macro).slice(0, 4), rel: meta.rel, macro: meta.macro });
    }
    const byCode = new Map();
    for (const r of recs) {
      const tg = new Set(r.c.filter(isTarget)); if (ctx.code) tg.add(ctx.code); if (r.macro.includes('ihsg') && isTarget('IHSG')) tg.add('IHSG');
      tg.forEach((c) => { if (!byCode.has(c)) byCode.set(c, []); byCode.get(c).push(r); });
    }
    const perCode = {}; let codeAdded = 0; byCode.forEach((rs, c) => { perCode[c] = mergeCode(c, rs); codeAdded += perCode[c]; });
    const poolAdded = poolAdd(recs.filter((r) => r.rel));
    if (codeAdded || poolAdded) { if (codeAdded) U.save(); st.dirty = true; }
    return { kept, poolAdded, codeAdded, perCode };
  };

  /* ---------- pengambil: mesin pencari ---------- */
  const queryFor = (code) => { const nm = E.nameOf(code); return (nm ? `("${nm}" OR ${code})` : `"${code}"`) + ' saham when:14d'; };
  const yFor = (code) => (code !== 'IHSG' && CODE.test(code) ? code + '.JK' : '');
  const engCall = async (eng, q, y, n) => {
    const t0 = Date.now();
    try {
      const r = await I.api(eng === 'auto' ? 'news?q=' + encodeURIComponent(q) + '&n=' + n : 'news?src=' + eng + '&q=' + encodeURIComponent(q) + (y ? '&y=' + encodeURIComponent(y) : '') + '&n=' + n, 17000);
      if (!r.j || r.j.ok !== true || !Array.isArray(r.j.items)) throw Object.assign(I.fail((r.j && r.j.err) || (r.ok ? 'format' : 'http_' + r.status)), { status: r.j && r.j.status });
      return { items: r.j.items, ms: Date.now() - t0 };
    } catch (e) { const err = I.errOf(e); if (err !== 'no' && err !== 'net') hbad(eng, err, e && e.status, Date.now() - t0); throw e; }
  };
  /* key = kode saham, atau '*0'..'*3' (topik pasar). all = semua mesin sekaligus; force = abaikan jeda-mundur. */
  const runSearch = async (key, all, force) => {
    const mkt = key[0] === '*', code = mkt ? '' : key, topic = mkt ? TOPICS[+key.slice(1)] || TOPICS[0] : null;
    const q = mkt ? topic.q : queryFor(code), y = mkt ? '' : yFor(code), n = mkt ? 20 : 15, list = engines(force ? Infinity : Date.now());
    if (!list.length) return { ok: false, err: 'no_source', added: 0 };
    let ok = 0, added = 0, lastErr = '';
    const one = async (eng) => {
      const r = await engCall(eng, q, y, n), res = ingest(r.items.map((x) => ({ title: x.title, link: x.link, src: x.src, t: x.t })), eng, mkt ? {} : { code });
      hok(eng, { n: r.items.length, kept: res.kept, ms: r.ms }); ok++; added += mkt ? res.poolAdded : res.perCode[code] || 0; return r.items.length;
    };
    if (all) await Promise.all(list.map((eng) => one(eng).catch((e) => { lastErr = lastErr || I.errOf(e); })));
    else { let tries = 0; for (const eng of list) { if (tries++ >= 2) break; try { if ((await one(eng)) > 0) break; } catch (e) { lastErr = I.errOf(e); } } }
    return { ok: ok > 0, err: ok ? '' : lastErr || 'no_source', added };
  };

  /* ---------- pengambil: feed RSS/Atom ---------- */
  const runFeed = async (f) => {
    const t0 = Date.now();
    try {
      const r = await getText(f.url), feed = E.parseFeed(r.text);
      if (feed.kind === 'unknown') throw I.fail(BLOCKED.test(r.text.slice(0, 4000)) ? 'blocked' : 'format');
      const src = f.name.split(' — ')[0].replace(/\s*\(.*\)$/, ''), res = ingest(feed.items.slice(0, 60).map((x) => ({ title: x.title, link: x.link, src, t: x.t, desc: x.desc })), 'feed:' + f.id);
      hok(f.id, { n: feed.n, kept: res.kept, ms: Date.now() - t0 });
      return { ok: true, n: feed.n, kept: res.kept, added: res.poolAdded + res.codeAdded };
    } catch (e) { const err = I.errOf(e); if (err !== 'no' && err !== 'net') hbad(f.id, err, e && e.status, Date.now() - t0); return { ok: false, err, n: 0, kept: 0, added: 0 }; }
  };
  const inChunks = async (arr, k, fn) => { const out = []; for (let i = 0; i < arr.length; i += k) out.push(...(await Promise.all(arr.slice(i, i + k).map(fn)))); return out; };

  /* ---------- penjadwal ---------- */
  const att = {}; let lastJob = 0, busyJob = false, rr = 0;
  L.newsTick = () => {
    if (st.avail !== 'yes' || document.hidden || !L.on() || busyJob) return;
    const now = Date.now(); if (now - lastJob < 20000) return;
    const slow = U.market().tone === 'off' ? 3 : 1, cands = [];
    if (S.active && CODE.test(S.active)) cands.push([S.active, 900e3]);
    cands.push(['*', 600e3]);
    if (!legacy()) feedList().filter((f) => f.on && !((H[f.id] || {}).next > now)).forEach((f) => cands.push(['f:' + f.id, 600e3]));
    S.watch.slice(0, 12).forEach((c) => { if (CODE.test(c)) cands.push([c, 2700e3]); });
    const hit = cands.find(([k, every]) => now - (att[k] || 0) > every * slow); if (!hit) return;
    const key = hit[0], every = hit[1] * slow; lastJob = now; att[key] = now; busyJob = true;
    const isFeed = key.startsWith('f:'), fin = (ok) => { busyJob = false; if (!ok) att[key] = Date.now() - every + 180e3; else if (key !== '*' && !isFeed) st.newsAt[key] = Date.now(); };
    let p;
    if (key === '*') p = runSearch('*' + (rr++ % TOPICS.length), false).then((r) => r.ok);
    else if (isFeed) { const f = feedList().find((x) => x.id === key.slice(2)); p = f ? runFeed(f).then((r) => r.ok) : Promise.resolve(true); }
    else p = runSearch(key, key === S.active).then((r) => r.ok);
    p.then(fin, () => fin(false));
  };

  /* ---------- aksi manual ---------- */
  L.newsFor = async (code) => { // → jumlah berita baru, atau -1 bila gagal
    code = String(code || '').toUpperCase(); if (!L.supported || !L.on() || !CODE.test(code) || st.nfly[code]) return -1;
    st.nfly[code] = 1; st.tried[code] = Date.now();
    try {
      if (st.avail !== 'yes' && !(await I.probe())) throw I.fail(st.avail === 'no' ? 'no' : 'net');
      const r = await runSearch(code, true, true), pooled = fromPool(code); att[code] = Date.now(); st.newsAt[code] = Date.now(); st.nmsg = r.ok ? '' : I.errText(r.err);
      if (pooled) { U.save(); st.dirty = true; }
      return !r.ok && !pooled ? -1 : r.added + pooled;
    } catch (e) { st.nmsg = I.errText(I.errOf(e)); return -1; } finally { delete st.nfly[code]; }
  };
  L.marketNews = async () => { // → jumlah berita di kolam, atau -1 bila semua gagal
    if (!L.supported || !L.on() || st.nfly['*']) return -1; st.nfly['*'] = 1; st.tried['*'] = Date.now(); att['*'] = Date.now();
    try {
      if (st.avail !== 'yes' && !(await I.probe())) throw I.fail(st.avail === 'no' ? 'no' : 'net');
      let ok = 0, lastErr = '';
      const lane1 = (async () => { for (let i = 0; i < TOPICS.length; i++) { const r = await runSearch('*' + i, false, true); if (r.ok) ok++; else lastErr = lastErr || r.err; } })();
      const lane2 = legacy() ? Promise.resolve() : inChunks(feedList().filter((f) => f.on), 3, async (f) => { const r = await runFeed(f); if (r.ok) ok++; else lastErr = lastErr || r.err; });
      await Promise.all([lane1, lane2]); st.nmsg = ok ? '' : I.errText(lastErr || 'no_source'); st.dirty = true;
      return ok ? (st.mkt && st.mkt.items ? st.mkt.items.length : 0) : -1;
    } catch (e) { st.nmsg = I.errText(I.errOf(e)); return -1; } finally { delete st.nfly['*']; }
  };
  L.x = { runSearch, runFeed, ingest, mergeCode, H, att };   // pintu belakang untuk uji otomatis & diagnosis
  L.feedReset = () => { Object.keys(H).forEach((k) => delete H[k]); Object.keys(att).forEach((k) => delete att[k]); try { localStorage.removeItem('mt.live.fh'); } catch (e) { /* abaikan */ } };
  L.delFeed = (id) => { const f = cfg(), i = f.custom.findIndex((c) => c.id === id); if (i < 0) return false; f.custom.splice(i, 1); delete H[id]; persistH(); U.save(); return true; };

  /* ---------- tautan apa pun: feed → jadi sumber; artikel → jadi berita ---------- */
  const normUrl = (raw) => { let u = String(raw || '').trim().replace(/\s+/g, ''); if (!u) return ''; if (!/^https?:\/\//i.test(u)) { if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]|$)/i.test(u)) u = 'https://' + u; else return ''; } return u.length > 600 ? '' : u; };
  const absUrl = (href, b) => { try { return new URL(href, b).href; } catch (e) { return ''; } };
  const feedLink = (html, b) => { const re = /<link\b[^>]*>/gi; let m; while ((m = re.exec(html))) { const tag = m[0]; if (!/\brel\s*=\s*["']?alternate/i.test(tag) || !/type\s*=\s*["']?application\/(rss|atom)\+xml/i.test(tag)) continue; const h = /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag); if (!h) continue; const u = absUrl(E.decodeEntities(h[1]), b); if (/^https?:/i.test(u)) return u; } return ''; };
  const hostOf = (u) => { const m = /^https?:\/\/([^/?#:@\s]+)/i.exec(u || ''); return m ? m[1].replace(/^www\./i, '') : ''; };
  const addFeed = async (url, feed) => {
    const c = cfg(), norm = (x) => String(x).replace(/\/+$/, '').toLowerCase(); let ex = feedList().find((x) => norm(x.url) === norm(url));
    if (ex) { if (ex.custom) c.custom.find((z) => z.id === ex.id).on = true; else c.on[ex.id] = true; }
    else { if (c.custom.length >= 12) return { ok: false, err: 'terlalu_banyak' }; ex = { id: 'c' + Date.now().toString(36), url, name: String(feed.title || hostOf(url) || 'Feed').slice(0, 40), on: true }; c.custom.push(ex); }
    U.save(); const f = feedList().find((x) => x.id === ex.id), r = await runFeed(f);
    return { ok: true, kind: 'feed', name: f.name, n: r.n, kept: r.kept, again: !!ex.preset, err: r.ok ? '' : r.err };
  };
  /* o = { code, mode: 'auto' (feed→sumber, selain itu artikel→berita kode) | 'source' (hanya feed) | 'article' } */
  L.addLink = async (raw, o) => {
    o = o || {}; const url = normUrl(raw); if (!url) return { ok: false, err: 'url_tidak_valid' };
    if (!L.supported || !L.on()) return { ok: false, err: 'mati' };
    try {
      if (st.avail !== 'yes' && !(await I.probe())) throw I.fail(st.avail === 'no' ? 'no' : 'net');
      if ((st.ver || 0) < 3) return { ok: false, err: 'lama' };
      let r = await getText(url), feed = E.parseFeed(r.text);
      if (feed.kind === 'unknown' && o.mode !== 'article') { const alt = feedLink(r.text, r.url); if (alt) { try { const r2 = await getText(alt), f2 = E.parseFeed(r2.text); if (f2.kind !== 'unknown') { r = r2; feed = f2; } } catch (e) { /* anggap halaman biasa */ } } }
      if (feed.kind !== 'unknown' && o.mode !== 'article') return await addFeed(r.url, feed);
      if (o.mode === 'source') return { ok: false, err: 'bukan_feed' };
      const code = String(o.code || S.active || '').toUpperCase(); if (!CODE.test(code)) return { ok: false, err: 'kode' };
      const meta = E.parseHtmlMeta(r.text, r.url); if (!meta.title) return { ok: false, err: 'tanpa_judul' };
      const a = S.news[code] = S.news[code] || [], k = E.normTitle(meta.title); if (a.some((x) => E.normTitle(x.title) === k)) return { ok: true, kind: 'article', dup: true, title: meta.title };
      const ms = meta.t > 0 ? meta.t : U.nowMs(), it = { t: Math.floor((ms + WIB) / DAY) * DAY, src: meta.site || hostOf(r.url), title: meta.title.slice(0, 300), url: I.safeUrl(meta.url || r.url), v: 'tautan' }; if (meta.desc) it.d = meta.desc.slice(0, 180); if (meta.t > 0) it.ts = meta.t;
      a.push(it); a.sort((x, y) => y.t - x.t); S.news[code] = a.slice(0, 300); U.save(); st.dirty = true;
      const others = E.buildMentions(trackedCodes())(meta.title + ' ' + meta.desc).ticker.filter((c) => c !== code);
      return { ok: true, kind: 'article', title: it.title, src: it.src, others };
    } catch (e) { return { ok: false, err: I.errOf(e) }; }
  };
  const linkMsg = (r) => {
    if (r.ok && r.kind === 'feed') return [`Feed "${r.name}" ${r.again ? 'dinyalakan' : 'ditambahkan'}: ${r.n} judul, ${r.kept} relevan${r.err ? ' (pengambilan pertama gagal: ' + I.errText(r.err) + ')' : ''}.`, r.err ? 'warn' : 'ok'];
    if (r.ok && r.kind === 'article') return [r.dup ? 'Berita itu sudah ada.' : `Berita ditambahkan: ${r.title.slice(0, 80)}${r.others && r.others.length ? ' — juga menyebut ' + r.others.slice(0, 4).join(', ') : ''}.`, r.dup ? 'info' : 'ok'];
    const m = { url_tidak_valid: 'Alamat tidak valid atau tidak diizinkan (hanya http/https publik).', lama: 'Perantara data Anda versi lama: pasang ulang paket terbaru (api/index.js) agar fitur ini aktif.', mati: 'Data otomatis sedang dimatikan.', bukan_feed: 'Halaman itu tidak punya feed RSS/Atom yang bisa ditemukan. Tambahkan lewat menu NEWS › "Tambah dari tautan" bila itu artikel.', tanpa_judul: 'Halaman terbaca tetapi tidak punya judul yang bisa dipakai.', kode: 'Pilih kode saham dulu.', terlalu_banyak: 'Maksimal 12 feed buatan sendiri; hapus yang tidak dipakai.', tipe_tidak_didukung: 'Itu bukan halaman/feed teks (mis. PDF atau gambar). Tambahkan judulnya manual di kotak "Tambah berita".' };
    return [m[r.err] || 'Gagal mengambil: ' + I.errText(r.err) + '.', 'warn'];
  };
  L.linkMsg = linkMsg;

  /* ---------- tampilan ---------- */
  const GN = new Map(E.NEWS_GROUPS), GRP_ORDER = ['emiten', 'aksi', 'kinerja', 'risiko', 'analis', 'makro', 'global', 'pasar', 'komoditas', 'regulasi'];
  const chipRow = (counts, cur, act, total) => { const gs = GRP_ORDER.filter((g) => counts[g]); if (!gs.length) return ''; return `<div class="fchips"><button class="${!cur ? 'on' : ''}" data-act="${act}" data-g="">Semua ${total}</button>${gs.map((g) => `<button class="${cur === g ? 'on' : ''}" data-act="${act}" data-g="${g}">${esc(GN.get(g) || g)} ${counts[g]}</button>`).join('')}</div>`; };
  const engSummary = () => (legacy() ? [['auto', 'Berita lewat perantara lama']] : ENG.filter(([id]) => engOn(id))).map(([id, name]) => { const h = H[id]; return `<span class="chip ${!h ? '' : h.ok ? 'ok' : 'bad'}" title="${esc(h ? (h.ok ? h.n + ' judul · ' + I.age(h.okAt) + ' lalu' : srcErr(id, h.err)) : 'belum dicoba')}">${esc(name.replace(/ \(.*\)/, ''))}</span>`; }).join('');
  L.chipRow = chipRow;
  L.marketCard = () => {
    if (!L.supported || !L.on() || st.avail === 'no') return '';
    const m = st.mkt, now = U.nowMs(), all = (m && Array.isArray(m.items) ? m.items : []).slice().sort((a, b) => E.newsRank(b, now) - E.newsRank(a, now)), grp = U.ui.mktGrp || '', counts = {};
    all.forEach((x) => (x.g || []).forEach((g) => { counts[g] = (counts[g] || 0) + 1; }));
    const items = (grp ? all.filter((x) => (x.g || []).includes(grp)) : all).slice(0, 8);
    return `<section class="card live-c"><div class="ch"><h3>Berita pasar</h3><span class="row c"><button class="btn sm" data-act="live.mnews">Muat ulang</button><button class="btn sm" data-act="feeds.open">Sumber</button></span></div>${all.length ? chipRow(counts, grp, 'mkt.grp', all.length) : ''}
      ${items.length ? `<ul class="mnews">${items.map((x) => `<li>${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">${esc(x.title)} ↗</a>` : esc(x.title)}${x.d ? `<em>${esc(x.d)}</em>` : ''}<small>${esc(x.src || 'Berita')}${x.t ? ' · ' + esc(I.age(x.t)) + ' lalu' : ''}${(x.c || []).slice(0, 3).map((c) => ` <button class="cc" data-act="mkt.open" data-c="${esc(c)}">${esc(c)}</button>`).join('')}${(x.g || []).filter((g) => g !== 'emiten').slice(0, 2).map((g) => ` <span class="chip">${esc(GN.get(g) || g)}</span>`).join('')}</small></li>`).join('')}</ul>
        <p class="fine">Judul (dan ringkasan pendek bila ada) dari beberapa sumber, disaring yang berkaitan dengan saham/pasar. Baca isinya di sumber asli; ini bukan rekomendasi.</p>` : `<p class="mu">${all.length ? 'Tidak ada berita di kategori ini.' : st.nmsg ? 'Belum bisa memuat berita: ' + esc(st.nmsg) + '. Buka "Sumber" untuk melihat sumber mana yang bermasalah.' : 'Berita pasar akan dimuat otomatis sebentar lagi.'}</p>`}</section>`;
  };
  L.newsCard = (code) => {
    if (!L.supported) return ''; const on = L.on(), auto = (S.news[code] || []).filter((x) => x.auto).length, at = st.newsAt[code], nf = legacy() ? [] : feedList().filter((f) => f.on), nfOk = nf.filter((f) => (H[f.id] || {}).ok).length;
    const badge = !on ? ['warn', 'MATI'] : st.avail === 'yes' ? ['ok', 'AKTIF'] : st.avail === 'no' ? ['bad', 'TIDAK ADA'] : ['info', 'MENUNGGU'];
    return `<section class="card live-c"><div class="ch"><h3>Berita otomatis</h3><span class="chip ${badge[0]}">${badge[1]}</span></div>
      <p class="mu">${st.avail === 'no' ? 'Perantara data tidak ditemukan di hosting ini, jadi berita tidak bisa diambil otomatis. Tempel berita manual di bawah.' : `Berita ${esc(code)} dari beberapa sumber, diperbarui ±15 menit sekali. ${auto} berita otomatis tersimpan${at ? ' · terakhir diambil ' + esc(I.age(at)) + ' lalu' : ''}. Sentimen dihitung dari <b>judul saja</b> — buka tautannya untuk membaca isinya.`}${st.nmsg && on ? ` <b class="warn">Terakhir gagal: ${esc(st.nmsg)}.</b>` : ''}</p>
      ${on && st.avail !== 'no' ? `<div class="srcline">${engSummary()}${nf.length ? `<span class="chip ${nfOk ? 'ok' : ''}">${nfOk}/${nf.length} feed RSS</span>` : ''}</div>` : ''}
      <div class="row">${on ? `<button class="btn sm pri" data-act="news.auto">Ambil berita ${esc(code)} sekarang</button>` : ''}<button class="btn sm" data-act="feeds.open">Sumber berita…</button>${auto ? '<button class="btn sm" data-act="news.clearauto">Hapus berita otomatis</button>' : ''}</div></section>`;
  };
  L.linkCard = (code) => !L.supported || !L.on() || st.avail === 'no' ? '' : `<section class="card"><div class="ch"><h3>Tambah dari tautan</h3></div><p class="mu">Tempel alamat <b>artikel</b> dari situs apa pun (Kontan, Bisnis, CNBC, detik, IDX, blog, dll.) — judul, sumber, dan tanggalnya diambil otomatis dan dimasukkan ke ${esc(code)}. Bila yang ditempel adalah alamat <b>feed RSS</b> atau situs yang punya feed, ia ditambahkan sebagai sumber berita tetap.</p>
      <div class="row"><input class="in" style="flex:1;min-width:200px" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://… (artikel atau feed RSS)" data-bind="linkTxt" value="${esc(U.ui.linkTxt || '')}"><button class="btn pri" data-act="news.link">Ambil</button></div></section>`;

  /* ---------- jendela "Sumber berita" ---------- */
  const statusHtml = (id, sub) => {
    const h = H[id], t = Date.now(); if (!h || !h.at) return '<span class="chip">belum dicoba</span>';
    if (h.ok) return `<span class="chip ok">✔ ${h.n} judul${h.kept != null ? ' · ' + h.kept + ' relevan' : ''}</span><small>${esc(I.age(h.okAt))} lalu · ${h.ms} ms</small>`;
    return `<span class="chip bad">✖ ${esc(srcErr(sub || id, h.err))}</span><small>${h.fails}× gagal${h.next > t ? ' · dicoba lagi ±' + esc(dur(h.next)) : ''}</small>`;
  };
  L.sourcesReport = () => {
    const out = ['Meja Trading — laporan sumber berita', `Perantara: ${st.avail}${st.ver ? ' v' + st.ver : ''}`]; const line = (kind, name, on, id) => { const h = H[id]; out.push(`${on ? '[ON] ' : '[off]'} ${kind} ${name}: ${!h || !h.at ? 'belum dicoba' : h.ok ? `OK ${h.n} judul, ${h.kept == null ? '?' : h.kept} relevan, ${h.ms} ms, ${I.age(h.okAt)} lalu` : `GAGAL ${h.err}${h.status ? ' (HTTP ' + h.status + ')' : ''}, ${h.fails}x`}`); };
    if (legacy()) line('mesin', 'Berita lewat perantara lama', true, 'auto'); else ENG.forEach(([id, name]) => line('mesin', name, engOn(id), id)); feedList().forEach((f) => line('feed', f.name + ' <' + f.url + '>', f.on, f.id)); return out.join('\n');
  };
  L.sources = () => {
    const body = document.createElement('div'); let busy = false;
    const row = (key, name, on, id, note, sub, del) => `<div class="srow"><label class="chk"><input type="checkbox" data-sc="${esc(key)}" ${on ? 'checked' : ''}> <span class="sn">${esc(name)}</span></label>${note ? `<small class="sn2">${esc(note)}</small>` : ''}<div class="ss">${on ? statusHtml(id, sub) : '<span class="chip">dimatikan</span>'}</div>${del ? `<button class="ib" data-sa="del" data-id="${esc(id)}" aria-label="Hapus sumber">✕</button>` : ''}</div>`;
    const draw = () => {
      const keep = body.querySelector('#sa-url') ? body.querySelector('#sa-url').value : '', old = legacy();
      body.innerHTML = `${st.avail !== 'yes' ? '<p class="note">Perantara data belum terhubung — sumber di bawah akan dicoba setelah tersambung (lihat "Tes koneksi").</p>' : old ? `<p class="note">Perantara data Anda <b>versi ${st.ver || '?'}</b> (lama). Mesin pencari tetap bekerja, tetapi <b>feed RSS dan tempel tautan butuh versi terbaru</b>: pasang ulang paket terbaru (folder api/ ikut diperbarui di GitHub, lalu Vercel membangun ulang): ganti isi <code>api/index.js</code> dengan versi terbaru.</p>` : ''}
        <h4>Mesin pencari (lewat perantara)</h4>${old ? `<div class="srow"><span class="sn">Berita lewat perantara lama</span><div class="ss">${statusHtml('auto', 'auto')}</div></div>` : ENG.map(([id, name]) => row('e:' + id, name, engOn(id), id, '', id)).join('')}
        <h4>Feed RSS media</h4>${feedList().map((f) => row('f:' + f.id, f.name, f.on, f.id, f.preset ? (f.preset.src === 'tebak' ? 'alamat tebakan — belum terverifikasi' : 'alamat dari direktori feed pihak ketiga') : hostOf(f.url), f.id, f.custom)).join('')}
        <h4>Tambah sumber</h4><div class="row"><input id="sa-url" class="in" style="flex:1;min-width:200px" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://situs.com/rss  atau  https://situs.com" value="${esc(keep)}"><button class="btn pri" data-sa="add" ${busy ? 'disabled' : ''}>Tambah</button></div>
        <p class="mu">Tempel alamat feed RSS/Atom, atau alamat beranda/kategori sebuah situs — feed-nya dicari otomatis. Untuk satu artikel, pakai menu NEWS › "Tambah dari tautan".</p>
        <div class="row"><button class="btn" data-sa="all" ${busy ? 'disabled' : ''}>${busy ? 'Menguji…' : 'Tes semua sekarang'}</button><button class="btn" data-sa="rep">Salin laporan</button><button class="btn" data-sa="reset">Pulihkan bawaan</button></div>
        <p class="fine">Hijau = terakhir berhasil · merah = gagal (aplikasi mencoba lagi sendiri dengan jeda bertambah, sumber lain tetap jalan). Sumber yang menolak server cloud (mis. Google) wajar merah. Aplikasi hanya menyimpan judul dan ringkasan pendek; hak cipta isi berita ada pada sumbernya.</p>`;
    };
    body.addEventListener('change', (e) => {
      const k = e.target && e.target.dataset && e.target.dataset.sc; if (!k) return; const on = !!e.target.checked, c = cfg(), id = k.slice(2);
      if (k[0] === 'e') c.eng[id] = on; else { const cu = c.custom.find((z) => z.id === id); if (cu) cu.on = on; else c.on[id] = on; if (on) delete (H[id] || {}).next; }
      U.save(); st.dirty = true; draw();
    });
    body.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-sa]'); if (!b || busy) return; const a = b.dataset.sa;
      if (a === 'del') { if (L.delFeed(b.dataset.id)) { U.toast('Sumber dihapus', 'info'); draw(); } }
      else if (a === 'rep') U.copy(L.sourcesReport(), 'Laporan sumber tersalin');
      else if (a === 'reset') { const c = cfg(); c.eng = {}; c.on = {}; c.custom = []; Object.keys(H).forEach((k) => delete H[k]); persistH(); U.save(); U.toast('Sumber berita dikembalikan ke bawaan', 'info'); draw(); }
      else if (a === 'all' || a === 'add') {
        const inp = body.querySelector('#sa-url'), raw = inp ? inp.value : ''; if (a === 'add' && !String(raw).trim()) { U.toast('Tempel alamat feed/situs dulu', 'warn'); return; }
        busy = true; draw(); let msg = null, okAdd = false;
        try {
          if (a === 'add') { const r = await L.addLink(raw, { mode: 'source' }); msg = linkMsg(r); okAdd = !!r.ok; }
          else { if (st.avail !== 'yes') await I.probe(); await runSearch('*0', true, true); if (!legacy()) await inChunks(feedList().filter((f) => f.on), 3, runFeed); msg = ['Pengujian selesai — lihat status tiap sumber.', 'info']; }
        } catch (er) { msg = ['Gagal: ' + I.errText(I.errOf(er)), 'warn']; }
        busy = false; if (okAdd) { const i2 = body.querySelector('#sa-url'); if (i2) i2.value = ''; } draw(); if (msg) U.toast(msg[0], msg[1], 5500); st.dirty = true;
      }
    });
    U.modal({ title: 'Sumber berita', body, wide: true, actions: [{ label: 'Tutup' }] }); draw();
  };

  /* ---------- Tes koneksi: baris per mesin & per feed ---------- */
  L.diagNews = async (h, add) => {
    if ((st.ver || 0) >= 2) { // uji eksperimen: ringkasan saham BEI (kolom beli/jual asing). Hanya diagnostik, data tidak dipakai.
      const t0 = Date.now(); let d = new Date(U.wib()); d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - 1)); while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d = new Date(d.getTime() - 86400000);
      const ds = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
      try {
        const r = await I.rawCall('raw?url=' + encodeURIComponent(`https://www.idx.co.id/primary/TradingSummary/GetStockSummary?length=9999&start=0&date=${ds}`), 20000), ms = Date.now() - t0;
        if (!r.ok) add('BEI — foreign flow (eksperimen)', false, `ditolak/gagal: ${I.errText(r.j && r.j.err)} [HTTP ${r.status}] (${ms} ms)`);
        else { let txt = ''; try { txt = new TextDecoder().decode(r.buf); } catch (e) { /* abaikan */ } let j = null; try { j = JSON.parse(txt); } catch (e) { /* bukan JSON */ }
          const rows = j && Array.isArray(j.data) ? j.data : null;
          add('BEI — foreign flow (eksperimen)', !!(rows && rows.length), rows && rows.length ? `${ms} ms · ${rows.length} saham · kolom asing: ${rows[0] && (('ForeignBuy' in rows[0]) || ('ForeignSell' in rows[0])) ? 'ada' : 'tidak ada'}` : `bukan data JSON (kemungkinan halaman anti-bot): ${txt.slice(0, 60).replace(/\s+/g, ' ')}`); }
      } catch (e) { add('BEI — foreign flow (eksperimen)', false, 'tidak terjangkau (' + (Date.now() - t0) + ' ms)'); }
    }
    const bn = h.news;
    if (bn && typeof bn === 'object') {
      for (const [id, name] of ENG) { const c = bn[id] || {}; add(name, !!c.ok, c.ok ? `${c.ms} ms · ${c.n} judul` : `${srcErr(id, c.err)}${c.status ? ' [HTTP ' + c.status + ']' : ''} (${c.ms || 0} ms)`); }
      const nOk = ENG.filter(([id]) => bn[id] && bn[id].ok).length;
      add('Berita lewat mesin pencari', nOk > 0, `${nOk} dari ${ENG.length} mesin hidup` + (nOk ? '' : ' — berita dari feed RSS/tautan masih bisa jalan'));
    } else { const b = h.berita || {}; add('Berita (perantara versi lama)', !!b.ok, b.ok ? `${b.ms} ms · ${b.n} judul` : `${I.errText(b.err)} (${b.ms || 0} ms)`); add('Pembaruan perantara', null, 'tempel kode Worker terbaru untuk mesin Bing/GDELT/Yahoo terpisah, feed RSS, dan tempel tautan'); }
    if ((st.ver || 0) >= 3) {
      const fl = feedList().filter((f) => f.on);
      if (!fl.length) add('Feed RSS media', null, 'tidak ada yang dinyalakan (Pengaturan › Sumber berita)');
      else { const res = await inChunks(fl, 3, async (f) => [f, await runFeed(f)]); res.forEach(([f, r]) => add('Feed: ' + f.name, r.ok, r.ok ? `${(H[f.id] || {}).ms || 0} ms · ${r.n} judul · ${r.kept} relevan` : `${srcErr(f.id, r.err)}`)); }
    }
  };

  /* ---------- aksi ---------- */
  U.act('feeds.open', () => L.sources());
  U.act('mkt.grp', (el) => { U.ui.mktGrp = el.dataset.g || ''; U.rerender(); });
  U.act('mkt.open', (el) => { const c = String(el.dataset.c || '').toUpperCase(); if (!CODE.test(c)) return; U.setActive(c); U.go('news'); });
  U.act('news.grp', (el) => { U.ui.newsGrp = el.dataset.g || ''; U.rerender(); });
  U.act('news.link', async (el) => {
    const raw = U.ui.linkTxt || ''; if (!String(raw).trim()) { U.toast('Tempel alamat artikel dulu', 'warn'); return; }
    if (el) el.disabled = true; U.toast('Mengambil…', 'info', 1500);
    const r = await L.addLink(raw, { code: S.active, mode: 'auto' }), m = L.linkMsg(r); if (r.ok) U.ui.linkTxt = ''; U.toast(m[0], m[1], 6000); U.rerender();
  });
})(UI);

/* ===== instr.js ===== */