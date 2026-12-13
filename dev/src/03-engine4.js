/* MEJA TRADING — mesin bagian 4: berita LINTAS-SUMBER.
 * Parser RSS/Atom yang toleran, ekstraksi metadata tautan artikel, deteksi saham yang disebut (kode & nama),
 * kategori (aksi korporasi, kinerja, makro, komoditas, …) dan skor relevansi untuk analisis saham.
 * Murni (tanpa DOM/jaringan) agar bisa diuji di Node. Heuristik kata kunci: PERKIRAAN KASAR, bukan pemahaman isi berita. */
(function () {
  const E = MT;

  /* ---------- teks & tanggal ---------- */
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };
  E.decodeEntities = (s) => String(s == null ? '' : s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') { const cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); try { return cp > 0 && cp < 0x110000 ? String.fromCodePoint(cp) : ''; } catch (x) { return ''; } }
    const v = ENT[e.toLowerCase()]; return v === undefined ? m : v;
  });
  E.htmlText = (s) => E.decodeEntities(E.decodeEntities(s).replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  E.normTitle = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const ID_MONTH = { januari: 'January', februari: 'February', maret: 'March', mei: 'May', juni: 'June', juli: 'July', agustus: 'August', agu: 'Aug', agt: 'Aug', oktober: 'October', okt: 'Oct', desember: 'December', des: 'Dec' };
  const ID_DAY = /\b(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu)\b,?\s*/i;
  E.parseFeedDate = (str) => {
    let s = String(str == null ? '' : str).trim(); if (!s) return NaN;
    s = s.replace(ID_DAY, '').replace(/\b(januari|februari|maret|mei|juni|juli|agustus|agu|agt|oktober|okt|desember|des)\b/gi, (m) => ID_MONTH[m.toLowerCase()]);
    s = s.replace(/\bWITA\b/g, '+0800').replace(/\bWIT\b/g, '+0900').replace(/\bWIB\b/g, '+0700').replace(/\b(GMT|UTC)\s*\+\s*(\d{1,2})(?::?(\d{2}))?\b/g, (m, z, h, mm) => '+' + String(h).padStart(2, '0') + (mm || '00'));
    if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(s)) s = s.replace(' ', 'T') + '+07:00';      // tanpa zona → anggap WIB
    else if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s += 'T00:00:00+07:00';
    const t = Date.parse(s); return isFinite(t) ? t : NaN;
  };

  /* ---------- parser RSS / Atom / RDF ---------- */
  const TAGRX = {}, tagRx = (t) => TAGRX[t] || (TAGRX[t] = new RegExp('<' + t + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + t + '\\s*>', 'i'));
  const pick = (b, names) => { for (const n of names) { const m = tagRx(n).exec(b); if (m) { const v = E.decodeEntities(m[1]).trim(); if (v) return v; } } return ''; };
  const urlOk = (u) => /^https?:\/\/[^\s]+$/i.test(u || '');
  E.parseFeed = (text, opts = {}) => {
    const xml = String(text || '').replace(/^﻿/, '').slice(0, 2000000), max = opts.max || 120;
    const kind = /<rss[\s>]/i.test(xml) ? 'rss' : /<feed[\s>]/i.test(xml) ? 'atom' : /<rdf:RDF/i.test(xml) ? 'rdf' : /<channel[\s>]/i.test(xml) ? 'rss' : 'unknown';
    const re = /<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1\s*>/gi, items = [], seen = new Set(); let m, first = -1;
    while ((m = re.exec(xml)) && items.length < max) {
      if (first < 0) first = m.index;
      const b = m[2], title = E.htmlText(pick(b, ['title']));
      if (!title) continue;
      let link = ''; const lt = pick(b, ['link']); if (urlOk(lt)) link = lt;
      if (!link) { const lr = /<link\b[^>]*>/gi; let lm, alt = ''; while ((lm = lr.exec(b))) { const h = /\bhref\s*=\s*["']([^"']+)["']/i.exec(lm[0]); if (!h) continue; const rel = /\brel\s*=\s*["']([^"']+)["']/i.exec(lm[0]); if (!rel || /alternate/i.test(rel[1])) { link = E.decodeEntities(h[1]); break; } if (!alt) alt = E.decodeEntities(h[1]); } if (!link) link = alt; }
      if (!urlOk(link)) { const o = pick(b, ['feedburner:origLink', 'guid', 'id']); link = urlOk(o) ? o : ''; }
      const t = E.parseFeedDate(pick(b, ['pubDate', 'dc:date', 'published', 'updated', 'date']));
      let desc = E.htmlText(pick(b, ['description', 'summary', 'content:encoded', 'content'])).replace(/\s*The post .{0,200} appeared first on .*$/i, '').trim();
      if (desc.length > 300) desc = desc.slice(0, 297).replace(/\s+\S*$/, '') + '…';
      { const nd = E.normTitle(desc), nt = E.normTitle(title); if (desc.length < 25 || nd.startsWith(nt) || nt.startsWith(nd)) desc = ''; }
      const key = E.normTitle(title); if (!key || seen.has(key)) continue; seen.add(key);
      items.push({ title: title.slice(0, 300), link: urlOk(link) ? link.slice(0, 500) : '', t: isFinite(t) ? t : 0, desc });
    }
    items.sort((a, b) => b.t - a.t);
    return { kind, title: first > 0 ? E.htmlText(pick(xml.slice(0, first), ['title'])).slice(0, 80) : '', items, n: items.length };
  };

  /* ---------- metadata halaman artikel (HTML) ---------- */
  E.parseHtmlMeta = (html, pageUrl) => {
    const h = String(html || '').slice(0, 400000), meta = {};
    const tr = /<meta\b[^>]*>/gi; let m;
    while ((m = tr.exec(h))) {
      const a = {}, ar = /([a-zA-Z:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g; let x; while ((x = ar.exec(m[0]))) a[x[1].toLowerCase()] = x[2] !== undefined ? x[2] : x[3];
      const key = String(a.property || a.name || a.itemprop || '').toLowerCase(); if (key && a.content !== undefined && !(key in meta)) meta[key] = E.htmlText(a.content);
    }
    const tt = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(h), pageTitle = tt ? E.htmlText(tt[1]) : '';
    const hm = /^https?:\/\/([^\/?#:@\s]+)/i.exec(String(pageUrl || '')), host = hm ? hm[1].toLowerCase().replace(/^www\./, '') : '';
    const site = meta['og:site_name'] || host;
    let title = meta['og:title'] || meta['twitter:title'] || pageTitle;
    if (title && site) { const sx = site.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); title = title.replace(new RegExp('\\s*[|–—-]\\s*' + sx + '\\s*$', 'i'), '').trim(); }
    const desc = meta['og:description'] || meta['twitter:description'] || meta.description || '';
    let t = NaN; for (const k of ['article:published_time', 'og:article:published_time', 'datepublished', 'pubdate', 'date', 'dc.date.issued', 'publishdate']) if (meta[k]) { t = E.parseFeedDate(meta[k]); if (isFinite(t)) break; }
    if (!isFinite(t)) { const j = /"datePublished"\s*:\s*"([^"]+)"/i.exec(h) || /<time\b[^>]*\bdatetime\s*=\s*["']([^"']+)["']/i.exec(h); if (j) t = E.parseFeedDate(j[1]); }
    const canon = /<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*\bhref\s*=\s*["']([^"']+)["']/i.exec(h);
    return { title: (title || '').slice(0, 300), desc: desc.length > 400 ? desc.slice(0, 397) + '…' : desc, site: site.slice(0, 60), t: isFinite(t) ? t : 0, url: urlOk(meta['og:url']) ? meta['og:url'] : canon && urlOk(canon[1]) ? canon[1] : (pageUrl || '') };
  };

  /* ---------- saham yang disebut ---------- */
  E.ALIASES = {
    BBCA: ['Bank Central Asia', 'BCA'], BBRI: ['Bank Rakyat Indonesia', 'BRI'], BMRI: ['Bank Mandiri', 'Mandiri'], BBNI: ['Bank Negara Indonesia', 'BNI'], BRIS: ['Bank Syariah Indonesia', 'BSI'],
    TLKM: ['Telkom Indonesia', 'Telkom', 'Telkomsel'], EXCL: ['XL Axiata', 'XLSmart', 'XL Smart'], ISAT: ['Indosat Ooredoo Hutchison', 'Indosat'], TOWR: ['Sarana Menara Nusantara', 'Sarana Menara'],
    ASII: ['Astra International', 'Astra'], UNVR: ['Unilever Indonesia'], ICBP: ['Indofood CBP'], INDF: ['Indofood Sukses Makmur', 'Indofood'], CPIN: ['Charoen Pokphand Indonesia', 'Charoen Pokphand'],
    AMRT: ['Sumber Alfaria Trijaya', 'Alfamart'], MAPI: ['Mitra Adiperkasa'], KLBF: ['Kalbe Farma', 'Kalbe'],
    ADRO: ['Adaro Energy', 'Adaro', 'AlamTri'], PTBA: ['Bukit Asam'], ITMG: ['Indo Tambangraya Megah', 'Indo Tambangraya'], ANTM: ['Aneka Tambang', 'Antam'], INCO: ['Vale Indonesia'], MDKA: ['Merdeka Copper Gold', 'Merdeka Copper'],
    MEDC: ['Medco Energi', 'Medco'], PGAS: ['Perusahaan Gas Negara', 'PGN'], GOTO: ['GoTo Gojek Tokopedia', 'GoTo', 'Gojek', 'Tokopedia'], BUKA: ['Bukalapak'],
    SMGR: ['Semen Indonesia'], BSDE: ['Bumi Serpong Damai', 'Sinar Mas Land'], CTRA: ['Ciputra Development', 'Ciputra'], JSMR: ['Jasa Marga']
  };
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cacheM = new Map();
  /* Pencocok: kode harus HURUF BESAR persis (BBCA, bukan "bbca"); nama/alias dicocokkan per kata (alias berhuruf besar-kecil campur / singkatan: peka huruf). */
  E.buildMentions = (codes) => {
    const key = codes.join(','); if (cacheM.has(key)) return cacheM.get(key);
    const defs = codes.map((c) => {
      const names = (E.ALIASES[c] || []).slice(); const nm = E.nameOf ? E.nameOf(c) : ''; if (nm && !names.includes(nm)) names.push(nm);
      return { c, tick: new RegExp('(^|[^A-Za-z0-9])' + esc(c) + '(?:\\.JK)?(?![A-Za-z0-9])'), names: names.filter((n) => n.length >= 3).map((n) => ({ rx: new RegExp('(^|[^A-Za-z0-9])' + esc(n).replace(/\s+/g, '\\s+') + '(?![A-Za-z0-9])', /[A-Z]/.test(n.slice(1)) ? '' : 'i') })) };
    });
    const f = (text) => {
      const ticker = [], name = []; const s = String(text || '');
      for (const d of defs) { if (d.tick.test(s)) ticker.push(d.c); else if (d.names.some((n) => n.rx.test(s))) name.push(d.c); }
      return { ticker, name };
    };
    if (cacheM.size > 20) cacheM.clear(); cacheM.set(key, f); return f;
  };

  /* ---------- kategori & relevansi ---------- */
  const MG = (id, name, grp, re) => ({ id, name, grp, re });
  E.MACRO_TAGS = [
    MG('suku_bunga', 'Suku bunga', 'makro', /suku bunga|\bBI[- ]?rate\b|BI7DRR|bunga acuan|fed funds|(naik|turun|pangkas|potong|tahan)\w* bunga/i),
    MG('inflasi', 'Inflasi', 'makro', /inflasi|deflasi|\bIHK\b|indeks harga konsumen|\bCPI\b/i),
    MG('kurs', 'Rupiah & kurs', 'makro', /rupiah|\bkurs\b|nilai tukar|dolar AS|dollar AS|USD\/IDR/i),
    MG('bank_sentral', 'Bank sentral', 'makro', /Bank Indonesia|\bBI\b|The Fed|Federal Reserve|\bFOMC\b|\bECB\b|bank sentral|Powell|Warjiyo/),
    MG('pdb', 'Pertumbuhan ekonomi', 'makro', /\bPDB\b|pertumbuhan ekonomi|produk domestik bruto|ekonomi (tumbuh|kuartal|indonesia)|resesi/i),
    MG('fiskal', 'Fiskal & APBN', 'makro', /\bAPBN\b|defisit anggaran|belanja negara|penerimaan (pajak|negara)|utang pemerintah|Menteri Keuangan|Kemenkeu/i),
    MG('perdagangan', 'Perdagangan', 'makro', /neraca perdagangan|surplus perdagangan|cadangan devisa|tarif (impor|trump|resiprokal)|perang dagang|bea masuk/i),
    MG('obligasi', 'Obligasi & yield', 'makro', /obligasi|\bSBN\b|\bSUN\b|surat utang|\byield\b|imbal hasil/i),
    MG('ihsg', 'Pasar saham', 'pasar', /\bIHSG\b|indeks harga saham gabungan|\bLQ45\b|\bIDX30\b|bursa (saham|efek)|Bursa Efek Indonesia|penutupan (perdagangan|bursa)|\bnet (buy|sell)\b|beli bersih|jual bersih|asing (borong|lepas|catat)|saham (sektor|unggulan)/i),
    MG('global', 'Bursa global', 'pasar', /Wall Street|Dow Jones|Nasdaq|S&P ?500|Nikkei|Hang Seng|bursa (Asia|global|AS|Eropa)|saham AS|Shanghai/i),
    MG('fed_global', 'The Fed & bank sentral dunia', 'global', /\bFed\b|Federal Reserve|\bFOMC\b|\bECB\b|\bBOJ\b|Bank of (Japan|England)|\bPBoC\b|Powell|Lagarde|rate (hike|cut|decision)|(raise[sd]?|hike[sd]?|cut|lower[sd]?|hold|holds|keeps?) (interest )?rates?|interest rates?|quantitative (tightening|easing)|dot plot/i),
    MG('ekonomi_global', 'Ekonomi global', 'global', /Treasury yields?|jobs report|nonfarm|payrolls?|unemployment rate|consumer price|\bPCE\b|global (growth|economy|recession)|recession (fears|risk)|\btariffs?\b|trade war|\bOPEC\+?\b|oil prices?|dollar index|\bDXY\b|strong(er)? dollar|China (economy|stimulus|property|exports|GDP)|Wall Street|stocks? (fall|rally|slump|surge|tumble)|bond (market|yields?)|\bIMF\b|World Bank|The Fed/i),
    MG('komoditas', 'Komoditas', 'komoditas', /batu ?bara|\bnikel\b|\bCPO\b|minyak sawit|minyak mentah|\bcrude\b|\bbrent\b|\bWTI\b|harga emas|\btimah\b|tembaga|gas alam|\bLNG\b|komoditas|bauksit/i)
  ];
  const GRP_OF_TAG = { dividen: 'aksi', split: 'aksi', rsplit: 'aksi', buyback: 'aksi', rights: 'aksi', placement: 'aksi', warrant: 'aksi', akuisisi: 'aksi', divestasi: 'aksi', delisting: 'risiko', suspensi: 'risiko', pkpu: 'risiko', hukum: 'risiko', kinerja: 'kinerja', kontrak: 'kinerja', ekspansi: 'kinerja', insider: 'aksi', rating: 'analis', regulasi: 'regulasi', komoditas: 'komoditas', indeks: 'aksi', rups: 'aksi' };
  E.NEWS_GROUPS = [['emiten', 'Saham disebut'], ['aksi', 'Aksi korporasi'], ['kinerja', 'Kinerja'], ['risiko', 'Risiko'], ['analis', 'Analis'], ['makro', 'Makro'], ['pasar', 'Pasar'], ['global', 'Global'], ['komoditas', 'Komoditas'], ['regulasi', 'Regulasi']];
  const FIN = /\bFed\b|Federal Reserve|\bFOMC\b|Wall Street|Treasury|interest rates?|rate (hike|cut)|inflation|tariffs?|oil prices?|recession|central bank|stock market|\beconomy\b|saham|emiten|bursa|\bIHSG\b|\bBEI\b|\bOJK\b|investor|obligasi|rupiah|dividen|\bTbk\b|pasar modal|reksa ?dana|suku bunga|inflasi|laba bersih|laba|pendapatan|kuartal|laporan keuangan|right issue|buyback|ekonomi|perbankan|kredit|\bAPBN\b|ekspor|impor|harga (batu ?bara|nikel|emas|minyak|cpo)|target harga|rekomendasi|analis|valuasi|kapitalisasi|market cap|\bIPO\b|stock|shares/i;
  const NOISE = /\b(artis|selebriti|seleb|gosip|zodiak|ramalan|horoskop|resep|sepak ?bola|liga (1|champions|inggris|italia)|timnas|piala dunia|badminton|motogp|k-?pop|konser|pilkada|pilpres|cerai|togel|slot|judi|giveaway|lowongan|loker|cpns)\b/i;
  E.NEWS_MIN_SCORE = 2.5;
  /* it: {title, desc?} ; mention: hasil E.buildMentions(...) atau null. → {sc, rel, tags[], macro[], codes[], tick[], grp[]} */
  E.newsMeta = (it, mention) => {
    const title = String((it && it.title) || ''), text = title + (it && it.desc ? ' ' + it.desc : '');
    const tags = E.NEWS_TAGS ? E.NEWS_TAGS.filter((t) => t.re.test(text)).map((t) => t.id) : [];
    const macro = E.MACRO_TAGS.filter((t) => t.re.test(text)).map((t) => t.id);
    const mm = mention ? mention(text) : { ticker: [], name: [] }, fin = FIN.test(text), noise = NOISE.test(title);
    const ctx = fin || mm.ticker.length > 0 || mm.name.length > 0;
    let sc = 0;
    if (mm.ticker.length) sc += 3.5; else if (mm.name.length && (fin || tags.length || macro.length)) sc += 2.5;
    if (ctx) sc += Math.min(3, tags.length * 1.2);
    sc += ctx || macro.length >= 2 ? Math.min(3, macro.length * 1.5) : macro.length * 0.5;
    if (fin) sc += 1;
    if (noise && !mm.ticker.length) sc -= 4;
    const codes = mm.ticker.concat(mm.name.filter((c) => !mm.ticker.includes(c))), grp = new Set();
    if (codes.length && (mm.ticker.length || fin || tags.length || macro.length)) grp.add('emiten');
    if (ctx) tags.forEach((t) => { if (GRP_OF_TAG[t]) grp.add(GRP_OF_TAG[t]); });
    macro.forEach((id) => grp.add(E.MACRO_TAGS.find((x) => x.id === id).grp));
    return { sc: +sc.toFixed(2), rel: sc >= E.NEWS_MIN_SCORE, tags, macro, codes, tick: mm.ticker, grp: [...grp] };
  };
  E.groupsOfTags = (ids) => { const out = []; (ids || []).forEach((id) => { const g = GRP_OF_TAG[id]; if (g && !out.includes(g)) out.push(g); }); return out; };
  E.tagName = (id) => { const t = (E.NEWS_TAGS || []).find((x) => x.id === id) || E.MACRO_TAGS.find((x) => x.id === id); return t ? t.name : id; };

  /* ---------- kolam berita pasar ---------- */
  /* rank: skor relevansi + kebaruan (jam). Berita >3 hari dibuang oleh mergePool. */
  E.newsRank = (it, now) => { const ageH = it.t > 0 ? Math.max(0, (now - it.t) / 3600e3) : 72; return (it.sc || 0) + Math.max(0, 3 - ageH / 12) - (it.t > 0 ? 0 : 1); };
  E.mergePool = (pool, fresh, now, o = {}) => {
    const maxN = o.max || 80, maxAge = (o.days || 3) * 86400000, seen = new Map();
    const add = (x) => { const k = E.normTitle(x.title); if (!k) return; const old = seen.get(k); if (!old || (x.t || 0) > (old.t || 0) || ((x.sc || 0) > (old.sc || 0) && (x.t || 0) === (old.t || 0))) seen.set(k, x); };
    (pool || []).forEach(add); (fresh || []).forEach(add);
    return [...seen.values()].filter((x) => !x.t || now - x.t <= maxAge).sort((a, b) => E.newsRank(b, now) - E.newsRank(a, now)).slice(0, maxN);
  };
})();

/* ===== engine5.js ===== */