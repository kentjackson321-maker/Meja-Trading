/* MEJA TRADING — PERINGATAN OTOMATIS (zona beli / stop / target) dan KALENDER (dividen perkiraan, batas laporan, agenda sendiri).
   Peringatan hanya berjalan SAAT APLIKASI TERBUKA di perangkat ini. Edukasi, bukan rekomendasi. */
(function (U) {
  const { E, S, esc } = U, F = U.fmt, isNum = E.isNum, DAY = 86400000, WIB = 7 * 3600e3, L = U.live;
  const px = (x) => (isNum(x) ? F.px(x) : '–'), dayTxt = (t) => E.fmtDate(t), hdr = (t, color, extra) => `<div class="mh" style="--c:${color}"><button class="back" data-act="nav" data-to="home" aria-label="Kembali">‹</button><h2>${esc(t)}</h2>${extra || ''}</div>`;
  const EV = (c) => (U.rekomEval ? U.rekomEval(c) : null);

  /* ================= PERINGATAN OTOMATIS ================= */
  const AA = () => { const a = S.aa && typeof S.aa === 'object' ? S.aa : (S.aa = {}); for (const k of ['on', 'zone', 'stop', 'target', 'verdict']) if (typeof a[k] !== 'boolean') a[k] = true; if (typeof a.notif !== 'boolean') a.notif = false; if (!a.fired || typeof a.fired !== 'object') a.fired = {}; return a; };
  const memo = {}; let lastRun = 0;
  const fire = (key, text) => { const a = AA(), day = E.ymd(U.wib()); for (const k of Object.keys(a.fired)) if (!k.startsWith(day)) delete a.fired[k]; const kk = day + '|' + key; if (a.fired[kk]) return; a.fired[kk] = 1; U.fireAlert({ id: 'aa:' + key }, text); };
  U.autoAlertRun = (force) => {
    const a = AA(); if (!a.on) return 0; const now = Date.now(); if (!force && now - lastRun < 20000) return 0; lastRun = now; let n = 0;
    const open = (Array.isArray(S.jr) ? S.jr : []).filter((t) => t.st !== 'closed'), codes = Array.from(new Set(S.watch.concat(open.map((t) => t.code))));
    for (const c of codes) {
      const price = U.price(c); if (!isNum(price)) continue; const m = memo[c] || (memo[c] = {}), changed = m.px !== price; m.px = price;
      for (const t of open.filter((x) => x.code === c)) {
        const st = isNum(t.sl) && price <= t.sl, tp = isNum(t.tp) && price >= t.tp;
        if (m.init) { if (a.stop && st && !m['s' + t.id]) { fire('stop:' + t.id, `STOP ${c}: harga ${px(price)} menyentuh stop ${px(t.sl)} (posisi jurnal Anda). Rencanakan keluar sesuai aturan Anda.`); n++; } if (a.target && tp && !m['t' + t.id]) { fire('tp:' + t.id, `TARGET ${c}: harga ${px(price)} mencapai target ${px(t.tp)} (posisi jurnal Anda). Pertimbangkan jual sebagian.`); n++; } }
        m['s' + t.id] = st; m['t' + t.id] = tp;
      }
      if (!S.watch.includes(c)) { m.init = true; continue; }
      if (!changed && m.init) continue;
      let r = null; try { r = EV(c); } catch (e) { r = null; } if (!r || !r.v || ['sim', 'none', 'thin'].includes(r.v.k)) { m.init = true; continue; }
      const inZ = !!(r.best && r.best.valid && r.best.status === 'in'), buy = r.v.t === 'LAYAK DICICIL';
      if (m.init) {
        if (a.zone && inZ && !m.inZ) { fire('zone:' + c, `${c} masuk ZONA BELI ${px(r.best.zone[0])}–${px(r.best.zone[1])} (harga ${px(price)}). Status: ${r.v.t}.`); n++; }
        if (a.verdict && buy && !m.buy) { fire('buy:' + c, `${c} berubah menjadi LAYAK DICICIL. Buka detailnya untuk melihat alasan dan rencana beli.`); n++; }
      }
      m.inZ = inZ; m.buy = buy; m.init = true;
    }
    return n;
  };
  const prevCheck = U.checkAlerts; U.checkAlerts = () => { prevCheck(); try { U.autoAlertRun(); } catch (e) { /* abaikan */ } };
  const aaRender = (root) => {
    const a = AA(), log = (S.alog || []).slice(0, 25), perm = window.Notification ? Notification.permission : 'unsupported';
    const sw = (k, t, d) => `<label class="sw"><input type="checkbox" data-chg="aa.set" data-k="${k}"${a[k] ? ' checked' : ''}> <b>${t}</b><small class="mu"> ${d}</small></label>`;
    root.innerHTML = `${hdr('PERINGATAN OTOMATIS', '#B91C1C')}
      <p class="mu"><b>Berjalan hanya selama aplikasi ini terbuka</b> di perangkat Anda (tab atau aplikasi terpasang yang sedang aktif). Jika layar mati atau aplikasi ditutup, peringatan tidak berbunyi. Harga tertunda ±10–15 menit.</p>
      <section class="card"><div class="ch"><h3>Yang dipantau</h3></div>
        ${sw('on', 'Aktifkan peringatan otomatis', '(saham pantauan + posisi di Jurnal)')}${sw('zone', 'Harga masuk zona beli', '')}${sw('verdict', 'Status berubah jadi LAYAK DICICIL', '')}${sw('stop', 'Posisi jurnal menyentuh stop', '')}${sw('target', 'Posisi jurnal mencapai target', '')}</section>
      <section class="card"><div class="ch"><h3>Notifikasi saat tab di latar</h3></div>
        <p class="mu">Status izin: <b>${perm === 'granted' ? 'diizinkan' : perm === 'denied' ? 'ditolak (ubah di pengaturan browser)' : perm === 'unsupported' ? 'tidak didukung browser ini' : 'belum diminta'}</b>. Di dalam aplikasi tetap muncul pesan dan bunyi.</p>
        ${perm === 'default' ? '<button class="btn sm pri" data-act="aa.perm">Izinkan notifikasi</button>' : ''} <button class="btn sm" data-act="aa.test">Uji peringatan</button> <button class="btn sm" data-act="aa.run">Periksa sekarang</button></section>
      <section class="card"><div class="ch"><h3>Peringatan terakhir</h3>${log.length ? '<button class="btn sm" data-act="al.clog">Bersihkan</button>' : ''}</div>${log.length ? `<ul class="cl">${log.map((x) => `<li><span>🔔</span>${esc(x.text)} <small class="mu">${dayTxt(x.t)} ${E.hm(x.t)}</small></li>`).join('')}</ul>` : '<p class="mu">Belum ada.</p>'}</section>
      <section class="card"><p class="mu">Ingin peringatan harga/RSI/waktu sendiri? <button class="lnk" data-act="nav" data-to="alerts">Buka pengaturan alert manual</button>.</p></section>
      <p class="disc">Alat bantu — <b>bukan rekomendasi investasi</b>. Peringatan bisa terlambat atau terlewat.</p>`;
  };
  U.MOD('aa', { name: 'PERINGATAN', color: '#B91C1C', render: aaRender });
  U.act('aa.set', (el) => { AA()[el.dataset.k] = !!el.checked; U.save(); U.rerender(); });
  U.act('aa.perm', async () => { try { const r = await Notification.requestPermission(); AA().notif = r === 'granted'; U.save(); } catch (e) { /* abaikan */ } U.rerender(); });
  U.act('aa.test', () => { U.fireAlert({ id: 'aa:test' }, 'Uji peringatan: kalau Anda melihat/mendengar ini, peringatan berfungsi.'); U.rerender(); });
  U.act('aa.run', () => { for (const k in memo) delete memo[k]; U.autoAlertRun(true); setTimeout(() => { U.autoAlertRun(true); U.toast('Pemeriksaan selesai. Peringatan hanya berbunyi saat ada perubahan kondisi.', 'info', 4000); U.rerender(); }, 50); });

  /* ================= KALENDER ================= */
  const LSC = 'mt.live.cal', C = (U.cal = { d: {}, busy: false, err: '', at: 0 });
  try { const j = JSON.parse(localStorage.getItem(LSC) || 'null'); if (j && j.d && typeof j.d === 'object') { C.d = j.d; C.at = j.at || 0; } } catch (e) { /* abaikan */ }
  const dayOf = (sec) => Math.floor((sec * 1000 + WIB) / DAY) * DAY;
  C.ok = () => !!(L && L.supported && L.on() && L.st.avail === 'yes' && L.st.ver >= 7);
  C.load = async (force) => {
    if (!C.ok() || C.busy) return false; const now = Date.now(), codes = S.watch.filter((c) => /^[A-Z0-9]{2,6}$/.test(c)); if (!force && C.at && now - C.at < 12 * 3600e3 && codes.every((c) => C.d[c])) return true;
    C.busy = true; C.err = ''; if (U.route().split('/')[0] === 'kalender') U.rerender();
    try {
      let got = 0;
      for (let i = 0; i < codes.length; i += 5) {
        const part = codes.slice(i, i + 5), r = await L.i.api('cal?s=' + encodeURIComponent(part.join(',')), 25000);
        if (!r.ok || !r.j || r.j.ok !== true) { C.err = (r.j && r.j.err) || 'http_' + r.status; if (C.err === 'rate_limited') break; continue; }
        for (const c of part) { const it = r.j.items && r.j.items[c]; if (it && it.ok) { C.d[c] = { divs: it.divs || [], splits: it.splits || [], last: it.last, at: now }; got++; } }
      }
      if (got) { C.at = now; try { localStorage.setItem(LSC, JSON.stringify({ at: C.at, d: C.d })); } catch (e) { /* abaikan */ } C.err = ''; } else if (!C.err) C.err = 'no_data';
    } catch (e) { C.err = (e && e.code) || 'network'; }
    finally { C.busy = false; if (['kalender', 'ringkas'].includes(U.route().split('/')[0]) && !document.querySelector('.modal')) U.rerender(); }
    return !C.err;
  };
  const DEADLINES = [[3, 31, 'Batas laporan keuangan TAHUNAN (audit) — POJK 14/2022 pasal 4'], [7, 31, 'Batas laporan keuangan TENGAH TAHUN tanpa audit — POJK 14/2022 pasal 6a'], [8, 31, 'Batas laporan keuangan TENGAH TAHUN yang di-review — POJK 14/2022 pasal 6b']];
  C.events = (from, to) => {
    const out = [], w = U.wib(), y0 = new Date(from).getUTCFullYear();
    for (const e of Array.isArray(S.ev) ? S.ev : []) if (e.t >= from && e.t <= to) out.push({ t: e.t, code: e.code || '', label: e.label || 'Agenda', kind: 'manual', id: e.id });
    for (const [mo, d, label] of DEADLINES) for (const y of [y0, y0 + 1]) { let t = Date.UTC(y, mo - 1, d); const dow = new Date(t).getUTCDay(); if (dow === 6) t += 2 * DAY; else if (dow === 0) t += DAY; if (t >= from && t <= to) out.push({ t, code: '', label, kind: 'batas' }); }
    for (const c of S.watch) { const x = C.d[c]; if (!x || !x.divs.length) continue;
      const lastT = dayOf(x.divs[x.divs.length - 1][0]);
      for (const [ts, amt] of x.divs) { const t = dayOf(ts) + 365 * DAY; if (t >= from && t <= to && t > lastT) out.push({ t, code: c, label: `Perkiraan ex-dividen ± Rp${F.px(amt)}/saham (mengikuti pola tahun lalu — cek pengumuman resmi)`, kind: 'div', est: true }); }
    }
    return out.sort((a, b) => a.t - b.t);
  };
  C.upcoming = (days) => { const w = E.dayStart(U.wib()); return C.events(w, w + days * DAY); };
  C.hist = (c) => { const x = C.d[c]; if (!x) return null; const ds = x.divs.slice(-6).reverse().map(([ts, a]) => ({ t: dayOf(ts), a })), y1 = x.divs.filter(([ts]) => ts * 1000 > Date.now() - 366 * DAY).reduce((s, d) => s + d[1], 0), price = U.price(c); return { rows: ds, y1, dy: isNum(price) && price > 0 && y1 > 0 ? y1 / price * 100 : NaN, splits: x.splits || [] }; };
  const corp = () => { const out = [], w = U.wib(); for (const c of S.watch) for (const n of (S.news[c] || [])) { if ((w - n.t) / DAY > 30) continue; const tg = E.newsItem(n).tags.filter((t) => ['dividen', 'split', 'rsplit', 'buyback', 'rights', 'rups', 'akuisisi', 'placement', 'warrant'].includes(t.id)); if (tg.length) out.push({ code: c, t: n.t, title: n.title, src: n.src, tag: tg[0].name }); } return out.sort((a, b) => b.t - a.t).slice(0, 12); };
  const calRender = (root) => {
    const ev = C.upcoming(60), hist = S.watch.map((c) => [c, C.hist(c)]).filter(([, h]) => h && h.rows.length), cp = corp();
    const KI = { manual: '✎', batas: '📄', div: '💰' }; let lastD = '';
    root.innerHTML = `${hdr('KALENDER', '#0369A1', '<button class="btn sm pri" data-act="cal.add">+ Agenda</button>')}
      <p class="mu"><b>Penting:</b> tanggal ex-dividen/RUPS/rilis laporan yang pasti hanya ada di pengumuman resmi (keterbukaan informasi IDX). Yang tampil di sini: <b>perkiraan</b> dari pola dividen tahun lalu, <b>batas waktu</b> aturan OJK, dan agenda yang Anda catat sendiri. ${C.busy ? '<b>Memuat data dividen…</b>' : C.ok() ? '' : 'Data dividen otomatis butuh perantara data v7 (aktif di Vercel Anda).'}${C.err && !C.busy ? ` <span class="down">Gagal memuat: ${esc(L.i.errText(L.i.errOf({ code: C.err })))}.</span>` : ''}</p>
      <section class="card"><div class="ch"><h3>60 hari ke depan</h3><button class="btn sm" data-act="cal.load">Muat ulang</button></div>${ev.length ? ev.map((e) => { const h = dayTxt(e.t) !== lastD ? `<h4 class="ph">${dayTxt(e.t)}</h4>` : ''; lastD = dayTxt(e.t); return `${h}<div class="mvr"><span>${KI[e.kind] || '•'} ${e.code ? `<b>${esc(e.code)}</b> ` : ''}${esc(e.label)}${e.est ? ' <small class="mu">(perkiraan)</small>' : ''}</span>${e.kind === 'manual' ? `<button class="btn sm dng" data-act="cal.del" data-id="${esc(e.id)}" aria-label="Hapus agenda">✕</button>` : ''}</div>`; }).join('') : '<p class="mu">Belum ada agenda. Tambahkan RUPS, ex-dividen, atau rilis laporan yang Anda ketahui.</p>'}</section>
      <section class="card"><div class="ch"><h3>Riwayat dividen saham pantauan</h3></div>${hist.length ? hist.map(([c, h]) => `<h4 class="ph"><button class="lnk" data-act="rekom.open" data-c="${esc(c)}">${esc(c)}</button> <small class="mu">${isNum(h.dy) ? `yield 12 bln ≈ ${h.dy.toFixed(1)}%` : ''}</small></h4><div>${h.rows.map((r) => `<div class="mvr"><span>${dayTxt(r.t)}</span><span class="num">Rp${F.px(r.a)}/saham</span></div>`).join('')}</div>`).join('') : '<p class="mu">Belum ada data dividen (saham tanpa dividen, atau belum termuat).</p>'}</section>
      <section class="card"><div class="ch"><h3>Berita aksi korporasi (30 hari)</h3></div>${cp.length ? `<ul class="cl">${cp.map((n) => `<li><span>▪</span><b>${esc(n.code)}</b> <small class="mu">[${esc(n.tag)}]</small> ${esc(n.title)} <small class="mu">${esc(n.src || '')} · ${dayTxt(n.t)}</small></li>`).join('')}</ul>` : '<p class="mu">Belum ada berita aksi korporasi untuk saham pantauan.</p>'}</section>
      <p class="disc">Edukasi, <b>bukan rekomendasi investasi</b>. Selalu cek tanggal resmi sebelum mengambil keputusan.</p>`;
    if (!C.busy && C.ok() && (!C.at || Date.now() - C.at > 12 * 3600e3)) C.load();
  };
  U.MOD('kalender', { name: 'KALENDER', color: '#0369A1', render: calRender });
  const parseDate = (s) => { s = String(s || '').trim(); let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s); if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]); m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(s); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) : NaN; };
  U.act('cal.load', () => { C.load(true); });
  U.act('cal.add', () => {
    const body = `<label class="fl">Tanggal (hh/bb/tttt atau tttt-bb-hh)<input id="ca-d" class="in" value="${esc(E.ymd(E.dayStart(U.wib()) + DAY))}"></label><label class="fl">Kode saham (boleh kosong)<input id="ca-c" class="in" maxlength="6" value="${esc(S.active || '')}"></label><label class="fl">Keterangan<input id="ca-l" class="in" maxlength="80" placeholder="mis. RUPS, ex-dividen, rilis laporan"></label>`;
    U.modal({ title: 'Tambah agenda', body, actions: [{ label: 'Batal' }, { label: 'Simpan', primary: true, onClick: (ctl) => {
      const g = (i) => ctl.body.querySelector(i).value, t = parseDate(g('#ca-d')), c = String(g('#ca-c')).toUpperCase().trim(), l = String(g('#ca-l')).trim().slice(0, 80);
      if (!isFinite(t)) { U.toast('Tanggal tidak valid.', 'warn'); return false; } if (c && !/^[A-Z0-9]{2,6}$/.test(c)) { U.toast('Kode saham tidak valid.', 'warn'); return false; } if (!l) { U.toast('Isi keterangan.', 'warn'); return false; }
      if (!Array.isArray(S.ev)) S.ev = []; S.ev.push({ id: U.uid(), t, code: c, label: l }); S.ev = S.ev.slice(-200); U.save(); U.rerender(); } }] });
  });
  U.act('cal.del', (el) => { S.ev = (S.ev || []).filter((x) => x.id !== el.dataset.id); U.save(); U.rerender(); });
  if (L) { const prevTick = L.instrTick; L.instrTick = () => { if (prevTick) prevTick(); try { const rt = U.route().split('/')[0]; if ((rt === 'home' || rt === 'ringkas') && C.ok() && !C.busy && !document.hidden && (!C.at || Date.now() - C.at > 12 * 3600e3) && Date.now() > (C.next || 0)) { C.next = Date.now() + 300e3; C.load(); } } catch (e) { /* abaikan */ } }; }
})(UI);

/* ===== pipe.js ===== */