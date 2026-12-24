
const ISI_VITUR_BARU = `*UPDATE RESBOT 2.2*

*FITUR USER (SEMUA MEMBER)*
1. .cek untuk mengecek kualitas video.
2. .sa untuk membuat stiker bersuara, maksimal 30 detik.
3. .amfinder untuk mencari preset TikTok, YouTube, dan saluran.
4. .hdvideo untuk memperjelas video, maksimal 60 detik.
5. .hdvideo doc untuk mengirim hasil video sebagai dokumen.
6. .aturan untuk melihat aturan grup.
7. .order <jumlah_hari> untuk mengajukan penyewaan bot.
8. .jatah untuk mengecek sisa jatah pemakaian.
9. Antiflood. Lebih dari 5 pesan dalam 3 detik dapat membuat member dibisukan selama 5 menit.

*FITUR ADMIN GRUP*
1. .antimedia untuk menghapus otomatis stiker dan foto tidak pantas.
2. .aturan set <teks> untuk mengatur aturan grup.
3. .warn @user untuk memberi peringatan kepada member.
4. Member dengan 3 peringatan dapat dikeluarkan dari grup.
5. .listwarn untuk melihat daftar peringatan.
6. .delwarn @user untuk menghapus peringatan.
7. .jomok untuk menandai stiker atau foto yang lolos dari filter.
8. .bukanjomok untuk membatalkan tanda jomok.
9. .antikudeta untuk mengaktifkan proteksi admin grup. Khusus pembuat grup.
10. .ownerchat on/off untuk mengatur apakah bot membalas chat biasa dari owner di grup.

*GAME*
1. .tebakblur untuk menebak gambar buram.
2. .tebakpuzzle untuk menebak gambar yang diacak.
3. .tebakemoji untuk menebak arti emoji.
4. .susunkata untuk menyusun huruf menjadi kata.
5. .game / .games untuk membuka daftar permainan.

*AI DAN HELP SUPPORT*
1. AI Smart Reply untuk menjawab pesan yang ditujukan kepada bot.
2. AI Reply saat member membalas pesan bot.
3. AI Context untuk memahami konteks percakapan.
4. AI Help & Support untuk membantu kendala penggunaan bot.
5. Bantuan limit, error, dan penggunaan fitur.
6. Eskalasi kendala kepada Owner atau Admin Grup.

*GAME REWARD DAN LEVEL*
1. Hadiah Money dari kemenangan game.
2. XP dan sistem kenaikan Level.
3. Combo Bonus untuk kemenangan beruntun.
4. Daily Streak untuk hadiah bermain harian.
6. Random Item sebagai hadiah kejutan.
7. Mini Quest dengan hadiah tambahan.
8. Hint dan jokes berdasarkan level.

*EKONOMI & MARKET*
1. .pasar (.market, .shop) untuk membuka pasar dan melihat daftar barang.
2. .harga (.price) untuk melihat harga barang.
3. .beli <nama barang> [jumlah] untuk membeli barang dengan Money.
   Contoh: .beli bibit wortel 5
4. .beli <nama barang> [jumlah] diamond untuk membeli dengan Diamond.
   Contoh: .beli bibit wortel 5 diamond
5. .jual <nama barang> [jumlah] untuk menjual barang.
   Contoh: .jual wortel 10
6. .diamond untuk melihat saldo Diamond dan Money.
7. .tas (.inventory, .inv) untuk melihat isi tas (inventory unlimited).
   Contoh: .tas
8. .pakai voucher [jumlah] untuk membuka voucher dan dapat hadiah acak.
   Contoh: .pakai voucher 1 atau .pakai voucher 5
   Hadiah: Money, Diamond, Potion XP, Bibit tanaman, Pupuk, Item langka
9. .info <nama item> untuk melihat informasi detail item.
   Contoh: .info pupuk

*DIAMOND SYSTEM*
1. Diamond sebagai mata uang premium (1 Diamond = 100 Money).
2. Diamond dari quest, event, dan daily login.
3. Item khusus yang hanya bisa dibeli dengan Diamond.
4. Diamond sebagai hadiah pencapaian.

*PETERNAKAN*
1. .peternakan (.farm, .ternak, .kandang) untuk melihat kandang hewan.
2. .belihewan <nama hewan> untuk membeli hewan ternak.
   Contoh: .belihewan ayam
3. .kasihmakan <id hewan> [nama pakan] untuk memberi makan hewan.
   Contoh: .kasihmakan ayam_123 pakan ayam
4. .panenhewan <id hewan> untuk mengambil hasil ternak (telur, susu, wol, daging).
   Contoh: .panenhewan ayam_123

*LADANG DAN PERKEBUNAN*
1. .ladang (.lahanku) untuk melihat lahan, kapasitas, dan jumlah tanaman.
2. .belilahan untuk melihat kapasitas lahan dan harga lahan berikutnya.
   .belilahan 1 atau .belilahan 10 untuk membeli lahan dengan Money.
   Kapasitas awal 3 lahan. Harga mulai 5.000 dan naik 1.000 untuk setiap lahan yang dibeli.
   Cangkul tetap memberi bonus +2 lahan dan dijumlahkan dengan lahan yang dibeli.
3. .tanam <nama bibit> <jumlah> untuk menanam bibit.
   Contoh: .tanam bibit wortel 100
   Berapa pun jumlah bibit dalam satu perintah hanya memakai 1 lahan.
4. .siram <nama tanaman> atau .siram all untuk menyiram (1 penyiram per tanaman).
   Contoh: .siram padi
5. .pupuk <nama tanaman> atau .pupuk all untuk memberi pupuk (1 pupuk per tanaman).
   Contoh: .pupuk stroberi
6. .panen <nama tanaman> atau .panen all untuk memanen tanaman yang sudah siap. Tidak perlu ID lahan.
   Contoh: .panen padi
7. .sell <nama hasil panen> <jumlah> untuk menjual hasil panen.
   Contoh: .sell padi 100
8. .panenall sama dengan .panen all.
9. .jualpanenall untuk menjual seluruh hasil panen di inventory.
10. .hapusladang all untuk menghapus semua tanaman.
    .hapusladang <nama tanaman> untuk menghapus satu jenis, contoh: .hapusladang stroberi atau .hapusladang padi.
    Bot menampilkan jumlah tanaman dan meminta konfirmasi (ketik ulang dengan tambahan "ya"). Bibit tidak dikembalikan.

*LEVEL, MINING, DAN BELIUNG*
1. .level (.rank) untuk melihat level, total XP, XP menuju level berikutnya, dan status booster XP.
2. .tambang (.menambang, .mining, .maining) untuk menambang bahan di area Surface.
   .tambang area untuk melihat daftar area. Contoh: .tambang gua
   Tiap tambang memakai 1 durability beliung, punya cooldown, dan memberi XP.
3. .beliung untuk melihat status beliung, durability, dan daftar tingkat (Kayu, Batu, Besi, Berlian, Netherite).
   .beliung beli <kayu|batu|besi|berlian|netherite> [diamond] untuk membeli beliung (satu per pemain).
4. .upgradebeliung [diamond] untuk naik ke tingkat beliung berikutnya.
5. .repairbeliung untuk memperbaiki beliung memakai Kit Perbaikan tingkat yang sama.
6. .market mining untuk melihat beliung, kit perbaikan, dan bahan tambang.
   Contoh: .buy beliung kayu | .buy kit perbaikan kayu | .sell batu bara 10
7. Booster XP: .pakai ramuan xp (2x, 1 jam), .pakai xp booster kecil (2x, 1 jam),
   .pakai xp booster sedang (3x, 3 jam), .pakai xp booster besar (5x, 6 jam).
   Pemakaian booster yang sama memperpanjang waktu; booster lain baru bisa dipakai setelah habis.
8. .peringkat level dan .peringkat xp untuk melihat peringkat level dan XP.

*CRAFTING DAN PRODUKSI*
1. .craft / .resep / .produksi untuk melihat daftar resep dan membuat barang.
2. Mengubah hasil pertanian dan peternakan menjadi barang bernilai lebih tinggi.
   Contoh: .craft keju

*QUEST DAN EVENT*
1. .quest / .dailyquest / .event untuk melihat misi harian & mingguan.
2. .claimquest daily <id> / .claimquest weekly <id> untuk klaim hadiah quest.
3. Daily Quest: Panen harian, Tanam bibit, Kumpulkan uang, Beli item, Siram tanaman, Pupuk tanam, Panen hewan, Kasih makan hewan, Craft item, Check-in harian.
4. Weekly Quest: Panen besar, Tanam banyak, Kumpulkan uang besar, Craft banyak, Hewan banyak, Streak 7 hari, Item langka, Selesaikan quest.
5. Hadiah: Money, Diamond, XP, dan Item.

*ACHIEVEMENT & DAILY LOGIN*
1. .dailylogin / .login untuk klaim hadiah harian (streak 1-7 hari).
2. .achievement / .pencapaian untuk melihat daftar pencapaian.
3. 6 Achievement: Petani Pemula, Petani Master, Pecinta Hewan, Kaya Raya, Kolektor Berlian, Ahli Kerajinan.

*SEND ITEM, PROFIL, DAN PERINGKAT (SEMUA MEMBER)*
1. .senditem @user <nama barang> <jumlah> untuk mengirim item ke member lain.
   Contoh: .senditem @user bibit padi 10 atau .senditem @user voucher 5
2. .senddiamond @user <jumlah> (alias .senddm) untuk mengirim Diamond ke member lain.
   Contoh: .senddiamond @user 5
3. .profil @user atau .profile @user untuk melihat profil member lain (tanpa tag = profil sendiri).
4. .inv @user untuk melihat Inventory member lain.
5. .peringkat untuk melihat ringkasan semua peringkat (3 teratas).
6. .peringkat <kategori> untuk melihat 10 teratas.
   Kategori: money, diamond, level, xp, kekayaan, ladang, peternakan, achievement.

*OWNER*
1. .accall untuk mengaktifkan bot di semua grup.
2. .dellimit untuk mengurangi limit user.
3. .listlimit untuk melihat daftar limit.
4. .limitgrup untuk melihat limit member grup.
5. .limitgrup tag untuk menampilkan limit dengan tag member.
6. .addlimit allmember <jumlah> untuk menambah limit semua member.
7. .ceklimit untuk mengecek limit user.
8. .updatebot untuk mengirim informasi update.
9. .ajakgrup untuk mengirim link grup.
10. .restore <nama_file> untuk memulihkan database.
11. Backup otomatis setiap 6 jam dan menyimpan 7 backup terbaru.
12. .statusapi untuk mengecek status API.
13. .resetpercobaan untuk mereset kuota percobaan.
14. .addbl / .delbl / .listbl untuk mengelola blacklist grup.
15. .jatah @user untuk mengecek jatah member lain.
16. .upch / .upstiker untuk mengunggah media ke saluran.
17. Mendukung stiker, stiker bersuara, gambar, video, GIF, audio/VN, dan dokumen.
18. Pengelolaan market, item, harga, dan event.
19. Pengelolaan ekonomi game dan transaksi.
20. .addmoney @user <jumlah> untuk menambah Money.
21. .adddiamond @user <jumlah> untuk menambah Diamond.
22. .additem @user <nama barang> <jumlah> untuk menambah item.
23. .addvoucher @user <jumlah> untuk menambah Voucher.
24. .add<nama barang> @user <jumlah> untuk menambah barang Market tertentu.
   Contoh: .addpadi @user 100, .addpupuk @user 10, .addvoucher @user 5
25. DISTRIBUSI MASSAL: ganti @user dengan allmember untuk membagikan ke semua member grup tempat command dijalankan.
   .addvoucher allmember 50
   .adddiamond allmember 50
   .addpadi allmember 100
   .addpupuk allmember 10
   .additem allmember <nama barang> <jumlah>
   Berlaku untuk seluruh barang Market. Hanya member terdaftar di grup itu yang menerima, bot diabaikan, dan tiap member hanya menerima sekali per perintah.

*CATATAN*
- Inventory sekarang unlimited (tanpa batas kapasitas).
- Sistem level, XP, daily login, achievement, dan event sudah aktif.
- Contoh nama barang menggunakan bahasa Indonesia, bukan kode internal.
- Perintah dalam kurung () adalah alias/alternatif nama perintah.

RESBOT - MORE FEATURES COMING SOON`;

export const TEKS_VITUR_MENU = ISI_VITUR_BARU;

export const TEKS_VITUR_BARU = `*VITUR BARU*
*Update 2.2 by Reyy Syh*

${ISI_VITUR_BARU.replace('*UPDATE RESBOT 2.2*\n\n', '')}`;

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