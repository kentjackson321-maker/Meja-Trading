/* MEJA TRADING — sisi aplikasi dari gerbang login: nama akun, tombol Keluar, penanganan sesi habis. Gerbang sebenarnya ada di server (api/app.js). */
(function (U) {
  const { esc } = U, A = (U.auth = { user: '', checked: false, lost: false });
  try { const m = /(?:^|;\s*)mt_u=([^;]*)/.exec(document.cookie || ''); if (m) A.user = decodeURIComponent(m[1]); } catch (e) { /* abaikan */ }  // cookie nama akun dari server (bukan rahasia)
  A.checked = true;
  U.authBlock = () => (A.user ? `<h4>Akses</h4><div class="row c"><span class="mu">Masuk sebagai <b>${esc(A.user)}</b></span><button class="btn sm dng" data-act="auth.out">Keluar</button></div><p class="mu">Keluar menghapus salinan offline aplikasi di perangkat ini (catatan &amp; watchlist Anda tetap tersimpan).</p>` : '');
  const wipe = async () => { try { if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch (e) { /* abaikan */ } try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch (e) { /* abaikan */ } };
  U.act('auth.out', async () => { try { await fetch('api/auth/logout', { method: 'POST', credentials: 'same-origin' }); } catch (e) { /* abaikan */ } await wipe(); location.replace('./'); });
  U.authLost = () => { if (A.lost) return; A.lost = true; U.toast('Sesi login habis — membuka halaman masuk…', 'warn', 2500); setTimeout(() => location.reload(), 1200); };
})(UI);

window.MT = MT; window.UI = UI;
UI.boot();
