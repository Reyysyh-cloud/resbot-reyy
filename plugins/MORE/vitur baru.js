
export const TEKS_VITUR_BARU = `*VITUR BARU*

*Update V5.5.1*
1. .play & .playvid — pencarian YouTube lebih cepat (~1 detik), API Autoresbot sebagai cadangan.
2. .yts & .ytsearch — kembali normal.
3. .sa — lebih cepat dan lancar, audio hingga 30 detik.
4. Perbaikan audio stiker .sa dan log console .sa / .wm.
5. .upch (Owner) — upload media langsung ke Saluran WhatsApp.
6. Chat pribadi khusus Owner & Premium — pengguna lain diperingatkan 3x, lalu diblokir otomatis.

*Fitur User (Semua Member)*
1. .cek — cek kualitas video.
2. .sa — stiker bersuara (maks. 30 detik).
3. .amfinder — cari preset TikTok, YouTube, dan saluran.
4. .hdvideo — perjelas video (maks. 60 detik, .hdvideo doc untuk dokumen).
5. .aturan — lihat aturan grup.
6. .order <jumlah_hari> — pesan sewa bot, menunggu konfirmasi Owner.
7. .jatah — cek sisa jatah pemakaian.
8. Antiflood — lebih dari 5 pesan dalam 3 detik, otomatis dibisukan 5 menit.

*Fitur Admin Grup*
1. .antimedia — hapus otomatis stiker dan foto jomok.
2. .aturan set <teks> — atur aturan grup.
3. .warn @user — beri peringatan, 3x dikeluarkan.
4. .listwarn — daftar peringatan member.
5. .delwarn @user — hapus peringatan member.
6. .jomok — tandai stiker atau foto yang lolos.
7. .bukanjomok — batalkan tanda jomok.
8. .antikudeta — proteksi admin grup (khusus pembuat grup).

*Game*
1. .tebakblur — tebak gambar buram.
2. .tebakpuzzle — tebak gambar acak.
3. .tebakemoji — tebak arti emoji.
4. .susunkata — susun huruf menjadi kata.
5. .game / .games — buka menu game.

*AI & HELP SUPPORT*
1. AI Smart Reply — balas pesan yang memanggil AI.
2. AI Reply — balas melalui reply tanpa harus mention.
3. AI Context — memahami konteks percakapan.
4. AI Help & Support — bantuan otomatis untuk pengguna.
5. Bantuan limit, error, dan kendala penggunaan fitur.
6. Eskalasi masalah ke Owner dan Admin Grup.

*Game Reward & Level*
1. Reward kemenangan minimal 1.000 Money.
2. Sistem XP dan Level pengguna.
3. Combo Bonus — hadiah kemenangan beruntun.
4. Daily Streak — bonus aktivitas harian.
5. Random Item — hadiah item secara acak.
6. Mini Quest — misi dan hadiah tambahan.
7. Petunjuk dan jokes berdasarkan level.

*Market & Shop*
1. .market — buka market game.
2. .shop — lihat katalog barang.
3. .buy — beli barang.
4. .sell — jual barang.
5. Sistem Money dan Diamond.
6. Berbagai item, potion, dan perlengkapan.
7. Inventory — simpan dan kelola barang.
8. Riwayat transaksi market.

*Diamond System*
1. Diamond — mata uang premium game.
2. Diamond dari quest dan event.
3. Item eksklusif Diamond.
4. Hadiah Diamond dari pencapaian tertentu.

*Peternakan*
1. .farm / .ternak — buka peternakan.
2. Membeli ayam, bebek, sapi, kambing, dan hewan lainnya.
3. Memberi makan dan merawat hewan.
4. Mengumpulkan telur, susu, wol, dan hasil ternak.
5. Menjual hewan dan hasil ternak.
6. Upgrade kapasitas kandang.

*Ladang & Perkebunan*
1. .ladang — buka lahan pertanian.
2. .tanam — menanam bibit.
3. .siram — menyiram tanaman.
4. .pupuk — memberikan pupuk.
5. .panen — mengumpulkan hasil panen.
6. Menjual hasil pertanian.
7. Upgrade dan membuka lahan baru.

*Crafting & Produksi*
1. .craft — mengolah bahan menjadi produk.
2. .resep — melihat resep crafting.
3. .produksi — melihat proses produksi.
4. Mengolah hasil panen dan ternak menjadi barang bernilai lebih tinggi.

*Quest & Event*
1. .quest — melihat misi aktif.
2. Daily Quest — misi harian.
3. Weekly Quest — misi mingguan.
4. Quest pertanian dan peternakan.
5. Hadiah Money, Diamond, XP, dan Item.
6. Event khusus dengan hadiah terbatas.

*Owner*
1. .accall — aktifkan semua grup.
2. .dellimit — kurangi limit user.
3. .listlimit — daftar limit semua user.
4. .limitgrup — daftar limit member grup.
5. .limitgrup tag — daftar limit dengan tag member.
6. .addlimit allmember <jumlah> — tambah limit semua member grup.
7. .ceklimit — cek limit satu user.
8. .updatebot — kirim info update ke user.
9. .ajakgrup — kirim link grup ke user.
10. .restore <nama_file> — pulihkan database dari backup.
11. .statusapi — cek latensi dan status API.
12. .resetpercobaan — reset kuota percobaan.
13. .addbl / .delbl / .listbl — kelola blacklist grup.
14. .jatah @user — cek sisa jatah user lain.
15. .upch / .upstiker — upload media ke Saluran WhatsApp.
16. Pengaturan market, item, harga, dan event.
17. Pengelolaan ekonomi dan transaksi game.

*RESBOT - MORE FEATURES COMING SOON*`;

async function handle(sock, messageInfo) {
  const { remoteJid, message } = messageInfo;
  return await sock.sendMessage(
    remoteJid,
    { text: TEKS_VITUR_BARU },
    { quoted: message }
  );
}

export default {
  handle,
  Commands: ['vitur'],
  OnlyPremium: false,
  OnlyOwner: false,
};
