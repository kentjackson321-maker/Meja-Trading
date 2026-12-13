/* MEJA TRADING — klien REKAP SESI: IHSG (5 mnt) + saham semesta (15 mnt) → ringkasan Sesi I / Sesi II / seharian. Data Yahoo, tertunda. */
(function (U) {
  const L = U.live, { E, S } = U; if (!L || !L.i || !L._toIntra) return;
  const { api, errOf } = L.i, st = L.st, WIB = 7 * 3600e3, DAY = 86400000, LS = 'mt.live.rk';
  const R = (U.rekap = { day: null, ihsg: null, stocks: {}, at: 0, busy: false, prog: 0, tot: 0, err: '', next: 0, stAt: 0 });
  const ok = () => L.supported && L.on() && st.avail === 'yes' && st.ver >= 2;
  R.ok = ok;
  const slim = (r) => !r ? null : { day: r.day, wd: r.wd, prev: r.prev, sessions: r.sessions.map((s) => ({ id: s.id, name: s.name, label: s.label, has: s.has, done: s.done, ref: s.ref, pct: s.pct, o: s.o, h: s.h, l: s.l, c: s.c, v: s.v, turn: s.turn, rng: s.rng, last: s.last })), full: r.full };
  const save = () => { try { localStorage.setItem(LS, JSON.stringify({ day: R.day, at: R.at, stAt: R.stAt, ihsg: R.ihsg, stocks: R.stocks })); } catch (e) { try { localStorage.removeItem(LS); } catch (e2) { /* abaikan */ } } };
  (() => { try { const j = JSON.parse(localStorage.getItem(LS) || 'null'); if (j && j.ihsg && E.isNum(j.day)) { R.day = j.day; R.at = j.at || 0; R.stAt = j.stAt || 0; R.ihsg = j.ihsg; R.stocks = j.stocks && typeof j.stocks === 'object' ? j.stocks : {}; } } catch (e) { /* abaikan */ } })();
  const redraw = () => { try { const ae = document.activeElement; if (U.route().split('/')[0] === 'rekap' && !document.querySelector('.modal') && !(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) U.rerender(); else st.dirty = true; } catch (e) { st.dirty = true; } };
  const need = (r) => { const e = new Error(r); e.code = r; return e; };

  R.loadIhsg = async (force) => {
    if (!ok() || R.busy && !force) return false; const now = Date.now(); if (!force && now < R.next) return false;
    R.busy = true; R.err = '';
    try {
      const r = await api('intraday?y=' + encodeURIComponent('^JKSE') + '&interval=5m&range=5d', 25000);
      if (!r.ok || !r.j || r.j.ok !== true) throw need((r.j && r.j.err) || 'http_' + r.status);
      const it = r.j.items && r.j.items['^JKSE']; if (!it || it.ok === false) throw need((it && it.err) || 'no_data');
      const bars = L._toIntra(it), rc = E.sessionRecap(bars); if (!rc) throw need('no_data');
      if (R.day !== rc.day) { R.stocks = {}; R.stAt = 0; }
      R.day = rc.day; R.ihsg = slim(rc); R.at = Date.now(); save();
    } catch (e) { R.err = (e && e.code) || errOf(e); }
    finally { R.busy = false; R.next = Date.now() + (R.err ? 120 : 240) * 1000; redraw(); }
    return !R.err;
  };
  R.loadStocks = async (force) => {
    if (!ok() || R.busy) return false; if (!R.ihsg) { await R.loadIhsg(true); if (!R.ihsg) return false; }
    if (!force && R.stAt && Date.now() - R.stAt < 300e3) return true;
    const codes = (E.UNIVERSE || []).map((u) => u[0]); R.busy = true; R.err = ''; R.tot = Math.ceil(codes.length / 3); R.prog = 0; redraw();
    const next = {}; let got = 0;
    try {
      for (let i = 0; i < codes.length; i += 3) {
        const part = codes.slice(i, i + 3);
        try {
          const r = await api('intraday?s=' + encodeURIComponent(part.join(',')) + '&interval=15m&range=5d', 25000);
          if (r.ok && r.j && r.j.ok === true) for (const c of part) { const it = r.j.items && r.j.items[c]; if (!it || it.ok === false) continue; const rc = E.sessionRecap(L._toIntra(it), R.day); if (rc) { next[c] = slim(rc); got++; } }
          else if (r.j && r.j.err === 'rate_limited') { R.err = 'rate_limited'; break; }
        } catch (e) { /* lanjut ke kelompok berikut */ }
        R.prog++; if (R.prog % 2 === 0) redraw();
      }
      if (got) { R.stocks = next; R.stAt = Date.now(); save(); } else if (!R.err) R.err = 'no_data';
    } finally { R.busy = false; redraw(); }
    return got > 0;
  };
  const prevTick = L.instrTick;
  L.instrTick = () => { if (prevTick) prevTick(); try { const rt = U.route().split('/')[0]; if ((rt === 'home' || rt === 'rekap') && ok() && !R.busy && !document.hidden && Date.now() >= R.next && (U.market().tone !== 'off' || !R.ihsg || Date.now() - R.at > 1800e3)) R.loadIhsg(); } catch (e) { /* abaikan */ } };
})(UI);

/* ===== mods9.js ===== */