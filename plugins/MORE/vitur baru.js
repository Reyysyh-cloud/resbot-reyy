
const ISI_VITUR_BARU = `*UPDATE RESBOT 1.5*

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
1. .antimedia untuk menghapus otomatis stiker dan foto jomok.
2. .aturan set <teks> untuk mengatur aturan grup.
3. .warn @user untuk memberi peringatan kepada member.
4. Member dengan 3 peringatan dapat dikeluarkan dari grup.
5. .listwarn untuk melihat daftar peringatan.
6. .delwarn @user untuk menghapus peringatan.
7. .jomok untuk menandai stiker atau foto yang lolos dari filter.
8. .bukanjomok untuk membatalkan tanda jomok.
9. .antikudeta untuk mengaktifkan proteksi admin grup. Khusus pembuat grup.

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
5. Random Item sebagai hadiah kejutan.
6. Mini Quest dengan hadiah tambahan.
7. Hint dan jokes berdasarkan level.

*MARKET DAN SHOP*
1. .market untuk membuka market.
2. .shop untuk melihat toko.
3. .buy untuk membeli barang.
4. .sell untuk menjual barang.
5. Sistem Money dan Diamond.
6. Item, potion, dan equipment.
7. Inventory untuk menyimpan barang.
8. Riwayat transaksi market.

*DIAMOND SYSTEM*
1. Diamond sebagai mata uang premium.
2. Diamond dari quest dan event.
3. Item khusus yang hanya bisa dibeli dengan Diamond.
4. Diamond sebagai hadiah pencapaian.

*PETERNAKAN*
1. .farm / .ternak untuk membuka peternakan.
2. Membeli ayam, bebek, sapi, kambing, dan hewan lainnya.
3. Memberi makan dan merawat hewan.
4. Mengumpulkan telur, susu, wol, dan hasil ternak.
5. Menjual hewan dan hasil peternakan.
6. Meningkatkan kapasitas kandang.

*LADANG DAN PERKEBUNAN*
1. .ladang untuk melihat lahan.
2. .tanam untuk menanam bibit.
3. .siram untuk menyiram tanaman.
4. .pupuk untuk memberi pupuk.
5. .panen untuk mengambil hasil tanaman.
6. Menjual hasil panen.
7. Membeli dan meningkatkan lahan.

*CRAFTING DAN PRODUKSI*
1. .craft untuk membuat barang.
2. .resep untuk melihat resep.
3. .produksi untuk mengolah bahan.
4. Mengubah hasil pertanian dan peternakan menjadi barang bernilai lebih tinggi.

*QUEST DAN EVENT*
1. .quest untuk melihat misi.
2. Daily Quest.
3. Weekly Quest.
4. Quest peternakan dan perkebunan.
5. Hadiah Money, Diamond, XP, dan Item.
6. Event dengan hadiah terbatas.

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

*CATATAN*
Daftar Game Reward, Diamond, Peternakan, Ladang, Crafting, dan sebagian Quest merupakan rencana pengembangan. Perintahnya belum tentu aktif sampai implementasi selesai.

RESBOT - MORE FEATURES COMING SOON`;

export const TEKS_VITUR_MENU = ISI_VITUR_BARU;

export const TEKS_VITUR_BARU = `*VITUR BARU*
*Update 1.5 by Reyy Syh*

${ISI_VITUR_BARU.replace('*UPDATE RESBOT 1.5*\n\n', '')}`;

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
