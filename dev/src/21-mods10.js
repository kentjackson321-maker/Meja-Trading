/* MEJA TRADING — JURNAL TRADING, BANDINGKAN SAHAM, RINGKASAN HARIAN. Semua dihitung dari data di perangkat ini. Edukasi, bukan rekomendasi. */
(function (U) {
  const { E, S, $, esc } = U, F = U.fmt, isNum = E.isNum, CODE_OK = /^[A-Z0-9]{2,6}$/;
  const px = (x) => (isNum(x) ? F.px(x) : '–'), pc = (x, d = 1) => (isNum(x) ? F.pct(x, d) : '–'), rp = (x) => (isNum(x) ? (x < 0 ? '-' : '') + F.rp(Math.abs(x)) : '–'), tn = (x) => (!isNum(x) || x === 0 ? 'flat' : x > 0 ? 'up' : 'down');
  const hdr = (t, color, extra) => `<div class="mh" style="--c:${color}"><button class="back" data-act="nav" data-to="home" aria-label="Kembali">‹</button><h2>${esc(t)}</h2>${extra || ''}</div>`;
  const dayTxt = (t) => (isNum(t) ? E.fmtDate(t) : '–');
  const EV = (c) => (U.rekomEval ? U.rekomEval(c) : { code: c, v: { t: '–', k: '' }, why: [], risks: [], miss: [] });

  /* ================= JURNAL ================= */
  const JC = '#0E7C66', JR = () => (Array.isArray(S.jr) ? S.jr : (S.jr = []));
  U.jrCalc = (t, price) => {
    const fb = (S.set.feeBuy || 0) / 100, fs = (S.set.feeSell || 0) / 100, end = t.st === 'closed' ? t.xpx : price; if (!isNum(end) || !(t.px > 0)) return null;
    const cost = t.px * t.lots * 100 * (1 + fb), proc = end * t.lots * 100 * (1 - fs), pl = proc - cost;
    return { cost, pl, plPct: pl / cost * 100, R: isNum(t.sl) && t.px > t.sl ? (end - t.px) / (t.px - t.sl) : NaN, end };
  };
  U.jrStats = () => {
    const cl = JR().filter((t) => t.st === 'closed').map((t) => Object.assign({ t }, U.jrCalc(t))).filter((x) => isNum(x.pl));
    if (!cl.length) return null;
    const w = cl.filter((x) => x.pl > 0), l = cl.filter((x) => x.pl <= 0), avg = (a, f) => (a.length ? a.reduce((s, x) => s + f(x), 0) / a.length : NaN), gw = w.reduce((s, x) => s + x.pl, 0), gl = -l.reduce((s, x) => s + x.pl, 0);
    const src = {}; for (const x of cl) { const k = x.t.src || 'Tanpa sumber'; (src[k] = src[k] || []).push(x); }
    const Rs = cl.map((x) => x.R).filter(isNum);
    return { n: cl.length, win: w.length / cl.length * 100, avgW: avg(w, (x) => x.plPct), avgL: avg(l, (x) => x.plPct), exp: avg(cl, (x) => x.plPct), total: cl.reduce((s, x) => s + x.pl, 0), pf: gl > 0 ? gw / gl : (gw > 0 ? Infinity : NaN), avgR: Rs.length ? Rs.reduce((a, b) => a + b, 0) / Rs.length : NaN, src: Object.entries(src).map(([k, a]) => ({ src: k, n: a.length, win: a.filter((x) => x.pl > 0).length / a.length * 100, avg: avg(a, (x) => x.plPct) })).sort((a, b) => b.avg - a.avg) };
  };
  const posCard = (t) => {
    const price = U.price(t.code), c = U.jrCalc(t, price), dStop = isNum(t.sl) && isNum(price) ? (price / t.sl - 1) * 100 : NaN, dTp = isNum(t.tp) && isNum(price) ? (t.tp / price - 1) * 100 : NaN;
    return `<div class="jr"><div class="ch"><h3>${esc(t.code)} <small class="mu">${t.lots} lot · beli ${px(t.px)} · ${dayTxt(t.at)}</small></h3>${c ? `<b class="num ${tn(c.pl)}">${pc(c.plPct)}</b>` : ''}</div>
      <div class="stats"><div><b class="num">${px(price)}</b><small>harga kini</small></div><div><b class="num ${tn(c && c.pl)}">${c ? rp(c.pl) : '–'}</b><small>untung/rugi (setelah fee)</small></div><div><b class="num down">${px(t.sl)}</b><small>stop${isNum(dStop) ? ` · jarak ${pc(dStop)}` : ''}</small></div><div><b class="num up">${px(t.tp)}</b><small>target${isNum(dTp) ? ` · tinggal ${pc(dTp)}` : ''}</small></div></div>
      ${t.src ? `<p class="fine">Sumber: ${esc(t.src)}</p>` : ''}${t.note ? `<p class="fine">${esc(t.note)}</p>` : ''}
      <div class="row wrap"><button class="btn sm pri" data-act="jr.close" data-id="${esc(t.id)}">Tutup posisi</button><button class="btn sm" data-act="jr.edit" data-id="${esc(t.id)}">Ubah stop/target</button><button class="btn sm" data-act="rekom.open" data-c="${esc(t.code)}">Analisis</button><button class="btn sm dng" data-act="jr.del" data-id="${esc(t.id)}">Hapus</button></div></div>`;
  };
  const jrRender = (root) => {
    const open = JR().filter((t) => t.st !== 'closed'), done = JR().filter((t) => t.st === 'closed').sort((a, b) => b.xat - a.xat), st = U.jrStats();
    const stat = st ? `<section class="card"><div class="ch"><h3>Rapor trading Anda</h3><span class="chip">${st.n} transaksi</span></div>
      <div class="stats"><div><b class="num">${st.win.toFixed(0)}%</b><small>menang</small></div><div><b class="num ${tn(st.exp)}">${pc(st.exp)}</b><small>rata-rata per trade</small></div><div><b class="num up">${pc(st.avgW)}</b><small>rata-rata untung</small></div><div><b class="num down">${pc(st.avgL)}</b><small>rata-rata rugi</small></div></div>
      <p class="mu">Total ${rp(st.total)} (setelah fee). ${isFinite(st.pf) && isNum(st.pf) ? `Profit factor ${st.pf.toFixed(2)}. ` : ''}${isNum(st.avgR) ? `Rata-rata ${st.avgR.toFixed(2)}R (R = jarak beli ke stop). ` : ''}${st.n < 20 ? '<b>Contoh masih sedikit (&lt; 20 transaksi) — angka ini belum bisa dipercaya.</b>' : ''}</p></section>
      <section class="card"><div class="ch"><h3>Rapor per sumber rekomendasi</h3></div><div class="tw"><table class="tb"><thead><tr><th>Sumber</th><th class="num">Trade</th><th class="num">Menang</th><th class="num">Rata-rata</th></tr></thead><tbody>${st.src.map((x) => `<tr><td>${esc(x.src)}</td><td class="num">${x.n}</td><td class="num">${x.win.toFixed(0)}%</td><td class="num ${tn(x.avg)}">${pc(x.avg)}</td></tr>`).join('')}</tbody></table></div></section>` : `<section class="card"><p class="mu">Belum ada transaksi yang ditutup. Catat posisi Anda, lalu tutup saat jual — rapor menang/kalah dan akurasi tiap sumber rekomendasi akan muncul di sini.</p></section>`;
    root.innerHTML = `${hdr('JURNAL TRADING', JC, '<button class="btn sm pri" data-act="jr.add">+ Catat beli</button>')}
      <p class="mu">Catatan ini hanya tersimpan di perangkat ini. Hitungan untung/rugi sudah memakai fee beli ${S.set.feeBuy}% dan jual ${S.set.feeSell}% dari Pengaturan.</p>
      <section class="card"><div class="ch"><h3>Posisi terbuka</h3><span class="chip">${open.length}</span></div>${open.length ? open.map(posCard).join('') : '<p class="mu">Belum ada posisi terbuka.</p>'}</section>
      ${stat}
      ${done.length ? `<section class="card"><div class="ch"><h3>Riwayat</h3><button class="btn sm" data-act="jr.csv">Salin CSV</button></div><div class="tw"><table class="tb"><thead><tr><th>Saham</th><th class="num">Beli</th><th class="num">Jual</th><th class="num">%</th><th class="num">Rp</th></tr></thead><tbody>${done.slice(0, 30).map((t) => { const c = U.jrCalc(t); return `<tr><td><b>${esc(t.code)}</b><br><small class="mu">${dayTxt(t.xat)}</small></td><td class="num">${px(t.px)}</td><td class="num">${px(t.xpx)}</td><td class="num ${tn(c && c.pl)}">${c ? pc(c.plPct) : '–'}</td><td class="num ${tn(c && c.pl)}">${c ? rp(c.pl) : '–'}</td></tr>`; }).join('')}</tbody></table></div></section>` : ''}
      <p class="disc">Alat bantu catatan &amp; edukasi — <b>bukan rekomendasi investasi</b>.</p>`;
  };
  U.MOD('jurnal', { name: 'JURNAL', color: JC, render: jrRender });
  const fld = (id, l, v, m = 'decimal') => `<label class="fl">${l}<input id="${id}" class="in" inputmode="${m}" value="${esc(v == null || (typeof v === 'number' && !isFinite(v)) ? '' : v)}"></label>`;
  U.act('jr.add', (el) => {
    const code = String((el && el.dataset && el.dataset.c) || S.active || 'BBCA').toUpperCase(), ev = CODE_OK.test(code) ? EV(code) : null, b = ev && ev.best && ev.best.valid ? ev.best : null, rc = (S.rec || {})[code] || {};
    const body = fld('jr-c', 'Kode saham', code, 'text') + fld('jr-px', 'Harga beli (Rp)', b ? b.entry : ev && ev.price) + fld('jr-lot', 'Jumlah lot', '1', 'numeric') + fld('jr-sl', 'Stop loss (Rp)', b ? b.stop : rc.sl) + fld('jr-tp', 'Target (Rp)', b ? b.targets[0].px : rc.tp) + fld('jr-src', 'Sumber rekomendasi', rc.src || '', 'text') + fld('jr-nt', 'Catatan', '', 'text') + (b ? '<p class="fine">Harga, stop, dan target diisi dari rencana beli Meja — ubah sesuai transaksi sebenarnya.</p>' : '');
    U.modal({ title: 'Catat pembelian', body, actions: [{ label: 'Batal' }, { label: 'Simpan', primary: true, onClick: (ctl) => {
      const g = (i) => ctl.body.querySelector(i), n = (i) => { const x = U.num(g(i).value); return isNum(x) && x > 0 ? x : NaN; }, c = String(g('#jr-c').value).toUpperCase().trim(), p = n('#jr-px'), lots = Math.floor(n('#jr-lot')), sl = n('#jr-sl'), tp = n('#jr-tp');
      if (!CODE_OK.test(c)) { U.toast('Kode saham tidak valid.', 'warn'); return false; } if (!isNum(p)) { U.toast('Isi harga beli.', 'warn'); return false; } if (!(lots >= 1)) { U.toast('Isi jumlah lot (minimal 1).', 'warn'); return false; }
      if (isNum(sl) && sl >= p) { U.toast('Stop harus di bawah harga beli.', 'warn'); return false; } if (isNum(tp) && tp <= p) { U.toast('Target harus di atas harga beli.', 'warn'); return false; }
      JR().unshift({ id: U.uid(), code: c, px: p, lots, sl: isNum(sl) ? sl : null, tp: isNum(tp) ? tp : null, src: String(g('#jr-src').value).trim().slice(0, 40), note: String(g('#jr-nt').value).slice(0, 200), at: U.wib(), st: 'open' });
      if (!S.watch.includes(c)) S.watch.push(c); U.save(); U.go('jurnal'); U.toast('Posisi dicatat.', 'ok');
    } }] });
  });
  const byId = (id) => JR().find((t) => t.id === id);
  U.act('jr.close', (el) => {
    const t = byId(el.dataset.id); if (!t) return; const cur = U.price(t.code);
    U.modal({ title: `Tutup ${t.code}`, body: fld('jx-px', 'Harga jual (Rp)', isNum(cur) ? cur : '') + '<p class="fine">Harga sebenarnya saat Anda menjual — bukan harga perkiraan aplikasi.</p>', actions: [{ label: 'Batal' }, { label: 'Tutup posisi', primary: true, onClick: (ctl) => {
      const x = U.num(ctl.body.querySelector('#jx-px').value); if (!(isNum(x) && x > 0)) { U.toast('Isi harga jual.', 'warn'); return false; } t.st = 'closed'; t.xpx = x; t.xat = U.wib(); U.save(); U.rerender(); } }] });
  });
  U.act('jr.edit', (el) => {
    const t = byId(el.dataset.id); if (!t) return;
    U.modal({ title: `Ubah ${t.code}`, body: fld('je-sl', 'Stop loss (Rp)', t.sl) + fld('je-tp', 'Target (Rp)', t.tp) + fld('je-nt', 'Catatan', t.note || '', 'text'), actions: [{ label: 'Batal' }, { label: 'Simpan', primary: true, onClick: (ctl) => {
      const n = (i) => { const x = U.num(ctl.body.querySelector(i).value); return isNum(x) && x > 0 ? x : null; }; t.sl = n('#je-sl'); t.tp = n('#je-tp'); t.note = String(ctl.body.querySelector('#je-nt').value).slice(0, 200); U.save(); U.rerender(); } }] });
  });
  U.act('jr.del', async (el) => { const t = byId(el.dataset.id); if (!t || !(await U.confirm(`Hapus catatan ${t.code}?`, 'Hapus'))) return; S.jr = JR().filter((x) => x.id !== t.id); U.save(); U.rerender(); });
  U.act('jr.csv', () => { const L = ['kode,beli,jual,lot,tanggal_beli,tanggal_jual,untung_rugi_persen,untung_rugi_rp,sumber']; for (const t of JR().filter((x) => x.st === 'closed')) { const c = U.jrCalc(t) || {}; L.push([t.code, t.px, t.xpx, t.lots, E.ymd(t.at), E.ymd(t.xat), isNum(c.plPct) ? c.plPct.toFixed(2) : '', isNum(c.pl) ? Math.round(c.pl) : '', '"' + String(t.src || '').replace(/"/g, '') + '"'].join(',')); } U.copy(L.join('\n'), 'CSV tersalin'); });

  /* ================= BANDINGKAN ================= */
  const BC = '#7A3FD1';
  const pick = () => { let a = Array.isArray(U.ui.cmp) ? U.ui.cmp.filter((c) => CODE_OK.test(c)) : null; if (!a || !a.length) a = [S.active].concat(S.watch.filter((c) => c !== S.active)).filter((c) => CODE_OK.test(c || '')); return a.slice(0, 3); };
  const rowsDef = (rs) => {
    const A = (r, k) => (r.scores && isNum(r.scores[k]) ? r.scores[k] : NaN), M = (r, f) => { try { return f(r); } catch (e) { return NaN; } };
    const R = [['Skor Meja (0–100)', (r) => (r.sc ? r.sc.total : NaN), 1, (v) => F.n0(v)], ['Kelengkapan data', (r) => (r.sc ? r.sc.coverage : NaN), 1, (v) => Math.round(v) + '%'], ['Teknikal', (r) => A(r, 'TECH'), 1, F.n0], ['Fundamental', (r) => A(r, 'FUND'), 1, F.n0], ['Kualitas laba', (r) => A(r, 'EQ'), 1, F.n0], ['Kesehatan keuangan', (r) => A(r, 'FH'), 1, F.n0], ['Valuasi (tinggi = murah)', (r) => A(r, 'VAL'), 1, F.n0], ['Risiko (tinggi = tenang)', (r) => A(r, 'RISK'), 1, F.n0], ['Likuiditas', (r) => A(r, 'LIQ'), 1, F.n0],
      ['PER (x)', (r) => M(r, (x) => x.ctx.val.multiples.per), -1, (v) => v.toFixed(1)], ['ROE tahun terakhir', (r) => M(r, (x) => x.ctx.fund.last.roe), 1, (v) => v.toFixed(1) + '%'], ['Volatilitas setahun', (r) => M(r, (x) => x.ctx.quant.vol), -1, (v) => v.toFixed(0) + '%'],
      ['Jarak harga ke zona beli', (r) => (r.best && r.best.valid && isNum(r.price) ? (r.price / r.best.zone[1] - 1) * 100 : NaN), 0, (v) => pc(v)], ['Untung:rugi rencana', (r) => (r.best && r.best.valid ? r.best.rr : NaN), 1, (v) => v.toFixed(1) + ' : 1'], ['Risiko ke stop', (r) => (r.best && r.best.valid ? r.best.riskPct : NaN), -1, (v) => v.toFixed(1) + '%']];
    return R.map(([name, f, dir, fm]) => { const vals = rs.map(f), ok = vals.filter(isNum); let best = NaN; if (dir && ok.length > 1) { best = dir > 0 ? Math.max(...ok) : Math.min(...ok); if (ok.every((x) => x === best)) best = NaN; } return { name, vals, dir, fm, best }; });
  };
  const bandRender = (root) => {
    const sel = pick(), rs = sel.map(EV), defs = rowsDef(rs);
    const chips = S.watch.map((c) => `<button class="btn sm${sel.includes(c) ? ' pri' : ''}" data-act="cmp.tog" data-c="${esc(c)}" aria-pressed="${sel.includes(c)}">${esc(c)}</button>`).join('');
    const tbl = rs.length >= 2 ? `<div class="tw"><table class="tb cmp"><thead><tr><th></th>${rs.map((r) => `<th class="num"><button class="lnk" data-act="rekom.open" data-c="${esc(r.code)}">${esc(r.code)}</button></th>`).join('')}</tr></thead><tbody>
      <tr><td>Status</td>${rs.map((r) => `<td class="num"><span class="vp ${r.v.tone || 'flat'}">${esc(r.v.t)}</span></td>`).join('')}</tr><tr><td>Harga</td>${rs.map((r) => `<td class="num">${px(r.price)} <small class="${tn(r.chg)}">${pc(r.chg)}</small></td>`).join('')}</tr>
      ${defs.map((d) => `<tr><td>${esc(d.name)}</td>${d.vals.map((v) => `<td class="num${isNum(v) && v === d.best ? ' best' : ''}">${isNum(v) ? esc(d.fm(v)) : '–'}${isNum(v) && v === d.best ? ' ★' : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="fine">★ = nilai terbaik di baris itu. Baris kosong (–) berarti datanya belum ada.</p>` : '<p class="mu">Pilih minimal 2 saham di atas (maksimal 3).</p>';
    const cand = rs.filter((r) => r.sc && r.v.k !== 'avoid').sort((a, b) => b.sc.total - a.sc.total), top = cand[0], sec = cand[1];
    let sum = '';
    if (top && rs.length >= 2) { const lead = defs.filter((d) => isNum(d.best) && d.vals[rs.indexOf(top)] === d.best).map((d) => d.name.replace(/ \(.*\)/, '').toLowerCase()).slice(0, 3);
      sum = `<section class="card"><div class="ch"><h3>Ringkasan perbandingan</h3></div><p><b>${esc(top.code)}</b> punya skor Meja tertinggi (${F.n0(top.sc.total)}/100)${sec ? `, unggul ${F.n0(top.sc.total - sec.sc.total)} poin dari ${esc(sec.code)}` : ''}${lead.length ? `; terbaik di: ${esc(lead.join(', '))}` : ''}. Status: <b>${esc(top.v.t)}</b>.</p><p class="mu">${top.v.k === 'buy' && top.v.t === 'LAYAK DICICIL' ? 'Syarat utama terpenuhi.' : 'Perhatikan: ' + esc(top.v.s || 'periksa kartu "Kenapa statusnya" di halaman detailnya.')} Skor tertinggi bukan jaminan hasil terbaik; modal terbatas sebaiknya tidak ditaruh di satu saham.</p></section>`; }
    root.innerHTML = `${hdr('BANDINGKAN SAHAM', BC)}<p class="mu">Pilih 2–3 saham dari daftar pantauan Anda.</p><section class="card"><div class="row wrap">${chips}</div></section><section class="card">${tbl}</section>${sum}<p class="disc">Edukasi, <b>bukan rekomendasi investasi</b>. Skor otomatis bisa salah.</p>`;
  };
  U.MOD('banding', { name: 'BANDINGKAN', color: BC, render: bandRender });
  U.act('cmp.tog', (el) => { const c = el.dataset.c, a = pick().slice(); const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); else { if (a.length >= 3) a.shift(); a.push(c); } U.ui.cmp = a; U.rerender(); });

  /* ================= RINGKASAN HARIAN ================= */
  const RC = '#C2410C';
  U.ringkas = {
    data() {
      const rows = S.watch.map(EV), today = E.ymd(U.wib()), sn = S.snap && typeof S.snap === 'object' ? S.snap : (S.snap = {});
      const cur = {}; for (const r of rows) if (r.v && !['sim', 'none', 'thin'].includes(r.v.k)) cur[r.code] = r.v.t;
      if (sn.day !== today) { S.snap = { day: today, prev: sn.cur || {}, cur }; U.save(); } else if (JSON.stringify(sn.cur) !== JSON.stringify(cur)) { sn.cur = cur; U.save(); }
      const prev = S.snap.prev || {}, changed = rows.filter((r) => cur[r.code] && prev[r.code] && prev[r.code] !== cur[r.code]).map((r) => ({ code: r.code, from: prev[r.code], to: cur[r.code] }));
      const inZone = rows.filter((r) => r.best && r.best.valid && r.best.status === 'in' && r.v.k !== 'avoid');
      const pos = JR().filter((t) => t.st !== 'closed').map((t) => { const price = U.price(t.code), c = U.jrCalc(t, price); let flag = ''; if (isNum(price)) { if (isNum(t.sl) && price <= t.sl) flag = 'stop'; else if (isNum(t.tp) && price >= t.tp) flag = 'target'; else if (isNum(t.sl) && (price / t.sl - 1) * 100 < 2) flag = 'dekat stop'; else if (isNum(t.tp) && (t.tp / price - 1) * 100 < 2) flag = 'dekat target'; } return { t, price, c, flag }; });
      const w = U.wib(), day0 = E.dayStart(w), alog = (S.alog || []).filter((x) => x.t >= day0).slice(0, 5);
      const news = []; for (const c of S.watch) for (const n of (S.news[c] || [])) if ((w - n.t) / 864e5 <= 2) news.push({ code: c, t: n.t, title: n.title, src: n.src }); news.sort((a, b) => b.t - a.t);
      const ih = U.bars('IHSG'), ihChg = ih && ih.length > 1 ? (ih[ih.length - 1].c / ih[ih.length - 2].c - 1) * 100 : NaN;
      return { rows, changed, inZone, pos, alog, news: news.slice(0, 5), ihChg, ihPx: U.price('IHSG'), m: U.market(), events: U.cal ? U.cal.upcoming(7) : [] };
    }
  };
  const ringRender = (root) => {
    const d = U.ringkas.data(), ev = d.events;
    const sec = (title, inner, empty) => `<section class="card"><div class="ch"><h3>${title}</h3></div>${inner || `<p class="mu">${empty}</p>`}</section>`;
    root.innerHTML = `${hdr('RINGKASAN HARI INI', RC)}<p class="mu">${dayTxt(U.wib())} · ${E.hm(U.wib())} WIB · pasar: <b>${esc(d.m.label)}</b>${d.m.detail ? ' — ' + esc(d.m.detail) : ''}</p>
      ${sec('Pasar', isNum(d.ihPx) ? `<div class="pbig"><b class="num">${px(d.ihPx)}</b> <span class="pc ${tn(d.ihChg)}">${pc(d.ihChg, 2)}</span> <span class="mu">IHSG</span></div><button class="btn sm" data-act="nav" data-to="rekap">Rekap sesi</button> <button class="btn sm" data-act="nav" data-to="pasar">Pasar</button>` : '', 'Data IHSG belum masuk.')}
      ${sec('Status berubah sejak kemarin', d.changed.length ? `<ul class="cl">${d.changed.map((x) => `<li><span>↻</span><button class="lnk" data-act="rekom.open" data-c="${esc(x.code)}">${esc(x.code)}</button>: ${esc(x.from)} → <b>${esc(x.to)}</b></li>`).join('')}</ul>` : '', 'Tidak ada perubahan status pada saham pantauan (atau ini hari pertama dicatat).')}
      ${sec('Harga di zona beli sekarang', d.inZone.length ? `<ul class="cl">${d.inZone.map((r) => `<li class="ok"><span>✓</span><button class="lnk" data-act="rekom.open" data-c="${esc(r.code)}">${esc(r.code)}</button> ${px(r.price)} · zona ${px(r.best.zone[0])}–${px(r.best.zone[1])} · ${esc(r.v.t)}</li>`).join('')}</ul>` : '', 'Tidak ada saham pantauan yang sedang di zona beli.')}
      ${sec('Posisi Anda', d.pos.length ? `<ul class="cl">${d.pos.map((p) => `<li class="${p.flag === 'stop' ? 'no' : p.flag ? '' : 'ok'}"><span>${p.flag === 'stop' ? '✗' : p.flag === 'target' ? '✓' : '•'}</span><b>${esc(p.t.code)}</b> ${p.c ? pc(p.c.plPct) : '–'}${p.flag ? ` — <b>${esc(p.flag === 'stop' ? 'sudah menyentuh stop' : p.flag === 'target' ? 'target tercapai' : p.flag)}</b>` : ''}</li>`).join('')}</ul><button class="btn sm" data-act="nav" data-to="jurnal">Buka jurnal</button>` : '', 'Belum ada posisi terbuka di jurnal.')}
      ${sec('Peringatan hari ini', d.alog.length ? `<ul class="cl">${d.alog.map((x) => `<li><span>🔔</span>${esc(x.text)} <small class="mu">${E.hm(x.t)}</small></li>`).join('')}</ul>` : '', 'Belum ada peringatan yang berbunyi hari ini.')}
      ${sec('Agenda 7 hari ke depan', ev.length ? `<ul class="cl">${ev.map((e) => `<li><span>📅</span>${dayTxt(e.t)} · <b>${esc(e.code || 'Pasar')}</b> ${esc(e.label)}${e.est ? ' <small class="mu">(perkiraan)</small>' : ''}</li>`).join('')}</ul><button class="btn sm" data-act="nav" data-to="kalender">Kalender</button>` : '', 'Tidak ada agenda terdekat yang diketahui.')}
      ${sec('Berita saham pantauan (2 hari)', d.news.length ? `<ul class="cl">${d.news.map((n) => `<li><span>▪</span><b>${esc(n.code)}</b> ${esc(n.title)} <small class="mu">${esc(n.src || '')}</small></li>`).join('')}</ul>` : '', 'Belum ada berita baru. Berita otomatis dimuat saat Anda membuka detail saham atau menu Berita.')}
      <p class="disc">Ringkasan otomatis dari data di perangkat Anda — <b>bukan rekomendasi investasi</b>. Data harga tertunda ±10–15 menit.</p>`;
  };
  U.MOD('ringkas', { name: 'RINGKASAN', color: RC, render: ringRender });
  U.ringkasCard = () => {
    let d; try { d = U.ringkas.data(); } catch (e) { return ''; }
    const n = [];
    if (d.changed.length) n.push(`${d.changed.length} status berubah`); if (d.inZone.length) n.push(`${d.inZone.length} saham di zona beli`); const hot = d.pos.filter((p) => p.flag); if (hot.length) n.push(`${hot.length} posisi perlu dicek`); if (d.alog.length) n.push(`${d.alog.length} peringatan`); if (d.events.length) n.push(`${d.events.length} agenda`);
    return `<section class="card"><div class="ch"><h3>Ringkasan hari ini</h3><button class="btn sm pri" data-act="nav" data-to="ringkas">Buka</button></div><p>${n.length ? esc(n.join(' · ')) : 'Belum ada yang perlu diperhatikan.'}</p></section>`;
  };
})(UI);

/* ===== mods11.js ===== */