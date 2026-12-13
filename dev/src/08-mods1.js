/* MEJA TRADING — layar: Meja (beranda), SCANNER, NEWS + util bersama. */
(function (U) {
  const { E, S, $, $$, esc, fmt: F, chip, row } = U, isNum = E.isNum, mean = E.mean;
  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  U.ICO = {
    scanner: P('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>'),
    news: P('<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 8.5h5v4H7z"/><path d="M14.5 8.5H17M14.5 12H17M7 16h10"/>'),
    entry: P('<path d="M13 2.5L4.5 13.5H11l-1 8 8.5-11H12z"/>'),
    exit: P('<path d="M3 12h18"/><path d="M7 8l-4 4 4 4"/><path d="M17 8l4 4-4 4"/>'),
    replay: P('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>'),
    risk: P('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'),
    budget: P('<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 11h18"/><rect x="14" y="13.4" width="4" height="2.4" rx="1"/>'),
    broker: P('<path d="M4 12h16"/><path d="M14 6l6 6-6 6"/>'),
    alerts: P('<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>'),
    analyst: P('<path d="M4 4v16h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>'),
    pelosi: P('<path d="M3 9l9-5 9 5"/><path d="M5.5 9v9M9.5 9v9M14.5 9v9M18.5 9v9M3 20.5h18"/>'),
    ya: P('<path d="M5 12.5l4.5 4.5L19 7"/>'),
    paper: P('<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>'),
    pasar: P('<path d="M3 20h18"/><path d="M5 16l4-5 3 3 6-8"/><path d="M15 6h3.5v3.5"/>'),
    data: P('<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>')
  };
  U.META = [
    ['scanner', 'SCANNER', '#2F6FEB', 'Pindai saham dengan sinyal'], ['news', 'NEWS', '#DC2650', 'Berita & aksi korporasi'], ['entry', 'ENTRY', '#D9770A', 'Rencana masuk 5 gaya'], ['exit', 'EXIT', '#0E8C93', 'Kapan tahan / keluar'],
    ['replay', 'TIME MACHINE', '#7C45E8', 'Replay & backtest'], ['risk', 'RISK', '#17803D', 'Ukuran posisi & risiko'], ['budget', 'BUDGET', '#D6245E', 'Modal, biaya, portofolio'], ['broker', 'BROKER', '#334155', 'Broker summary & asing'],
    ['alerts', 'ALERTS', '#E4561A', 'Jam, harga, indikator'], ['analyst', 'ANALYST', '#0F7F6B', 'Riset 28 bagian + skor'], ['pelosi', 'PELOSI', '#4A4FE0', 'Insider BEI & Kongres AS']
  ].map(([id, name, color, desc]) => ({ id, name, color, desc }));
  const meta = (id) => U.META.find((m) => m.id === id) || {};
  U.ico = (k) => U.ICO[k] || '';
  U.head = (id, extra = '') => { const m = meta(id); return `<div class="mh" style="--c:${m.color}"><button class="back" data-act="nav" data-to="home" aria-label="Kembali ke Meja">‹</button><span class="mi">${U.ico(id)}</span><h2>${esc(m.name || id)}</h2>${extra}</div>`; };
  const MOD = (id, o) => { U.mods[id] = Object.assign({ id }, meta(id), o); }; U.MOD = MOD;
  U.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  U.rp = (x) => (isNum(x) ? (x < 0 ? '−' : '') + 'Rp' + E.n0(Math.round(Math.abs(x))) : '–');
  U.act('redraw', () => U.rerender());
  // input angka terikat ke U.ui (tidak re-render saat mengetik; 'change' → gambar ulang)
  U.inp = (key, label, def, o = {}) => `<label class="fld${o.cls ? ' ' + o.cls : ''}">${esc(label)}<input class="in${o.code ? ' code' : ''}" id="f-${key}" inputmode="${o.text ? 'text' : 'decimal'}" data-bind="${key}" ${o.nochg ? '' : 'data-chg="redraw"'} value="${esc(U.ui[key] != null ? U.ui[key] : (def == null ? '' : def))}" ${o.ph ? `placeholder="${esc(o.ph)}"` : ''}></label>`;
  U.fval = (key, def) => { const el = document.getElementById('f-' + key); if (el) { const v = U.num(el.value); return isNum(v) ? v : def; } return U.val(key, def); }; // baca nilai tampil (termasuk default) saat tombol ditekan
  U.val = (key, def) => { const v = U.ui[key] != null && U.ui[key] !== '' ? U.num(U.ui[key]) : NaN; return isNum(v) ? v : def; };

  /* ---------- util bersama ---------- */
  U.universe = () => [...new Set([...S.watch, ...Object.keys(U.SER).filter((c) => U.SER[c].d && U.SER[c].d.src !== 'demo' && c !== 'IHSG'), ...E.UNIVERSE.map((x) => x[0])])];
  U.adv = (code) => { const b = U.bars(code); if (!b || b.length < 5) return NaN; return mean(b.slice(-20).map((x) => x.c * x.v)); };
  U.size = (entry, stop, o = {}) => E.sizePosition({ capital: S.set.capital, riskPct: o.riskPct != null ? o.riskPct : S.set.riskPct, entry, stop, feeBuy: S.set.feeBuy, feeSell: S.set.feeSell, cash: o.cash != null ? o.cash : S.set.cash });
  const AUTO = () => !!(U.autoOn && U.autoOn());
  U.simBanner = (code) => (U.srcOf(code) === 'demo' ? `<div class="banner sim"><b>SIMULASI</b> — ${esc(code)} memakai data acak untuk mencoba fitur, <b>bukan harga pasar</b>. ${AUTO() ? '<button class="btn sm" data-act="live.now">Ambil data otomatis</button> ' : ''}<button class="btn sm" data-act="tk.load">Muat CSV harga asli</button></div>` : '');
  U.needData = (code) => U.empty(`Belum ada data harga untuk <b>${esc(code)}</b>.`, `${AUTO() ? '<button class="btn pri" data-act="live.now">Ambil data otomatis</button> ' : ''}<button class="btn${AUTO() ? '' : ' pri'}" data-act="tk.load">Muat data</button>`);
  U.paperPositions = () => S.paper.pos;
  U.todayKey = () => E.ymd(U.wib());

  /* ---------- BERANDA "MEJA" ---------- */
  const scanRow = (c) => { const b = U.bars(c); if (!b || b.length < 60) return null; const A = U.analysis(c); if (!A || A.insufficient) return null; return { c, b, A, L: A.last, adv: U.adv(c), src: U.srcLabel(c) }; };
  U.scanRow = scanRow;
  const status = {
    scanner: () => { const rs = U.universe().map(scanRow).filter(Boolean).sort((a, b) => b.A.score - a.A.score); return rs.length ? `Teratas ${rs[0].c} · skor ${rs[0].A.score}` : 'Belum ada data'; },
    news: () => { const n = (S.news[S.active] || []).filter((x) => (U.wib() - x.t) / E.DAY <= 7).length; return n ? `${n} berita 7 hari · ${S.active}` : (AUTO() ? 'Berita otomatis' : 'Tempel berita'); },
    entry: () => { const b = U.bars(S.active); if (!b) return 'Butuh data'; const p = E.entryPlan(b, 'swing', { minRR: S.set.minRR, minLiq: S.set.minLiq }); return p.need ? 'Data kurang' : p.best ? `Swing: ${p.best.name.split(' ')[0]} · ${p.best.verdict.toLowerCase()}` : 'Swing: tak ada setup'; },
    exit: () => { const n = S.pf.length + S.paper.pos.length; return n ? `${n} posisi dipantau` : 'Belum ada posisi'; },
    replay: () => 'Replay & backtest',
    risk: () => { const d = U.discipline ? U.discipline() : null; return d ? d.label : 'Kalkulator risiko'; },
    budget: () => `Kas ${F.rp(S.set.cash)}`,
    broker: () => { const k = S.brk[S.active]; return k && Object.keys(k).length ? `Data ${Object.keys(k).join('/')} · ${S.active}` : 'Tempel broker summary'; },
    alerts: () => { const n = S.alerts.filter((a) => a.on).length; return n ? `${n} alert aktif` : 'Atur alert'; },
    analyst: () => { const A = U.analysis(S.active); return A ? `${S.active} · teknikal ${A.score}` : 'Butuh data'; },
    pelosi: () => { const n = S.ins.length + S.us.length; return n ? `${n} catatan` : 'Insider & Kongres'; }
  };
  const NAV = [['scanner', 'SCAN'], ['news', 'NEWS'], ['entry', 'ENTRY'], ['exit', 'EXIT'], ['replay', 'REPLAY'], ['pasar', 'PASAR'], ['ya', 'YA'], ['paper', 'PAPER']];
  MOD('home', {
    name: 'MEJA',
    render(root) {
      if (U.rekomHome) return U.rekomHome(root);
      const w = U.wib(), m = U.market(), q = S.paper.queue.length, code = S.active;
      const tiles = U.META.map((t) => { let st = ''; try { st = status[t.id](); } catch (e) { st = ''; } return `<button class="tile" style="--c:${t.color}" data-act="nav" data-to="${t.id}"><span class="ti">${U.ico(t.id)}</span><b>${esc(t.name)}</b><small>${esc(st)}</small></button>`; }).join('') + '<div class="tile stk" role="img" aria-label="11 skill"><b>11</b></div>';
      const wl = S.watch.slice(0, 12).map((c) => { const b = U.bars(c); if (!b || b.length < 2) return ''; const L = b[b.length - 1], ch = (L.c / b[b.length - 2].c - 1) * 100, A = E.analyze(b, { k: 'd' }); return `<tr data-act="home.pick" data-c="${c}"><td><b>${c}</b> ${U.srcLabel(c) === 'SIMULASI' ? '<span class="chip sim">SIM</span>' : ''}</td><td class="num">${F.px(L.c)}</td><td class="num ${F.tone(ch)}">${F.pct(ch, 2)}</td><td>${U.spark(b.slice(-40).map((x) => x.c))}</td><td class="num">${A.insufficient ? '–' : A.score}</td></tr>`; }).join('');
      const nSim = S.watch.filter((c) => U.srcOf(c) === 'demo').length, nAuto = S.watch.filter((c) => U.srcOf(c) === 'live').length, nCsv = S.watch.filter((c) => { const s = U.srcOf(c); return s && s !== 'demo' && s !== 'live'; }).length, nReal = nAuto + nCsv;
      root.innerHTML = `<div class="stage">
        <div class="stage-top"><span class="slash">// meja trading</span><span class="stage-st"><b class="mk ${m.tone}">${esc(m.label)}</b>${m.next ? ` · ${esc(m.next.label)} ${U.countdown(m.next.at - w)}` : ''}</span></div>
        <nav class="navbar" aria-label="Alur kerja">${NAV.map(([k, l]) => `<button class="nb nb-${k}${k === 'ya' && q ? ' hot' : ''}" data-act="${k === 'ya' ? 'ya.open' : 'nav'}" data-to="${k === 'ya' ? '' : k}">${U.ico(k)}<span>${l}</span>${k === 'ya' && q ? `<em>${q}</em>` : ''}</button>`).join('')}</nav>
        <div class="tiles">${tiles}</div></div>
      <div class="databar ${nReal ? '' : 'sim'}"><div><b>Data harga</b><span>${[nAuto ? `${nAuto} saham OTOMATIS (Yahoo Finance)` : '', nCsv ? `${nCsv} dari CSV/manual` : '', nSim ? `${nSim} simulasi (berlabel SIM)` : ''].filter(Boolean).join(' · ') || 'Belum ada data asli'}. ${nAuto ? 'Harga otomatis tertunda ±10–15 menit &amp; tidak resmi.' : 'Harga tidak real-time: dimuat dari CSV atau diketik.'}</span></div><button class="btn pri sm" data-act="tk.load">Muat data</button></div>
      <section class="card"><div class="ch"><h3>Watchlist</h3><span class="mu">Ketuk baris untuk membuka ANALYST</span></div>${wl ? `<div class="tw"><table class="tb tap"><thead><tr><th>Kode</th><th class="num">Harga</th><th class="num">%</th><th>40 bar</th><th class="num">Skor</th></tr></thead><tbody>${wl}</tbody></table></div>` : U.empty('Watchlist kosong.')}</section>
      ${U.instr ? U.instr.homeCard() : ''}${U.live ? U.live.homeCard() + U.live.marketCard() : ''}
      <p class="disc">Alat bantu riset &amp; edukasi — <b>bukan rekomendasi investasi</b>. Jam &amp; status bursa mengikuti WIB real-time; ${U.live && U.live.supported ? 'harga <b>tidak</b> real-time (data otomatis dari Yahoo Finance tertunda ±10–15 menit &amp; tidak resmi; atau CSV/harga manual yang Anda muat; atau data SIMULASI berlabel).' : 'harga <b>tidak</b> real-time (berasal dari CSV/harga manual yang Anda muat atau data SIMULASI berlabel).'} Alert hanya aktif saat halaman ini terbuka.${U.live && U.live.supported ? ' <a href="tentang.html">Tentang &amp; privasi</a>' : ''}</p>`;
    }
  });
  U.act('home.pick', (el) => { S.active = el.dataset.c; U.save(); U.go('analyst'); });

  /* ---------- SCANNER ---------- */
  const PRE = {
    all: { name: 'Semua', desc: 'Semua saham, urut skor teknikal', f: () => true },
    momentum: { name: 'Momentum kuat', desc: 'Skor ≥ 70, ADX ≥ 20, +DI > −DI', f: (r) => r.A.score >= 70 && r.L.adx >= 20 && r.L.pdi > r.L.mdi },
    breakout: { name: 'Breakout volume', desc: 'Close di atas high 20 bar dengan volume ≥ 1,5×', f: (r) => r.L.c > r.L.hh20 && r.L.volRatio >= 1.5 },
    pullback: { name: 'Pullback uptrend', desc: 'MA20 > MA50, harga di dekat MA20', f: (r) => r.L.ma20 > r.L.ma50 && r.L.c > r.L.ma50 && r.L.c <= r.L.ma20 + 0.5 * r.L.atr && r.L.c >= r.L.ma20 - r.L.atr },
    oversold: { name: 'Oversold rebound', desc: 'RSI < 35 dan mulai naik', f: (r) => r.L.rsi < 35 && r.A.rsi[r.A.n - 1] > r.A.rsi[r.A.n - 2] },
    squeeze: { name: 'Squeeze Bollinger', desc: 'Lebar band di persentil ≤ 15', f: (r) => r.L.bwPct <= 0.15 },
    volspike: { name: 'Anomali volume', desc: 'Volume z-score ≥ 2,5', f: (r) => r.L.volZ >= 2.5 },
    near52: { name: 'Dekat 52M-high', desc: 'Dalam 3% dari high 52 minggu', f: (r) => r.L.fromHi >= -3 },
    breakdown: { name: 'Rawan breakdown', desc: 'Di bawah MA50, struktur turun, di bawah low 20 bar', f: (r) => r.L.c < r.L.ma50 && r.A.struct.trend === 'down' && r.L.c < r.L.ll20 }
  };
  const sigTags = (r) => { const t = [], L = r.L; if (L.c > L.hh20 && L.volRatio >= 1.5) t.push('Breakout'); if (PRE.pullback.f(r)) t.push('Pullback'); if (L.rsi < 30) t.push('RSI<30'); else if (L.rsi > 70) t.push('RSI>70'); if (L.volRatio >= 2) t.push(`Vol ${F.n1(L.volRatio)}×`); if (L.bwPct <= 0.15) t.push('Squeeze'); if (L.fromHi >= -3) t.push('Dekat high'); if (r.A.cross.some((x) => /Golden/.test(x.name))) t.push('Golden'); if (r.A.struct.choch) t.push('CHoCH'); return t.slice(0, 4); };
  const scan = () => {
    const pre = PRE[S.pref.scanPre || 'momentum'] || PRE.all, minS = U.num(U.ui.scanMin), minL = U.ui.scanLiq == null || U.ui.scanLiq === '' ? S.set.minLiq : U.num(U.ui.scanLiq);
    const rows = U.universe().map(scanRow).filter(Boolean).filter((r) => (!isNum(minS) || r.A.score >= minS) && (!isNum(minL) || r.adv >= minL) && pre.f(r)).sort((a, b) => b.A.score - a.A.score);
    U.ui.scanAt = U.wib(); return rows;
  };
  MOD('scanner', {
    render(root) {
      const sel = S.pref.scanPre || 'momentum', rows = scan(), total = U.universe().length;
      root.innerHTML = `${U.head('scanner')}<div class="pad">
        <div class="presets" role="tablist">${Object.entries(PRE).map(([k, p]) => `<button class="pc${k === sel ? ' on' : ''}" data-act="scan.pre" data-k="${k}" title="${esc(p.desc)}">${esc(p.name)}</button>`).join('')}</div>
        <p class="mu">${esc(PRE[sel].desc)}.</p>
        <div class="row"><label class="fld">Skor min<input class="in sm" inputmode="numeric" data-bind="scanMin" value="${esc(U.ui.scanMin || '')}" placeholder="0"></label><label class="fld">Likuiditas min (Rp/hari)<input class="in" inputmode="decimal" data-bind="scanLiq" value="${esc(U.ui.scanLiq == null ? F.n0(S.set.minLiq) : U.ui.scanLiq)}"></label><button class="btn pri" data-act="scan.run">Pindai ulang</button></div>
        <p class="mu">Dipindai ${esc(E.hms(U.ui.scanAt))} WIB · ${rows.length} dari ${total} saham memenuhi syarat · data harian terakhir tiap saham.</p>
        ${rows.length ? `<div class="tw"><table class="tb tap"><thead><tr><th>Kode</th><th class="num">Harga</th><th class="num">%</th><th class="num">Vol×</th><th class="num">RSI</th><th>Tren</th><th class="num">Skor</th><th>Sinyal</th><th>Data</th></tr></thead><tbody>${rows.map((r) => `<tr data-act="scan.open" data-c="${r.c}"><td><b>${r.c}</b><small class="mu"> ${esc(E.sectorOf(r.c))}</small></td><td class="num">${F.px(r.L.c)}</td><td class="num ${F.tone(r.L.chg)}">${F.pct(r.L.chg * 100, 2)}</td><td class="num">${F.n1(r.L.volRatio)}</td><td class="num">${F.n0(r.L.rsi)}</td><td><span class="t ${r.A.trendTone}">${esc(r.A.trend)}</span></td><td class="num"><b>${r.A.score}</b></td><td>${sigTags(r).map((t) => chip(t)).join('')}</td><td>${r.src === 'SIMULASI' ? chip('SIM', 'sim') : chip(r.src, 'ok')}</td></tr>`).join('')}</tbody></table></div>` : U.empty('Tidak ada saham yang memenuhi syarat saat ini. Itu hasil yang sah — jangan memaksakan.')}
        <div class="note">Skor teknikal 0–100 dari 5 kelompok (tren 30, momentum 25, struktur 20, volume 15, posisi 10) — bukan prediksi. Sinyal scanner hanya menyaring kandidat untuk diteliti; konfirmasi di ENTRY dan ANALYST. ${rows.some((r) => r.src === 'SIMULASI') ? '<b>Baris berlabel SIM memakai data simulasi.</b>' : ''}</div></div>`;
    }
  });
  U.act('scan.pre', (el) => { S.pref.scanPre = el.dataset.k; U.save(); U.rerender(); });
  U.act('scan.run', () => U.rerender());
  U.act('scan.open', (el) => { S.active = el.dataset.c; U.save(); U.go('analyst'); });

  /* ---------- NEWS ---------- */
  const IMP = [['rev', 'Pendapatan'], ['earn', 'Laba'], ['cash', 'Arus kas'], ['val', 'Valuasi'], ['price', 'Harga']];
  const arrow = (a) => `<i class="ar2 ${a === '▲' ? 'up' : a === '▼' ? 'down' : ''}">${a}</i>`;
  MOD('news', {
    render(root) {
      const code = S.active, days = +(S.pref.newsDays || 30), all = S.news[code] || [], r = E.analyzeNews(all, U.wib(), days), pos = isNum(r.idx) ? (r.idx + 1) / 2 * 100 : 50;
      const gcount = {}; r.items.forEach((x) => { x.grp = E.groupsOfTags(x.tags.map((t) => t.id)); x.grp.forEach((g) => { gcount[g] = (gcount[g] || 0) + 1; }); });
      const gsel = U.ui.newsGrp || '', shown = gsel ? r.items.filter((x) => x.grp.includes(gsel)) : r.items, VIA = { bing: 'Bing', gdelt: 'GDELT', yahoo: 'Yahoo', google: 'Google', tautan: 'tautan' };
      root.innerHTML = `${U.head('news')}<div class="pad">${U.tickerBar()}${U.live ? U.live.newsCard(code) : ''}
        <section class="card"><div class="ch"><h3>Tambah berita</h3></div><p class="mu">Satu berita per baris: <code>tanggal | sumber | judul | url</code> (url opsional). Contoh: <code>2026-11-12 | Keterbukaan Informasi IDX | Pembagian dividen tunai Rp250/saham</code>. Sumber "IDX/OJK/Laporan keuangan/Siaran pers" dihitung <b>primer</b>.</p>
        <textarea class="ta" rows="4" data-bind="newsTxt" placeholder="2026-11-12 | Kontan | Emiten rencanakan right issue&#10;2026-11-10 | IDX | Laporan keuangan kuartal III: laba naik 12%" spellcheck="false">${esc(U.ui.newsTxt || '')}</textarea>
        <div class="row"><button class="btn pri" data-act="news.add">Tambah ke ${esc(code)}</button><a class="btn" target="_blank" rel="noopener" href="https://www.idx.co.id/id/perusahaan-tercatat/keterbukaan-informasi/">Keterbukaan Informasi IDX ↗</a><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(code + ' saham berita terbaru')}&tbm=nws">Cari berita ↗</a></div></section>
        ${U.live && U.live.linkCard ? U.live.linkCard(code) : ''}
        <section class="card"><div class="ch"><h3>Sentimen ${esc(code)}</h3><select class="in sm" data-chg="news.days">${[7, 30, 90, 365].map((d) => `<option value="${d}" ${d === days ? 'selected' : ''}>${d} hari</option>`).join('')}</select></div>
        ${r.n ? `<div class="gauge"><span style="left:${pos.toFixed(0)}%"></span></div><div class="gl"><small>Negatif</small><b class="${r.idx >= 0.25 ? 'up' : r.idx <= -0.25 ? 'down' : ''}">${esc(r.label)} (${F.n2(r.idx)})</b><small>Positif</small></div>
        <div class="stats"><div><b>${r.n}</b><small>berita</small></div><div><b>${r.confirmed.length}</b><small>katalis terkonfirmasi</small></div><div><b>${r.speculative.length}</b><small>spekulatif</small></div><div><b class="${r.dilution.length ? 'down' : ''}">${r.dilution.length}</b><small>berpotensi dilusi</small></div></div>
        <p class="mu">Indeks = rata-rata sentimen berbobot waktu (paruh ±14 hari) dan keandalan sumber. Sentimen leksikon sederhana: <b>perkiraan kasar</b>, baca isi beritanya.</p>` : U.empty('Belum ada berita dalam jendela waktu ini. Tempel berita di atas.')}</section>
        ${r.n ? `<section class="card"><div class="ch"><h3>Katalis (Bagian 18)</h3></div><div class="two"><div><h4>Terkonfirmasi</h4>${r.confirmed.length ? r.confirmed.map((x) => `<p class="li">${esc(E.fmtDate(x.t))} — ${esc(x.title)}</p>`).join('') : '<p class="mu">Belum ada (butuh sumber primer & bukan rencana).</p>'}</div><div><h4>Masih spekulatif</h4>${r.speculative.length ? r.speculative.map((x) => `<p class="li">${esc(E.fmtDate(x.t))} — ${esc(x.title)}</p>`).join('') : '<p class="mu">Tidak ada.</p>'}</div></div></section>
        <section class="card"><div class="ch"><h3>Daftar berita</h3><button class="btn sm" data-act="news.ai">Analisis dampak dengan Claude</button></div>${U.live && U.live.chipRow ? U.live.chipRow(gcount, gsel, 'news.grp', r.items.length) : ''}${shown.length ? '' : '<p class="mu">Tidak ada berita pada kategori ini.</p>'}${shown.map((x, i) => `<article class="news"><div class="nh"><small>${esc(E.fmtDate(x.t))}</small>${x.src ? chip(x.src, x.srcType === 'primer' ? 'ok' : '') : ''}${x.auto ? chip('otomatis' + (x.via && VIA[x.via] ? ' · ' + VIA[x.via] : x.via && x.via.startsWith('feed:') ? ' · RSS' : ''), 'info') : x.via === 'tautan' ? chip('tautan', 'info') : ''}${chip(x.srcType)}${chip(x.cat, x.cat === 'terkonfirmasi' ? 'ok' : x.cat === 'spekulatif' ? 'warn' : '')}<span class="sdot ${x.s >= 0.2 ? 'up' : x.s <= -0.2 ? 'down' : ''}" title="Sentimen ${F.n2(x.s)}"></span><button class="ib" data-act="news.del" data-i="${all.findIndex((q) => q.t === x.t && q.title === x.title)}" aria-label="Hapus">✕</button></div>
          <h4>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)} ↗</a>` : esc(x.title)}</h4>${x.d ? `<p class="mu nd">${esc(x.d)}</p>` : ''}
          <div class="tags">${x.tags.map((t) => chip(t.name, t.dilutive ? 'bad' : '')).join('')}${x.tags.length ? chip(x.temp, '') : ''}</div>
          ${x.tags.length ? `<div class="imp">${IMP.map(([k, l]) => `<span>${l} ${arrow(x.imp[k])}</span>`).join('')}</div>` : ''}${x.notes.slice(0, 2).map((n) => `<p class="mu">${esc(n)}</p>`).join('')}</article>`).join('')}</section>` : ''}
        <div class="note">Panah dampak adalah <b>heuristik per jenis berita</b> (mis. dividen: kas ▼, valuasi ▲) — verifikasi dengan angka di laporan. Berita rumor/rencana ditandai spekulatif. ${U.live && U.live.supported ? 'Berita otomatis berupa <b>judul</b> (plus ringkasan pendek bila feed memberinya) dari beberapa sumber — Bing, GDELT, Yahoo, Google, RSS media, atau tautan yang Anda tempel. Disaring otomatis, jadi bisa meleset atau terlewat: cek sumbernya. Sentimen dihitung dari judul saja.' : 'Tidak ada berita yang dimuat otomatis: aplikasi ini tidak punya akses internet langsung.'}</div></div>`;
    }
  });
  U.act('news.days', (el) => { S.pref.newsDays = +el.value; U.save(); U.rerender(); });
  U.act('news.add', () => { const r = E.parseNewsText(U.ui.newsTxt || '', U.wib()); if (!r.items.length) { U.toast('Tidak ada berita yang terbaca.', 'warn'); return; } const a = S.news[S.active] = S.news[S.active] || []; a.push(...r.items); a.sort((x, y) => y.t - x.t); S.news[S.active] = a.slice(0, 300); U.ui.newsTxt = ''; U.save(); U.toast(`${r.items.length} berita ditambahkan` + (r.warn.length ? ' — ' + r.warn[0] : ''), 'ok'); U.rerender(); });
  U.act('news.del', (el) => { const a = S.news[S.active] || [], i = +el.dataset.i; if (i >= 0) { a.splice(i, 1); U.save(); U.rerender(); } });
  U.act('news.ai', async () => {
    const code = S.active, r = E.analyzeNews(S.news[code] || [], U.wib(), +(S.pref.newsDays || 30)); if (!r.n) return;
    const prompt = `Kamu analis riset saham BEI. TANPA akses internet: gunakan HANYA daftar berita di bawah; jangan mengarang fakta lain. Untuk saham ${code} (${E.nameOf(code) || '–'}), analisis dalam Bahasa Indonesia:\n1) Ringkasan tema utama; 2) Dampak per berita terhadap pendapatan, laba, arus kas, valuasi, harga (sementara vs jangka panjang); 3) Katalis terkonfirmasi vs spekulatif; 4) Risiko dilusi/aksi korporasi; 5) Apa yang perlu diverifikasi di keterbukaan informasi. Jangan memberi rekomendasi beli/jual. Tandai "DATA TIDAK TERSEDIA" bila tidak cukup.\n\nBerita (tanggal | sumber | judul | tag):\n` + r.items.slice(0, 25).map((x) => `${E.ymd(x.t)} | ${x.src || '-'} | ${x.title} | ${x.tags.map((t) => t.name).join(', ')}`).join('\n');
    U.askClaude('Analisis dampak berita ' + code, prompt);
  });
})(UI);

/* ===== mods2.js ===== */