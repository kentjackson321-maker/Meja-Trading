/* MEJA TRADING — ANALYST (2/2): Fundamental, Valuasi, Flow & Broker, Skor, Red Team, Prompt. Cangkang modul & tab lain: mods5.js. */
(function (U) {
  const { E, S, $, esc, fmt: F, chip } = U, isNum = E.isNum, n0 = E.n0, n1 = E.n1, n2 = E.n2, reg = U.an.reg;
  const px2 = (x) => (isNum(x) ? F.px(x) : '–'), pc = (x, d = 1) => (isNum(x) ? F.pct(x, d) : '–'), D = (t) => (isNum(t) ? E.fmtDate(t) : '–');
  const tcls = (x) => (x > 0 ? 'up' : x < 0 ? 'down' : ''), toneOf = (s) => (s >= 65 ? 'up' : s >= 45 ? 'warn' : 'down');
  const sgn = (x, f = n0) => (isNum(x) ? (x > 0 ? '+' : x < 0 ? '−' : '') + f(Math.abs(x)) : '–'), fv = (x) => (Math.abs(x) >= 1000 ? n0(x) : n1(x));
  const GOALS = E.GOALS, opt = (arr, cur) => arr.map(([v, l]) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const btn = (label, act, extra = '', cls = 'btn sm') => `<button class="${cls}" data-act="${act}" ${extra}>${esc(label)}</button>`;
  const goTab = (label, k) => btn(label, 'an.tab', `data-k="${k}"`), goMod = (label, to) => btn(label, 'nav', `data-to="${to}"`);
  const man = (code) => (S.man[code] = S.man[code] || {}), ds = (x) => (isNum(x) ? String(Math.round(x * 1e6) / 1e6).replace('.', ',') : '');
  const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;

  /* ================= FUNDAMENTAL (Bagian 5, 6, 8, 23) ================= */
  const FIELDS = E.FUND_FIELDS, FLD = Object.fromEntries(FIELDS);
  const UNITS = [[1, 'Rp penuh'], [1e3, 'Rp ribu'], [1e6, 'Rp juta'], [1e9, 'Rp miliar'], [1e12, 'Rp triliun']], SUS = [[1, 'lembar'], [1e3, 'ribu lembar'], [1e6, 'juta lembar'], [1e9, 'miliar lembar']];
  const unitName = (u) => (UNITS.find((x) => x[0] === u) || [0, 'Rp miliar'])[1].replace('Rp ', ''), suName = (u) => (SUS.find((x) => x[0] === u) || [0, 'juta lembar'])[1];
  const unitState = (code) => { const F0 = S.fund[code]; if (U.ui.fdFor !== code) { U.ui.fdFor = code; U.ui.fdUnit = null; U.ui.fdSu = null; } return { unit: F0 ? F0.unit || 1e9 : U.ui.fdUnit || 1e9, su: F0 ? F0.su || 1e6 : U.ui.fdSu || 1e6 }; };
  // pengenal baris laporan keuangan → kolom (urutan penting: yang spesifik lebih dulu)
  const SKIP = /liabilitas dan ekuitas|liabilities and equity|liabilitas (jangka panjang|tidak lancar)|aset tidak lancar|non.?current|laba per saham|earnings per share/;
  const ALIAS = [
    ['ocf', /arus kas.*(operasi|operasional)|kas bersih.*(operasi|operasional)|operating cash|\bcfo\b|\bocf\b/], ['capex', /belanja modal|capex|capital expenditure|perolehan aset tetap|pembelian aset tetap/],
    ['gp', /laba kotor|gross profit|\bgp\b/], ['cogs', /beban pokok|harga pokok|cost of (revenue|goods|sales)|\bcogs\b/], ['sga', /beban umum|beban penjualan|beban usaha|selling|\bsg&?a\b/],
    ['ebit', /laba usaha|laba operasi|laba operasional|operating (income|profit)|\bebit\b/], ['int', /beban bunga|biaya bunga|beban keuangan|interest expense|\bint\b/],
    ['ni', /laba bersih|laba tahun berjalan|laba periode berjalan|laba yang dapat diatribusikan|net (income|profit)|\bni\b/], ['dep', /depresiasi|penyusutan|amortisasi|d&a|depreciation|\bdep\b/],
    ['re', /laba ditahan|saldo laba|retained|\bre\b/], ['rec', /piutang|receivable|\brec\b/], ['ppe', /aset tetap|property.*equipment|\bppe\b/], ['ca', /aset lancar|current assets|\bca\b/],
    ['cl', /liabilitas lancar|kewajiban lancar|current liabilities|\bcl\b/], ['tl', /total liabilitas|jumlah liabilitas|total kewajiban|jumlah kewajiban|total liabilities|\btl\b/], ['ta', /total aset|jumlah aset|total assets|\bta\b/],
    ['ltd', /utang jangka panjang|pinjaman jangka panjang|long.?term debt|\bltd\b/], ['debt', /utang berbunga|total utang|total pinjaman|jumlah utang|pinjaman bank|borrowings|\bdebt\b/],
    ['eq', /ekuitas|equity|\beq\b/], ['div', /dividen|dividend|\bdiv\b/], ['shares', /saham beredar|jumlah saham|lembar saham|\bshares?\b/], ['cash', /kas dan setara|kas & setara|kas dan bank|^kas\b|\bcash\b/],
    ['rev', /pendapatan|penjualan|revenue|sales|omzet|\brev\b/]
  ];
  const ABS = ['cogs', 'sga', 'int', 'dep', 'capex', 'div'];
  const matchField = (label) => { const l = String(label).toLowerCase().replace(/\s+/g, ' ').trim(); if (!l || SKIP.test(l)) return null; for (const [k, rx] of ALIAS) if (rx.test(l)) return k; return null; };
  const NUM = /^(?:\(?[-−–]?\d[\d.,]*\)?%?|[-–—]|n\/?a)$/i, YR = /^(?:FY)?(?:19|20)\d{2}[AaEeFf]?$/, HDR = /^(tahun|year|fy|periode|tahun buku|pos|uraian)?$/i;
  const tokNum = (t) => { const s0 = String(t).trim().replace(/[−–]/g, '-'); if (/^(-|—|n\/?a)$/i.test(s0)) return NaN; const neg = /^\(.*\)$/.test(s0) || s0.startsWith('-'), v = U.num(s0.replace(/[()\-%\s]/g, '')); return isNum(v) ? (neg ? -Math.abs(v) : v) : NaN; };
  const parseFund = (text) => {
    const out = { years: [], warn: [], ignored: [], rows: 0 }; let years = null, noYear = false; const by = {}, shortRows = [];
    for (const raw of String(text || '').split(/\r?\n/)) {
      const line = raw.replace(/ /g, ' ').trim(); if (!line || /^#/.test(line)) continue;
      const cells = line.split(/[\t;|]+/).map((s) => s.trim()).filter(Boolean); let label, vals;
      if (cells.length >= 2) { label = cells[0]; vals = cells.slice(1); }
      else { const toks = line.split(/\s+/); let i = toks.length; while (i > 0 && (NUM.test(toks[i - 1]) || YR.test(toks[i - 1]))) i--; label = toks.slice(0, i).join(' '); vals = toks.slice(i); }
      if (!vals.length) { out.ignored.push(line.slice(0, 40)); continue; }
      if (HDR.test(label.trim()) && vals.every((v) => YR.test(v))) { years = vals.map((v) => parseInt(v.replace(/^FY/i, ''), 10)); continue; }
      const k = matchField(label); if (!k) { out.ignored.push(label.slice(0, 40)); continue; }
      if (!years) { noYear = true; continue; }
      if (vals.length > years.length) { out.warn.push(`"${label}": ${vals.length} angka untuk ${years.length} tahun — baris dilewati.`); continue; }
      if (vals.length < years.length) shortRows.push(label);
      const ys = years.slice(years.length - vals.length); out.rows++;
      vals.forEach((v, i) => { const x = tokNum(v); if (isNum(x)) { (by[ys[i]] = by[ys[i]] || {})[k] = ABS.includes(k) ? Math.abs(x) : x; } });
    }
    if (noYear) out.warn.push('Ada baris angka sebelum baris tahun — dilewati. Tulis dulu baris "Tahun 2023 2024 2025".');
    if (shortRows.length) out.warn.push(`Jumlah angka lebih sedikit dari jumlah tahun pada: ${shortRows.slice(0, 4).join(', ')}${shortRows.length > 4 ? '…' : ''} — dianggap tahun terbaru.`);
    out.years = Object.keys(by).map((y) => Object.assign({ y: +y }, by[y])).sort((a, b) => a.y - b.y);
    if (out.ignored.length) out.warn.push(`Baris tidak dikenali (dilewati): ${[...new Set(out.ignored)].slice(0, 6).join('; ')}${out.ignored.length > 6 ? '…' : ''}`);
    return out;
  };
  U.parseFund = parseFund;
  const FEX = '# CONTOH FORMAT — angka karangan, bukan data nyata. Ganti dengan angka dari laporan keuangan resmi.\nTahun 2023 2024 2025\nPendapatan 1.250 1.400 1.620\nBeban pokok 800 880 1.000\nLaba usaha 210 245 300\nBeban bunga 25 24 22\nLaba bersih 150 170 210\nDepresiasi 40 44 50\nBeban umum 190 215 250\nAset lancar 520 590 700\nKas dan setara kas 180 210 260\nPiutang usaha 160 190 240\nAset tetap 640 700 760\nTotal aset 1.300 1.450 1.650\nLiabilitas lancar 330 370 410\nUtang berbunga 300 320 330\nTotal liabilitas 620 680 740\nEkuitas 680 770 910\nLaba ditahan 400 470 580\nArus kas operasi 170 190 230\nBelanja modal 90 100 110\nDividen dibayar 50 60 70\nSaham beredar 1.000 1.000 1.000';
  const fdTable = (fu) => {
    const ys = fu.raw.slice(-6), rs = fu.rows.slice(-6), raw = (k) => (i) => ys[i][k], row = (k) => (i) => rs[i][k];
    const M = [['Pendapatan', raw('rev'), n0], ['Laba bersih', raw('ni'), n0], ['Pertumbuhan pendapatan %', row('revG'), n1, 1], ['Pertumbuhan laba %', row('niG'), n1, 1], ['Margin kotor %', row('gm'), n1], ['Margin usaha %', row('om'), n1], ['Margin bersih %', row('nm'), n1],
      ['ROE %', row('roe'), n1], ['ROA %', row('roa'), n1], ['ROIC % (perkiraan)', row('roic'), n1], ['Rasio lancar ×', row('cr'), n2], ['DER ×', row('der'), n2], ['Cakupan bunga ×', row('icr'), n1], ['Utang bersih / EBITDA ×', row('ndE'), n1],
      ['Arus kas operasi', raw('ocf'), n0], ['Arus kas bebas', row('fcf'), n0, 1], ['Margin FCF %', row('fcfm'), n1, 1], ['CFO / laba bersih ×', row('cfoNi'), n2], ['Akrual % aset', row('accr'), n1], ['Hari piutang', row('dso'), n0],
      ['EPS (Rp)', row('eps'), n0], ['BVPS (Rp)', row('bvps'), n0], ['DPS (Rp)', row('dps'), n0], ['Payout %', row('payout'), n0], ['Saham beredar (juta)', (i) => (isNum(rs[i].sharesAbs) ? rs[i].sharesAbs / 1e6 : NaN), n0]];
    return `<div class="tw"><table class="tb fdt"><thead><tr><th>Pos</th>${ys.map((y) => `<th class="num">${y.y}</th>`).join('')}</tr></thead><tbody>${M.map(([l, f, fm, tone]) => `<tr><td>${esc(l)}</td>${ys.map((_, i) => { const v = f(i); return `<td class="num ${tone && isNum(v) ? tcls(v) : ''}">${isNum(v) ? fm(v) : '–'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  };
  const MISS = { ca: 'Aset lancar', cl: 'Liabilitas lancar', ta: 'Total aset', re: 'Laba ditahan', ebit: 'Laba usaha', eq: 'Ekuitas', tl: 'Total liabilitas' };
  const forensic = (ctx) => {
    const bank = ctx.sector === 'Bank', al = ctx.altman, bn = ctx.beneish, pi = ctx.piotroski;
    let a = '', b = '', p = '';
    if (bank) a = '<p class="mu">Altman Z″ tidak berlaku untuk bank/lembaga keuangan — kesehatan bank dinilai dari CAR, NPL, dan LDR (isi di bawah).</p>';
    else if (!al || al.insufficient) a = `<p class="mu">Belum bisa dihitung${al && al.miss ? ': isi ' + al.miss.map((k) => MISS[k] || k).join(', ') : ''}.</p>`;
    else a = `${U.row('Altman Z″ (non-manufaktur / pasar berkembang)', `${n2(al.z)} ${chip(al.zone, al.tone === 'up' ? 'ok' : al.tone === 'down' ? 'bad' : 'warn')}`)}<p class="mu">Komponen: modal kerja/aset ${n2(al.x[0])} · laba ditahan/aset ${n2(al.x[1])} · EBIT/aset ${n2(al.x[2])} · ekuitas/liabilitas ${n2(al.x[3])}. Zona: &gt; 2,6 aman · 1,1–2,6 abu-abu · &lt; 1,1 distress.</p>`;
    if (!bn || bn.insufficient) b = `<p class="mu">Butuh 2 tahun data dengan pos: ${esc((bn && bn.miss ? bn.miss.slice(0, 8).join(', ') : 'pendapatan, piutang, aset, depresiasi, beban umum, utang, arus kas operasi'))}${bn && bn.miss && bn.miss.length > 8 ? '…' : ''}.</p>`;
    else b = `${U.row('Beneish M-Score', `${n2(bn.m)} ${chip(bn.zone, bn.tone === 'up' ? 'ok' : bn.tone === 'down' ? 'bad' : 'warn')}`)}<div class="tw"><table class="tb"><thead><tr>${Object.keys(bn.vars).map((k) => `<th class="num">${k}</th>`).join('')}</tr></thead><tbody><tr>${Object.values(bn.vars).map((v) => `<td class="num">${n2(v)}</td>`).join('')}</tr></tbody></table></div><p class="mu">Ambang M &gt; −1,78 = zona merah (model dikalibrasi untuk non-keuangan). Indeks jauh di atas 1 (atau TATA positif besar) mendorong skor naik.</p>`;
    if (!pi || pi.insufficient) p = '<p class="mu">Butuh 2 tahun data.</p>';
    else p = `${U.row('Piotroski F-Score', `${pi.score}/${pi.avail} ${chip(pi.label, pi.label === 'Kuat' ? 'ok' : pi.label === 'Lemah' ? 'bad' : 'warn')}`)}<ul class="chk-l">${pi.tests.map((t) => `<li class="${t.ok === true ? 'ok' : 'no'}"><i>${t.ok === true ? '✓' : t.ok === false ? '✕' : '–'}</i><span>${esc(t.name)}${t.ok === null ? ' <small class="mu">(data tidak ada)</small>' : ''}</span></li>`).join('')}</ul>`;
    return `<section class="card"><div class="ch"><h3>Forensik & kesehatan keuangan</h3></div><h4>Altman Z″</h4>${a}<h4>Beneish M</h4>${b}<h4>Piotroski F</h4>${p}
      ${ctx.fundFlags.length ? `<h4>Catatan otomatis</h4><ul class="pl">${ctx.fundFlags.map((f) => `<li class="warn">${esc(f)}</li>`).join('')}</ul>` : ''}
      <p class="mu">Ketiganya indikator statistik, bukan bukti. Hasil mencurigakan = alasan membaca catatan laporan keuangan, bukan vonis.</p></section>`;
  };
  const bkIn = (k, label, bk) => U.inp('bk' + k, label, ds(bk && bk[k.toLowerCase()]), { nochg: true, cls: 's' });
  const fdTab = (c) => {
    const { code, ctx } = c, F0 = S.fund[code], fu = ctx.fund, sector = ctx.sector, us = unitState(code), has = fu && fu.n > 0;
    const secs = E.SECTORS.includes(sector) ? E.SECTORS : [sector, ...E.SECTORS], bk = (ctx.manual && ctx.manual.bankKpi) || {}, kpi = E.SECTOR_KPI[sector] || [];
    const yearChips = has ? fu.raw.map((y) => btn(String(y.y), 'fd.edit', `data-y="${y.y}"`)).join(' ') : '';
    const head = `<section class="card"><div class="ch"><h3>Laporan keuangan ${esc(code)}</h3><span>${has ? chip(fu.n + ' tahun', fu.n >= 3 ? 'ok' : 'warn') : chip('belum diisi', 'bad')}${F0 && F0.at ? chip('disimpan ' + D(F0.at)) : ''}</span></div>
        <div class="row"><label class="fld">Sektor<select class="in" data-chg="fd.sector">${opt(secs.map((s) => [s, s]), sector)}</select></label><label class="fld">Satuan angka<select class="in" data-chg="fd.unit">${opt(UNITS, us.unit)}</select></label><label class="fld">Satuan saham beredar<select class="in" data-chg="fd.su">${opt(SUS, us.su)}</select></label></div>
        <p class="mu">Satuan hanya cara membaca angka yang Anda masukkan; ubah bila salah pilih. ${sector === 'Bank' ? 'Sektor Bank memakai residual income + DDM (bukan DCF).' : ''}</p>
        ${autoNote(code, has)}
        ${has ? `<div class="row c"><span class="mu">Ubah tahun:</span>${yearChips} ${btn('+ Tahun', 'fd.edit', '')}</div>` : ''}
      </section>`;
    const body = has ? `<section class="card"><div class="ch"><h3>Ringkasan 6 tahun terakhir</h3><span class="mu">Rp ${esc(unitName(us.unit))}</span></div>${fdTable(fu)}<p class="mu">Rasio dihitung dari angka yang Anda masukkan; ROIC memakai pajak 22% (perkiraan). "–" = pos pembentuknya belum diisi.</p></section>${forensic(ctx)}` : '';
    const bank = sector === 'Bank' ? `<section class="card"><div class="ch"><h3>KPI bank (input manual)</h3></div><p class="mu">Ambil dari laporan bulanan/triwulanan bank. CAR dan NPL ikut menghitung skor Financial Health; lainnya sebagai catatan.</p>
        <div class="grid2">${bkIn('CAR', 'CAR (%)', bk)}${bkIn('NPL', 'NPL gross (%)', bk)}${bkIn('NIM', 'NIM (%)', bk)}${bkIn('LDR', 'LDR (%)', bk)}${bkIn('BOPO', 'BOPO (%)', bk)}</div><div class="row">${btn('Simpan KPI bank', 'fd.bank', '', 'btn pri')}</div></section>` : '';
    const kp = kpi.length ? `<section class="card"><div class="ch"><h3>KPI sektor ${esc(sector)} untuk dicek</h3></div><p class="mu">Pos yang biasanya menentukan nilai di sektor ini — cari di laporan tahunan / paparan publik emiten:</p><ul class="pl">${kpi.map((k) => `<li>${esc(k)}</li>`).join('')}</ul></section>` : '';
    const imp = `<section class="card"><div class="ch"><h3>${has ? 'Tambah / perbarui data' : 'Masukkan data'}</h3></div>
        <p class="mu">Tempel dari laporan keuangan (Excel/PDF): baris pertama berisi tahun, lalu satu baris per pos — nama pos bebas (Indonesia/Inggris), angka dipisah spasi/tab. Desimal pakai koma; negatif boleh <code>(120)</code>. Tahun yang sama akan ditimpa.</p>
        <textarea class="ta big" rows="12" data-bind="fdTxt" spellcheck="false" placeholder="Tahun 2023 2024 2025&#10;Pendapatan 1.250 1.400 1.620&#10;Laba bersih 150 170 210&#10;Total aset 1.300 1.450 1.650&#10;Saham beredar 1.000 1.000 1.000">${esc(U.ui.fdTxt || '')}</textarea>
        <div class="row">${btn('Baca & simpan', 'fd.import', '', 'btn pri')}${btn('Isi contoh format', 'fd.example', '', 'btn')}${btn('+ Tahun manual', 'fd.edit', '', 'btn')}${has ? btn('Hapus data', 'fd.clear', '', 'btn dng') : ''}</div>
        <details class="how"><summary>Pos yang dikenali & tips</summary><ul>
          <li>${FIELDS.map(([k, l]) => esc(l)).join(' · ')}</li>
          <li>Minimal untuk Piotroski/Beneish: 2 tahun berurutan. Untuk valuasi per saham: <b>Saham beredar</b>, arus kas operasi, belanja modal, ekuitas.</li>
          <li><b>Emiten melapor dalam USD?</b> Kalikan dengan kurs (mis. rata-rata tahun) sebelum memasukkan, agar sebanding dengan harga saham dalam Rupiah.</li>
          <li>Pakai laba/ekuitas yang dapat diatribusikan kepada pemilik entitas induk. Ambil dari <a href="https://www.idx.co.id" target="_blank" rel="noopener noreferrer">idx.co.id</a> atau situs emiten; Meja tidak mengunduh laporan.</li></ul></details></section>`;
    return head + (has ? body + bank + kp + imp : imp + bank + kp);
  };
  reg('fd', fdTab);
  U.act('fd.sector', (el) => { const code = S.active; man(code).sector = el.value; if (S.fund[code]) S.fund[code].sector = el.value; U.save(); U.rerender(); });
  U.act('fd.unit', (el) => { const code = S.active, v = +el.value; if (S.fund[code]) S.fund[code].unit = v; else U.ui.fdUnit = v; U.save(); U.rerender(); });
  U.act('fd.su', (el) => { const code = S.active, v = +el.value; if (S.fund[code]) S.fund[code].su = v; else U.ui.fdSu = v; U.save(); U.rerender(); });
  const mergeYears = (code, years, src) => {
    const us = unitState(code), F0 = S.fund[code] || (S.fund[code] = { years: [], unit: us.unit, su: us.su, sector: U.sectorOf(code) });
    for (const ny of years) { const cur = F0.years.find((x) => x.y === ny.y); if (cur) Object.assign(cur, ny); else F0.years.push(ny); }
    F0.years.sort((a, b) => a.y - b.y); if (F0.years.length > 10) F0.years = F0.years.slice(-10); F0.at = U.wib(); F0.src = src; delete F0.ex; return F0;
  };
  /* ---------- laporan keuangan OTOMATIS (Yahoo via perantara v6+; angka manual TIDAK pernah ditimpa) ---------- */
  const AUTO = {};
  const soft = () => { try { const rt = U.route().split('/')[0], ae = document.activeElement; if (['analyst', 'home', 'rekom'].includes(rt) && !document.querySelector('.modal') && !(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) U.rerender(); else if (U.live) U.live.st.dirty = true; } catch (e) { /* abaikan */ } };
  const autoReady = () => { const L = U.live; return !!(L && L.supported && L.on() && L.st.avail === 'yes' && L.st.ver >= 6); };
  U.fundAuto = async (code) => {
    if (!autoReady()) return { err: 'butuh_v6' }; if (AUTO[code] === 'busy') return { err: 'busy' };
    AUTO[code] = 'busy'; soft();
    try {
      const r = await U.live.i.api('fund?s=' + encodeURIComponent(code), 25000);
      if (!r.ok || !r.j || r.j.ok !== true) { const e = (r.j && r.j.err) || 'http_' + r.status; AUTO[code] = 'err:' + e; return { err: e }; }
      if (r.j.ccy && r.j.ccy !== 'IDR') { AUTO[code] = 'err:mata_uang_' + r.j.ccy; return { err: 'mata_uang_' + r.j.ccy }; }
      const us = unitState(code), F0 = S.fund[code] || (S.fund[code] = { years: [], unit: us.unit, su: us.su, sector: U.sectorOf(code) });
      const unit = F0.unit || us.unit || 1e9, su = F0.su || us.su || 1e6; F0.auto = F0.auto || {};
      let added = 0, years = 0;
      for (const row of r.j.years) {
        let cur = F0.years.find((x) => x.y === row.y); if (!cur) { cur = { y: row.y }; F0.years.push(cur); }
        const ak = F0.auto[row.y] || (F0.auto[row.y] = []); let any = false;
        for (const [k] of FIELDS) {
          const v = row[k]; if (typeof v !== 'number' || !isFinite(v)) continue;
          if (isNum(cur[k]) && !ak.includes(k)) continue;           // sudah diisi manual → jangan timpa
          cur[k] = +(v / (k === 'shares' ? su : unit)).toPrecision(10); if (!ak.includes(k)) ak.push(k); added++; any = true;
        }
        if (any) years++;
      }
      F0.years = F0.years.filter((y) => Object.keys(y).length > 1).sort((a, b) => a.y - b.y); if (F0.years.length > 10) F0.years = F0.years.slice(-10);
      if (added) { delete F0.ex; F0.at = U.wib(); F0.src = F0.src && F0.src !== 'yahoo' ? F0.src : 'yahoo'; F0.autoAt = U.wib(); U.save(); }
      AUTO[code] = added ? 'ok' : 'err:kosong'; return { added, years };
    } catch (e) { AUTO[code] = 'err:' + ((e && e.code) || 'jaringan'); return { err: 'jaringan' }; }
    finally { soft(); }
  };
  U.fundAutoState = (code) => AUTO[code]; U.fundAutoReset = (code) => { delete AUTO[code]; };
  U.fundAutoKick = (code) => { if (code && autoReady() && !AUTO[code] && !(S.fund[code] && S.fund[code].years && S.fund[code].years.length)) setTimeout(() => U.fundAuto(code), 50); };
  U.act('fd.auto', async () => {
    const code = S.active; if (!autoReady()) { U.toast(U.live && U.live.st.ver && U.live.st.ver < 6 ? 'Perantara data masih versi lama — pasang ulang api/index.js (v6).' : 'Data otomatis belum aktif.', 'warn', 5000); return; }
    const r = await U.fundAuto(code);
    U.toast(r.err ? 'Gagal mengambil laporan keuangan: ' + r.err : r.added ? `${r.years} tahun · ${r.added} pos terisi otomatis (Yahoo). Cek dengan laporan resmi.` : 'Yahoo tidak punya laporan keuangan untuk kode ini.', r.err || !r.added ? 'warn' : 'ok', 6000);
  });
  const autoNote = (code, has) => {
    const st = AUTO[code], F0 = S.fund[code];
    if (!autoReady()) return '';
    if (!has && !st) setTimeout(() => U.fundAuto(code), 0);
    const msg = st === 'busy' ? 'Mengambil laporan keuangan dari Yahoo…' : st && st.startsWith('err:') ? 'Pengambilan otomatis gagal (' + st.slice(4) + ').' : F0 && F0.autoAt ? 'Terisi otomatis dari Yahoo ' + D(F0.autoAt) + ' — tidak resmi, cek dengan laporan keuangan resmi. Pos yang Anda isi sendiri tidak ditimpa.' : '';
    return `<div class="row c"><button class="btn sm" data-act="fd.auto"${st === 'busy' ? ' disabled' : ''}>Ambil otomatis (Yahoo)</button><span class="mu">${esc(msg)}</span></div>`;
  };
  U.act('fd.example', () => { U.ui.fdTxt = FEX; U.rerender(); U.toast('Contoh format diisi (angka karangan). Ganti dengan angka laporan keuangan resmi sebelum menyimpan.', 'info', 5000); });
  U.act('fd.import', () => {
    const code = S.active, txt = String(U.ui.fdTxt || '');
    if (/CONTOH FORMAT/i.test(txt)) { U.toast('Itu contoh format (angka karangan). Ganti dengan angka dari laporan keuangan resmi dulu.', 'warn', 5000); return; }
    const r = parseFund(txt); if (!r.years.length) { U.toast('Tidak ada angka yang terbaca. Mulai dengan baris "Tahun 2023 2024 2025", lalu satu baris per pos.', 'warn', 6500); return; }
    mergeYears(code, r.years, 'tempel'); U.ui.fdTxt = ''; U.save();
    U.toast(`${r.years.length} tahun (${r.years[0].y}–${r.years[r.years.length - 1].y}) · ${r.rows} pos tersimpan` + (r.warn.length ? '. ' + r.warn[0] : ''), r.warn.length ? 'warn' : 'ok', r.warn.length ? 7000 : 3500); U.rerender();
  });
  U.act('fd.clear', async () => { if (!(await U.confirm(`Hapus semua data laporan keuangan ${S.active}?`, 'Hapus'))) return; delete S.fund[S.active]; U.save(); U.rerender(); });
  U.act('fd.edit', (el) => {
    const code = S.active, F0 = S.fund[code], yy = el.dataset.y ? +el.dataset.y : null, cur = yy && F0 ? F0.years.find((x) => x.y === yy) : null, us = unitState(code), body = document.createElement('div');
    const defY = cur ? cur.y : F0 && F0.years.length ? Math.max(...F0.years.map((x) => x.y)) + 1 : E.parts(U.wib()).y - 1;
    body.innerHTML = `<label class="fld">Tahun buku<input class="in" data-f="y" inputmode="numeric" value="${defY}"></label><p class="mu">Satuan: Rp ${esc(unitName(us.unit))}; saham beredar dalam ${esc(suName(us.su))}. Kosongkan pos yang tidak diketahui — jangan isi 0 bila datanya tidak ada.</p>
      <div class="grid2">${FIELDS.map(([k, l]) => `<label class="fld">${esc(l)}<input class="in" data-f="${k}" inputmode="decimal" value="${cur && isNum(cur[k]) ? esc(ds(cur[k])) : ''}"></label>`).join('')}</div>`;
    const acts = [{ label: 'Batal' }, { label: 'Simpan', primary: true, onClick: () => {
      const g = (f) => $(`[data-f=${f}]`, body).value, y = parseInt(g('y'), 10), rec = { y };
      if (!(y >= 1990 && y <= 2100)) { U.toast('Isi tahun buku (mis. 2025).', 'warn'); return false; }
      for (const [k] of FIELDS) { const v = U.num(g(k)); if (isNum(v)) rec[k] = ABS.includes(k) ? Math.abs(v) : v; }
      if (Object.keys(rec).length < 2) { U.toast('Isi minimal satu pos.', 'warn'); return false; }
      if (cur && cur.y !== y) { const i = F0.years.indexOf(cur); if (i >= 0) F0.years.splice(i, 1); }
      const base = F0 && F0.years.find((x) => x.y === y); if (base && base !== cur) { for (const [k] of FIELDS) delete base[k]; }
      mergeYears(code, [rec], 'manual'); U.save(); U.rerender();
    } }];
    if (cur) acts.unshift({ label: 'Hapus tahun', danger: true, onClick: () => { const i = F0.years.indexOf(cur); if (i >= 0) F0.years.splice(i, 1); if (!F0.years.length) delete S.fund[code]; U.save(); U.rerender(); } });
    U.modal({ title: cur ? `Ubah ${code} ${yy}` : `Tambah tahun ${code}`, body, actions: acts, wide: true });
  });
  U.act('fd.bank', () => {
    const code = S.active, o = {}; for (const k of ['car', 'npl', 'nim', 'ldr', 'bopo']) { const el = document.getElementById('f-bk' + k.toUpperCase()), v = el ? U.num(el.value) : NaN; if (isNum(v)) o[k] = v; }
    if (Object.keys(o).length) man(code).bankKpi = o; else delete man(code).bankKpi; U.save(); U.toast('KPI bank disimpan', 'ok'); U.rerender();
  });

  /* ================= VALUASI (Bagian 7, 19) ================= */
  const DEFR = [0.14, 0.12, 0.11], DEFG = [0.03, 0.04, 0.05], SCN = { bear: 'Bear', base: 'Base', bull: 'Bull' };
  const valTab = (c) => {
    const { code, ctx } = c, v = ctx.val, F0 = S.fund[code], price = ctx.price, m = ctx.manual || {}, as = m.val || {};
    if (!F0 || !ctx.fund || !ctx.fund.n) return `<div class="empty"><p>Valuasi butuh <b>laporan keuangan</b> dan <b>harga</b> ${esc(code)}.</p><div class="row c">${goTab('Isi laporan keuangan', 'fd')}</div></div>`;
    if (!isNum(price)) return U.needData(code);
    if (!v || v.empty) return `<div class="note">Belum bisa dihitung. Periksa tahun dan pos laporan keuangan.</div>`;
    const r = as.r || DEFR, gt = as.gT || DEFG, hasFair = isNum(v.fair);
    const form = `<section class="card"><div class="ch"><h3>Asumsi (ASUMSI — ubah sesuai pandangan Anda)</h3></div>
      <div class="grid2">${[0, 1, 2].map((i) => U.inp('vr' + i, `Diskonto r — ${['bear', 'base', 'bull'][i]} (%)`, ds(r[i] * 100), { nochg: true })).join('')}${[0, 1, 2].map((i) => U.inp('vt' + i, `Pertumbuhan terminal — ${['bear', 'base', 'bull'][i]} (%)`, ds(gt[i] * 100), { nochg: true })).join('')}${U.inp('vg0', 'Pertumbuhan awal (%/tahun)', isNum(as.g0) ? ds(as.g0 * 100) : '', { nochg: true, ph: 'otomatis dari CAGR' })}${U.inp('vN', 'Horizon proyeksi (tahun)', as.N || 5, { nochg: true })}</div>
      <div class="row">${btn('Terapkan asumsi', 'val.apply', '', 'btn pri')}${m.val ? btn('Kembalikan default', 'val.reset', '', 'btn') : ''}</div>
      <p class="mu">Diskonto harus lebih besar dari pertumbuhan terminal (min. 0,5 poin). Pertumbuhan awal kosong = CAGR pendapatan historis dibatasi 0–15%. Pertumbuhan skenario bear/bull = 0,5× / 1,3× pertumbuhan base.</p></section>`;
    if (v.noShares) return `<div class="note"><b>Isi saham beredar.</b> Valuasi per saham butuh jumlah saham beredar pada tahun terakhir (${esc(suName(unitState(code).su))}). ${goTab('Isi di Fundamental', 'fd')}</div>`;
    const mu = v.multiples || {}, mos = v.mos, tone = !isNum(mos) ? '' : mos >= 20 ? 'up' : mos >= 0 ? 'warn' : 'down';
    return `<section class="card"><div class="ch"><h3>Nilai wajar ${esc(code)}</h3>${m.fair ? chip('di ENTRY: Rp' + n0(m.fair), 'info') : ''}</div>
        ${hasFair ? `<div class="verdict ${tone}"><b>${n0(v.fair)}</b><span><strong class="vt">Nilai wajar basis, Rp per saham</strong><br>${isNum(mos) ? (mos >= 20 ? `Harga ${px2(price)} di bawah nilai wajar hitungan — margin of safety ${n0(mos)}%` : mos >= 0 ? `Harga ${px2(price)} mendekati nilai wajar hitungan (margin ${n0(mos)}%)` : `Harga ${px2(price)} di atas nilai wajar hitungan (${n0(Math.abs(mos))}% terlalu mahal)`) : ''}<br><small>${esc(v.method)}</small></span></div>
        ${isNum(v.sens) ? `<p class="mu">Sensitivitas: menaikkan diskonto 1 poin mengubah nilai wajar ${pc(v.sens)}.</p>` : ''}
        <div class="row">${btn('Pakai sebagai nilai wajar di ENTRY', 'val.fair', '', 'btn pri')}${m.fair ? btn('Kosongkan', 'val.unfair', '', 'btn') : ''}</div>` : `<div class="note"><b>Nilai wajar belum bisa dihitung.</b> ${esc((v.notes || []).join(' '))}</div>`}
      </section>
      <section class="card"><div class="ch"><h3>Skenario</h3></div><div class="tw"><table class="tb"><thead><tr><th>Skenario</th><th class="num">Wajar</th><th class="num">Margin</th><th class="num">r</th><th class="num">gT</th><th class="num">g awal</th><th class="num">DCF</th><th class="num">RI</th><th class="num">DDM</th></tr></thead><tbody>${v.scen.map((s) => `<tr><td><b>${esc(SCN[s.k] || s.k)}</b></td><td class="num"><b>${isNum(s.fair) ? n0(s.fair) : '–'}</b></td><td class="num ${tcls(s.mos)}">${isNum(s.mos) ? pc(s.mos, 0) : '–'}</td><td class="num">${n1(s.r * 100)}%</td><td class="num">${n1(s.gT * 100)}%</td><td class="num">${n1(s.g * 100)}%</td><td class="num">${isNum(s.dcf) ? n0(s.dcf) : '–'}</td><td class="num">${isNum(s.ri) ? n0(s.ri) : '–'}</td><td class="num">${isNum(s.ddm) ? n0(s.ddm) : '–'}</td></tr>`).join('')}</tbody></table></div>
        <p class="mu">Bear = pesimistis, Bull = optimistis. Rupiah per saham. DCF = arus kas bebas ke pemilik (dikurangi utang bersih); RI = residual income (ROE vs biaya ekuitas); DDM = dividen. Bank memakai RI + DDM. Margin = (wajar − harga) ÷ wajar.</p></section>
      <section class="card"><div class="ch"><h3>Multiple pada harga ${px2(price)}</h3></div>${U.row('PER', isNum(mu.per) ? n1(mu.per) + '×' : '–')}${U.row('PBV', isNum(mu.pbv) ? n2(mu.pbv) + '×' : '–')}${U.row('PBV wajar (ROE − g) ÷ (r − g)', isNum(mu.justPBV) ? n2(mu.justPBV) + '×' : '–')}${U.row('Dividend yield', isNum(mu.dy) ? n2(mu.dy) + '%' : '–')}${U.row('P / FCF', isNum(mu.pfcf) ? n1(mu.pfcf) + '×' : '–')}${U.row('EV / EBITDA', isNum(mu.evEbitda) ? n1(mu.evEbitda) + '×' : '–')}${U.row('PEG', isNum(mu.peg) ? n2(mu.peg) : '–')}
        <p class="mu">Meja tidak memuat data peer atau rata-rata sektor, jadi multiple belum bisa dinilai "murah/mahal" relatif — bandingkan sendiri dengan emiten sejenis dan riwayatnya.</p></section>
      ${form}
      <section class="card"><div class="ch"><h3>Asumsi & batasan</h3></div><ul class="pl">${(v.assum || []).map((a) => `<li>${chip('ASUMSI', 'sim')} ${esc(a)}</li>`).join('')}${(v.limits || []).map((a) => `<li class="mu">${esc(a)}</li>`).join('')}</ul></section>`;
  };
  reg('val', valTab);
  U.act('val.apply', () => {
    const code = S.active, g = (k) => { const el = document.getElementById('f-' + k); return el ? U.num(el.value) : NaN; }, nm = ['bear', 'base', 'bull'];
    const r = [0, 1, 2].map((i) => g('vr' + i) / 100), gT = [0, 1, 2].map((i) => g('vt' + i) / 100), g0 = g('vg0'), N = g('vN');
    if (r.some((x) => !isNum(x)) || gT.some((x) => !isNum(x))) { U.toast('Isi diskonto (r) dan pertumbuhan terminal untuk ketiga skenario.', 'warn', 5000); return; }
    for (let i = 0; i < 3; i++) {
      if (r[i] < 0.03 || r[i] > 0.4) { U.toast(`Diskonto ${nm[i]} di luar kewajaran (3%–40%).`, 'warn', 5000); return; }
      if (gT[i] < -0.02 || gT[i] > 0.08) { U.toast(`Pertumbuhan terminal ${nm[i]} di luar kewajaran (−2%–8%).`, 'warn', 5000); return; }
      if (r[i] < gT[i] + 0.005) { U.toast(`Skenario ${nm[i]}: diskonto harus lebih besar dari pertumbuhan terminal minimal 0,5 poin.`, 'warn', 5500); return; }
    }
    const as = { r, gT };
    if (isNum(g0)) { if (g0 < -20 || g0 > 40) { U.toast('Pertumbuhan awal di luar kewajaran (−20%–40%).', 'warn', 5000); return; } as.g0 = g0 / 100; }
    if (isNum(N)) { if (N < 3 || N > 10) { U.toast('Horizon proyeksi 3–10 tahun.', 'warn', 4500); return; } as.N = Math.round(N); }
    man(code).val = as; U.save(); U.toast('Asumsi diterapkan', 'ok'); U.rerender();
  });
  U.act('val.reset', () => { delete man(S.active).val; ['vr0', 'vr1', 'vr2', 'vt0', 'vt1', 'vt2', 'vg0', 'vN'].forEach((k) => { delete U.ui[k]; }); U.save(); U.rerender(); });
  U.act('val.fair', () => { const c = U.an.build(); if (!c.ctx.val || !isNum(c.ctx.val.fair)) { U.toast('Nilai wajar belum tersedia.', 'warn'); return; } man(S.active).fair = Math.round(c.ctx.val.fair); U.save(); U.toast(`Nilai wajar Rp${n0(man(S.active).fair)} dipakai di ENTRY (margin of safety)`, 'ok', 4500); U.rerender(); });
  U.act('val.unfair', () => { delete man(S.active).fair; U.save(); U.rerender(); });

  /* ================= FLOW & BROKER (Bagian 4, 9, 10) ================= */
  const PORD = ['1H', '5H', '10H', '20H', '30H', '60H'];
  const flBrTab = (c) => {
    const { code, ctx, scores } = c, fl = ctx.flow, rows = ctx.flowRows, unit = S.pref['flowUnit_' + code] || 'Rp miliar', bf = U.brokerFor(code), ex = U.brokerFor(code, true), nEx = Object.keys(ex.periods).length - Object.keys(bf.periods).length;
    const ins = U.insAnalysis ? U.insAnalysis(code, 180) : null, sc = (k) => (isNum(scores[k]) ? `<span class="t ${toneOf(scores[k])}">skor ${n0(scores[k])}</span>` : chip('belum ada data', 'bad'));
    let ff = '';
    if (!rows.length) ff = `<p class="mu">Belum ada data foreign flow.</p>`;
    else {
      const wins = [1, 5, 10, 20, 60, 120, 250].filter((w) => fl && fl.win[w] != null);
      ff = `${fl && fl.label ? `<div class="verdict ${fl.tone === 'up' ? 'up' : fl.tone === 'down' ? 'down' : ''}"><b>${esc(fl.label)}</b><span>${fl.n} hari · ${D(rows[0].t)} → ${D(rows[rows.length - 1].t)}</span></div>` : `<div class="note">${esc((fl ? fl.warn : []).join(' ') || 'Data belum cukup (butuh ≥ 5 hari).')}</div>`}
        ${wins.length ? `<div class="tw"><table class="tb"><thead><tr><th>Jendela</th><th class="num">Net (${esc(unit)})</th></tr></thead><tbody>${wins.map((w) => `<tr><td>${w} hari</td><td class="num ${tcls(fl.win[w])}">${sgn(fl.win[w], fv)}</td></tr>`).join('')}<tr><td>Tahun berjalan</td><td class="num ${tcls(fl.ytd)}">${sgn(fl.ytd, fv)}</td></tr></tbody></table></div>` : ''}
        ${fl && fl.streak ? U.row('Beruntun', `net ${fl.streak > 0 ? 'buy' : 'sell'} ${Math.abs(fl.streak)} hari`) : ''}${fl && isNum(fl.posRatio) ? U.row('Hari net buy (20 hari terakhir)', n0(fl.posRatio * 100) + '%') : ''}${fl && isNum(fl.corr) ? U.row('Korelasi net foreign vs return (60 hari)', n2(fl.corr)) : ''}
        ${fl && !fl.insufficient ? fl.warn.map((w) => `<p class="mu">⚠ ${esc(w)}</p>`).join('') : ''}`;
    }
    const pk = PORD.filter((k) => bf.periods[k]);
    const br = !pk.length ? `<p class="mu">${nEx ? 'Hanya ada contoh format (tidak dipakai).' : 'Belum ada broker summary.'}</p>` : `<div class="tw"><table class="tb"><thead><tr><th>Periode</th><th>Label</th><th class="num">Net lot</th><th class="num">Top-3 beli</th><th class="num">Data</th></tr></thead><tbody>${pk.map((k) => { const a = bf.periods[k]; return `<tr><td><b>${k}</b></td><td class="${a.tone === 'up' ? 'up' : a.tone === 'down' ? 'down' : ''}">${esc(a.label)}</td><td class="num ${tcls(a.tb - a.ts)}">${sgn(a.tb - a.ts)}</td><td class="num">${n0(a.top3Buy * 100)}%</td><td class="num">${isNum(a.d) ? D(a.d) : '–'}</td></tr>`; }).join('')}</tbody></table></div>
      ${bf.cons ? `<div class="verdict ${/akumulasi/.test(bf.cons.label) && !/Re-/.test(bf.cons.label) ? 'up' : /distribusi/.test(bf.cons.label) ? 'down' : ''}"><b>${esc(bf.cons.label)}</b><span>${bf.cons.overlap != null && isNum(bf.cons.overlap) ? 'tumpang tindih broker utama ' + n0(bf.cons.overlap * 100) + '%' : ''}${bf.cons.rotation ? ' · ' + esc(bf.cons.rotation) : ''}</span></div>` : '<p class="mu">Simpan ≥ 2 periode untuk menilai konsistensi.</p>'}
      ${bf.main ? `<p class="mu">Periode utama untuk skor: ${bf.main.period || '–'}${bf.main.pattern ? ' — ' + esc(bf.main.pattern) : ''}.</p>` : ''}`;
    const ib = !ins || !ins.n ? '<p class="mu">Belum ada catatan insider untuk 180 hari terakhir.</p>' : `${U.row('Catatan (180 hari)', `${ins.n} · konvensional ${ins.nConv} · kustodian ${ins.nCust}`)}${U.row('Net insider konvensional', `<span class="${tcls(ins.netSh)}">${sgn(ins.netSh)} lembar</span>`)}${U.row('Pembeli / penjual berbeda', `${ins.buyers} / ${ins.sellers}`)}${ins.cluster ? '<p class="up">Ada ≥ 2 pihak berbeda membeli dalam 30 hari (cluster pembelian).</p>' : ''}<p class="mu">Insider tidak dihitung dalam 13 skor — sebagai konteks tambahan. Kepemilikan kustodian tidak dianggap keyakinan.</p>`;
    return `<section class="card"><div class="ch"><h3>Foreign flow</h3><span>${sc('FF')}</span></div>${ff}<div class="row">${goMod('Isi / ubah di BROKER', 'broker')}</div></section>
      <section class="card"><div class="ch"><h3>Broker summary</h3><span>${sc('BR')}</span></div>${br}<div class="row">${goMod('Isi / ubah di BROKER', 'broker')}</div></section>
      <section class="card"><div class="ch"><h3>Insider (Bagian 4)</h3></div>${ib}<div class="row">${goMod('Catat di PELOSI', 'pelosi')}</div></section>
      <div class="note">Label broker dan arus asing adalah <b>heuristik</b>: satu kode broker memuat banyak nasabah, dan net buy bisa berupa pindah kustodian atau crossing. Pakai sebagai konfirmasi bersama harga, volume, dan berita — bukan alasan tunggal. Susunan pemegang saham ≥ 5% dan pengendali: baca di laporan bulanan KSEI / laporan tahunan (${link('https://www.ksei.co.id', 'ksei.co.id')}).</div>`;
  };
  reg('fl', flBrTab);

  /* ================= SKOR (Bagian 3, 25) ================= */
  const GOVF = ['Opini audit bukan WTP / pergantian auditor mencurigakan', 'Transaksi pihak berelasi besar atau tidak wajar', 'Sanksi OJK/BEI, notasi khusus, UMA, atau suspensi', 'Pergantian direksi/komisaris mendadak berulang', 'Penerbitan saham/waran berulang yang mengencerkan minoritas', 'Laporan keuangan terlambat atau direvisi'];
  const RATE = [['bq', 'Business Quality', '1 = bisnis lemah, tanpa keunggulan; 3 = rata-rata industri; 5 = moat kuat, pendapatan berulang, daya tetapkan harga'], ['ind', 'Industry Outlook', '1 = industri menyusut / regulasi memburuk; 3 = stabil; 5 = tumbuh dengan struktur menguntungkan'], ['gov', 'Management & Governance', '1 = rekam jejak / tata kelola buruk; 3 = cukup; 5 = transparan, pengendali dapat dipercaya']];
  const ORIGIN = { MKT: 'Tren IHSG: posisi vs MA50/MA200, arah MA50, return 20 hari, jarak dari puncak 60 hari (otomatis)', RS: 'Return 20 & 60 hari saham dibanding IHSG (otomatis)', EVT: 'Ex-dividen & tenggat laporan dalam 7 hari ke depan (butuh Kalender dimuat)', TECH: 'Skor teknikal harian (tab Teknikal)', BQ: 'Penilaian 1–5 Anda → 0–100', IND: 'Penilaian 1–5 Anda → 0–100', GOV: 'Penilaian 1–5 Anda → 0–100, dikurangi 15 per red flag', LIQ: 'Nilai transaksi rata-rata 20 hari (≥ Rp50 M = 100; < Rp0,5 M = 10)', RISK: 'Volatilitas, drawdown maks, VaR 95%', FUND: 'ROE, pertumbuhan pendapatan, tren & tanda margin bersih', EQ: 'CFO ÷ laba, akrual, Beneish M', FH: 'Altman Z″, DER, cakupan bunga, rasio lancar (bank: CAR, NPL)', VAL: 'Margin of safety terhadap nilai wajar (atau PER bila belum ada)', FF: 'Rasio hari net buy 20 hari + arah net 20 hari', BR: 'Label broker + konsistensi lintas periode', NEWS: 'Indeks sentimen 90 hari − potensi dilusi + berita terkonfirmasi' };
  const skTab = (c) => {
    const { code, ctx, scores, sc, goal } = c, m = ctx.manual || {}, checks = m.govChecks || [], sector = ctx.sector;
    const rate = RATE.map(([k, l, h]) => `<label class="fld">${esc(l)}<select class="in" data-chg="sk.rate" data-k="${k}">${opt([['', 'Belum dinilai'], [1, '1 — lemah'], [2, '2'], [3, '3 — rata-rata'], [4, '4'], [5, '5 — sangat kuat']], isNum(m[k]) ? m[k] : '')}</select><small class="mu">${esc(h)}</small></label>`).join('');
    const W = Object.keys(GOALS).map((g) => [g, E.weightsFor(g, sector)]);
    return `<section class="card"><div class="ch"><h3>Penilaian Anda (tidak bisa dihitung dari data)</h3></div><p class="mu">Tiga aspek ini kualitatif — hanya Anda yang menilai setelah membaca laporan tahunan, paparan publik, dan berita. Dibiarkan kosong = tidak ikut skor (bukan dianggap 3).</p><div class="stack">${rate}</div></section>
      <section class="card"><div class="ch"><h3>Red flag tata kelola</h3><span>${chip(checks.length + ' dicentang', checks.length ? 'warn' : 'ok')}</span></div><p class="mu">Centang yang benar-benar Anda temukan di sumber resmi. Tiap centang menurunkan skor Governance 15 poin (hanya bila Governance sudah Anda nilai).</p>
        ${GOVF.map((t, i) => `<label class="chk"><input type="checkbox" data-chg="sk.flag" data-i="${i}" ${checks.includes(i) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</section>
      <section class="card"><div class="ch"><h3>Bobot 16 aspek</h3><span class="mu">${sector ? 'sektor ' + esc(sector) : ''}</span></div><div class="tw"><table class="tb"><thead><tr><th>Aspek</th><th class="num">Skor</th>${W.map(([g]) => `<th class="num${g === goal ? ' hl' : ''}">${esc(GOALS[g].split(' ')[0])}</th>`).join('')}</tr></thead><tbody>${E.ASPECTS.map(([k, nm]) => `<tr><td>${esc(nm)}</td><td class="num ${isNum(scores[k]) ? toneOf(scores[k]) : 'mu'}">${isNum(scores[k]) ? n0(scores[k]) : '–'}</td>${W.map(([g, w]) => `<td class="num${g === goal ? ' hl' : ''}">${n0(w[k])}%</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="mu">Skor total = Σ(bobot × skor aspek terisi) ÷ Σ(bobot terisi). Bobot disesuaikan sektor (mis. Bank: kesehatan keuangan & tata kelola lebih berat; Komoditas: outlook industri lebih berat). Total ${isNum(sc.total) ? n0(sc.total) : '–'}/100 · cakupan ${n0(sc.coverage || 0)}% untuk ${esc(GOALS[goal])}.</p></section>
      <section class="card"><div class="ch"><h3>Asal tiap skor</h3></div><div class="lg">${E.ASPECTS.map(([k, nm]) => `<div><div class="m"><b>${esc(nm)}</b><small>${esc(ORIGIN[k] || '')}</small></div><div class="r">${isNum(scores[k]) ? `<b class="${toneOf(scores[k])}">${n0(scores[k])}</b>` : chip('kosong', 'bad')}</div></div>`).join('')}</div></section>
      <details class="how"><summary>Aturan kategori (Bagian 25)</summary><ul><li><b>Avoid Based on Current Evidence</b> — total &lt; 40, atau Earnings Quality / Financial Health / Governance ≤ 25.</li><li><b>Overvalued</b> — Valuation ≤ 30 sementara fundamental ≥ 50.</li><li><b>Speculative / High Risk</b> — Risk Profile &lt; 40, atau fundamental &lt; 45 tetapi teknikal ≥ 55.</li><li><b>Fundamentally Strong, Technically Weak</b> — fundamental ≥ 65, teknikal &lt; 45.</li><li><b>Strong Candidate for Further Research</b> — total ≥ 75, cakupan ≥ 70%, tidak ada aspek ≤ 35, teknikal ≥ 55.</li><li><b>Attractive Watchlist</b> — total ≥ 62.</li><li>Cakupan data &lt; 50% → tidak ada kategori (tidak memaksakan rekomendasi). Kategori adalah label riset, bukan sinyal beli/jual.</li></ul></details>`;
  };
  reg('sk', skTab);
  U.act('sk.rate', (el) => { const m = man(S.active), k = el.dataset.k; if (el.value === '') delete m[k]; else m[k] = +el.value; U.save(); U.rerender(); });
  U.act('sk.flag', (el) => { const m = man(S.active), i = +el.dataset.i, s = new Set(m.govChecks || []); if (el.checked) s.add(i); else s.delete(i); m.govChecks = [...s].sort(); m.govFlags = m.govChecks.length; if (!m.govFlags) { delete m.govChecks; delete m.govFlags; } U.save(); U.rerender(); });

  /* ================= RED TEAM (Bagian 26) ================= */
  const rtList = (c) => E.redTeam({ score: c.sc, scores: c.scores, A: c.ctx.A, val: c.ctx.val, news: c.ctx.news, flow: c.ctx.flow, broker: c.ctx.broker, fundFlags: c.ctx.fundFlags, sector: c.ctx.sector });
  const FLAGC = { warn: ['Waspada', 'warn'], ok: ['Terpenuhi', 'ok'], unknown: ['Tidak diketahui', ''] };
  const rtTab = (c) => {
    const L = rtList(c), nw = L.filter((x) => x.flag === 'warn').length;
    return `<section class="card"><div class="ch"><h3>Tantang analisis sendiri — ${esc(c.code)}</h3><span>${chip(nw + ' waspada', nw >= 5 ? 'bad' : nw ? 'warn' : 'ok')}</span></div>
      <p class="mu">Sepuluh pertanyaan Bagian 26, dijawab dari data yang ada di Meja. "Tidak diketahui" berarti datanya belum dimuat — bukan berarti aman.</p>
      ${L.map((x, i) => `<div class="rt"><div class="rq"><b>${i + 1}. ${esc(x.q)}</b>${chip(FLAGC[x.flag] ? FLAGC[x.flag][0] : x.flag, FLAGC[x.flag] ? FLAGC[x.flag][1] : '')}</div><p>${esc(x.a)}</p></div>`).join('')}
      <div class="row">${btn('Salin Red Team', 'rt.copy', '', 'btn')}</div></section>`;
  };
  reg('rt', rtTab);
  U.act('rt.copy', () => { const c = U.an.build(), L = rtList(c); U.copy(`RED TEAM — ${c.code} (${E.ymd(c.now)}, skor ${isNum(c.sc.total) ? n0(c.sc.total) : '–'}/100)\n\n` + L.map((x, i) => `${i + 1}. ${x.q} [${x.flag}]\n${x.a}`).join('\n\n'), 'Red Team tersalin'); });

  /* ================= PROMPT (Bagian 27, 28) ================= */
  const HOR = { trading: '1–5 hari bursa', swing: '3–15 hari bursa', position: '1–6 bulan', investasi: '> 1 tahun' };
  const MASTER = () => { const el = document.getElementById('master-prompt'); return el ? el.textContent : ''; };
  const pfSummary = () => {
    const P = U.pfRows(), cap = 'Modal Rp' + n0(S.set.capital) + '; kas Rp' + n0(S.set.cash == null ? S.set.capital : S.set.cash);
    if (!P.rows.length) return cap + '; belum ada posisi tercatat di Meja.';
    return `${cap}; ${P.rows.length} posisi (${P.rows.map((r) => r.code + ' ' + n1(r.w) + '%').join(', ')}); risiko terbuka ${n1(P.openRiskPct)}% modal; sektor: ${Object.entries(P.sectors).map(([k, v]) => k + ' ' + n0(v) + '%').join(', ')}.`;
  };
  const pxText = (c) => {
    const p = c.ctx.price, b = c.ctx.bars; if (!isNum(p) || !b) return ''; const s = U.srcLabel(c.code), sr = U.seriesOf(c.code).d || {};
    return `Rp${F.px(p)} (penutupan ${E.ymd(b[b.length - 1].t)}; sumber: ${s === 'SIMULASI' ? 'SIMULASI — bukan harga pasar' : s === 'OTOMATIS' ? 'OTOMATIS — Yahoo Finance via perantara, tertunda ±10–15 menit, tidak resmi' : s + ' dari pengguna'}${sr.mAt ? ', diperbarui manual' : ''})`;
  };
  const rupiahIn = (x) => { const v = U.num(x); return isNum(v) ? 'Rp' + n0(v) : String(x || ''); };
  const inputs = (c) => {
    const pf = U.pfRows().rows.find((r) => r.code === c.code), hor = U.ui.prHor != null && String(U.ui.prHor).trim() ? String(U.ui.prHor) : HOR[c.goal];
    return { code: c.code, price: pxText(c), avg: pf ? 'Rp' + n0(pf.p.avg) : U.ui.prAvg ? rupiahIn(U.ui.prAvg) : '', lots: pf ? n0(pf.p.lots) : U.ui.prLots ? String(U.ui.prLots) : '', goal: GOALS[c.goal], horizon: hor, risk: S.pref.prRisk || 'Sedang', portfolio: U.ui.prPf != null ? String(U.ui.prPf) : pfSummary(), pf };
  };
  const extras = (c) => {
    const m = c.ctx.manual || {}, nm = (k) => (isNum(m[k]) ? m[k] + '/5' : 'belum dinilai'), L = [];
    L.push('\n## Penilaian manual & catatan pengguna (bukan data pasar)');
    L.push(`Sektor: ${c.ctx.sector || '–'}; Business Quality ${nm('bq')}; Industry Outlook ${nm('ind')}; Management & Governance ${nm('gov')}${m.govFlags ? `; red flag tata kelola yang dicentang (${m.govFlags}): ${(m.govChecks || []).map((i) => GOVF[i]).filter(Boolean).join('; ')}` : ''}`);
    if (isNum(m.fair)) L.push(`Nilai wajar versi pengguna: Rp${n0(m.fair)} per saham`);
    if (m.bankKpi) L.push('KPI bank (input pengguna): ' + Object.entries(m.bankKpi).map(([k, v]) => `${k.toUpperCase()} ${n1(v)}%`).join(', '));
    const bf = U.brokerFor(c.code); if (bf.cons) L.push(`Konsistensi broker lintas periode (${Object.keys(bf.periods).join(', ')}): ${bf.cons.label}`);
    const ins = U.insAnalysis ? U.insAnalysis(c.code, 180) : null; if (ins && ins.n) L.push(`Transaksi insider 180 hari (dicatat pengguna dari laporan resmi): ${ins.n} catatan; net konvensional ${sgn(ins.netSh)} lembar; pembeli ${ins.buyers} / penjual ${ins.sellers}${ins.cluster ? '; ada cluster pembelian' : ''}; kustodian ${ins.nCust} (tidak dihitung)`);
    const note = S.notes[c.code]; if (note) L.push('Catatan pengguna: ' + String(note).replace(/\s+/g, ' ').slice(0, 1200));
    return L.join('\n');
  };
  const planList = (c) => {
    const b = c.ctx.bars, out = []; if (!b || b.length < 30) return out; const man0 = c.ctx.manual || {}, intra = U.bars(c.code, 'i');
    for (const st of ['swing', 'position', 'long', 'day', 'scalp']) { if ((st === 'day' || st === 'scalp') && !intra) continue; try { out.push(E.entryPlan(b, st, { minRR: S.set.minRR, minLiq: S.set.minLiq, feeBuy: S.set.feeBuy, feeSell: S.set.feeSell, intraday: intra, fair: man0.fair })); } catch (e) { /* lewati gaya yang gagal */ } }
    return out;
  };
  const mk = (c, mode) => {
    const inp = inputs(c), ctx = c.ctx, F0 = S.fund[c.code]; let pos = null, exit = null;
    if (inp.pf) { pos = { entry: inp.pf.p.avg, lots: inp.pf.p.lots }; try { const ev = E.exitEval(ctx.bars, { entry: inp.pf.p.avg, lots: inp.pf.p.lots, stop: inp.pf.p.stop, openT: inp.pf.p.openT }, { feeBuy: S.set.feeBuy, feeSell: S.set.feeSell }); if (ev && !ev.error) exit = ev; } catch (e) { exit = null; } }
    else { const a = U.num(U.ui.prAvg), l = U.num(U.ui.prLots); if (a > 0 && l > 0) pos = { entry: a, lots: l }; }
    const pack = E.dataPack({ now: c.now, code: c.code, label: U.srcLong(c.code), bars: ctx.bars || [], A: ctx.A, fresh: U.fresh(c.code), quant: ctx.quant, plans: planList(c), fund: ctx.fund, fundUnit: F0 ? unitName(F0.unit) : '', pio: ctx.piotroski, altman: ctx.altman, beneish: ctx.beneish, val: ctx.val, flow: ctx.flow, broker: ctx.broker, news: ctx.news, pos, exit, score: c.sc }) + '\n' + extras(c);
    const master = MASTER();
    return { inp, pack, text: master ? E.buildPrompt(master, inp, pack, mode) : null };
  };
  const QUICK = `Kamu analis ekuitas senior untuk Bursa Efek Indonesia. Tugas: ringkasan eksekutif saham berbasis "PAKET DATA" di bawah.
ATURAN: (1) Gunakan HANYA data pada paket; untuk yang tidak ada tulis "DATA TIDAK TERSEDIA" — jangan mengarang angka, sumber, atau berita. (2) Bedakan fakta (data), hitungan (aplikasi), asumsi, dan opini. (3) Sebut tanggal data dan beri peringatan bila usang. (4) Data berlabel SIMULASI bukan data pasar. (5) Ini bukan nasihat keuangan; jangan menjanjikan hasil atau memberi kepastian arah harga.
FORMAT (Bahasa Indonesia, maksimal ±800 kata): 1. Kesimpulan satu paragraf + kategori (Strong Candidate for Further Research / Attractive Watchlist / Fundamentally Strong, Technically Weak / Speculative / High Risk / Overvalued / Avoid Based on Current Evidence / atau "Bukti belum cukup"). 2. Tabel ringkas: aspek, temuan, kuat/lemah. 3. Skenario bull/base/bear dari data valuasi (jika ada). 4. Rencana (zona entry, stop, target, ukuran risiko) HANYA dari paket. 5. Red Team: tiga alasan tesis bisa salah. 6. Data yang harus dicari sendiri sebelum bertindak.`;
  const prTab = (c) => {
    const mode = S.pref.prMode === 'offline' ? 'offline' : 'web', { inp, pack, text } = mk(c, mode), pf = inp.pf, hasData = !!c.ctx.bars;
    const size = text ? text.length : 0;
    return `<section class="card"><div class="ch"><h3>Prompt Master — ${esc(c.code)}</h3></div>
        <p class="mu">Menyusun prompt 28 bagian Anda + <b>Paket Data</b> dari Meja (harga, indikator, kuant, fundamental, valuasi, broker, flow, berita, skor), siap ditempel ke Claude. Data yang tidak ada ditulis "DATA TIDAK TERSEDIA" — tidak dikarang.</p>
        <div class="seg" role="tablist" aria-label="Mode prompt"><button class="${mode === 'web' ? 'on' : ''}" data-act="pr.mode" data-k="web">Dengan pencarian web</button><button class="${mode === 'offline' ? 'on' : ''}" data-act="pr.mode" data-k="offline">Tanpa internet</button></div>
        <p class="mu">${mode === 'web' ? 'Claude diminta memverifikasi & melengkapi paket dengan pencarian web (aktifkan pencarian web di Claude).' : 'Claude diminta memakai HANYA paket data — cocok bila tanpa pencarian.'}</p>
        <div class="row">${U.inp('prHor', 'Horizon waktu', HOR[c.goal], { text: true, nochg: true })}<label class="fld s">Profil risiko<select class="in" data-chg="pr.risk">${opt([['Rendah', 'Rendah'], ['Sedang', 'Sedang'], ['Tinggi', 'Tinggi']], S.pref.prRisk || 'Sedang')}</select></label></div>
        ${pf ? `<p class="mu">Posisi dari portofolio dipakai: ${n0(pf.p.lots)} lot @ Rp${n0(pf.p.avg)} (P&amp;L ${pc(pf.pnlPct)}).</p>` : `<div class="row">${U.inp('prAvg', 'Average price (opsional)', '', { text: true, nochg: true })}${U.inp('prLots', 'Jumlah lot (opsional)', '', { text: true, nochg: true })}</div>`}
        <label class="fld">Kondisi portofolio<textarea class="ta" rows="3" data-bind="prPf" spellcheck="false">${esc(inp.portfolio)}</textarea></label>
        ${hasData ? '' : '<p class="warn">Belum ada data harga — Paket Data hanya berisi yang tersedia.</p>'}
        ${text ? `<div class="row"><button class="btn pri" data-act="pr.copy">Salin prompt</button><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">Buka Claude ↗</a><button class="btn" data-act="pr.ask">Analisis ringkas di sini</button><button class="btn" data-act="pr.dl">Unduh .txt</button></div>
        <p class="mu">${n0(size)} karakter (± ${n0(size / 3.6)} token). Salin → tempel di Claude → kirim. "Analisis ringkas di sini" memakai Claude langsung dari halaman ini (tanpa pencarian web, jawaban ringkas) dan hanya tersedia saat halaman dibuka lewat Claude.</p>
        <details class="how"><summary>Lihat isi prompt</summary><textarea class="ta big" rows="14" readonly spellcheck="false">${esc(text)}</textarea></details>` : '<div class="note">Teks Master Prompt tidak ditemukan di halaman ini. Muat ulang halaman.</div>'}</section>
      <section class="card"><div class="ch"><h3>Isi Paket Data</h3><span class="mu">${n0(pack.length)} karakter</span></div><details class="how"><summary>Lihat Paket Data saja</summary><textarea class="ta big" rows="14" readonly spellcheck="false">${esc(pack)}</textarea></details><p class="mu">Periksa sebelum menempel: angka di sini persis yang akan dilihat Claude. Catatan riset Anda dan penilaian manual ikut terkirim; hapus dari tab Ringkasan / Skor bila tidak ingin.</p></section>`;
  };
  reg('pr', prTab);
  U.act('pr.mode', (el) => { S.pref.prMode = el.dataset.k; U.save(); U.rerender(); });
  U.act('pr.risk', (el) => { S.pref.prRisk = el.value; U.save(); U.rerender(); });
  const curText = () => { const c = U.an.build(), r = mk(c, S.pref.prMode === 'offline' ? 'offline' : 'web'); return { c, r }; };
  U.act('pr.copy', () => { const { r } = curText(); if (!r.text) { U.toast('Teks Master Prompt tidak ditemukan.', 'warn'); return; } U.copy(r.text, 'Prompt tersalin — tempel di Claude'); });
  U.act('pr.dl', () => { const { c, r } = curText(); if (!r.text) return; U.download(`prompt-${c.code}-${E.ymd(c.now)}.txt`, r.text); });
  U.act('pr.ask', () => { const c = U.an.build(), r = mk(c, 'offline'); U.askClaude(`Analisis ringkas ${c.code}`, `${QUICK}\n\nTujuan: ${r.inp.goal}. Horizon: ${r.inp.horizon}. Profil risiko: ${r.inp.risk}. Kondisi portofolio: ${r.inp.portfolio}.\n\n=== PAKET DATA ===\n${r.pack}\n`); });
})(UI);

/* ===== live.js ===== */