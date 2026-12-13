/* MEJA TRADING — KAMUS ISTILAH: kata teknis di layar utama bisa diketuk → penjelasan bahasa awam + contoh. */
(function (U) {
  const { esc } = U, $ = (q, r) => (r || document).querySelector(q);
  /* kunci → [judul, penjelasan, contoh/tips, pola pencarian] — pola dicocokkan tanpa membedakan huruf besar/kecil */
  const G = {
    zona: ['Zona beli', 'Rentang harga yang dianggap masuk akal untuk membeli. Di luar rentang ini, harga dianggap terlalu tinggi atau sudah terlalu jauh dari titik amannya.', 'Contoh: zona 8.175–8.275 berarti belilah saat harga berada di antara dua angka itu, bukan di 8.500.', /zona beli|zona/i],
    stop: ['Stop loss (batas rugi)', 'Harga di mana kamu memutuskan keluar kalau tebakanmu salah, supaya rugi tidak membesar. Ditentukan SEBELUM membeli.', 'Contoh: beli di 8.200, stop 8.100 → rugi maksimal ±1,2%. Kalau harga sampai 8.100, jual — jangan berharap naik lagi.', /stop loss|stop/i],
    target: ['Target', 'Harga di mana kamu mulai mengambil untung. Biasanya jual sebagian dulu, sisanya dibiarkan jalan.', 'Contoh: target 1 di 8.450 → jual separuh di sana, geser stop sisanya ke harga beli.', /target(?: \d)?/i],
    rr: ['Untung:rugi (risk/reward)', 'Perbandingan potensi untung dengan potensi rugi. 2 : 1 berarti kalau salah kamu rugi 1 bagian, kalau benar untung 2 bagian.', 'Syarat umum: minimal 2 : 1, supaya kamu masih untung walau hanya benar separuh dari waktu.', /untung ?: ?rugi|rasio untung/i],
    cicil: ['Cicil beli', 'Membeli bertahap (2–3 kali) alih-alih sekaligus, supaya harga rata-rata lebih baik dan tidak “terkunci” di harga puncak.', 'Contoh: modal 3 juta → beli 1 juta sekarang, 1 juta saat turun sedikit, 1 juta sisanya saat tren terkonfirmasi.', /cicil(?:an)?|dicicil/i],
    lot: ['Lot', 'Satuan beli saham di BEI: 1 lot = 100 lembar. Jadi saham Rp 1.000 per lembar butuh sekitar Rp 100.000 per lot.', 'Kolom “Hitung lot” membantu menentukan berapa lot yang aman sesuai modalmu.', /\blot\b/i],
    rsi: ['RSI', 'Ukuran “seberapa cepat” harga naik/turun belakangan ini, skala 0–100. Di atas 70 = sudah naik terlalu cepat (rawan turun); di bawah 30 = sudah turun terlalu cepat (rawan memantul).', 'RSI tinggi bukan perintah jual, hanya peringatan agar tidak mengejar harga.', /\bRSI\b/],
    ma: ['MA (rata-rata harga)', 'Rata-rata harga penutupan beberapa hari terakhir: MA20 = 20 hari, MA50 = 50 hari, MA200 = 200 hari. Harga di atas MA biasanya tanda tren naik.', 'MA200 sering dianggap batas antara tren naik jangka panjang dan turun.', /\bMA ?(?:20|50|200)\b/i],
    macd: ['MACD', 'Indikator arah momentum: kalau garis MACD memotong ke atas garis sinyalnya, momentum naik menguat; ke bawah, melemah.', 'Dipakai sebagai pendukung, bukan penentu tunggal.', /\bMACD\b/i],
    atr: ['ATR', 'Rata-rata “gerak harian” saham (dalam Rp). Semakin besar, semakin liar harganya, jadi stop perlu lebih longgar.', 'Contoh: ATR 120 → harga biasa bergerak ±120 per hari, jadi stop 50 di bawah harga akan mudah “tersentil”.', /\bATR\b/],
    volume: ['Volume', 'Jumlah saham yang diperdagangkan. Kenaikan harga dengan volume besar lebih meyakinkan daripada kenaikan dengan volume sepi.', 'Volume juga menentukan apakah saham mudah dijual saat kamu butuh.', /\bvolume\b/i],
    likuid: ['Likuiditas', 'Seberapa mudah saham dibeli/dijual tanpa menggeser harga. Saham likuid = banyak transaksi, selisih harga beli-jual tipis.', 'Saham sepi bisa sulit dijual saat kamu mau keluar. Meja menolak saham di bawah batas transaksi harian yang kamu atur.', /likuiditas|likuid/i],
    valuasi: ['Valuasi', 'Penilaian apakah harga saham murah atau mahal dibanding nilai bisnisnya (lewat PER, PBV, dll.). Skor tinggi = relatif murah.', 'Saham bagus tapi mahal bisa tetap turun. Valuasi membantu menghindari membayar terlalu mahal.', /valuasi/i],
    over: ['Overvalued', 'Harganya dinilai lebih mahal daripada nilai wajarnya. Bukan berarti pasti turun, tapi ruang naiknya tipis dan risikonya lebih besar.', '', /overvalued/i],
    per: ['PER / PBV', 'PER = harga dibanding laba per saham; PBV = harga dibanding nilai buku. Makin rendah makin “murah”, tapi harus dibandingkan dengan saham sejenis.', 'Bank biasanya PBV 1–3; saham teknologi bisa jauh lebih tinggi.', /\b(?:PER|PBV)\b/],
    roe: ['ROE', 'Seberapa efisien perusahaan menghasilkan laba dari modal pemegang saham. Di atas 15% umumnya dianggap bagus.', '', /\bROE\b/],
    dividen: ['Dividen & ex-dividen', 'Dividen = bagi laba ke pemegang saham. Pada tanggal ex-dividen, harga biasanya turun sebesar dividen — pembeli setelah tanggal itu tidak berhak.', 'Untuk trading pendek, ex-dividen bisa terlihat seperti “turun”, padahal hanya penyesuaian.', /ex-dividen|dividen/i],
    ihsg: ['IHSG', 'Indeks Harga Saham Gabungan: “nilai rapor” seluruh pasar saham Indonesia. Kalau IHSG turun besar, kebanyakan saham ikut turun.', 'Saham bagus pun sulit naik saat IHSG jatuh — makanya Meja memeriksa kondisi pasar dulu.', /\bIHSG\b/],
    rezim: ['Rezim pasar', 'Kondisi umum pasar: naik, sideways, atau turun, dilihat dari posisi IHSG terhadap rata-ratanya.', 'Sinyal beli lebih sering berhasil di pasar naik daripada di pasar turun.', /rezim pasar/i],
    rs: ['Kekuatan relatif', 'Membandingkan kenaikan saham dengan IHSG. Unggul berarti saham itu lebih kuat dari pasar; tertinggal berarti lebih lemah.', '', /kekuatan relatif/i],
    swing: ['Swing', 'Gaya trading menahan saham beberapa hari sampai beberapa minggu, bukan beli-jual di hari yang sama.', '', /\bswing\b/i],
    tren: ['Tren', 'Arah umum harga: naik (uptrend), turun (downtrend), atau mendatar. Prinsip dasarnya: jangan melawan tren.', '', /\btren\b|uptrend|downtrend/i],
    asing: ['Foreign flow (arus asing)', 'Apakah investor asing sedang beli bersih atau jual bersih. Aliran dana asing sering menggerakkan saham besar.', 'Data resmi sulit didapat gratis, jadi Meja memakai perkiraan dari pola harga & volume dan menandainya sebagai proksi.', /foreign flow|arus asing/i],
    proksi: ['Proksi / perkiraan', 'Tebakan terukur dari data lain karena data aslinya tidak tersedia gratis. Berguna sebagai petunjuk, bukan fakta.', 'Aspek berlabel proksi sebaiknya kamu cek manual sebelum dijadikan dasar keputusan.', /proksi|perkiraan otomatis/i],
    skor: ['Skor 0–100', 'Gabungan 16 aspek (teknikal, fundamental, valuasi, risiko, pasar, dll.) menjadi satu angka. Makin tinggi makin banyak yang mendukung.', 'Skor ≥ 60 + titik masuk yang rapi = “layak dicicil”. Skor tinggi saja belum cukup.', /skor (?:keseluruhan )?\d|skor total/i],
    drawdown: ['Drawdown', 'Seberapa dalam harga pernah turun dari puncaknya. Menggambarkan “rasa sakit” terburuk yang pernah dialami pemegang saham.', '', /drawdown/i],
    beta: ['Beta', 'Seberapa sensitif saham terhadap gerak pasar. Beta 1,5 = bergerak sekitar 1,5× IHSG (naik lebih cepat, turun lebih dalam).', '', /\bbeta\b/i],
  };
  U.gloss = { G };
  /* bungkus kemunculan PERTAMA tiap istilah (per layar) di area bertanda .gz */
  U.gloss.auto = (root) => {
    try {
      const seen = new Set(), zones = (root || document).querySelectorAll('.gz'); if (!zones.length) return;
      for (const z of zones) {
        const w = document.createTreeWalker(z, NodeFilter.SHOW_TEXT), nodes = []; for (let n = w.nextNode(); n; n = w.nextNode()) nodes.push(n);
        for (const n of nodes) {
          if (!n.nodeValue || n.nodeValue.trim().length < 3) continue;
          const par = n.parentElement; if (!par || par.closest('.kata,summary,h3,h4,input,textarea,a,.chip,.ring,.num,i,canvas')) continue; const cd = getComputedStyle(par).display; if (/flex|grid/.test(cd)) continue; const bt = par.closest('button'); if (bt && z.contains(bt)) continue;
          let txt = n.nodeValue, hit = null;
          for (const k in G) { if (seen.has(k)) continue; const m = G[k][3].exec(txt); if (m && (!hit || m.index < hit.m.index)) hit = { k, m }; }
          if (!hit) continue; seen.add(hit.k);
          const a = document.createTextNode(txt.slice(0, hit.m.index)), b = document.createTextNode(txt.slice(hit.m.index + hit.m[0].length)), sp = document.createElement('span');
          sp.className = 'kata'; sp.dataset.act = 'gl.open'; sp.dataset.k = hit.k; sp.setAttribute('role', 'button'); sp.tabIndex = 0; sp.textContent = hit.m[0];
          par.replaceChild(b, n); par.insertBefore(sp, b); par.insertBefore(a, sp);
        }
      }
    } catch (e) { /* kamus tidak boleh merusak layar */ }
  };
  U.act('gl.open', (el, ev) => { if (ev && ev.stopPropagation) ev.stopPropagation(); const g = G[el.dataset.k]; if (!g) return; U.modal({ title: 'Apa itu…', body: `<div class="glsheet"><h4>${esc(g[0])}</h4><p>${esc(g[1])}</p>${g[2] ? `<div class="ex"><b>Contoh / tips:</b> ${esc(g[2])}</div>` : ''}</div>`, actions: [{ label: 'Mengerti', primary: true }] }); });
  /* jalankan setelah tiap render layar */
  const rr = U.rerender; U.rerender = function () { const r = rr.apply(this, arguments); try { U.gloss.auto(document.getElementById('view') || document); } catch (e) { /* abaikan */ } return r; };
  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('kata')) { e.preventDefault(); e.target.click(); } });
})(UI);
