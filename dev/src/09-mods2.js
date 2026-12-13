/* MEJA TRADING — alur kerja: ENTRY → draft → YA → PAPER → EXIT (+ util paper trading). */
(function (U) {
  const { E, S, $, $$, esc, fmt: F, chip, row } = U, isNum = E.isNum, MOD = U.MOD, uid = U.uid, rp = U.rp, n0 = E.n0, n1 = E.n1, n2 = E.n2;
  const fb = () => S.set.feeBuy, fs = () => S.set.feeSell;
  const slipBuy = (px) => E.stepTick(px, Math.round(S.set.slip || 0)), slipSell = (px) => E.stepTick(px, -Math.round(S.set.slip || 0));
  U.slipBuy = slipBuy; U.slipSell = slipSell;

  /* ---------- util paper trading (simulasi; tidak ada order sungguhan) ---------- */
  U.paperCash = () => (S.paper.cash == null ? S.set.capital : S.paper.cash);
  U.posVal = (p) => { const px = U.price(p.code), sh = p.lots * E.LOT, cost = sh * p.avg * (1 + fb() / 100), val = isNum(px) ? sh * px * (1 - fs() / 100) : NaN; return { px, sh, cost, val, pnl: val - cost, pnlPct: (val - cost) / cost * 100 }; };
  U.paperEquity = () => { let v = 0; for (const p of S.paper.pos) { const x = U.posVal(p); v += isNum(x.val) ? x.val : p.lots * E.LOT * p.avg; } return U.paperCash() + v; };
  U.paperBuy = ({ code, lots, px, stop, targets, style, setup, note }) => {
    lots = Math.floor(lots); if (!(lots > 0) || !(px > 0)) return 'Lot/harga tidak valid.';
    const cost = lots * E.LOT * px * (1 + fb() / 100); if (cost > U.paperCash() + 1) return `Kas paper tidak cukup (butuh ${rp(cost)}, tersedia ${rp(U.paperCash())}).`;
    S.paper.cash = U.paperCash() - cost; const p = S.paper.pos.find((x) => x.code === code);
    if (p) { p.avg = (p.avg * p.lots + px * lots) / (p.lots + lots); p.lots += lots; if (stop) p.stop = stop; if (targets) p.targets = targets; }
    else S.paper.pos.push({ id: uid(), code, lots, avg: px, stop: stop || 0, targets: targets || [], style: style || '', setup: setup || '', note: note || '', openT: U.wib() });
    S.paper.log.unshift({ t: U.wib(), code, side: 'BELI', lots, px, fee: lots * E.LOT * px * fb() / 100, note: note || '' }); S.paper.log.length = Math.min(S.paper.log.length, 300);
    U.save(); return null;
  };
  U.paperSell = (id, lots, px) => {
    const p = S.paper.pos.find((x) => x.id === id); if (!p) return 'Posisi tidak ditemukan.';
    lots = Math.min(Math.floor(lots), p.lots); if (!(lots > 0) || !(px > 0)) return 'Lot/harga tidak valid.';
    const sh = lots * E.LOT, proceeds = sh * px * (1 - fs() / 100), basis = sh * p.avg * (1 + fb() / 100), pnl = proceeds - basis;
    S.paper.cash = U.paperCash() + proceeds; p.lots -= lots;
    S.paper.log.unshift({ t: U.wib(), code: p.code, side: 'JUAL', lots, px, fee: sh * px * fs() / 100, pnl, pnlPct: pnl / basis * 100 }); S.paper.log.length = Math.min(S.paper.log.length, 300);
    if (p.lots <= 0) S.paper.pos.splice(S.paper.pos.indexOf(p), 1);
    U.save(); return null;
  };

  /* ---------- ENTRY ---------- */
  const verdictChip = (v) => chip(v, v === 'SIAP' ? 'ok' : v === 'JANGAN KEJAR' ? 'bad' : v === 'TUNGGU' ? '' : 'warn');
  const checksHtml = (cs) => `<ul class="chk-l">${(cs || []).map((c) => `<li class="${c.ok ? 'ok' : 'no'}"><i>${c.ok ? '✓' : '✕'}</i><span>${esc(c.text)}</span></li>`).join('')}</ul>`;
  U.checksHtml = checksHtml;
  const setupCard = (s, i) => {
    if (!s.valid) return `<section class="card off"><div class="ch"><h3>${esc(s.name)}</h3>${chip('Belum valid')}</div><p class="mu">${esc(s.why || '')}</p></section>`;
    const sz = U.size(s.entry, s.stop), sel = (U.ui.entrySel || 0) === i, net = (px) => sz.shares * (px * (1 - fs() / 100) - s.entry * (1 + fb() / 100));
    return `<section class="card setup${sel ? ' sel' : ''}"><div class="ch"><h3>${esc(s.name)}</h3><span>${verdictChip(s.verdict)}${chip('Grade ' + s.grade, s.grade === 'A' ? 'ok' : s.grade === 'B' ? 'warn' : 'bad')}</span></div>
      <p class="mu">${esc(s.statusText || '')}${s.zoneSrc ? ' · ' + esc(s.zoneSrc) : ''}</p>
      <div class="two"><div>${row('Zona entry', `${F.px(s.zone[0])} – ${F.px(s.zone[1])}`)}${row('Entry ideal', F.px(s.entry))}${row('Stop', `${F.px(s.stop)} <small class="down">(−${n1(s.riskPct)}%)</small>`)}${row('R/R (ke T2)', n1(s.rr) + ' : 1')}</div>
      <div>${s.targets.map((t, k) => row('Target ' + (k + 1), `${F.px(t.px)} <small class="up">(+${n1(t.pct)}% · ${n1(t.r)}R)</small>`)).join('')}</div></div>
      ${s.targets.length ? `<p class="mu">Sumber target: ${s.targets.map((t, k) => `T${k + 1} ${esc(t.src)}`).join(' · ')}</p>` : ''}
      ${checksHtml(s.checks)}${(s.notes || []).map((n) => `<p class="mu">${esc(n)}</p>`).join('')}
      <h4>Ukuran posisi — risiko ${n1(S.set.riskPct)}% dari modal ${rp(S.set.capital)}</h4>
      ${sz.lots ? `<div class="stats"><div><b>${n0(sz.lots)}</b><small>lot</small></div><div><b>${U.fmt.rp(sz.cost)}</b><small>nilai beli</small></div><div><b>${U.fmt.rp(sz.riskRp)}</b><small>risiko (${n2(sz.riskPctReal)}% modal)</small></div><div><b>${n1(sz.posPct)}%</b><small>dari modal</small></div></div>
      <p class="mu">Bersih dari biaya, bila target tercapai: T1 ${rp(net(s.targets[0].px))}${s.targets[1] ? ` · T2 ${rp(net(s.targets[1].px))}` : ''}. Bila kena stop: rugi sekitar ${rp(sz.riskRp)}. Harga impas ${F.px(E.roundTick(E.breakEven(s.entry, fb(), fs()), 'up'))}.${sz.note ? ' ' + esc(sz.note) : ''}</p>` : `<p class="warn">${esc(sz.note || 'Ukuran posisi 0 lot.')}</p>`}
      ${sz.posPct > S.set.maxPosPct ? `<p class="warn">Posisi ${n1(sz.posPct)}% modal melewati batas ${n0(S.set.maxPosPct)}% per saham (ubah di Pengaturan).</p>` : ''}
      <div class="row"><button class="btn pri" data-act="entry.draft" data-i="${i}" ${sz.lots ? '' : 'disabled'}>Buat draft (butuh YA)</button><button class="btn" data-act="entry.sel" data-i="${i}">Tampilkan di grafik</button></div></section>`;
  };
  const entryChart = (host, code, pl, s) => {
    const style = pl.style, intra = style === 'scalp' || style === 'day', weekly = style === 'position' || style === 'long', daily = U.bars(code);
    let bars = daily, k = 'd', slot = 'd'; if (intra) { bars = U.bars(code, 'i'); k = 'i'; slot = 'i'; } else if (weekly) { bars = E.resample(daily, 'W'); k = 'plan-' + style; }
    if (!bars || bars.length < 10) { host.innerHTML = ''; return; }
    const lines = [], zones = [];
    if (s && s.valid) { lines.push({ price: s.entry, color: '#7C6BFF', label: 'ENTRY' }, { price: s.stop, color: '#E5484D', label: 'STOP' }); s.targets.forEach((t, i) => lines.push({ price: t.px, color: '#1FB57A', label: 'T' + (i + 1) })); zones.push({ lo: s.zone[0], hi: s.zone[1], color: '#7C6BFF', alpha: 0.16, label: 'Zona entry' }); }
    U.priceChart(host, code, { bars, k, slot, lines, zones, height: 300, n: intra ? 80 : 70 });
  };
  MOD('entry', {
    render(root) {
      const code = S.active, style = S.pref.entryStyle || 'swing', man = S.man[code] || {}, daily = U.bars(code); let body = '', pl = null;
      if (!daily) body = U.needData(code);
      else {
        pl = E.entryPlan(daily, style, { minRR: S.set.minRR, minLiq: S.set.minLiq, feeBuy: fb(), feeSell: fs(), intraday: U.bars(code, 'i'), fair: man.fair }); pl.code = code; U.ui.entryPlan = pl;
        if (pl.need) body = `<div class="note"><b>Data belum cukup.</b> ${esc(pl.need)}</div>${style === 'scalp' || style === 'day' ? `<div class="row">${U.autoOn && U.autoOn() ? '<button class="btn pri" data-act="live.intra">Ambil intraday otomatis (15m)</button>' : ''}<button class="btn" data-act="tk.load">Muat data intraday</button></div>` : ''}`;
        else {
          const ar = pl.ar;
          body = `<section class="card"><div class="stats"><div><b>${F.px(pl.price)}</b><small>harga terakhir</small></div><div><b>${n0(pl.atr)}</b><small>ATR (${esc(pl.tfName)})</small></div><div><b class="tx">${esc(String(pl.bias || (pl.vwap ? 'VWAP ' + F.px(pl.vwap) : '–')))}</b><small>${pl.bias ? 'kondisi tren' : 'sesi terakhir'}</small></div></div>
            ${pl.or ? `<p class="mu">Opening range ${pl.or.min} mnt: ${F.px(pl.or.l)}–${F.px(pl.or.h)}${pl.or.done ? '' : ' (belum selesai)'} · High/Low hari ini ${F.px(pl.hod)}/${F.px(pl.lod)}${pl.prev && isNum(pl.prev.h) ? ` · Kemarin H ${F.px(pl.prev.h)} L ${F.px(pl.prev.l)}` : ''}${ar ? ` · ARA ${F.px(ar.araPx)} / ARB ${F.px(ar.arbPx)}` : ''}</p>` : ''}
            ${style === 'long' ? `<div class="row"><label class="fld">Nilai wajar Anda (Rp) — untuk margin of safety<input class="in" id="f-fair" inputmode="decimal" data-chg="entry.fair" value="${esc(man.fair || '')}" placeholder="isi dari valuasi di ANALYST"></label></div>${isNum(pl.mos) ? `<p class="mu">Margin of safety ${n1(pl.mos)}%.</p>` : ''}` : ''}</section>
            <div id="entry-ch"></div>
            ${pl.setups.map((s, i) => setupCard(s, i)).join('')}
            ${pl.notes.map((n) => `<p class="mu">${esc(n)}</p>`).join('')}`;
        }
      }
      root.innerHTML = `${U.head('entry')}<div class="pad">${U.tickerBar()}${U.simBanner(code)}<div class="seg" role="tablist" aria-label="Gaya trading">${Object.entries(E.STYLES).map(([k, s]) => `<button class="${k === style ? 'on' : ''}" data-act="entry.style" data-k="${k}">${esc(s.name)}</button>`).join('')}</div>
        <p class="mu">${esc(E.STYLES[style].tf)} · tahan ${esc(E.STYLES[style].hold)}</p>${body}
        <div class="note">Level dihitung dari data yang Anda muat; ini alat bantu, <b>bukan perintah beli</b>. Draft hanya masuk antrean; tidak ada order sungguhan. Setelah <b>YA</b>, posisi dicatat di PAPER (simulasi) dengan biaya &amp; slippage yang ditetapkan di Pengaturan.</div></div>`;
      const host = $('#entry-ch', root); if (host && pl && !pl.need) entryChart(host, code, pl, pl.setups[U.ui.entrySel || 0]);
    }
  });
  U.act('entry.style', (el) => { S.pref.entryStyle = el.dataset.k; U.ui.entrySel = 0; U.save(); U.rerender(); });
  U.act('entry.sel', (el) => { U.ui.entrySel = +el.dataset.i; U.rerender(); });
  U.act('entry.fair', (el) => { const v = U.num(el.value); S.man[S.active] = S.man[S.active] || {}; if (isNum(v) && v > 0) S.man[S.active].fair = v; else delete S.man[S.active].fair; U.save(); U.rerender(); });
  U.act('entry.draft', (el) => {
    const pl = U.ui.entryPlan, s = pl && pl.setups[+el.dataset.i]; if (!s || !s.valid) return;
    const sz = U.size(s.entry, s.stop); if (!sz.lots) { U.toast(sz.note || 'Ukuran posisi 0 lot.', 'warn'); return; }
    S.paper.queue.push({ id: uid(), code: pl.code, style: pl.style, type: s.type, name: s.name, entry: s.entry, stop: s.stop, zone: s.zone, targets: s.targets.map((t) => ({ px: t.px, r: t.r })), lots: sz.lots, created: U.wib() });
    U.save(); U.toast('Draft dibuat. Buka YA untuk konfirmasi — belum ada yang dieksekusi.', 'ok', 5000); U.rerender();
  });

  /* ---------- YA (konfirmasi draft → PAPER) ---------- */
  U.yaOpen = () => {
    const body = document.createElement('div'); let m;
    const draw = () => {
      const q = S.paper.queue;
      body.innerHTML = `<p class="mu">Draft dari ENTRY menunggu konfirmasi Anda. <b>YA</b> hanya mencatat transaksi di PAPER (simulasi); tidak ada order yang dikirim ke broker.</p>` + (q.length ? q.map((d) => {
        const px = U.price(d.code), far = isNum(px) && px > d.zone[1] * 1.01;
        return `<section class="card" data-id="${d.id}"><div class="ch"><h3>${esc(d.code)}</h3><span>${chip(E.STYLES[d.style] ? E.STYLES[d.style].name : d.style)}${chip(d.name)}</span></div>
          <p class="mu">Zona ${F.px(d.zone[0])}–${F.px(d.zone[1])} · Stop ${F.px(d.stop)} · ${d.targets.map((t, i) => `T${i + 1} ${F.px(t.px)}`).join(' · ')}<br>Harga terakhir ${F.px(px)}${far ? ' <b class="warn">— sudah di atas zona; jangan mengejar</b>' : ''}</p>
          <div class="row"><label class="fld s">Lot<input class="in" data-ya="l" inputmode="numeric" value="${d.lots}"></label><label class="fld s">Harga eksekusi<input class="in" data-ya="p" inputmode="decimal" value="${d.entry}"></label><span class="mu" data-ya="info"></span></div>
          <div class="row"><button class="btn pri" data-ya="ok" data-id="${d.id}">YA — catat di PAPER</button><button class="btn dng" data-ya="del" data-id="${d.id}">Hapus draft</button></div></section>`; }).join('') : U.empty('Tidak ada draft. Buat dari ENTRY.'));
      $$('section[data-id]', body).forEach((sec) => { const d = S.paper.queue.find((x) => x.id === sec.dataset.id), l = $('[data-ya=l]', sec), p = $('[data-ya=p]', sec), info = $('[data-ya=info]', sec);
        const upd = () => { const lots = Math.floor(U.num(l.value)), px = U.num(p.value); if (lots > 0 && px > 0) { const ex = slipBuy(px), cost = lots * E.LOT * ex * (1 + fb() / 100); info.innerHTML = `Eksekusi ${F.px(ex)} (slippage ${S.set.slip} tick) · biaya ${rp(cost)} · kas paper ${rp(U.paperCash())} · risiko ke stop ${rp(lots * E.LOT * ((ex - d.stop) + ex * fb() / 100 + d.stop * fs() / 100))}`; } else info.textContent = ''; };
        l.addEventListener('input', upd); p.addEventListener('input', upd); upd(); });
    };
    body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ya]'); if (!b || !b.dataset.id) return; const sec = b.closest('section'), d = S.paper.queue.find((x) => x.id === b.dataset.id); if (!d) return;
      if (b.dataset.ya === 'del') { S.paper.queue.splice(S.paper.queue.indexOf(d), 1); U.save(); draw(); U.rerender(); return; }
      const lots = Math.floor(U.num($('[data-ya=l]', sec).value)), px = U.num($('[data-ya=p]', sec).value), err = U.paperBuy({ code: d.code, lots, px: slipBuy(px), stop: d.stop, targets: d.targets, style: d.style, setup: d.type, note: d.name });
      if (err) { U.toast(err, 'warn', 5000); return; }
      S.paper.queue.splice(S.paper.queue.indexOf(d), 1); U.save(); U.toast(`${d.code}: ${lots} lot dicatat di PAPER`, 'ok'); draw(); U.rerender();
    });
    m = U.modal({ title: 'YA — konfirmasi draft', body, wide: true, actions: [{ label: 'Buka PAPER', onClick: () => { U.go('paper'); } }, { label: 'Tutup' }] }); draw(); return m;
  };
  U.act('ya.open', () => U.yaOpen());

  /* ---------- PAPER ---------- */
  MOD('paper', {
    name: 'PAPER', desc: 'Buku paper trading (simulasi)',
    render(root) {
      const P = S.paper, eq = U.paperEquity(), cap = S.set.capital, pnl = eq - cap, sells = P.log.filter((x) => x.side === 'JUAL'), wins = sells.filter((x) => x.pnl > 0).length;
      root.innerHTML = `<div class="mh" style="--c:#5546D8"><button class="back" data-act="nav" data-to="home" aria-label="Kembali ke Meja">‹</button><span class="mi">${U.ico('paper')}</span><h2>PAPER</h2></div><div class="pad">
        <div class="banner">Buku <b>paper trading</b>: simulasi dengan harga dari data yang Anda muat. Tidak terhubung ke broker mana pun.</div>
        <div class="stats"><div><b>${rp(U.paperCash())}</b><small>kas paper</small></div><div><b>${rp(eq)}</b><small>ekuitas (bersih biaya)</small></div><div><b class="${F.tone(pnl)}">${rp(pnl)}</b><small>P&amp;L vs modal ${F.rp(cap)}</small></div><div><b>${sells.length ? n0(wins / sells.length * 100) + '%' : '–'}</b><small>menang (${sells.length} jual)</small></div></div>
        ${P.queue.length ? `<div class="banner"><b>${P.queue.length} draft</b> menunggu konfirmasi. <button class="btn pri sm" data-act="ya.open">Buka YA</button></div>` : ''}
        <section class="card"><div class="ch"><h3>Posisi terbuka</h3></div>${P.pos.length ? `<div class="tw"><table class="tb"><thead><tr><th>Kode</th><th class="num">Lot</th><th class="num">Avg</th><th class="num">Harga</th><th class="num">P&amp;L</th><th class="num">Stop</th><th></th></tr></thead><tbody>${P.pos.map((p) => { const v = U.posVal(p); return `<tr><td><b>${esc(p.code)}</b>${p.style ? `<br><small class="mu">${esc((E.STYLES[p.style] || {}).name || p.style)}</small>` : ''}</td><td class="num">${n0(p.lots)}</td><td class="num">${F.px(p.avg)}</td><td class="num">${F.px(v.px)}</td><td class="num ${F.tone(v.pnl)}">${F.pct(v.pnlPct, 1)}<br><small>${rp(v.pnl)}</small></td><td class="num">${p.stop ? F.px(p.stop) : '–'}</td><td><button class="btn sm" data-act="paper.exit" data-c="${esc(p.code)}">EXIT</button></td></tr>`; }).join('')}</tbody></table></div>` : U.empty('Belum ada posisi paper. Mulai dari ENTRY → draft → YA.', '<button class="btn pri" data-act="nav" data-to="entry">Buka ENTRY</button>')}</section>
        <section class="card"><div class="ch"><h3>Beli manual (paper)</h3></div><div class="row">${U.inp('pbCode', 'Kode', S.active, { code: 1, nochg: 1, cls: 's' })}${U.inp('pbLots', 'Lot', '1', { nochg: 1, cls: 's' })}${U.inp('pbPx', 'Harga', isNum(U.price(S.active)) ? U.price(S.active) : '', { nochg: 1 })}${U.inp('pbStop', 'Stop (opsional)', '', { nochg: 1 })}<button class="btn pri" data-act="paper.buy">Beli</button></div><p class="mu">Harga eksekusi = harga yang diisi + slippage ${n0(S.set.slip)} tick; biaya beli ${n2(fb())}%.</p></section>
        <section class="card"><div class="ch"><h3>Riwayat</h3>${P.log.length ? '<button class="btn sm dng" data-act="paper.reset">Reset PAPER</button>' : ''}</div>${P.log.length ? `<div class="tw"><table class="tb"><thead><tr><th>Waktu (WIB)</th><th>Aksi</th><th>Kode</th><th class="num">Lot</th><th class="num">Harga</th><th class="num">P&amp;L</th></tr></thead><tbody>${P.log.slice(0, 40).map((x) => `<tr><td>${esc(F.dt(x.t))}</td><td>${chip(x.side, x.side === 'BELI' ? 'info' : '')}</td><td><b>${esc(x.code)}</b></td><td class="num">${n0(x.lots)}</td><td class="num">${F.px(x.px)}</td><td class="num ${F.tone(x.pnl)}">${isNum(x.pnl) ? rp(x.pnl) + `<br><small>${F.pct(x.pnlPct, 1)}</small>` : '–'}</td></tr>`).join('')}</tbody></table></div>` : U.empty('Belum ada transaksi.')}</section></div>`;
    }
  });
  U.act('paper.exit', (el) => { S.active = el.dataset.c; S.pref.exitSrc = 'paper'; U.save(); U.go('exit'); });
  U.act('paper.buy', () => {
    const el = document.getElementById('f-pbCode'), code = String((el && el.value) || U.ui.pbCode || S.active).toUpperCase().trim(), lots = U.fval('pbLots', NaN), px = U.fval('pbPx', NaN), stop = U.fval('pbStop', 0);
    const err = U.paperBuy({ code, lots, px: slipBuy(px), stop, note: 'Manual' }); if (err) { U.toast(err, 'warn', 5000); return; }
    U.toast(`${code}: ${lots} lot dicatat`, 'ok'); U.rerender();
  });
  U.act('paper.reset', async () => { if (await U.confirm('Hapus semua posisi, riwayat, dan draft PAPER? Kas paper kembali ke modal awal.', 'Reset')) { S.paper = Object.assign(S.paper, { cash: null, pos: [], log: [], queue: [] }); U.save(); U.rerender(); } });

  /* ---------- EXIT ---------- */
  const posFor = (code, src) => {
    if (src === 'paper') { const p = S.paper.pos.find((x) => x.code === code); return p ? { entry: p.avg, lots: p.lots, stop: p.stop, openT: p.openT, id: p.id, setup: p.setup } : null; }
    if (src === 'pf') { const p = S.pf.find((x) => x.code === code); return p ? { entry: p.avg, lots: p.lots, stop: p.stop, openT: p.openT, id: p.id } : null; }
    return null;
  };
  const sevChip = { bad: 'bad', warn: 'warn', info: 'info', good: 'ok' };
  MOD('exit', {
    render(root) {
      const code = S.active, src = S.pref.exitSrc || 'pf', man = S.man[code] = S.man[code] || {}, bars = U.bars(code), flags = man.flags || {};
      let pos = posFor(code, src), form = '';
      if (src === 'man') { const x = man.xpos || {}; const e = U.val('xAvg_' + code, x.entry), l = U.val('xLots_' + code, x.lots), st = U.val('xStop_' + code, x.stop); pos = e > 0 && l > 0 ? { entry: e, lots: l, stop: st > 0 ? st : 0 } : null;
        form = `<div class="row">${U.inp('xAvg_' + code, 'Harga rata-rata (Rp)', x.entry)}${U.inp('xLots_' + code, 'Jumlah lot', x.lots, { cls: 's' })}${U.inp('xStop_' + code, 'Stop saat ini (opsional)', x.stop)}</div><div class="row"><button class="btn" data-act="exit.savepos">Simpan posisi manual</button></div>`; }
      else if (!pos) form = U.empty(`Tidak ada posisi ${esc(code)} di ${src === 'paper' ? 'PAPER' : 'portofolio'}.`, src === 'paper' ? '<button class="btn pri" data-act="nav" data-to="entry">Buka ENTRY</button>' : '<button class="btn pri" data-act="nav" data-to="budget">Tambah di BUDGET</button> <button class="btn" data-act="exit.man">Isi manual</button>');
      else form = `<p class="mu">Posisi dari ${src === 'paper' ? 'PAPER' : 'portofolio BUDGET'}: <b>${n0(pos.lots)} lot</b> @ <b>${F.px(pos.entry)}</b>${pos.stop ? ` · stop ${F.px(pos.stop)}` : ' · stop belum diisi'}.</p>`;
      let ev = null, out = '';
      if (!bars) out = U.needData(code);
      else if (pos) {
        ev = E.exitEval(bars, { entry: pos.entry, lots: pos.lots, stop: pos.stop, openT: pos.openT }, { feeBuy: fb(), feeSell: fs(), flags, setup: pos.setup });
        if (ev.error) out = `<div class="note">${esc(ev.error)}</div>`;
        else {
          const av = (() => { const al = U.val('avLots_' + code, NaN), ap = U.val('avPx_' + code, ev.px); return al > 0 ? E.averaging({ entry: pos.entry, lots: pos.lots, px: ap, addLots: al, feeBuy: fb(), feeSell: fs(), stop: ev.stopSuggest }) : null; })();
          out = `<div class="verdict ${ev.tone === 'neutral' ? '' : ev.tone}"><b>${esc(ev.reco)}</b><span>${esc(ev.why)}</span></div>
          <div class="stats"><div><b class="${F.tone(ev.pnlRp)}">${rp(ev.pnlRp)}</b><small>P&amp;L bersih (${F.pct(ev.pnlPct, 1)})</small></div><div><b class="${F.tone(ev.R)}">${n2(ev.R)}R</b><small>R-multiple (risiko ${F.px(ev.risk)}/lembar)</small></div><div><b>${F.px(ev.be)}</b><small>harga impas + biaya</small></div><div><b>${F.px(ev.stopSuggest)}</b><small>stop saran</small></div></div>
          <p class="mu">Dasar risiko (1R): ${esc(ev.riskSrc)}. ${ev.sinceBars} bar sejak masuk; high sejak masuk ${F.px(ev.hh)}.</p>
          <div id="exit-ch"></div>
          <section class="card"><div class="ch"><h3>Sinyal</h3></div>${ev.signals.length ? ev.signals.map((s) => `<p class="li">${chip({ bad: 'Bahaya', warn: 'Waspada', info: 'Info', good: 'Baik' }[s.sev] || s.sev, sevChip[s.sev])} ${esc(s.text)}</p>`).join('') : '<p class="mu">Tidak ada sinyal.</p>'}
            <h4>Penilaian Anda (Bagian 21)</h4><div class="row">${[['fund', 'Fundamental memburuk'], ['thesis', 'Katalis/tesis gagal'], ['dist', 'Distribusi besar broker/asing']].map(([k, l]) => `<label class="chk"><input type="checkbox" data-chg="exit.flag" data-k="${k}" ${flags[k] ? 'checked' : ''}> ${l}</label>`).join('')}</div></section>
          <div class="two"><section class="card"><div class="ch"><h3>Trailing stop</h3></div><div class="tw"><table class="tb"><thead><tr><th>Metode</th><th class="num">Level</th><th>Aktif</th></tr></thead><tbody>${ev.stops.map((s) => `<tr><td>${esc(s.name)}</td><td class="num">${F.px(s.v)}</td><td>${s.on ? chip('ya', 'ok') : chip('belum')}</td></tr>`).join('')}</tbody></table></div><p class="mu">Saran = level aktif tertinggi yang masih ≥ 0,3 ATR di bawah harga. Stop hanya dinaikkan, tidak diturunkan.</p></section>
          <section class="card"><div class="ch"><h3>Tangga ambil untung</h3></div><div class="tw"><table class="tb"><thead><tr><th>Target</th><th class="num">Harga</th><th class="num">Jual</th><th class="num">Gain</th><th></th></tr></thead><tbody>${ev.tps.map((t) => `<tr><td>${t.r}R</td><td class="num">${F.px(t.px)}</td><td class="num">${t.share}%</td><td class="num up">${F.pct(t.gain, 1)}</td><td>${t.hit ? chip('tercapai', 'ok') : ''}</td></tr>`).join('')}</tbody></table></div><p class="mu">Pembagian 30/30/40; sisa mengikuti trailing stop.</p></section></div>
          ${src === 'paper' && pos.id ? `<section class="card"><div class="ch"><h3>Jual (paper)</h3></div><div class="row">${U.inp('sellLots_' + code, 'Lot', pos.lots, { cls: 's', nochg: 1 })}${U.inp('sellPx_' + code, 'Harga', ev.px, { nochg: 1 })}<button class="btn dng" data-act="exit.psell" data-id="${pos.id}">Jual</button></div><p class="mu">Harga eksekusi dikurangi slippage ${n0(S.set.slip)} tick dan biaya jual ${n2(fs())}%.</p></section>` : ''}
          <section class="card"><div class="ch"><h3>Averaging — hitung dulu sebelum menambah</h3></div><div class="row">${U.inp('avLots_' + code, 'Tambah lot', '', { cls: 's', ph: 'mis. 5' })}${U.inp('avPx_' + code, 'Harga tambah', ev.px)}</div>
            ${av ? `<div class="stats"><div><b>${F.px(av.newAvg)}</b><small>avg baru (${n0(av.newLots)} lot)</small></div><div><b>${rp(av.extra)}</b><small>dana tambahan</small></div><div><b>${F.px(av.be)}</b><small>impas baru</small></div><div><b>${av.needRise > 0 ? '+' + n1(av.needRise) + '%' : '0%'}</b><small>kenaikan dari harga tambah</small></div></div>${isNum(av.lossAtStop) ? `<p class="mu">Rugi bila kena stop saran ${F.px(ev.stopSuggest)}: ${rp(av.lossAtStop)} (di avg baru).</p>` : ''}
            <p class="${av.curLossPct < 0 ? 'warn' : 'mu'}">${av.curLossPct < 0 ? 'Ini <b>averaging down</b>: menambah dana ke posisi yang sedang rugi ' + F.pct(av.curLossPct, 1) + '. Lakukan hanya bila tesis masih utuh, stop baru jelas, dan total risiko tetap di bawah batas — jangan hanya untuk menurunkan harga rata-rata. Dana ' + rp(av.extra) + ' juga tidak bisa dipakai untuk peluang lain (biaya peluang).' : 'Posisi sedang untung: ini menambah posisi (pyramiding). Naikkan stop agar risiko total tidak membesar.'}</p>` : '<p class="mu">Isi jumlah lot tambahan untuk melihat dampaknya pada harga rata-rata, impas, dan risiko.</p>'}</section>`;
        }
      } else if (src !== 'man') out = '';
      root.innerHTML = `${U.head('exit')}<div class="pad">${U.tickerBar()}${U.simBanner(code)}<div class="seg" role="tablist" aria-label="Sumber posisi">${[['pf', 'Portofolio'], ['paper', 'PAPER'], ['man', 'Manual']].map(([k, l]) => `<button class="${k === src ? 'on' : ''}" data-act="exit.src" data-k="${k}">${l}</button>`).join('')}</div>${form}${out}
        <div class="note">Rekomendasi dihitung dari sinyal pada data yang dimuat dan penilaian Anda; ini <b>bukan perintah jual</b>. Disiplin pada stop yang ditetapkan sebelum masuk lebih penting daripada prediksi.</div></div>`;
      if (ev && !ev.error) { const host = $('#exit-ch', root); if (host) { const lines = [{ price: pos.entry, color: '#7C6BFF', label: 'AVG' }, { price: ev.be, color: '#8F99AE', label: 'IMPAS' }, { price: ev.stopSuggest, color: '#E5484D', label: 'STOP' }]; ev.tps.forEach((t) => lines.push({ price: t.px, color: '#1FB57A', label: t.r + 'R' })); U.priceChart(host, code, { lines, height: 280, n: 70 }); } }
    }
  });
  U.act('exit.src', (el) => { S.pref.exitSrc = el.dataset.k; U.save(); U.rerender(); });
  U.act('exit.man', () => { S.pref.exitSrc = 'man'; U.save(); U.rerender(); });
  U.act('exit.flag', (el) => { const m = S.man[S.active] = S.man[S.active] || {}; m.flags = m.flags || {}; m.flags[el.dataset.k] = el.checked; U.save(); U.rerender(); });
  U.act('exit.savepos', () => { const c = S.active, m = S.man[c] = S.man[c] || {}, x = m.xpos || {}; m.xpos = { entry: U.val('xAvg_' + c, x.entry), lots: U.val('xLots_' + c, x.lots), stop: U.val('xStop_' + c, x.stop) }; U.save(); U.toast('Posisi manual disimpan', 'ok'); });
  U.act('exit.psell', (el) => {
    const c = S.active, lots = U.fval('sellLots_' + c, NaN), px = U.fval('sellPx_' + c, NaN), err = U.paperSell(el.dataset.id, lots, slipSell(px));
    if (err) U.toast(err, 'warn', 5000); else { U.toast(`${c}: jual ${lots} lot dicatat di PAPER`, 'ok'); U.rerender(); }
  });
})(UI);

/* ===== mods3.js ===== */