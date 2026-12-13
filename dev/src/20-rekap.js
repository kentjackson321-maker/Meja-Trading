/* MEJA TRADING — REKAP SESI: ringkasan Sesi I / Sesi II seperti rekap pasar di aplikasi sekuritas (tanpa data asing/broker). */
(function (U) {
  const R = U.rekap; if (!R) return;
  const { E, S, $, esc } = U, isNum = E.isNum, WIB = 7 * 3600e3, COLOR = '#B4530A', IH = E.instr('IHSG');
  const tn = (x) => (!isNum(x) || x === 0 ? 'flat' : x > 0 ? 'up' : 'down'), P = (x, d = 2) => (isNum(x) ? E.instrPct(x, d) : '–'), I = (x) => (isNum(x) ? E.instrFmt(IH, x) : '–');
  const big = (x) => { if (!isNum(x) || x <= 0) return '–'; const a = [[1e12, 'T'], [1e9, 'M'], [1e6, 'jt']]; for (const [d, u] of a) if (x >= d) return (x / d).toFixed(2).replace('.', ',') + ' ' + u; return Math.round(x).toLocaleString('id-ID'); };
  const rp = (x) => (isNum(x) && x > 0 ? 'Rp ' + big(x) : '–');
  const hm = (t) => E.hm(t), dayTxt = (t) => E.fmtDate(t);
  const hdr = (extra) => `<div class="mh" style="--c:${COLOR}"><button class="back" data-act="nav" data-to="home" aria-label="Kembali">‹</button><h2>REKAP SESI</h2>${extra || ''}</div>`;
  const stat = (s) => (!s || !s.has ? ['Belum mulai', 'flat'] : s.done ? ['Selesai', 'ok'] : ['Berjalan', 'warn']);
  const refTxt = (id) => (id === 's2' ? 'dari penutupan Sesi I' : 'dari penutupan kemarin');

  const sesBox = (s, title) => {
    const [t, tone] = stat(s);
    if (!s || !s.has) return `<div class="ses"><div class="ch"><h3>${esc(title)}</h3><span class="chip ${tone}">${t}</span></div><p class="mu">Belum ada data untuk sesi ini${s && s.label ? ' (' + esc(s.label) + ' WIB)' : ''}.</p></div>`;
    return `<div class="ses"><div class="ch"><h3>${esc(title)} <small class="mu">${esc(s.label || '')} WIB</small></h3><span class="chip ${tone}">${t}</span></div>
      <div class="pbig"><b class="num">${I(s.c)}</b> <span class="pc ${tn(s.pct)}">${P(s.pct)}</span> <span class="mu">${refTxt(s.id)}</span></div>
      <div class="stats"><div><b class="num">${I(s.o)}</b><small>buka</small></div><div><b class="num up">${I(s.h)}</b><small>tertinggi</small></div><div><b class="num down">${I(s.l)}</b><small>terendah</small></div><div><b class="num">${isNum(s.rng) ? P(s.rng, 2).replace('+', '') : '–'}</b><small>rentang</small></div></div></div>`;
  };
  const list = (rows, kind) => rows.length ? rows.map((r) => `<div class="mvr"><b>${esc(r.code)}</b>${kind === 'act' ? `<span class="mu">${rp(r.turn)}</span>` : ''}<span class="num ${tn(r.pct)}">${P(r.pct)}</span></div>`).join('') : '<p class="fine">–</p>';

  const render = (root) => {
    const ih = R.ihsg, ses = U.ui.rkS || (ih && ih.sessions[1] && ih.sessions[1].has ? 's2' : 's1'), tabs = [['s1', 'Sesi I'], ['s2', 'Sesi II'], ['full', 'Seharian']];
    const sub = (rc) => (ses === 'full' ? rc && rc.full : rc && rc.sessions.find((x) => x.id === ses));
    const cur = sub(ih), rk = Object.keys(R.stocks).length ? E.rankRecap(R.stocks, ses, U.sectorOf) : null;
    let body;
    if (!R.ok()) body = U.empty(R.legacyMsg || 'Rekap sesi butuh data otomatis (perantara data v2+). Aktifkan di Pengaturan atau buka dari alamat Vercel Anda.');
    else if (!ih) body = R.busy ? U.empty('Mengambil data IHSG…') : U.empty(R.err ? 'Gagal mengambil data: ' + esc(U.live.i.errText(R.err)) : 'Belum ada data.', '<button class="btn" data-act="rekap.load">Coba lagi</button>');
    else {
      const sBox = ses === 'full' ? (ih.full ? sesBox(Object.assign({ has: true, done: ih.sessions.every((x) => x.done), id: 'full', label: '' }, ih.full), 'IHSG seharian') : '') : sesBox(cur, 'IHSG ' + (ses === 's1' ? 'Sesi I' : 'Sesi II'));
      body = `<section class="card">${sBox}<p class="fine">Volume IHSG: ${cur && isNum(cur.v) && cur.v > 0 ? big(cur.v) + ' lembar' : '–'} (data Yahoo, perkiraan).</p></section>
        <section class="card"><div class="ch"><h3>Saham semesta</h3>${R.busy && R.tot ? `<span class="chip warn">memuat ${R.prog}/${R.tot}</span>` : '<button class="btn sm" data-act="rekap.stocks">Muat ulang</button>'}</div>
        ${rk && rk.n ? `<p class="mu">Dari ${rk.n} saham: naik <b class="up">${rk.up}</b> · turun <b class="down">${rk.dn}</b> · datar ${rk.n - rk.up - rk.dn}. Perubahan ${ses === 's2' ? 'selama Sesi II (dari penutupan Sesi I)' : ses === 's1' ? 'sejak penutupan kemarin sampai akhir Sesi I' : 'seharian dari penutupan kemarin'}.</p>
          <div class="grid2 mv"><div><h4>Penguat</h4>${list(rk.gain)}</div><div><h4>Pelemah</h4>${list(rk.lose)}</div></div>
          <h4 class="ph">Paling ramai (perkiraan nilai transaksi)</h4><div>${list(rk.active, 'act')}</div>
          <h4 class="ph">Sektor</h4><div class="heat">${rk.sectors.map((x) => `<button type="button" class="hm ${tn(x.avg)}" data-act="rekap.sec" data-n="${esc(x.name)}" aria-label="Lihat saham sektor ${esc(x.name)}" style="--a:${Math.min(1, Math.abs(x.avg) / 2).toFixed(2)}"><b>${esc(x.name)}</b><span class="num">${P(x.avg)}</span><small>${x.n} saham · ketuk ›</small></button>`).join('')}</div>`
          : R.busy ? '<p class="mu">Mengambil data saham…</p>' : `<p class="mu">${R.err ? 'Gagal: ' + esc(U.live.i.errText(R.err)) : 'Belum dimuat.'}</p>`}</section>`;
    }
    root.innerHTML = `${hdr(`<button class="btn sm" data-act="rekap.load">Segarkan</button>`)}
      <p class="mu">${ih ? `Rekap ${dayTxt(ih.day)} · diperbarui ${hm(R.at + WIB)} WIB` : ''} · tertunda ±10–15 menit, Yahoo Finance (tidak resmi). Jam WIB. Data asing &amp; broker tidak tersedia gratis — isi manual di BROKER.</p>
      <div class="seg" role="tablist">${tabs.map(([k, l]) => `<button class="${k === ses ? 'on' : ''}" data-act="rekap.tab" data-k="${k}">${l}</button>`).join('')}</div>${body}
      <section class="card"><div class="row wrap"><button class="btn sm" data-act="rekap.prompt"${ih ? '' : ' disabled'}>Salin rekap untuk Claude</button></div></section>
      <p class="disc">Alat bantu riset &amp; edukasi — <b>bukan rekomendasi investasi</b>. Rekap dihitung dari bar 5/15 menit; bisa berbeda tipis dari angka resmi BEI.</p>`;
    if (R.ok() && !R.busy) { if (!ih || Date.now() - R.at > 300e3) R.loadIhsg(true); else if (!R.stAt || Date.now() - R.stAt > 600e3) R.loadStocks(); }
  };
  U.MOD('rekap', { name: 'REKAP SESI', color: COLOR, render });
  U.rekapCard = () => {
    if (!U.live || !U.live.supported) return '';
    const ih = R.ihsg, row = (s) => (s && s.has ? `<tr data-act="nav" data-to="rekap"><td><b>${esc(s.name)}</b> <small class="mu">${esc(s.label)}</small></td><td class="num">${I(s.c)}</td><td class="num ${tn(s.pct)}">${P(s.pct)}</td></tr>` : `<tr data-act="nav" data-to="rekap"><td><b>${esc(s ? s.name : '')}</b></td><td colspan="2" class="mu">belum mulai</td></tr>`);
    return `<section class="card"><div class="ch"><h3>Rekap sesi IHSG</h3><button class="btn sm" data-act="nav" data-to="rekap">Buka rekap</button></div>${ih ? `<div class="tw"><table class="tb tap"><tbody>${ih.sessions.map(row).join('')}</tbody></table></div><p class="fine">${dayTxt(ih.day)} · ${hm(R.at + WIB)} WIB · Yahoo, tertunda.</p>` : '<p class="mu">Ketuk "Buka rekap" untuk memuat Sesi I &amp; Sesi II.</p>'}</section>`;
  };
  const secRows = (name) => { const ses = U.ui.rkS || 's2', rk = E.rankRecap(R.stocks, ses, U.sectorOf), x = rk.sectors.find((q) => q.name === name); return { ses, x }; };
  const pxf = (v) => (isNum(v) ? E.instrFmt({ dec: 0 }, v) : '–');
  U.act('rekap.sec', (el) => {
    const { ses, x } = secRows(el.dataset.n); if (!x) return; const nm = ses === 's1' ? 'Sesi I' : ses === 's2' ? 'Sesi II' : 'Seharian';
    const body = `<p class="mu">${esc(x.name)} · ${nm} · rata-rata <b class="${tn(x.avg)}">${P(x.avg)}</b> dari ${x.n} saham. Ketuk saham untuk analisis lengkap.</p><div class="tw"><table class="tb"><thead><tr><th>Saham</th><th class="num">Tutup</th><th class="num">%</th><th class="num">Buka</th><th class="num">Tinggi</th><th class="num">Rendah</th><th class="num">Nilai*</th></tr></thead><tbody>${x.rows.map((r) => `<tr data-act="rekap.stk" data-c="${esc(r.code)}" style="cursor:pointer"><td><b>${esc(r.code)}</b></td><td class="num">${pxf(r.c)}</td><td class="num ${tn(r.pct)}">${P(r.pct)}</td><td class="num">${pxf(r.o)}</td><td class="num">${pxf(r.h)}</td><td class="num">${pxf(r.l)}</td><td class="num">${rp(r.turn)}</td></tr>`).join('')}</tbody></table></div><p class="fine">*Perkiraan harga × volume. Data Yahoo, tertunda ±10–15 menit.</p>`;
    U.modal({ title: 'Sektor ' + x.name, body, wide: true, actions: [] });
  });
  U.act('rekap.stk', (el) => { const m = document.querySelector('.modal'); if (m) m.remove(); S.active = el.dataset.c; U.save(); U.go('rekom/' + el.dataset.c); window.scrollTo(0, 0); });
  U.act('rekap.tab', (el) => { U.ui.rkS = el.dataset.k; U.rerender(); });
  U.act('rekap.load', async () => { await R.loadIhsg(true); R.stAt = 0; R.loadStocks(true); });
  U.act('rekap.stocks', () => R.loadStocks(true));
  U.act('rekap.prompt', () => {
    const ih = R.ihsg; if (!ih) return; const ses = U.ui.rkS || 's1', cur = ses === 'full' ? ih.full : ih.sessions.find((x) => x.id === ses), rk = Object.keys(R.stocks).length ? E.rankRecap(R.stocks, ses, U.sectorOf) : null, nm = ses === 's1' ? 'Sesi I' : ses === 's2' ? 'Sesi II' : 'seharian';
    const L = [`Tolong bantu baca rekap pasar saham Indonesia (BEI) ${nm}, ${dayTxt(ih.day)} (jam WIB). Jawab Bahasa Indonesia sederhana.`, `IHSG ${nm}: buka ${I(cur && cur.o)}, tertinggi ${I(cur && cur.h)}, terendah ${I(cur && cur.l)}, tutup ${I(cur && cur.c)} (${P(cur && cur.pct)}).`];
    if (rk && rk.n) L.push(`Dari ${rk.n} saham semesta: naik ${rk.up}, turun ${rk.dn}.`, 'Penguat: ' + rk.gain.map((r) => `${r.code} ${P(r.pct)}`).join(', '), 'Pelemah: ' + rk.lose.map((r) => `${r.code} ${P(r.pct)}`).join(', '), 'Paling ramai: ' + rk.active.map((r) => r.code).join(', '), 'Sektor: ' + rk.sectors.map((x) => `${x.name} ${P(x.avg)}`).join(', '));
    L.push('Data: Yahoo Finance (tertunda ±10–15 menit, tidak resmi); tanpa data asing/broker. Tugas: (1) rangkum arah pasar, (2) apa yang mendorong penguat/pelemah, (3) hal yang perlu diwaspadai di sesi berikutnya. Jangan memberi kepastian; sebutkan batas data.');
    U.copy(L.join('\n'), 'Rekap tersalin — tempel di Claude');
  });
})(UI);

/* ===== mods10.js ===== */