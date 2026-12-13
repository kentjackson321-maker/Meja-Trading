/* MEJA TRADING — BROKER (broker summary + foreign flow), ALERTS (harga/indikator + jam bursa), PELOSI (insider BEI + Kongres AS). */
(function (U) {
  const { E, S, $, esc, fmt: F, chip } = U, isNum = E.isNum, MOD = U.MOD, n0 = E.n0, n1 = E.n1, n2 = E.n2, rp = U.rp;
  const pc = (x, d = 1) => (isNum(x) ? F.pct(x, d) : '–'), sum = (a) => a.reduce((x, y) => x + (isNum(y) ? y : 0), 0);
  const D = (t) => (isNum(t) ? E.fmtDate(t) : '–'), tcls = (x) => (x > 0 ? 'up' : x < 0 ? 'down' : ''), px2 = (x) => (isNum(x) ? F.px(x) : '–');
  const sgn = (x, f = n0) => (isNum(x) ? (x > 0 ? '+' : x < 0 ? '−' : '') + f(Math.abs(x)) : '–'), fv = (x) => (Math.abs(x) >= 1000 ? n0(x) : n1(x));
  const opt = (arr, cur) => arr.map(([v, l]) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;

  /* ================= BROKER ================= */
  const PER = [['1H', 1], ['5H', 5], ['10H', 10], ['20H', 20], ['30H', 30], ['60H', 60]];
  const clean = (t) => String(t || '').split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n');
  const typesMap = () => S.pref.brkTypes || {};
  const brkRec = (code, per) => (S.brk[code] || {})[per] || null;
  const endIdx = (bars, d) => { if (!bars || !bars.length) return -1; let i = bars.length - 1; if (!isNum(d)) return i; while (i > 0 && bars[i].t > d) i--; return i; };
  // Analisis satu periode (dipakai BROKER & ANALYST). Data berlabel CONTOH tidak dipakai di tempat lain.
  U.brokerAnalysis = (code, per) => {
    const rec = brkRec(code, per); if (!rec) return null;
    const pb = E.parseBrokerRows(clean(rec.buy)), ps = E.parseBrokerRows(clean(rec.sell)), bars = U.bars(code), days = (PER.find((x) => x[0] === per) || [0, 5])[1];
    const ei = endIdx(bars, rec.d); let chg = NaN; if (bars && ei >= days) chg = (bars[ei].c / bars[ei - days].c - 1) * 100;
    const a = E.brokerAnalysis({ buy: pb.rows, sell: ps.rows, price: U.price(code), chg, types: typesMap(), period: per });
    a.parseWarn = pb.warn.concat(ps.warn); a.d = rec.d; a.per = per; a.ex = !!rec.ex; return a;
  };
  U.brokerFor = (code, withExample) => {
    const periods = {}; for (const [k] of PER) { const a = U.brokerAnalysis(code, k); if (a && !a.empty && (withExample || !a.ex)) periods[k] = a; }
    const keys = Object.keys(periods); if (!keys.length) return { periods, cons: null, main: null };
    return { periods, cons: E.brokerConsistency(periods), main: periods['20H'] || periods['10H'] || periods['5H'] || periods[keys[keys.length - 1]] };
  };
  U.flowFor = (code) => { const rows = S.flow[code] || []; return rows.length ? E.flowAnalysis(rows, U.bars(code)) : null; };

  const pct = (x) => (isNum(x) ? n0(x * 100) + '%' : '–');
  const tug = (a, b) => `<div class="tug" role="img" aria-label="Porsi beli ${n0(a / ((a + b) || 1) * 100)} persen"><i class="u" style="flex:${a || 0.001}"></i><i class="d" style="flex:${b || 0.001}"></i></div>`;
  const exampleSide = (code, side) => {
    const px = U.price(code), p = isNum(px) ? px : 1000, cs = side === 'buy' ? ['YP', 'XL', 'CC', 'PD', 'KZ'] : ['AK', 'BK', 'NI', 'XC', 'LG'];
    return '# CONTOH FORMAT — angka karangan, bukan data nyata. Ganti dengan data Anda.\n' + cs.map((c, i) => `${c} ${n0(20000 - i * 3000)} ${n0(E.roundTick(p * (side === 'buy' ? 0.99 - i * 0.004 : 1.01 + i * 0.004), 'down'))}`).join('\n');
  };
  const freshChip = (rec) => {
    if (!rec) return '';
    if (!isNum(rec.d)) return chip('tanggal data belum diisi', 'warn');
    const age = E.tradingDaysBetween(rec.d, U.wib(), S.set.hol); return chip(`data ${D(rec.d)} · ${age <= 0 ? 'hari ini' : age + ' hari bursa lalu'}`, age <= 1 ? 'ok' : age <= 3 ? 'warn' : 'bad');
  };
  const bname = (c) => (E.BROKERS[c] ? E.BROKERS[c].n : 'tidak ada di daftar');
  const brokerCard = (a, code, per) => {
    const tone = a.tone === 'up' ? 'up' : a.tone === 'down' ? 'down' : '';
    const buyers = a.byBroker.filter((x) => x.net > 0).slice(0, 5), sellers = a.byBroker.filter((x) => x.net < 0).slice(-5).reverse();
    const bt = (rows) => (rows.length ? `<div class="tw"><table class="tb"><thead><tr><th>Broker</th><th class="num">Beli</th><th class="num">Jual</th><th class="num">Net</th></tr></thead><tbody>${rows.map((x) => `<tr><td><b>${esc(x.code)}</b> ${chip(x.type)}<br><small class="mu">${esc(bname(x.code))}</small></td><td class="num">${n0(x.buy)}</td><td class="num">${n0(x.sell)}</td><td class="num ${tcls(x.net)}">${sgn(x.net)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mu">Tidak ada.</p>');
    const sp = a.split;
    return `<section class="card"><div class="ch"><h3>Analisis ${esc(code)} · ${per}</h3>${a.ex ? chip('CONTOH', 'sim') : ''}</div>
      <div class="verdict ${tone}"><b>${esc(a.label)}</b><span>net ${sgn(a.tb - a.ts)} lot (${sgn(a.imb * 100)}% dari total) · top-3 beli ${pct(a.top3Buy)} / jual ${pct(a.top3Sell)}</span></div>
      ${tug(a.tb, a.ts)}<div class="gl"><small>Beli ${n0(a.tb)} lot</small><small>Jual ${n0(a.ts)} lot</small></div>
      ${U.row('Rata-rata beli (tertimbang lot)', px2(a.avgBuy))}${U.row('Rata-rata jual (tertimbang lot)', px2(a.avgSell))}${U.row('Harga terakhir di data Anda', px2(U.price(code)))}${isNum(a.chg) ? U.row(`Pergerakan harga ${per}`, `<span class="${tcls(a.chg)}">${pc(a.chg, 1)}</span>`) : ''}
      ${a.pattern ? `<p><b>Pola:</b> ${esc(a.pattern)}</p>` : '<p class="mu">Pola harga-vs-broker butuh data harga yang cukup panjang.</p>'}${a.posture ? `<p><b>Posisi pembeli utama:</b> ${esc(a.posture)}</p>` : ''}
      <h4>Asing · BUMN · Domestik</h4><div class="tw"><table class="tb"><thead><tr><th></th><th class="num">Beli</th><th class="num">Jual</th><th class="num">Net</th></tr></thead><tbody>${['asing', 'bumn', 'domestik'].map((t) => `<tr><td>${t[0].toUpperCase() + t.slice(1)}</td><td class="num">${n0(sp[t].buy)}</td><td class="num">${n0(sp[t].sell)}</td><td class="num ${tcls(sp[t].net)}">${sgn(sp[t].net)}</td></tr>`).join('')}</tbody></table></div>
      <h4>Net beli terbesar</h4>${bt(buyers)}<h4>Net jual terbesar</h4>${bt(sellers)}
      ${a.warn.concat(a.parseWarn || []).map((w) => `<p class="${/bukan identitas/.test(w) ? 'note' : 'mu'}">${/bukan identitas/.test(w) ? '' : '⚠ '}${esc(w)}</p>`).join('')}</section>`;
  };
  const consCard = (bf) => {
    const ks = Object.keys(bf.periods); if (ks.length < 2) return `<section class="card"><div class="ch"><h3>Konsistensi lintas periode</h3></div><p class="mu">Simpan minimal dua periode (mis. 5H dan 20H) untuk menilai konsistensi. Satu hari belum berarti akumulasi atau distribusi.</p></section>`;
    const c = bf.cons, tone = /akumulasi/.test(c.label) && !/Re-/.test(c.label) ? 'up' : /distribusi/.test(c.label) ? 'down' : '';
    return `<section class="card"><div class="ch"><h3>Konsistensi lintas periode</h3></div><div class="verdict ${tone}"><b>${esc(c.label)}</b><span>${c.acc} periode akumulasi · ${c.dis} distribusi dari ${c.n}</span></div>
      <div class="tw"><table class="tb"><thead><tr><th>Periode</th><th>Label</th><th class="num">Net lot</th></tr></thead><tbody>${ks.map((k) => { const a = bf.periods[k]; return `<tr><td><b>${k}</b></td><td class="${a.tone === 'up' ? 'up' : a.tone === 'down' ? 'down' : ''}">${esc(a.label)}</td><td class="num ${tcls(a.tb - a.ts)}">${sgn(a.tb - a.ts)}</td></tr>`; }).join('')}</tbody></table></div>
      ${c.rotation ? `<p class="warn">⚠ ${esc(c.rotation)}</p>` : isNum(c.overlap) ? `<p class="mu">Tumpang-tindih pembeli utama jangka pendek vs panjang: ${n0(c.overlap * 100)}%.</p>` : ''}</section>`;
  };
  const flowSvg = (rows) => {
    const r = rows.slice(-40), m = Math.max(...r.map((x) => Math.abs(x.net)), 1e-9), W = 320, H = 96, bw = W / r.length;
    return `<svg class="fbars" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Net foreign harian, ${r.length} hari terakhir"><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/>${r.map((x, i) => { const h = Math.max(1, Math.abs(x.net) / m * (H / 2 - 3)); return `<rect class="${x.net >= 0 ? 'u' : 'd'}" x="${(i * bw + bw * 0.15).toFixed(1)}" y="${(x.net >= 0 ? H / 2 - h : H / 2).toFixed(1)}" width="${(bw * 0.7).toFixed(1)}" height="${h.toFixed(1)}" rx="1"/>`; }).join('')}</svg>`;
  };
  const flowCard = (code) => {
    const rows = S.flow[code] || [], fa = rows.length ? E.flowAnalysis(rows, U.bars(code)) : null, unit = S.pref['flowUnit_' + code] || 'Rp miliar';
    let out = '';
    if (fa) {
      const wins = [[1, '1 hari'], [5, '5 hari'], [10, '10 hari'], [20, '20 hari'], [60, '60 hari'], [120, '120 hari'], [250, '250 hari']].filter(([w]) => fa.win[w] != null);
      out = `${fa.label ? `<div class="verdict ${fa.tone === 'up' ? 'up' : fa.tone === 'down' ? 'down' : ''}"><b>${esc(fa.label)}</b><span>${fa.n} hari data · ${D(rows[0].t)} → ${D(rows[rows.length - 1].t)}</span></div>` : `<div class="note">${fa.warn.map(esc).join(' ')}</div>`}
        ${flowSvg(rows)}<div class="gl"><small>40 hari terakhir</small><small>${esc(unit)} per hari</small></div>
        <div class="tw"><table class="tb"><thead><tr><th>Jendela</th><th class="num">Net foreign (${esc(unit)})</th></tr></thead><tbody>${wins.map(([w, l]) => `<tr><td>${l}</td><td class="num ${tcls(fa.win[w])}">${sgn(fa.win[w], fv)}</td></tr>`).join('')}<tr><td>Tahun berjalan (YTD)</td><td class="num ${tcls(fa.ytd)}">${sgn(fa.ytd, fv)}</td></tr></tbody></table></div>
        ${U.row('Beruntun', fa.streak ? `net ${fa.streak > 0 ? 'buy' : 'sell'} ${Math.abs(fa.streak)} hari` : '–')}${isNum(fa.posRatio) ? U.row('Hari net buy (20 hari terakhir)', n0(fa.posRatio * 100) + '%') : ''}${isNum(fa.corr) ? U.row('Korelasi net foreign vs return harian (60 hari)', n2(fa.corr)) : ''}${fa.accDown != null ? U.row('Net buy saat harga turun / net sell saat harga naik (20 hari)', `${fa.accDown} / ${fa.distUp}`) : ''}
        ${(fa.insufficient ? [] : fa.warn).map((w) => `<p class="mu">⚠ ${esc(w)}</p>`).join('')}`;
    }
    return `<section class="card"><div class="ch"><h3>Foreign flow ${esc(code)}</h3>${rows.length ? `<button class="btn sm dng" data-act="fl.clear">Hapus data</button>` : ''}</div>${out || '<p class="mu">Belum ada data. Tempel net foreign harian dari sumber Anda (satu baris per hari: <code>tanggal net</code>).</p>'}
      <label class="fld">Tambah / perbarui data (baris yang tanggalnya sama menimpa yang lama)<textarea class="ta" rows="5" data-bind="flowTxt" spellcheck="false" placeholder="2026-11-17 12,5&#10;2026-11-18 -3,2">${esc(U.ui.flowTxt || '')}</textarea></label>
      <div class="row"><label class="fld s">Satuan<select class="in" data-chg="fl.unit">${opt([['Rp miliar', 'Rp miliar'], ['Rp juta', 'Rp juta'], ['lot', 'lot'], ['lembar', 'lembar']], unit)}</select></label><button class="btn pri" data-act="fl.add">Simpan</button><button class="btn" data-act="fl.example">Isi contoh format</button></div>
      <p class="mu">Butuh ≥ 5 hari untuk memberi label; net foreign satu hari tidak berarti arah. Satuan hanya label — angka dipakai apa adanya.</p></section>`;
  };
  const refCard = () => {
    const q = String(U.ui.brkQ || '').trim().toUpperCase(), tm = typesMap(), open = !!U.ui.brkRef;
    if (!open) return `<section class="card"><div class="ch"><h3>Daftar kode broker</h3><button class="btn sm" data-act="br.ref">Tampilkan</button></div><p class="mu">${Object.keys(E.BROKERS).length} kode (sumber: ${esc(E.BROKER_SRC)}). Tipe asing/BUMN/domestik adalah heuristik awal yang bisa Anda ubah dan memengaruhi pemisahan di analisis.</p></section>`;
    const list = Object.entries(E.BROKERS).filter(([c, v]) => !q || c.includes(q) || v.n.toUpperCase().includes(q));
    return `<section class="card"><div class="ch"><h3>Daftar kode broker</h3><button class="btn sm" data-act="br.ref">Sembunyikan</button></div>
      <label class="fld">Cari kode atau nama<input class="in" id="f-brkQ" data-bind="brkQ" data-chg="redraw" value="${esc(U.ui.brkQ || '')}" placeholder="mis. YP atau Mirae"></label>
      <div class="ref"><table class="tb"><tbody>${list.map(([c, v]) => { const t = tm[c] || v.t; return `<tr><td><b>${esc(c)}</b></td><td>${esc(v.n)}</td><td class="nw"><button class="btn sm" data-act="br.type" data-c="${esc(c)}" aria-label="Ubah tipe ${esc(c)}">${esc(t)}${tm[c] ? ' ✎' : ''}</button></td></tr>`; }).join('') || '<tr><td class="mu">Tidak ada yang cocok.</td></tr>'}</tbody></table></div>
      <p class="mu">Ketuk tipe untuk berganti: asing → BUMN → domestik. Daftar anggota bursa bisa berubah; cek daftar resmi BEI.</p></section>`;
  };
  MOD('broker', {
    render(root) {
      const code = S.active, per = S.pref.brkPer || '5H', rec = brkRec(code, per), key = code + '|' + per, saved = S.brk[code] || {};
      if (U.ui.brkKey !== key) { U.ui.brkKey = key; U.ui.brkBuy = rec ? rec.buy : ''; U.ui.brkSell = rec ? rec.sell : ''; U.ui.brkDate = rec && isNum(rec.d) ? E.ymd(rec.d) : ''; }
      const a = rec ? U.brokerAnalysis(code, per) : null, bf = U.brokerFor(code, true);
      root.innerHTML = `${U.head('broker')}<div class="pad">${U.tickerBar()}
        <div class="note">Tidak ada data broker bawaan. Salin <b>Top Buyer / Top Seller</b> dan <b>net foreign</b> dari aplikasi sekuritas atau situs data Anda; Meja menghitung label dan polanya. Kode broker bukan identitas investor.</div>
        <div class="tabs" role="tablist">${PER.map(([k]) => `<button class="tab${k === per ? ' on' : ''}" data-act="br.per" data-k="${k}">${k}${saved[k] ? ' •' : ''}</button>`).join('')}</div>
        <section class="card"><div class="ch"><h3>Input ${esc(code)} · ${per}</h3>${rec ? freshChip(rec) : ''}</div>
          <p class="mu">Satu baris per broker: <code>KODE LOT [NILAI] AVG</code>, mis. <code>YP 12.500 8.350</code>. Baris berawalan <code>#</code> diabaikan.</p>
          <label class="fld">Tanggal data terakhir (opsional)<input class="in" id="f-brkDate" data-bind="brkDate" value="${esc(U.ui.brkDate || '')}" placeholder="${E.ymd(U.wib())}" inputmode="numeric"></label>
          <div class="col2"><label class="fld">Top Buyer<textarea class="ta" rows="7" data-bind="brkBuy" spellcheck="false" placeholder="YP 12.500 8.350">${esc(U.ui.brkBuy || '')}</textarea></label><label class="fld">Top Seller<textarea class="ta" rows="7" data-bind="brkSell" spellcheck="false" placeholder="AK 9.800 8.420">${esc(U.ui.brkSell || '')}</textarea></label></div>
          <div class="row"><button class="btn pri" data-act="br.save">Simpan &amp; analisis</button><button class="btn" data-act="br.example">Isi contoh format</button>${rec ? '<button class="btn dng" data-act="br.del">Hapus periode</button>' : ''}</div></section>
        ${a && !a.empty ? brokerCard(a, code, per) : ''}${consCard(bf)}${flowCard(code)}${refCard()}
        <div class="note">Label (Accumulation/Distribution) memakai selisih beli–jual dan konsentrasi top-3; ini heuristik, bukan bukti niat pelaku. Satu hari tidak cukup — nilai konsistensi 5–20 hari bersama foreign flow, harga, dan berita.</div></div>`;
    }
  });
  U.act('br.per', (el) => { S.pref.brkPer = el.dataset.k; U.save(); U.rerender(); });
  U.act('br.example', () => { U.ui.brkBuy = exampleSide(S.active, 'buy'); U.ui.brkSell = exampleSide(S.active, 'sell'); U.rerender(); U.toast('Contoh format diisi (angka karangan). Ganti dengan data Anda sebelum menyimpan.', 'info', 5000); });
  U.act('br.save', () => {
    const code = S.active, per = S.pref.brkPer || '5H', buy = String(U.ui.brkBuy || ''), sell = String(U.ui.brkSell || ''), ds = String(U.ui.brkDate || '').trim(), d = ds ? E.parseDateTime(ds) : NaN;
    if (ds && !isNum(d)) { U.toast('Tanggal data tidak terbaca. Contoh: ' + E.ymd(U.wib()), 'warn', 5000); return; }
    const pb = E.parseBrokerRows(clean(buy)), ps = E.parseBrokerRows(clean(sell));
    if (!pb.rows.length && !ps.rows.length) { U.toast('Tidak ada baris yang terbaca. Format: KODE LOT [NILAI] AVG', 'warn', 5000); return; }
    (S.brk[code] = S.brk[code] || {})[per] = { buy, sell, d: isNum(d) ? d : null, t: U.wib(), ex: /CONTOH FORMAT/i.test(buy + sell) };
    U.save(); U.toast(`Broker summary ${code} ${per} disimpan (${pb.rows.length} pembeli / ${ps.rows.length} penjual)`, 'ok'); U.rerender();
  });
  U.act('br.del', async () => { const code = S.active, per = S.pref.brkPer || '5H'; if (!(await U.confirm(`Hapus data broker ${code} ${per}?`, 'Hapus'))) return; if (S.brk[code]) { delete S.brk[code][per]; if (!Object.keys(S.brk[code]).length) delete S.brk[code]; } U.ui.brkKey = null; U.save(); U.rerender(); });
  U.act('br.ref', () => { U.ui.brkRef = !U.ui.brkRef; U.rerender(); });
  U.act('br.type', (el) => { const c = el.dataset.c, order = ['asing', 'bumn', 'domestik'], tm = S.pref.brkTypes = S.pref.brkTypes || {}, cur = tm[c] || (E.BROKERS[c] && E.BROKERS[c].t) || 'domestik', nx = order[(order.indexOf(cur) + 1) % 3]; if (nx === (E.BROKERS[c] && E.BROKERS[c].t)) delete tm[c]; else tm[c] = nx; U.save(); U.rerender(); });
  U.act('fl.unit', (el) => { S.pref['flowUnit_' + S.active] = el.value; U.save(); U.rerender(); });
  U.act('fl.example', () => { const w = U.wib(); let t = E.dayStart(w), v = [12.5, -3.2, 8.4, 15.1, -6.0, 4.7, 9.9]; const L = []; for (let i = 0; i < v.length; i++) { t = E.prevTradingDay(t + E.DAY, S.set.hol); L.unshift(`${E.ymd(t)} ${String(v[i]).replace('.', ',')}`); } U.ui.flowTxt = '# CONTOH FORMAT — angka karangan\n' + L.join('\n'); U.rerender(); U.toast('Contoh format diisi (angka karangan). Ganti dengan data Anda.', 'info', 5000); });
  U.act('fl.add', () => {
    const txt = String(U.ui.flowTxt || ''); if (/CONTOH FORMAT/i.test(txt)) { U.toast('Itu contoh format. Ganti dengan data Anda dulu.', 'warn'); return; }
    const r = E.parseFlowRows(clean(txt), U.wib()); if (!r.rows.length) { U.toast('Tidak ada baris yang terbaca. Format: tanggal net (mis. 2026-11-18 12,5)', 'warn', 5000); return; }
    const m = new Map((S.flow[S.active] || []).map((x) => [x.t, x.net])); r.rows.forEach((x) => m.set(x.t, x.net)); S.flow[S.active] = [...m.entries()].map(([t, net]) => ({ t, net })).sort((a, b) => a.t - b.t).slice(-500);
    U.ui.flowTxt = ''; U.save(); U.toast(`${r.rows.length} hari disimpan` + (r.warn.length ? '; ' + r.warn.join(' ') : ''), 'ok', 4500); U.rerender();
  });
  U.act('fl.clear', async () => { if (!(await U.confirm(`Hapus semua data foreign flow ${S.active}?`, 'Hapus'))) return; delete S.flow[S.active]; U.save(); U.rerender(); });

  /* ================= ALERTS ================= */
  const AT = E.ALERT_TYPES, MAS = [5, 10, 20, 50, 100, 200];
  const alertLabel = (a) => {
    if (a.type === 'time') { const w = U.wib(), s = a.sess && a.sess !== 'custom' ? (E.sessionTimes(w, S.set.sched).find((x) => x.key === a.sess) || {}).label : null; return (a.label ? a.label + ' — ' : '') + (s || `Pukul ${a.hm} WIB`) + (a.before ? `, ${a.before} menit sebelumnya` : ''); }
    return E.alertText(a, U.price(a.code));
  };
  const distText = (a) => {
    if (a.type === 'time') return 'hanya hari bursa'; const px = U.price(a.code); if (!isNum(px)) return '';
    if (/^(price_above|price_below|stop_hit)$/.test(a.type)) return `harga ${F.px(px)} · jarak ${pc((a.v / px - 1) * 100, 1)}`; if (a.type === 'in_zone') return `harga ${F.px(px)}`; return `harga ${F.px(px)}`;
  };
  const sessList = () => E.sessionTimes(U.wib(), S.set.sched);
  MOD('alerts', {
    render(root) {
      const w = U.wib(), m = E.market(w, S.set.sched, S.set.hol), day0 = E.dayStart(w), code = S.active, typ = U.ui.alType || 'price_above', T = AT[typ], mode = U.ui.alMode || 'price', px = U.price(code);
      const sess = sessList(), nextS = m.next;
      const schedCard = `<section class="card"><div class="ch"><h3>Jadwal hari ini</h3>${chip(m.label, m.isOpen ? 'up' : '')}</div>
        ${m.isTradingDay ? `<div class="tw"><table class="tb sched"><tbody>${sess.map((s) => { const at = day0 + s.ms, past = at <= w, nxt = !past && nextS && Math.abs(nextS.at - at) < 1000; return `<tr class="${nxt ? 'now' : ''}"><td>${esc(s.label)}</td><td class="num">${E.hms(at).slice(0, 5)}</td><td class="num cd ${past ? 'mu' : ''}" data-at="${at}">${past ? 'lewat' : U.countdown(at - w)}</td></tr>`; }).join('')}</tbody></table></div>` : `<p class="mu">${esc(m.label)}${m.detail ? ' — ' + esc(m.detail) : ''}. Perdagangan berikutnya: <b>${E.fmtDateLong(E.nextTradingDay(w, S.set.hol))}</b>.</p>`}
        <p class="mu">Jam di atas mengikuti WIB real-time dan jadwal di Pengaturan. Hari libur bursa tidak membunyikan pengingat waktu.</p></section>`;
      const priceForm = () => {
        let f = `<label class="fld">Kode<input class="in code" id="f-alCode" data-bind="alCode" value="${esc(U.ui.alCode || code)}" maxlength="6" autocapitalize="characters"></label><label class="fld">Kondisi<select class="in" id="f-alType" data-bind="alType" data-chg="redraw">${opt(Object.entries(AT).map(([k, v]) => [k, v.name]), typ)}</select></label>`;
        if (T.zone) f += `<div class="row">${U.inp('alVal', 'Batas bawah (Rp)', '', { cls: 's', nochg: 1 })}${U.inp('alVal2', 'Batas atas (Rp)', '', { cls: 's', nochg: 1 })}</div>`;
        else if (T.ma) f += `<label class="fld s">Periode MA<select class="in" id="f-alN" data-bind="alN">${opt(MAS.map((x) => [x, 'MA' + x]), U.ui.alN || 20)}</select></label>`;
        else if (T.num) f += `<div class="row">${U.inp('alVal', `Nilai (${T.unit || 'angka'})`, '', { cls: 's', nochg: 1, ph: /^price|stop/.test(typ) && isNum(px) ? F.px(px) : '' })}</div>`;
        if (/^(price_above|price_below)$/.test(typ) && isNum(px)) f += `<div class="row">${[-5, -3, 3, 5].map((p) => `<button class="btn sm" data-act="al.pct" data-p="${p}">${p > 0 ? '+' : ''}${p}%</button>`).join('')}<span class="mu">dari ${F.px(px)}</span></div>`;
        return f + `<label class="chk"><input type="checkbox" id="f-alOnce" data-bind="alOnce" ${U.ui.alOnce === false ? '' : 'checked'}> Sekali saja (nonaktif setelah berbunyi)</label><button class="btn pri" data-act="al.add">Pasang alert</button>`;
      };
      const timeForm = () => `<label class="fld">Waktu<select class="in" id="f-alSess" data-bind="alSess" data-chg="redraw">${opt([...sess.map((s) => [s.key, `${s.label} (${E.hms(day0 + s.ms).slice(0, 5)})`]), ['custom', 'Jam kustom…']], U.ui.alSess || 'preclose')}</select></label>
        ${(U.ui.alSess || 'preclose') === 'custom' ? `<label class="fld s">Jam (WIB)<input class="in" id="f-alHm" data-bind="alHm" value="${esc(U.ui.alHm || '15:30')}" placeholder="15:30" inputmode="numeric"></label>` : ''}
        <div class="row">${U.inp('alBefore', 'Menit sebelumnya', 5, { cls: 's', nochg: 1 })}<label class="fld">Label (opsional)<input class="in" id="f-alLbl" data-bind="alLbl" value="${esc(U.ui.alLbl || '')}" placeholder="mis. cek order"></label></div>
        <div class="row"><button class="btn pri" data-act="al.addt">Pasang pengingat</button><button class="btn" data-act="al.pack">Paket harian (3 pengingat)</button></div>`;
      const list = S.alerts.length ? `<div class="lg">${S.alerts.map((a) => { const st = a.type === 'time' ? (a.on ? 'aktif' : 'nonaktif') : !a.on ? 'nonaktif' : a.prev ? 'terpenuhi sekarang' : 'menunggu'; return `<div><label class="sw"><input type="checkbox" data-chg="al.on" data-id="${a.id}" ${a.on ? 'checked' : ''} aria-label="Aktifkan alert"><i></i></label><div class="m"><b>${esc(alertLabel(a))}</b><small>${esc(distText(a))}${a.once ? ' · sekali saja' : ''}</small></div><div class="r">${chip(st, a.on && a.prev ? 'warn' : a.on ? 'ok' : '')}<br><button class="btn sm" data-act="al.del" data-id="${a.id}" aria-label="Hapus alert">Hapus</button></div></div>`; }).join('')}</div>` : U.empty('Belum ada alert. Pasang di formulir atas.');
      const log = S.alog.length ? `<div class="lg">${S.alog.slice(0, 30).map((x) => `<div><div class="m"><b>${esc(x.text)}</b><small>${E.fmtDate(x.t)} ${E.hms(x.t)} WIB</small></div></div>`).join('')}</div><div class="row"><button class="btn sm" data-act="al.clog">Bersihkan log</button></div>` : '<p class="mu">Belum ada alert yang berbunyi.</p>';
      const nt = typeof Notification === 'undefined' ? 'tidak tersedia di sini' : Notification.permission === 'granted' ? 'diizinkan' : Notification.permission === 'denied' ? 'diblokir' : 'belum diizinkan';
      root.innerHTML = `${U.head('alerts')}<div class="pad">${U.tickerBar()}
        <div class="banner"><b>Alert hanya aktif selama halaman ini terbuka.</b> Tidak ada server yang memantau di belakang layar: jika tab/aplikasi ditutup atau perangkat tidur, alert tidak berbunyi. ${U.autoOn && U.autoOn() ? 'Harga yang dipantau berasal dari data otomatis (Yahoo Finance, tertunda ±10–15 menit) atau data yang Anda muat — bukan harga pasar real-time.' : 'Harga yang dipantau adalah harga dari data yang Anda muat (CSV/manual), bukan harga pasar real-time.'}</div>
        ${schedCard}
        <section class="card"><div class="ch"><h3>Alert baru</h3></div><div class="tabs" role="tablist"><button class="tab${mode === 'price' ? ' on' : ''}" data-act="al.mode" data-k="price">Harga &amp; indikator</button><button class="tab${mode === 'time' ? ' on' : ''}" data-act="al.mode" data-k="time">Jam &amp; sesi</button></div>${mode === 'price' ? priceForm() : timeForm()}</section>
        <section class="card"><div class="ch"><h3>Alert Anda</h3>${chip(S.alerts.filter((a) => a.on).length + ' aktif', 'ok')}</div>${list}</section>
        <section class="card"><div class="ch"><h3>Pengaturan bunyi</h3></div><div class="row"><label class="chk"><input type="checkbox" data-chg="al.sound" ${S.set.sound ? 'checked' : ''}> Bunyi saat alert</label><button class="btn sm" data-act="al.notif">Notifikasi browser: ${esc(nt)}</button></div><p class="mu">Toast di layar selalu muncul. Notifikasi browser hanya bila diizinkan dan didukung tampilan ini.</p></section>
        <section class="card"><div class="ch"><h3>Log alert</h3></div>${log}</section></div>`;
    },
    tick() { const w = U.wib(); document.querySelectorAll('.cd[data-at]').forEach((el) => { const at = +el.dataset.at; if (at <= w) { if (el.textContent !== 'lewat') { el.textContent = 'lewat'; el.classList.add('mu'); } } else el.textContent = U.countdown(at - w); }); }
  });
  U.act('al.mode', (el) => { U.ui.alMode = el.dataset.k; U.rerender(); });
  U.act('al.pct', (el) => { const px = U.price(U.ui.alCode || S.active), p = +el.dataset.p; if (isNum(px)) { U.ui.alVal = String(E.roundTick(px * (1 + p / 100), p < 0 ? 'down' : 'up')); U.rerender(); } });
  U.act('al.add', () => {
    const code = String(U.fval ? (document.getElementById('f-alCode') || {}).value || S.active : S.active).toUpperCase().trim(), type = (document.getElementById('f-alType') || {}).value || U.ui.alType || 'price_above', T = AT[type]; if (!T) return;
    if (!/^[A-Z0-9]{2,6}$/.test(code)) { U.toast('Kode saham tidak valid.', 'warn'); return; }
    if (!U.bars(code)) { U.toast(`Belum ada data harga untuk ${code}. Muat data dulu agar alert bisa dievaluasi.`, 'warn', 5000); return; }
    const a = { id: U.uid(), code, type, on: true, once: (document.getElementById('f-alOnce') || { checked: true }).checked, t: U.wib() };
    if (T.zone) { a.v = U.fval('alVal', NaN); a.v2 = U.fval('alVal2', NaN); if (!(a.v > 0) || !(a.v2 > 0)) { U.toast('Isi batas bawah dan atas zona.', 'warn'); return; } }
    else if (T.ma) { a.n = +((document.getElementById('f-alN') || {}).value || 20); a.v = a.n; }
    else if (T.num) { a.v = U.fval('alVal', NaN); if (!isNum(a.v) || (a.v <= 0 && /price|stop/.test(type))) { U.toast('Isi nilai alert dengan angka yang valid.', 'warn'); return; } }
    const b = U.bars(code), ctx = { px: b[b.length - 1].c, prev: b[b.length - 2].c, A: U.analysis(code) }, nowTrue = E.alertCond(a, ctx); a.prev = nowTrue;
    S.alerts.push(a); U.save(); U.ui.alVal = ''; U.ui.alVal2 = '';
    U.toast(nowTrue ? 'Alert dipasang, tetapi kondisinya SUDAH terpenuhi sekarang — baru berbunyi jika sempat tidak terpenuhi lalu terpenuhi lagi.' : 'Alert dipasang.', nowTrue ? 'warn' : 'ok', nowTrue ? 7000 : 3000); U.rerender();
  });
  const addTime = (o) => { const a = Object.assign({ id: U.uid(), type: 'time', on: true, t: U.wib(), code: '' }, o); S.alerts.push(a); return a; };
  U.act('al.addt', () => {
    const sess = (document.getElementById('f-alSess') || {}).value || U.ui.alSess || 'preclose', before = Math.max(0, Math.min(120, Math.floor(U.fval('alBefore', 5)))), lbl = String((document.getElementById('f-alLbl') || {}).value || '').trim();
    const o = { sess, before, label: lbl }; if (sess === 'custom') { const hm = String((document.getElementById('f-alHm') || {}).value || '').trim(), mm = hm.match(/^(\d{1,2})[:.](\d{2})$/); if (!mm || +mm[1] > 23 || +mm[2] > 59) { U.toast('Jam tidak valid. Contoh: 15:30', 'warn'); return; } o.hm = `${mm[1].padStart(2, '0')}:${mm[2]}`; }
    addTime(o); U.save(); U.toast('Pengingat dipasang (hanya hari bursa).', 'ok'); U.rerender();
  });
  U.act('al.pack', () => { [['preopen', 5], ['s2', 5], ['preclose', 10]].forEach(([sess, before]) => { if (!S.alerts.some((a) => a.type === 'time' && a.sess === sess && a.before === before)) addTime({ sess, before }); }); U.save(); U.toast('Paket pengingat dipasang: pra-pembukaan, Sesi II, pre-closing.', 'ok', 4500); U.rerender(); });
  U.act('al.on', (el) => { const a = S.alerts.find((x) => x.id === el.dataset.id); if (a) { a.on = !!el.checked; if (a.on) { a.prev = undefined; a.lastKey = null; const c = a.type !== 'time' ? (() => { const b = U.bars(a.code); return b && b.length > 4 ? E.alertCond(a, { px: b[b.length - 1].c, prev: b[b.length - 2].c, A: U.analysis(a.code) }) : false; })() : undefined; if (a.type !== 'time') a.prev = c; } U.save(); U.rerender(); } });
  U.act('al.del', (el) => { const i = S.alerts.findIndex((x) => x.id === el.dataset.id); if (i >= 0) { S.alerts.splice(i, 1); U.save(); U.rerender(); } });
  U.act('al.clog', async () => { if (await U.confirm('Bersihkan seluruh log alert?', 'Bersihkan')) { S.alog.length = 0; U.save(); U.rerender(); } });
  U.act('al.sound', (el) => { S.set.sound = !!el.checked; U.save(); if (el.checked) U.beep(); });
  U.act('al.notif', async () => { try { if (typeof Notification === 'undefined') { U.toast('Notifikasi browser tidak didukung di tampilan ini; toast dan bunyi tetap bekerja.', 'info', 5000); return; } const r = await Notification.requestPermission(); U.toast('Notifikasi: ' + r, r === 'granted' ? 'ok' : 'info'); U.rerender(); } catch (e) { U.toast('Izin notifikasi tidak dapat diminta di tampilan ini.', 'info', 4500); } });

  /* ================= PELOSI ================= */
  const US_RANGES = [['$1,001 – $15,000', 8000], ['$15,001 – $50,000', 32500], ['$50,001 – $100,000', 75000], ['$100,001 – $250,000', 175000], ['$250,001 – $500,000', 375000], ['$500,001 – $1,000,000', 750000], ['$1,000,001 – $5,000,000', 3000000], ['$5,000,001 – $25,000,000', 15000000], ['$25,000,001 – $50,000,000', 37500000], ['Di atas $50,000,000', 50000000]];
  const ROLES = ['Direksi', 'Komisaris', 'Pemegang saham ≥ 5%', 'Pengendali', 'Karyawan/lainnya'], KINDS = ['langsung', 'tidak langsung', 'kustodian'];
  const US_DEADLINE = 45;
  const usSide = ['Pembelian', 'Penjualan', 'Penjualan sebagian', 'Pertukaran'], OWN = ['Sendiri', 'Pasangan', 'Anak tanggungan', 'Bersama'];
  const pxAt = (code, t) => { const b = U.bars(code); if (!b || !b.length || !isNum(t)) return NaN; let i = b.length - 1; while (i > 0 && b[i].t > t) i--; return b[i].t <= t + E.DAY ? b[i].c : NaN; };
  const dayDiff = (a, b) => Math.round((E.dayStart(b) - E.dayStart(a)) / E.DAY);
  const insAnalysis = (code, days) => {
    const w = U.wib(), rows = S.ins.filter((x) => x.code === code && (w - x.t) / E.DAY <= days), conv = rows.filter((x) => x.kind !== 'kustodian');
    const net = (rs) => sum(rs.map((x) => (x.side === 'beli' ? 1 : -1) * x.sh)), val = (rs) => sum(rs.map((x) => (x.side === 'beli' ? 1 : -1) * x.sh * (isNum(x.px) ? x.px : 0)));
    const buyers = new Set(conv.filter((x) => x.side === 'beli').map((x) => x.who.trim().toLowerCase())), sellers = new Set(conv.filter((x) => x.side === 'jual').map((x) => x.who.trim().toLowerCase()));
    let cluster = false; const bs = conv.filter((x) => x.side === 'beli').sort((a, b) => a.t - b.t); for (let i = 0; i < bs.length; i++) { const grp = new Set(bs.filter((y) => y.t >= bs[i].t && y.t - bs[i].t <= 30 * E.DAY).map((y) => y.who.trim().toLowerCase())); if (grp.size >= 2) { cluster = true; break; } }
    return { n: rows.length, nConv: conv.length, nCust: rows.length - conv.length, netSh: net(conv), netVal: val(conv), netAll: net(rows), buyers: buyers.size, sellers: sellers.size, cluster, rows };
  };
  U.insAnalysis = insAnalysis;
  const insForm = (cur) => {
    const c = cur || { code: S.active, t: E.dayStart(U.wib()), who: '', role: ROLES[0], side: 'beli', sh: '', px: '', kind: KINDS[0], src: '' }, body = document.createElement('div');
    body.innerHTML = `<div class="row"><label class="fld s">Kode<input class="in code" data-f="code" value="${esc(c.code)}" maxlength="6"></label><label class="fld">Tanggal transaksi<input class="in" data-f="t" value="${E.ymd(c.t)}" placeholder="YYYY-MM-DD" inputmode="numeric"></label></div>
      <label class="fld">Nama pihak<input class="in" data-f="who" value="${esc(c.who)}" placeholder="mis. nama direktur / entitas"></label>
      <div class="row"><label class="fld">Peran<select class="in" data-f="role">${opt(ROLES.map((r) => [r, r]), c.role)}</select></label><label class="fld s">Arah<select class="in" data-f="side">${opt([['beli', 'Beli'], ['jual', 'Jual']], c.side)}</select></label></div>
      <div class="row"><label class="fld">Jumlah lembar<input class="in" data-f="sh" inputmode="decimal" value="${esc(c.sh)}"></label><label class="fld">Harga per lembar (Rp)<input class="in" data-f="px" inputmode="decimal" value="${esc(c.px)}"></label></div>
      <label class="fld">Jenis kepemilikan<select class="in" data-f="kind">${opt(KINDS.map((r) => [r, r]), c.kind)}</select></label>
      <label class="fld">Sumber (tautan atau nama dokumen)<input class="in" data-f="src" value="${esc(c.src || '')}" placeholder="mis. laporan kepemilikan saham / keterbukaan informasi"></label>
      <p class="mu">Kepemilikan kustodian (atas nama bank kustodian) dicatat tetapi <b>tidak</b> dihitung sebagai keyakinan insider.</p>`;
    return body;
  };
  U.act('ins.edit', (el) => {
    const id = el.dataset.id, cur = S.ins.find((x) => x.id === id), body = insForm(cur);
    const acts = [{ label: 'Batal' }, { label: 'Simpan', primary: true, onClick: () => {
      const g = (f) => $(`[data-f=${f}]`, body).value, code = g('code').toUpperCase().trim(), t = E.parseDateTime(g('t')), sh = U.num(g('sh')), px = U.num(g('px'));
      if (!/^[A-Z0-9]{2,6}$/.test(code) || !isNum(t) || !(sh > 0) || !g('who').trim()) { U.toast('Isi kode, tanggal (YYYY-MM-DD), nama pihak, dan jumlah lembar dengan benar.', 'warn', 5000); return false; }
      if (t > E.dayStart(U.wib()) + E.DAY) { U.toast('Tanggal transaksi tidak boleh di masa depan.', 'warn'); return false; }
      const rec = Object.assign(cur || { id: U.uid() }, { code, t: E.dayStart(t), who: g('who').trim(), role: g('role'), side: g('side'), sh, px: isNum(px) && px > 0 ? px : NaN, kind: g('kind'), src: g('src').trim() });
      if (!cur) S.ins.push(rec); S.ins.sort((a, b) => b.t - a.t); U.save(); U.rerender();
    } }];
    if (cur) acts.unshift({ label: 'Hapus', danger: true, onClick: () => { S.ins.splice(S.ins.indexOf(cur), 1); U.save(); U.rerender(); } });
    U.modal({ title: cur ? 'Ubah transaksi insider' : 'Catat transaksi insider', body, actions: acts });
  });
  const usForm = (cur) => {
    const c = cur || { tx: E.dayStart(U.wib()) - 30 * E.DAY, fd: E.dayStart(U.wib()), who: '', chamber: 'DPR (House)', tk: '', asset: '', side: usSide[0], range: US_RANGES[0][0], owner: OWN[0], note: '' }, body = document.createElement('div');
    body.innerHTML = `<label class="fld">Anggota Kongres<input class="in" data-f="who" value="${esc(c.who)}" placeholder="nama anggota"></label>
      <div class="row"><label class="fld">Kamar<select class="in" data-f="chamber">${opt([['DPR (House)', 'DPR (House)'], ['Senat', 'Senat']], c.chamber)}</select></label><label class="fld s">Ticker<input class="in code" data-f="tk" value="${esc(c.tk)}" maxlength="6" autocapitalize="characters"></label></div>
      <label class="fld">Aset (opsional)<input class="in" data-f="asset" value="${esc(c.asset)}" placeholder="mis. nama perusahaan"></label>
      <div class="row"><label class="fld">Tanggal transaksi<input class="in" data-f="tx" value="${E.ymd(c.tx)}" placeholder="YYYY-MM-DD" inputmode="numeric"></label><label class="fld">Tanggal laporan diterbitkan<input class="in" data-f="fd" value="${isNum(c.fd) ? E.ymd(c.fd) : ''}" placeholder="YYYY-MM-DD (kosong = belum)" inputmode="numeric"></label></div>
      <div class="row"><label class="fld">Jenis<select class="in" data-f="side">${opt(usSide.map((r) => [r, r]), c.side)}</select></label><label class="fld">Pemilik<select class="in" data-f="owner">${opt(OWN.map((r) => [r, r]), c.owner)}</select></label></div>
      <label class="fld">Nilai (rentang pelaporan)<select class="in" data-f="range">${opt(US_RANGES.map((r) => [r[0], r[0]]), c.range)}</select></label>
      <label class="fld">Catatan<input class="in" data-f="note" value="${esc(c.note || '')}"></label>`;
    return body;
  };
  U.act('us.edit', (el) => {
    const id = el.dataset.id, cur = S.us.find((x) => x.id === id), body = usForm(cur);
    const acts = [{ label: 'Batal' }, { label: 'Simpan', primary: true, onClick: () => {
      const g = (f) => $(`[data-f=${f}]`, body).value, tk = g('tk').toUpperCase().trim(), tx = E.parseDateTime(g('tx')), fdS = g('fd').trim(), fd = fdS ? E.parseDateTime(fdS) : NaN;
      if (!/^[A-Z.]{1,6}$/.test(tk) || !isNum(tx) || !g('who').trim()) { U.toast('Isi nama, ticker, dan tanggal transaksi (YYYY-MM-DD).', 'warn', 5000); return false; }
      if (fdS && !isNum(fd)) { U.toast('Tanggal laporan tidak terbaca.', 'warn'); return false; } if (isNum(fd) && fd < tx) { U.toast('Tanggal laporan tidak boleh sebelum tanggal transaksi.', 'warn'); return false; }
      const rec = Object.assign(cur || { id: U.uid() }, { who: g('who').trim(), chamber: g('chamber'), tk, asset: g('asset').trim(), tx: E.dayStart(tx), fd: isNum(fd) ? E.dayStart(fd) : NaN, side: g('side'), owner: g('owner'), range: g('range'), note: g('note').trim() });
      if (!cur) S.us.push(rec); S.us.sort((a, b) => b.tx - a.tx); U.save(); U.rerender();
    } }];
    if (cur) acts.unshift({ label: 'Hapus', danger: true, onClick: () => { S.us.splice(S.us.indexOf(cur), 1); U.save(); U.rerender(); } });
    U.modal({ title: cur ? 'Ubah catatan Kongres' : 'Catat transaksi Kongres AS', body, actions: acts });
  });
  U.act('pl.tab', (el) => { S.pref.plTab = el.dataset.k; U.save(); U.rerender(); });
  U.act('pl.win', (el) => { S.pref.insWin = +el.value; U.save(); U.rerender(); });
  const insTab = () => {
    const code = S.active, win = S.pref.insWin || 180, A = insAnalysis(code, win), px = U.price(code), all = S.ins, others = [...new Set(all.map((x) => x.code))].filter((c) => c !== code);
    let sumCard;
    if (!A.n) sumCard = `<p class="mu">Belum ada catatan ${esc(code)} dalam ${win} hari.${others.length ? ' Kode lain yang punya catatan:' : ''}</p>${others.length ? `<div class="wl">${others.map((c) => `<button class="wc" data-act="tk.pick" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}`;
    else {
      const tone = A.netSh > 0 ? 'up' : A.netSh < 0 ? 'down' : '';
      sumCard = `<div class="verdict ${tone}"><b>${A.netSh > 0 ? 'Net beli insider' : A.netSh < 0 ? 'Net jual insider' : 'Impas'}${A.cluster ? ' · klaster pembeli' : ''}</b><span>${sgn(A.netSh)} lembar${isNum(A.netVal) && A.netVal ? ' · ≈ ' + sgn(A.netVal, (x) => U.fmt.rp(x)) : ''} (tidak termasuk kustodian)</span></div>
        <div class="stats"><div><b>${A.nConv}</b><small>transaksi non-kustodian</small></div><div><b>${A.buyers}/${A.sellers}</b><small>pihak beli / jual</small></div><div><b>${A.nCust}</b><small>kustodian (diabaikan)</small></div></div>
        ${A.cluster ? '<p class="mu">Klaster: ≥ 2 pihak berbeda membeli dalam jendela 30 hari. Tetap bukan jaminan — cek alasan transaksi (opsi saham/MESOP, pajak, restrukturisasi).</p>' : ''}`;
    }
    const rows = (A.n ? A.rows : []).slice(0, 40), mark = (x) => { const p = x.px, cur = px; return isNum(p) && p > 0 && isNum(cur) ? `<span class="${tcls((cur / p - 1) * (x.side === 'beli' ? 1 : -1))}">${pc((cur / p - 1) * 100, 1)}</span>` : '–'; };
    const list = rows.length ? `<div class="lg">${rows.map((x) => `<div><div class="m"><b>${esc(x.side === 'beli' ? 'Beli' : 'Jual')} ${n0(x.sh)} lembar${isNum(x.px) ? ' @ ' + F.px(x.px) : ''}</b><small>${D(x.t)} · ${esc(x.who)} (${esc(x.role)}) · ${esc(x.kind)}${x.kind === 'kustodian' ? ' · ' + 'tidak dihitung' : ''}${x.src ? ' · ' + (/^https?:\/\//i.test(x.src) ? link(x.src, 'sumber') : esc(x.src)) : ''}</small></div><div class="r"><small>sejak transaksi</small><br>${mark(x)}<br><button class="btn sm" data-act="ins.edit" data-id="${x.id}">Ubah</button></div></div>`).join('')}</div>` : '';
    return `<section class="card"><div class="ch"><h3>Insider ${esc(code)}</h3><select class="in sm" data-chg="pl.win" aria-label="Jendela waktu">${opt([[30, '30 hari'], [90, '90 hari'], [180, '180 hari'], [365, '365 hari']], win)}</select></div>${sumCard}${list}
        <div class="row"><button class="btn pri" data-act="ins.edit" data-id="">+ Catat transaksi</button></div></section>
      ${all.length ? `<section class="card"><div class="ch"><h3>Semua catatan</h3></div><div class="tw"><table class="tb"><thead><tr><th>Kode</th><th class="num">Catatan</th><th class="num">Net lembar</th></tr></thead><tbody>${[...new Set(all.map((x) => x.code))].map((c) => { const a = insAnalysis(c, 365); return `<tr><td><b>${esc(c)}</b></td><td class="num">${a.n}</td><td class="num ${tcls(a.netSh)}">${sgn(a.netSh)}</td></tr>`; }).join('')}</tbody></table></div><p class="mu">Net 365 hari, tidak termasuk kustodian.</p></section>` : ''}
      <section class="card"><div class="ch"><h3>Sumber data insider BEI</h3></div><p>Data insider dan pemegang saham ≥ 5% diumumkan emiten lewat <b>keterbukaan informasi</b> dan laporan kepemilikan saham. Cari di ${link('https://www.idx.co.id', 'idx.co.id')} (keterbukaan informasi), ${link('https://www.ksei.co.id', 'ksei.co.id')} (data kepemilikan efek), dan ${link('https://www.ojk.go.id', 'ojk.go.id')}. Salin angkanya ke sini secara manual — Meja tidak mengambil data otomatis.</p>
        <p class="mu">Cara baca: pembelian terbuka oleh banyak insider sekaligus lebih informatif daripada satu transaksi; penjualan sering karena alasan pribadi atau pajak. Transaksi kustodian bukan keputusan pribadi. Ini konteks tambahan, bukan sinyal tunggal.</p></section>`;
  };
  const usTab = () => {
    const w = U.wib(), rows = S.us, ci = U.ui.usTx, cf = U.ui.usFd;
    // kalkulator jeda pengungkapan
    const tx = ci ? E.parseDateTime(ci) : NaN, fd = cf ? E.parseDateTime(cf) : NaN; let calc = '<p class="mu">Isi tanggal transaksi (dan tanggal laporan bila sudah terbit).</p>';
    if (isNum(tx)) {
      const dl = E.dayStart(tx) + US_DEADLINE * E.DAY;
      if (isNum(fd)) { const lag = dayDiff(tx, fd); calc = `<div class="verdict ${lag > US_DEADLINE ? 'down' : lag > 30 ? 'warn' : 'up'}"><b>Jeda ${lag} hari</b><span>${lag > US_DEADLINE ? `terlambat ${lag - US_DEADLINE} hari dari batas 45 hari` : `dalam batas 45 hari (tenggat ${D(dl)})`}</span></div><p class="mu">Selama ${lag} hari itu publik tidak melihat transaksi ini; harga bisa sudah bergerak jauh saat laporan terbit.</p>`; }
      else { const left = dayDiff(w, dl); calc = `<div class="verdict ${left < 0 ? 'down' : left <= 7 ? 'warn' : ''}"><b>Tenggat laporan ${D(dl)}</b><span>${left >= 0 ? `${left} hari lagi (dari hari ini)` : `lewat ${-left} hari — belum ada laporan`}</span></div>`; }
    }
    const usRows = rows.map((x) => { const lag = isNum(x.fd) ? dayDiff(x.tx, x.fd) : null, p0 = pxAt(x.tk, x.tx), p1 = isNum(x.fd) ? pxAt(x.tk, x.fd) : NaN, pn = U.price(x.tk), mid = (US_RANGES.find((r) => r[0] === x.range) || [0, NaN])[1], sg = /Pembelian/.test(x.side) ? 1 : /Penjualan/.test(x.side) ? -1 : 0;
      return `<div><div class="m"><b>${esc(x.tk)} · ${esc(x.side)} · ${esc(x.range)}</b><small>${esc(x.who)} (${esc(x.chamber)}) · ${esc(x.owner)} · transaksi ${D(x.tx)}${isNum(x.fd) ? ' · laporan ' + D(x.fd) : ' · belum dilaporkan'}${x.asset ? ' · ' + esc(x.asset) : ''}</small>${isNum(p0) && isNum(p1) ? `<small>Harga (data yang Anda muat): transaksi → laporan <span class="${tcls((p1 / p0 - 1) * sg)}">${pc((p1 / p0 - 1) * 100, 1)}</span>${isNum(pn) ? ` · sampai sekarang <span class="${tcls((pn / p0 - 1) * sg)}">${pc((pn / p0 - 1) * 100, 1)}</span>` : ''}</small>` : ''}${x.note ? `<small>${esc(x.note)}</small>` : ''}</div><div class="r">${lag == null ? chip('belum lapor', 'warn') : chip(lag + ' hari', lag > US_DEADLINE ? 'bad' : lag > 30 ? 'warn' : 'ok')}<br><button class="btn sm" data-act="us.edit" data-id="${x.id}">Ubah</button></div></div>`; }).join('');
    const late = rows.filter((x) => isNum(x.fd) && dayDiff(x.tx, x.fd) > US_DEADLINE).length, lags = rows.filter((x) => isNum(x.fd)).map((x) => dayDiff(x.tx, x.fd));
    return `<section class="card"><div class="ch"><h3>Kalkulator jeda pengungkapan</h3></div>
        <div class="row"><label class="fld">Tanggal transaksi<input class="in" id="f-usTx" data-bind="usTx" data-chg="redraw" value="${esc(U.ui.usTx || '')}" placeholder="YYYY-MM-DD" inputmode="numeric"></label><label class="fld">Tanggal laporan (opsional)<input class="in" id="f-usFd" data-bind="usFd" data-chg="redraw" value="${esc(U.ui.usFd || '')}" placeholder="YYYY-MM-DD" inputmode="numeric"></label></div>${calc}
        <p class="mu">Aturan STOCK Act: anggota Kongres wajib melaporkan transaksi sekuritas di atas $1.000 paling lambat 45 hari setelah transaksi (30 hari setelah mengetahuinya). Nilai dilaporkan sebagai rentang, bukan angka pasti.</p></section>
      <section class="card"><div class="ch"><h3>Catatan transaksi Kongres</h3><button class="btn pri sm" data-act="us.edit" data-id="">+ Catat</button></div>
        ${rows.length ? `<div class="stats"><div><b>${rows.length}</b><small>catatan</small></div><div><b>${lags.length ? n0(sum(lags) / lags.length) : '–'}</b><small>rata-rata jeda (hari)</small></div><div><b class="${late ? 'down' : ''}">${late}</b><small>melewati 45 hari</small></div></div><div class="lg">${usRows}</div>` : U.empty('Belum ada catatan. Salin dari laporan resmi atau situs agregator di bawah.')}</section>
      <section class="card"><div class="ch"><h3>Sumber data</h3></div><p>Laporan resmi: ${link('https://disclosures-clerk.house.gov/', 'House Clerk')} · ${link('https://efdsearch.senate.gov/', 'Senate eFD')}. Agregator: ${link('https://www.capitoltrades.com/', 'Capitol Trades')} · ${link('https://www.quiverquant.com/congresstrading/', 'Quiver Quantitative')}. Salin manual ke sini; Meja tidak mengambil data dari situs-situs itu.</p>
        <p class="mu"><b>Peringatan:</b> laporan terlambat hingga 45 hari dan nilainya berupa rentang, sehingga meniru transaksi politisi berarti bertindak atas informasi lama dengan ukuran yang tidak diketahui. Ini bukan strategi yang terbukti, dan saham AS di luar bursa BEI memerlukan data harga sendiri untuk dihitung di sini.</p></section>`;
  };
  MOD('pelosi', {
    render(root) {
      const tab = S.pref.plTab || 'ins';
      root.innerHTML = `${U.head('pelosi')}<div class="pad">${U.tickerBar()}
        <div class="note">Pelacak transaksi orang dalam &amp; pejabat. <b>Semua data dimasukkan manual</b> dari sumber resmi; tidak ada data bawaan atau otomatis.</div>
        <div class="tabs" role="tablist"><button class="tab${tab === 'ins' ? ' on' : ''}" data-act="pl.tab" data-k="ins">Insider BEI</button><button class="tab${tab === 'us' ? ' on' : ''}" data-act="pl.tab" data-k="us">Kongres AS</button></div>
        ${tab === 'ins' ? insTab() : usTab()}</div>`;
    }
  });
})(UI);

/* ===== mods5.js ===== */