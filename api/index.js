/* Meja Trading BEI — perantara data untuk Cloudflare Pages (mode lanjutan: berkas `_worker.js`).
 *
 * Mengapa perlu perantara: browser dilarang (CORS) mengambil data Yahoo Finance / Google News langsung.
 * Rute /api/* di bawah mengambilnya dari sisi server lalu mengembalikan JSON ringkas ke aplikasi.
 * Selain /api/*, semua permintaan diteruskan ke berkas statis situs (env.ASSETS).
 *
 *   GET /api/ping                         → {ok, v, t}                   (cek perantara hidup + jam server)
 *   GET /api/health                       → diagnosis sumber (Yahoo, berita)
 *   GET /api/daily?s=BBCA,BBRI&range=5d   → bar harian (format kolom: ts,o,h,l,c,v)
 *   GET /api/intraday?s=BBCA&interval=5m&range=5d
 *   GET /api/daily?y=^GSPC,IDR=X,GC=F&range=1y
 *                                         → sama, untuk simbol Yahoo apa pun (indeks dunia, kurs, komoditas, kripto, ETF); maks 3–20 simbol sesuai range
 *   GET /api/quotes?y=^JKSE,^GSPC,IDR=X   → ringkas (maks 10): harga terakhir, penutupan sebelumnya, 40 penutupan harian (sparkline) — untuk halaman PASAR
 *   GET /api/news?src=bing&q=BBCA%20saham&y=BBCA.JK&n=15
 *                                         → judul berita dari SATU mesin: google | bing | yahoo | gdelt (src=auto: coba berurutan)
 *   GET /api/raw?url=https://situs/rss    → isi teks apa adanya dari alamat publik (RSS/Atom/HTML/JSON) — untuk feed berita
 *                                           apa saja. Aman: hanya http/https ke host publik, maks 1,5 MB, 9 dtk, cache 5 mnt.
 *
 * Pengaman (v5):
 *   - Dibuka langsung di peramban (tanpa situs statis), alamat utama menampilkan halaman penjelasan singkat — bukan galat mentah.
 *   - ALLOWED_ORIGINS (konstanta di bawah, atau variabel lingkungan ALLOWED_ORIGINS, dipisah koma): bila diisi, hanya situs-situs itu
 *     yang boleh memakai perantara ini dari peramban (selain /api/ping). Kosong = semua situs boleh.
 *     Ini mencegah SITUS LAIN memakai perantara Anda lewat peramban; BUKAN kunci rahasia (alat non-peramban masih bisa memalsukan header Origin).
 *
 * Catatan jujur: Yahoo Finance tidak resmi (tanpa jaminan), data BEI di sana tertunda. Tidak ada kunci/rahasia.
 */
const VERSION = 7;
// Situs yang diizinkan memanggil perantara ini, mis. ['https://situs-saya.akun.workers.dev'] (tanpa garis miring di akhir). Kosong = semua.
const ALLOWED_ORIGINS = [];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const YHOSTS = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
const TIMEOUT = 8000;
const D_RANGES = ['5d', '1mo', '3mo', '6mo', '1y', '2y', '5y', '10y', 'max'];
const I_ALLOWED = { '1m': ['1d', '5d'], '5m': ['1d', '5d', '1mo'], '15m': ['1d', '5d', '1mo'], '30m': ['1d', '5d', '1mo'], '60m': ['1d', '5d', '1mo', '3mo', '6mo', '1y'] };
// batas kode per permintaan (jaga waktu CPU paket gratis ±10 ms & batas 50 subrequest)
const maxCodes = (range) => (range === '5d' ? 20 : range === '1mo' || range === '3mo' || range === '6mo' ? 10 : range === '1y' ? 4 : 3);
const CODE_RX = /^[A-Z0-9]{2,6}$/;
const symOf = (c) => (c === 'IHSG' ? '^JKSE' : CODE_RX.test(c) ? c + '.JK' : null);
// simbol Yahoo apa pun (indeks dunia, kurs, komoditas, kripto, ETF) lewat parameter y= — dicek ketat supaya tak bisa menyisipkan jalur/parameter lain
const YSYM_RX = /^[A-Z0-9^][A-Z0-9^=.\-]{0,15}$/;

const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*' }, extra) });

async function fetchT(url, init, ms) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, Object.assign({}, init, { signal: ctl.signal })); } finally { clearTimeout(t); }
}
const safeJson = async (r) => { try { return await r.json(); } catch (e) { return null; } };
const num = (x) => (typeof x === 'number' && isFinite(x) ? x : null);

/* ---------- Yahoo Finance ---------- */
function evList(o, k) { // peristiwa Yahoo {ts:{date,amount}} -> [[detik, nilai]] terurut, maks 40
  if (!o || typeof o !== 'object') return []; const out = [];
  for (const v of Object.values(o)) { const t = num(v && v.date), a = k === 'amount' ? num(v && v.amount) : (v && typeof v.splitRatio === 'string' ? v.splitRatio : null); if (t != null && a != null) out.push([t, a]); }
  return out.sort((a, b) => a[0] - b[0]).slice(-40);
}
function parseChart(j) {
  const c = j && j.chart; if (!c) return { err: 'format' };
  if (c.error) { const d = String(c.error.description || c.error.code || ''); return { err: /not found|delisted|no data/i.test(d) ? 'not_found' : 'upstream', msg: d.slice(0, 120) }; }
  const r = c.result && c.result[0]; if (!r) return { err: 'no_data' };
  const q = r.indicators && r.indicators.quote && r.indicators.quote[0], ts = r.timestamp;
  if (!Array.isArray(ts) || !q || !Array.isArray(q.close) || q.close.length !== ts.length) return { err: ts && ts.length === 0 ? 'no_data' : 'format' };
  const m = r.meta || {};
  return {
    sym: String(m.symbol || ''), name: String(m.longName || m.shortName || '').slice(0, 80), ccy: String(m.currency || ''), tz: String(m.exchangeTimezoneName || ''),
    last: { px: num(m.regularMarketPrice), hi: num(m.regularMarketDayHigh), lo: num(m.regularMarketDayLow), vol: num(m.regularMarketVolume), t: num(m.regularMarketTime), pc: num(m.previousClose), cpc: num(m.chartPreviousClose) },
    ts, o: q.open || [], h: q.high || [], l: q.low || [], c: q.close, v: q.volume || [],
    divs: evList(r.events && r.events.dividends, 'amount'), splits: evList(r.events && r.events.splits, 'splitRatio')
  };
}
async function yahooChart(sym, interval, range) {
  let err = 'network';
  for (const host of YHOSTS) {
    const url = `https://${host}/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=${interval}&includePrePost=false&events=div%2Csplit`;
    let r;
    try { r = await fetchT(url, { headers: { 'user-agent': UA, accept: 'application/json,text/plain,*/*', 'accept-language': 'en-US,en;q=0.9' } }, TIMEOUT); }
    catch (e) { err = e && e.name === 'AbortError' ? 'timeout' : 'network'; continue; }
    if (r.status === 404) { const p = parseChart(await safeJson(r)); return p.err ? p : { err: 'not_found' }; }
    if (r.status === 429) { err = 'rate_limited'; continue; }
    if (!r.ok) { err = 'http_' + r.status; continue; }
    const j = await safeJson(r); if (!j) { err = 'format'; continue; }
    const p = parseChart(j); if (p.err === 'upstream') { err = 'upstream'; continue; }
    return p;
  }
  return { err };
}

/* ---------- laporan keuangan tahunan (Yahoo fundamentals-timeseries) ---------- */
const FUND_MAP = { TotalRevenue: 'rev', CostOfRevenue: 'cogs', GrossProfit: 'gp', OperatingIncome: 'ebit', EBIT: 'ebit2', InterestExpense: 'int', NetIncomeCommonStockholders: 'ni', ReconciledDepreciation: 'dep', SellingGeneralAndAdministration: 'sga', CurrentAssets: 'ca', CashAndCashEquivalents: 'cash', AccountsReceivable: 'rec', NetPPE: 'ppe', TotalAssets: 'ta', CurrentLiabilities: 'cl', TotalDebt: 'debt', LongTermDebt: 'ltd', TotalLiabilitiesNetMinorityInterest: 'tl', StockholdersEquity: 'eq', CommonStockEquity: 'eq2', RetainedEarnings: 're', OperatingCashFlow: 'ocf', CapitalExpenditure: 'capex', CashDividendsPaid: 'div', OrdinarySharesNumber: 'shares' };
function parseFund(j) {
  const res = j && j.timeseries && j.timeseries.result; if (!Array.isArray(res)) return { err: 'format' };
  const by = {}; let ccy = '';
  for (const r of res) {
    const ty = r && r.meta && Array.isArray(r.meta.type) ? String(r.meta.type[0] || '') : ''; if (!ty.startsWith('annual')) continue;
    const f = FUND_MAP[ty.slice(6)], arr = r[ty]; if (!f || !Array.isArray(arr)) continue;
    for (const it of arr) {
      const v = it && it.reportedValue && num(it.reportedValue.raw), d = it && String(it.asOfDate || ''); if (v == null || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
      if (it.currencyCode) ccy = String(it.currencyCode);
      const row = by[d] || (by[d] = { d, y: +d.slice(0, 4) }); row[f] = v;
    }
  }
  const years = Object.values(by).sort((a, b) => a.d.localeCompare(b.d)).map((r) => { if (r.ebit == null && r.ebit2 != null) r.ebit = r.ebit2; if (r.eq == null && r.eq2 != null) r.eq = r.eq2; delete r.ebit2; delete r.eq2; if (r.capex != null) r.capex = Math.abs(r.capex); if (r.div != null) r.div = Math.abs(r.div); if (r.cogs != null) r.cogs = Math.abs(r.cogs); if (r.int != null) r.int = Math.abs(r.int); return r; }).filter((r) => Object.keys(r).length > 3);
  return years.length ? { years, ccy } : { err: 'no_data' };
}
async function yahooFund(sym) {
  let err = 'network'; const now = Math.floor(Date.now() / 1000), types = Object.keys(FUND_MAP).map((k) => 'annual' + k).join(',');
  for (const host of YHOSTS) {
    const url = `https://${host}/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(sym)}?symbol=${encodeURIComponent(sym)}&type=${types}&period1=${now - 7 * 366 * 86400}&period2=${now + 86400}&merge=false&padTimeSeries=false`;
    let r;
    try { r = await fetchT(url, { headers: { 'user-agent': UA, accept: 'application/json,text/plain,*/*', 'accept-language': 'en-US,en;q=0.9' } }, TIMEOUT); }
    catch (e) { err = e && e.name === 'AbortError' ? 'timeout' : 'network'; continue; }
    if (r.status === 404) return { err: 'not_found' };
    if (r.status === 429) { err = 'rate_limited'; continue; }
    if (r.status === 401 || r.status === 403) { err = 'ditolak_' + r.status; continue; }
    if (!r.ok) { err = 'http_' + r.status; continue; }
    const j = await safeJson(r); if (!j) { err = 'format'; continue; }
    const p = parseFund(j); if (p.err === 'format') { err = 'format'; continue; }
    return p;
  }
  return { err };
}
async function chartItems(codes, interval, range, raw) {
  const items = {};
  await Promise.all(codes.map(async (c) => { const p = await yahooChart(raw ? c : symOf(c), interval, range); items[c] = p.err ? { ok: false, err: p.err, msg: p.msg } : Object.assign({ ok: true }, p); }));
  return items;
}

/* ---------- berita: mesin pencari (Google, Bing, Yahoo, GDELT) ---------- */
const NEWS_TIMEOUT = 6000;
const BLOCKED_RX = /unusual traffic|captcha|consent\.google|enable javascript|access denied|attention required|are you a robot/i;
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (m, e) => {
  if (e[0] === '#') { const cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); try { return String.fromCodePoint(cp); } catch (x) { return ''; } }
  return ENT[e.toLowerCase()] || m;
});
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9À-ɏ]+/g, ' ').trim();
const plainQ = (q) => String(q).replace(/\bwhen:\S+/gi, ' ').replace(/\s+/g, ' ').trim();
const whenDays = (q) => { const m = /\bwhen:(\d+)([hd])/i.exec(q); return m ? (m[2].toLowerCase() === 'h' ? Math.max(1, Math.ceil(+m[1] / 24)) : +m[1]) : 7; };
const unwrapBing = (link) => { try { const u = new URL(link); if (/(^|\.)bing\.com$/i.test(u.hostname) && /apiclick/i.test(u.pathname)) { const t = u.searchParams.get('url'); if (t && /^https?:\/\//i.test(t)) return t; } } catch (e) { /* pakai apa adanya */ } return link; };
const TAGRX = {}; const tagRx = (t) => TAGRX[t] || (TAGRX[t] = new RegExp('<' + t + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + t + '>', 'i'));
function parseRss(xml, n) {
  const items = [], seen = new Set(), re = /<item[\s>]([\s\S]*?)<\/item>/gi, cap = Math.max(n * 2, 12); let m;
  while ((m = re.exec(xml)) && items.length < cap) {
    const b = m[1], get = (tag) => { const x = tagRx(tag).exec(b); return x ? decode(x[1]).trim() : ''; };
    let title = get('title').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(), src = (get('source') || get('News:Source')).replace(/<[^>]+>/g, '').trim(); const link = unwrapBing(get('link')), t = Date.parse(get('pubDate'));
    if (!title) continue;
    if (src && title.endsWith(' - ' + src)) title = title.slice(0, -(src.length + 3)).trim();
    else if (!src) { const k = title.lastIndexOf(' - '); if (k > 10 && title.length - k <= 44) { src = title.slice(k + 3).trim(); title = title.slice(0, k).trim(); } }
    const key = norm(title); if (!key || seen.has(key)) continue; seen.add(key);
    items.push({ title: title.slice(0, 300), link: /^https?:\/\//i.test(link) ? link : '', src: src.slice(0, 80), t: isFinite(t) ? t : 0 });
  }
  items.sort((a, b) => b.t - a.t);
  return items.slice(0, n);
}
async function rssFetch(url, n) {
  let r;
  try { r = await fetchT(url, { headers: { 'user-agent': UA, accept: 'application/rss+xml,application/xml,text/xml,*/*', 'accept-language': 'id-ID,id;q=0.9,en;q=0.8' } }, NEWS_TIMEOUT); }
  catch (e) { return { err: e && e.name === 'AbortError' ? 'timeout' : 'network' }; }
  const status = r.status;
  if (status === 429 || status === 503) return { err: 'rate_limited', status };
  if (!r.ok) return { err: 'http_' + status, status };
  const xml = await r.text(); if (!/<rss|<feed|<channel/i.test(xml)) return { err: BLOCKED_RX.test(xml.slice(0, 4000)) ? 'blocked' : 'format', status };
  return { items: parseRss(xml, n), status };
}
const googleSrc = (q, n) => rssFetch('https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&hl=id&gl=ID&ceid=ID:id', n);
const bingSrc = (q, n) => rssFetch('https://www.bing.com/news/search?q=' + encodeURIComponent(plainQ(q)) + '&format=rss&setmkt=id-ID', n);
const yahooQ = (q) => { const p = plainQ(q), m = /\b[A-Z]{4}\b/.exec(p.replace(/"[^"]*"/g, ' ')); if (m && m[0] !== 'IHSG') return m[0] + '.JK'; if (/\bIHSG\b/.test(p)) return 'Jakarta Composite Index'; return p.replace(/["()]|\bOR\b/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); };
async function yahooSrc(y, n) { // pencarian Yahoo Finance (JSON): {news:[{title,publisher,link,providerPublishTime(detik)}]}
  let err = 'network', status = 0;
  for (const host of YHOSTS) {
    const url = `https://${host}/v1/finance/search?q=${encodeURIComponent(y)}&quotesCount=0&newsCount=${Math.min(30, n)}&lang=id-ID&region=ID&enableFuzzyQuery=false`;
    let r;
    try { r = await fetchT(url, { headers: { 'user-agent': UA, accept: 'application/json,text/plain,*/*' } }, NEWS_TIMEOUT); }
    catch (e) { err = e && e.name === 'AbortError' ? 'timeout' : 'network'; continue; }
    status = r.status;
    if (r.status === 429) { err = 'rate_limited'; continue; }
    if (!r.ok) { err = 'http_' + r.status; continue; }
    const j = await safeJson(r), arr = j && j.news; if (!Array.isArray(arr)) { err = 'format'; continue; }
    const seen = new Set(), items = [];
    for (const x of arr) { const title = String((x && x.title) || '').replace(/\s+/g, ' ').trim(), k = norm(title); if (!title || seen.has(k)) continue; seen.add(k); items.push({ title: title.slice(0, 300), link: /^https?:\/\//i.test((x && x.link) || '') ? x.link : '', src: String(x.publisher || '').slice(0, 80), t: num(x.providerPublishTime) ? x.providerPublishTime * 1000 : 0 }); }
    items.sort((a, b) => b.t - a.t); return { items: items.slice(0, n), status };
  }
  return { err, status };
}
const gdeltT = (s) => { const m = /^(\d{4})(\d{2})(\d{2})T?(\d{2})(\d{2})(\d{2})Z?$/.exec(String(s || '')); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : 0; };
async function gdeltSrc(q, n) { // GDELT DOC 2.0 (JSON, tanpa kunci): {articles:[{url,title,seendate,domain,language,sourcecountry}]}
  const url = 'https://api.gdeltproject.org/api/v2/doc/doc?query=' + encodeURIComponent(plainQ(q) + (/\b(Fed|FOMC|Federal Reserve|Treasury|Wall Street|OPEC)\b/.test(q) ? ' sourcelang:english' : ' sourcelang:indonesian')) + '&mode=artlist&format=json&sort=datedesc&maxrecords=' + Math.min(60, n * 3) + '&timespan=' + Math.min(30, whenDays(q)) + 'd';
  let r;
  try { r = await fetchT(url, { headers: { 'user-agent': UA, accept: 'application/json,text/plain,*/*' } }, NEWS_TIMEOUT); }
  catch (e) { return { err: e && e.name === 'AbortError' ? 'timeout' : 'network' }; }
  const status = r.status;
  if (status === 429 || status === 503) return { err: 'rate_limited', status };
  if (!r.ok) return { err: 'http_' + status, status };
  const txt = (await r.text()).trim(); if (!txt) return { items: [], status };
  let j; try { j = JSON.parse(txt); } catch (e) { return { err: 'format', status, msg: txt.slice(0, 100) }; }
  const arr = j && j.articles; if (!Array.isArray(arr)) return j && typeof j === 'object' ? { items: [], status } : { err: 'format', status };
  const seen = new Set(), items = [];
  for (const x of arr) { const title = String((x && x.title) || '').replace(/\s+/g, ' ').trim(), k = norm(title); if (!title || seen.has(k)) continue; seen.add(k); items.push({ title: title.slice(0, 300), link: /^https?:\/\//i.test((x && x.url) || '') ? x.url : '', src: String(x.domain || '').slice(0, 80), t: gdeltT(x.seendate) }); }
  items.sort((a, b) => b.t - a.t); return { items: items.slice(0, n), status };
}
const NEWS_SRC = ['google', 'bing', 'yahoo', 'gdelt'];
function newsFrom(src, q, y, n) {
  if (src === 'google') return googleSrc(q, n);
  if (src === 'bing') return bingSrc(q, n);
  if (src === 'yahoo') return yahooSrc(y || yahooQ(q), n);
  if (src === 'gdelt') return gdeltSrc(q, n);
  return Promise.resolve({ err: 'src_tidak_valid' });
}
async function newsAuto(q, y, n) { // berurutan sampai ada hasil (hemat CPU paket gratis)
  const tried = []; let first = '', anyOk = false;
  for (const s of ['bing', 'gdelt', 'yahoo', 'google']) {
    const r = await newsFrom(s, q, y, n); tried.push({ s, err: r.err || '', n: r.items ? r.items.length : 0, status: r.status || 0 });
    if (!r.err) { anyOk = true; if (r.items.length) return { items: r.items, via: s, tried }; } else if (!first) first = r.err;
  }
  return anyOk ? { items: [], via: 'auto', tried } : { err: first || 'no_data', tried };
}

/* ---------- /api/raw: ambil teks dari alamat publik apa saja (aman) ---------- */
const RAW_MAX = 1500000;
const RAW_CT = /xml|rss|atom|html|json|text\/plain|octet-stream/i;
const BAD_HOST = /(^|\.)(localhost|local|internal|lan|intranet|corp|home|invalid|test|example)$/i;
function checkUrl(s) { // hanya http/https ke host publik bernama; tolak IP, localhost, port aneh, kredensial
  let u; try { u = new URL(String(s)); } catch (e) { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== '80' && u.port !== '443') return null;
  const h = u.hostname.toLowerCase();
  if (!h || h.length > 120 || !h.includes('.') || h.includes(':') || h.startsWith('[') || /^[0-9a-fx.]+$/i.test(h) || BAD_HOST.test(h)) return null;
  if (String(s).length > 700) return null;
  return u;
}
function capStream(body, max) {
  if (!body) return body; let n = 0;
  return body.pipeThrough(new TransformStream({ transform(chunk, ctl) { n += chunk.byteLength; if (n > max) { ctl.enqueue(chunk.slice(0, Math.max(0, chunk.byteLength - (n - max)))); ctl.terminate(); return; } ctl.enqueue(chunk); } }));
}
async function rawFetch(u) {
  let r;
  try { r = await fetchT(u.href, { headers: { 'user-agent': UA, accept: 'application/rss+xml,application/atom+xml,application/xml,text/xml;q=0.9,text/html;q=0.8,application/json;q=0.7,*/*;q=0.3', 'accept-language': 'id-ID,id;q=0.9,en;q=0.8' }, redirect: 'follow' }, 9000); }
  catch (e) { return { res: json({ ok: false, err: e && e.name === 'AbortError' ? 'timeout' : 'network' }, 502), cacheable: false }; }
  if (r.url && !checkUrl(r.url)) { try { r.body && r.body.cancel(); } catch (e) { /* abaikan */ } return { res: json({ ok: false, err: 'url_tidak_valid' }, 400), cacheable: false }; }
  if (!r.ok) { try { r.body && r.body.cancel(); } catch (e) { /* abaikan */ } return { res: json({ ok: false, err: r.status === 429 || r.status === 503 ? 'rate_limited' : 'http_' + r.status, status: r.status }, 502), cacheable: false }; }
  const ct = (r.headers.get('content-type') || '').toLowerCase();
  if (ct && !RAW_CT.test(ct)) { try { r.body && r.body.cancel(); } catch (e) { /* abaikan */ } return { res: json({ ok: false, err: 'tipe_tidak_didukung', type: ct.slice(0, 60) }, 415), cacheable: false }; }
  const h = { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-final-url, x-src-type, x-src-status', 'x-final-url': r.url || u.href, 'x-src-type': ct.slice(0, 80) || 'unknown', 'x-src-status': String(r.status) };
  return { res: new Response(capStream(r.body, RAW_MAX), { status: 200, headers: h }), cacheable: true };
}

/* ---------- cache tepi (Cache API) ---------- */
async function withCache(url, ctx, ttl, produce) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (!cache || !ttl) return (await produce()).res;
  const key = new Request(url.origin + '/__c' + url.pathname + '?' + [...url.searchParams].sort().map(([k, v]) => k + '=' + v).join('&'));
  try { const hit = await cache.match(key); if (hit) return hit; } catch (e) { /* lanjut tanpa cache */ }
  const { res, cacheable } = await produce();
  if (cacheable && res.status === 200) { try { const cp = new Response(res.clone().body, res); cp.headers.set('cache-control', 'public, max-age=' + ttl); ctx.waitUntil(cache.put(key, cp)); } catch (e) { /* abaikan */ } }
  return res;
}

/* ---------- rute ---------- */
function codesOf(url, limit) {
  const yq = url.searchParams.get('y');
  if (yq) { // simbol Yahoo mentah: ?y=^GSPC,IDR=X,GC=F
    const list = [...new Set(yq.toUpperCase().split(',').map((x) => x.trim()).filter(Boolean))], bad = list.filter((c) => !YSYM_RX.test(c));
    if (!list.length) return { error: json({ ok: false, err: 'kode_kosong' }, 400) };
    if (bad.length) return { error: json({ ok: false, err: 'kode_tidak_valid', bad: bad.slice(0, 5) }, 400) };
    if (list.length > limit) return { error: json({ ok: false, err: 'terlalu_banyak_kode', max: limit }, 400) };
    return { codes: list, raw: true };
  }
  const raw = (url.searchParams.get('s') || '').toUpperCase().split(',').map((x) => x.trim().replace(/\.JK$/, '')).filter(Boolean);
  const codes = [...new Set(raw)], bad = codes.filter((c) => !symOf(c));
  if (!codes.length) return { error: json({ ok: false, err: 'kode_kosong' }, 400) };
  if (bad.length) return { error: json({ ok: false, err: 'kode_tidak_valid', bad: bad.slice(0, 5) }, 400) };
  if (codes.length > limit) return { error: json({ ok: false, err: 'terlalu_banyak_kode', max: limit }, 400) };
  return { codes };
}
async function handle(route, request, url, ctx) {
  if (route === 'ping') return json({ ok: true, v: VERSION, t: Date.now() });
  if (route === 'daily') {
    const range = url.searchParams.get('range') || '5d'; if (!D_RANGES.includes(range)) return json({ ok: false, err: 'range_tidak_valid' }, 400);
    const k = codesOf(url, maxCodes(range)); if (k.error) return k.error;
    return withCache(url, ctx, range === '5d' ? 30 : 600, async () => {
      const items = await chartItems(k.codes, '1d', range, k.raw), vals = Object.values(items);
      return { res: json({ ok: true, v: VERSION, t: Date.now(), range, items }), cacheable: vals.some((x) => x.ok) && !vals.some((x) => x.err === 'rate_limited' || x.err === 'timeout') };
    });
  }
  if (route === 'cal') { // riwayat dividen & split (sampai 5 tahun) untuk kalender
    const k = codesOf(url, 5); if (k.error) return k.error;
    return withCache(url, ctx, 6 * 3600, async () => {
      const items = {};
      await Promise.all(k.codes.map(async (c) => { const p = await yahooChart(k.raw ? c : symOf(c), '1d', '5y'); items[c] = p.err ? { ok: false, err: p.err } : { ok: true, divs: p.divs || [], splits: p.splits || [], last: p.last && p.last.px, ccy: p.ccy }; }));
      const vals = Object.values(items);
      return { res: json({ ok: true, v: VERSION, t: Date.now(), items }), cacheable: vals.some((x) => x.ok) && !vals.some((x) => x.err === 'rate_limited' || x.err === 'timeout') };
    });
  }
  if (route === 'intraday') {
    const iv = url.searchParams.get('interval') || '5m', range = url.searchParams.get('range') || '5d';
    if (!I_ALLOWED[iv] || !I_ALLOWED[iv].includes(range)) return json({ ok: false, err: 'interval_atau_range_tidak_valid' }, 400);
    const k = codesOf(url, 3); if (k.error) return k.error;
    return withCache(url, ctx, iv === '1m' ? 30 : 60, async () => {
      const items = await chartItems(k.codes, iv, range, k.raw), vals = Object.values(items);
      return { res: json({ ok: true, v: VERSION, t: Date.now(), interval: iv, range, items }), cacheable: vals.some((x) => x.ok) && !vals.some((x) => x.err === 'rate_limited' || x.err === 'timeout') };
    });
  }
  if (route === 'quotes') { // ringkas untuk halaman PASAR: harga terakhir, penutupan sebelumnya, 40 penutupan harian terakhir (sparkline)
    const k = codesOf(url, 10); if (k.error) return k.error;
    return withCache(url, ctx, 45, async () => {
      const items = {};
      await Promise.all(k.codes.map(async (c) => {
        const p = await yahooChart(k.raw ? c : symOf(c), '1d', '3mo');
        if (p.err) { items[c] = { ok: false, err: p.err, msg: p.msg }; return; }
        const cl = []; for (let i = 0; i < p.ts.length; i++) if (num(p.c[i]) != null) cl.push([p.ts[i], p.c[i]]);
        if (cl.length < 2) { items[c] = { ok: false, err: 'no_data' }; return; }
        const last = cl[cl.length - 1], prev = cl[cl.length - 2];
        items[c] = { ok: true, sym: p.sym, name: p.name, ccy: p.ccy, tz: p.tz, px: p.last.px != null ? p.last.px : last[1], pc: prev[1], t: p.last.t || last[0], bt: last[0], n: cl.length, spark: cl.slice(-40).map((x) => +x[1].toPrecision(7)) };
      }));
      const vals = Object.values(items);
      return { res: json({ ok: true, v: VERSION, t: Date.now(), items }), cacheable: vals.some((x) => x.ok) && !vals.some((x) => x.err === 'rate_limited' || x.err === 'timeout') };
    });
  }
  if (route === 'fund') { // laporan keuangan tahunan satu emiten (angka penuh, mata uang asli), cache 6 jam
    const k = codesOf(url, 1); if (k.error) return k.error;
    const c = k.codes[0], sym = k.raw ? c : symOf(c);
    return withCache(url, ctx, 21600, async () => {
      const p = await yahooFund(sym);
      return p.err ? { res: json({ ok: false, err: p.err, code: c }), cacheable: false } : { res: json({ ok: true, v: VERSION, t: Date.now(), code: c, sym, ccy: p.ccy, years: p.years }), cacheable: true };
    });
  }
  if (route === 'news') {
    const clean = (k, max) => (url.searchParams.get(k) || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
    const q = clean('q', 161), y = clean('y', 60), src = clean('src', 10) || 'auto', n = Math.min(30, Math.max(1, parseInt(url.searchParams.get('n') || '15', 10) || 15));
    if (q.length < 2 || q.length > 160) return json({ ok: false, err: 'q_tidak_valid' }, 400);
    if (src !== 'auto' && !NEWS_SRC.includes(src)) return json({ ok: false, err: 'src_tidak_valid' }, 400);
    return withCache(url, ctx, 300, async () => {
      const r = src === 'auto' ? await newsAuto(q, y, n) : await newsFrom(src, q, y, n);
      return r.err ? { res: json({ ok: false, err: r.err, status: r.status || 0, src, tried: r.tried }), cacheable: false } : { res: json({ ok: true, v: VERSION, t: Date.now(), q, src: r.via || src, items: r.items, tried: r.tried }), cacheable: true };
    });
  }
  if (route === 'raw') {
    const u = checkUrl(url.searchParams.get('url') || ''); if (!u) return json({ ok: false, err: 'url_tidak_valid' }, 400);
    return withCache(url, ctx, 300, () => rawFetch(u));
  }
  if (route === 'health') {
    const timed = async (f) => { const t0 = Date.now(); let r; try { r = await f(); } catch (e) { r = { ok: false, err: 'internal' }; } return Object.assign({}, r, { ms: Date.now() - t0 }); };
    const chk = async (sym) => { const p = await yahooChart(sym, '1d', '5d'); return p.err ? { ok: false, err: p.err } : { ok: true, bars: p.ts.length, lastT: p.ts[p.ts.length - 1] || 0, px: p.last.px }; };
    const srcChk = (sname) => timed(async () => { const r = await newsFrom(sname, 'IHSG when:2d', 'IHSG', 5); return r.err ? { ok: false, err: r.err, status: r.status || 0 } : { ok: true, n: r.items.length, newest: r.items[0] ? r.items[0].t : 0 }; });
    const [ihsg, saham, glob, g, bi, ya, gd] = await Promise.all([timed(() => chk('^JKSE')), timed(() => chk('BBCA.JK')), timed(() => chk('IDR=X')), srcChk('google'), srcChk('bing'), srcChk('yahoo'), srcChk('gdelt')]);
    const berita = [bi, gd, ya, g].find((x) => x.ok) || g;
    return json({ ok: true, v: VERSION, t: Date.now(), checks: { yahoo_ihsg: ihsg, yahoo_saham: saham, yahoo_global: glob, berita, news: { google: g, bing: bi, yahoo: ya, gdelt: gd } } });
  }
  return json({ ok: false, err: 'rute_tidak_ada' }, 404);
}

/* ---------- halaman penjelasan (Worker mandiri), asal yang diizinkan ---------- */
const SEC = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY' };
const LANDING = '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Perantara data Meja Trading BEI</title>'
  + '<style>:root{color-scheme:light dark}body{font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;max-width:34rem;margin:0 auto;padding:2rem 1rem}h1{font-size:1.3rem;line-height:1.25;margin:0 0 .75rem}code{background:rgba(127,127,127,.2);padding:.1em .35em;border-radius:4px}</style></head><body>'
  + '<h1>Perantara data Meja Trading BEI</h1>'
  + '<p>Ini <b>bukan situs untuk dikunjungi</b>. Ini layanan kecil milik pribadi yang dipanggil aplikasi riset saham <b>Meja Trading BEI</b> untuk mengambilkan harga saham (Yahoo Finance) dan judul berita publik, karena peramban tidak boleh mengambilnya langsung.</p>'
  + '<ul><li>Tidak ada login dan tidak pernah meminta kata sandi, PIN, OTP, atau data kartu/rekening.</li><li>Tidak menyimpan data pengunjung; tanpa cookie, iklan, atau pelacak.</li><li>Hanya menjawab permintaan baca-saja (<code>GET</code>) ke <code>/api/…</code>.</li></ul>'
  + '<p>Cek apakah layanan hidup: <a href="/api/ping">/api/ping</a></p>'
  + '<p lang="en">This is a private, read-only data relay for a personal stock-research app. It has no login, collects no personal data and sets no cookies.</p></body></html>';
const textRes = (body, type, status = 200, extra = {}) => new Response(body, { status, headers: Object.assign({ 'content-type': type + '; charset=utf-8', 'cache-control': 'public, max-age=300' }, SEC, extra) });
const landing = (method) => new Response(method === 'HEAD' ? null : LANDING, { status: 200, headers: Object.assign({ 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" }, SEC) });
const normOrigin = (x) => String(x || '').trim().replace(/\/+$/, '').toLowerCase();
const originsOf = (env) => [...new Set([...ALLOWED_ORIGINS, ...String((env && env.ALLOWED_ORIGINS) || '').split(/[\s,]+/)].map(normOrigin).filter(Boolean))];

const WORKER = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), i = url.pathname.indexOf('/api/');
    if (i < 0 && !url.pathname.endsWith('/api')) {
      if (env && env.ASSETS) return env.ASSETS.fetch(request);
      if (request.method === 'GET' || request.method === 'HEAD') { // Worker mandiri (tanpa situs statis): jawab ramah, bukan galat mentah
        if (url.pathname === '/' || url.pathname === '/index.html') return landing(request.method);
        if (url.pathname === '/robots.txt') return textRes(request.method === 'HEAD' ? null : 'User-agent: *\nDisallow: /\n', 'text/plain');
      }
      return textRes('Not found', 'text/plain', 404, { 'cache-control': 'no-store' });
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, HEAD, OPTIONS', 'access-control-max-age': '86400' } });
    if (request.method !== 'GET' && request.method !== 'HEAD') return json({ ok: false, err: 'metode_tidak_didukung' }, 405, { allow: 'GET, HEAD' });
    const route = i < 0 ? '' : url.pathname.slice(i + 5).replace(/\/+$/, '');
    const list = originsOf(env), restricted = list.length > 0 && !list.includes('*'), origin = normOrigin(request.headers.get('origin'));
    if (restricted && route !== 'ping' && route !== '') { // hanya situs yang diizinkan (atau satu asal dengan Worker ini)
      const same = origin ? origin === normOrigin(url.origin) : (request.headers.get('sec-fetch-site') || '') === 'same-origin';
      if (!same && !list.includes(origin)) return json({ ok: false, err: 'forbidden', why: origin ? 'asal_tidak_diizinkan' : 'tanpa_asal', origin: origin.slice(0, 120) }, 403, { vary: 'origin' });
    }
    try {
      if (route === '') return json({ ok: true, v: VERSION, service: 'Meja Trading BEI - perantara data', routes: ['ping', 'health', 'daily', 'intraday', 'quotes', 'fund', 'cal', 'news', 'raw'], terbatas: restricted });
      const res = await handle(route, request, url, ctx || { waitUntil() {} });
      if (restricted && origin && list.includes(origin)) { const r2 = new Response(res.body, res); r2.headers.set('access-control-allow-origin', origin); r2.headers.append('vary', 'origin'); return r2; }
      return res;
    }
    catch (e) { return json({ ok: false, err: 'internal', msg: String((e && e.message) || e).slice(0, 120) }, 500); }
  }
};

/* ===== Adapter Vercel (Node.js Function): memetakan (req, res) Node ke handler Worker di atas ===== */
const CACHE_S = { daily: (u) => (u.searchParams.get('range') === '5d' ? 30 : 600), quotes: () => 45, fund: () => 21600, cal: () => 21600, intraday: () => 60, news: () => 120, raw: () => 300 };
import { config as authConfig, verify as authVerify } from '../lib/auth.js';
const MEM = new Map(); // cache memori per instance (CDN publik DIMATIKAN karena semua data wajib login)
export default async function handler(req, res) {
  try {
    if (!authConfig().ok) { res.statusCode = 503; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.end('{"ok":false,"err":"auth_belum_diatur"}'); return; }
    if (!authVerify(req.headers.cookie)) { res.statusCode = 401; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.end('{"ok":false,"err":"auth"}'); return; }
    const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim(), host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const u0 = new URL(req.url, proto + '://' + host), r = u0.searchParams.get('r') || ''; u0.searchParams.delete('r');
    const route = r.replace(/^\/+|\/+$/g, '');
    const url = new URL(proto + '://' + host + '/api/' + route + u0.search);
    const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
    const mkey = req.method === 'GET' ? url.pathname + url.search : '', hit = mkey && MEM.get(mkey);
    if (hit && hit.exp > Date.now()) { res.statusCode = 200; for (const [k, v] of hit.h) res.setHeader(k, v); res.setHeader('cache-control', 'private, no-store'); res.setHeader('x-mem', 'hit'); res.end(hit.body); return; }
    const response = await WORKER.fetch(new Request(url, { method: req.method, headers }), { ALLOWED_ORIGINS: url.origin }, { waitUntil() {} });
    const body = Buffer.from(await response.arrayBuffer());
    res.statusCode = response.status; response.headers.forEach((v, k) => res.setHeader(k, v));
    const ttl = CACHE_S[route] && CACHE_S[route](url); let good = false;
    if (ttl && response.status === 200 && req.method === 'GET') { try { const j = JSON.parse(body.toString('utf8')); const vals = j && j.items && !Array.isArray(j.items) ? Object.values(j.items) : null; good = !!j && j.ok === true && (vals ? vals.some((x) => x && x.ok) && !vals.some((x) => x && (x.err === 'rate_limited' || x.err === 'timeout')) : Array.isArray(j.items) ? j.items.length > 0 : true); } catch (e) { good = route === 'raw'; } }
    res.setHeader('cache-control', 'private, no-store');
    if (good && mkey) { if (MEM.size > 150) MEM.delete(MEM.keys().next().value); const hh = []; response.headers.forEach((v, k) => { if (!/^(cache-control|set-cookie|content-length|content-encoding)$/i.test(k)) hh.push([k, v]); }); MEM.set(mkey, { exp: Date.now() + ttl * 1000, h: hh, body }); }
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (e) { res.statusCode = 500; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify({ ok: false, err: 'internal', msg: String((e && e.message) || e).slice(0, 120) })); }
}
