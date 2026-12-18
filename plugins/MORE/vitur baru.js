const ISI_VITUR_BARU = `*VITUR BARU*

*Update 1.5*
1. .bantuan / .help / .support untuk membuka panduan Help & Support RESBOT.
2. Bantuan otomatis. RESBOT mendeteksi keluhan atau kendala penggunaan fitur tanpa harus mengetik .bantuan.
3. Bantuan limit. Panduan untuk mengecek dan mengatasi kendala jatah pemakaian.
4. Eskalasi bantuan. Kendala yang belum terselesaikan diteruskan ke Owner dan Admin Grup.

*Fitur User (semua member)*
1. .cek untuk mengecek kualitas video.
2. .sa untuk membuat stiker bersuara, maksimal 30 detik.
3. .amfinder untuk mencari preset TikTok, YouTube, dan saluran.
4. .hdvideo untuk memperjelas video, maksimal 60 detik. Gunakan .hdvideo doc untuk mengirim hasil sebagai dokumen.
5. .aturan untuk melihat aturan grup.
6. .order <jumlah_hari> untuk memesan sewa bot, menunggu konfirmasi Owner.
7. .jatah untuk mengecek sisa jatah pemakaian dalam mode percobaan.
8. Antiflood. Jika member mengirim lebih dari 5 pesan dalam 3 detik di grup, bot otomatis membisukan member selama 5 menit.

*Fitur Admin Grup*
1. .antimedia untuk menghapus otomatis stiker dan foto jomok.
2. .aturan set <teks> untuk mengatur aturan grup.
3. .warn @user untuk memberi peringatan. Jika mencapai 3 peringatan, member dikeluarkan dari grup.
4. .listwarn untuk melihat daftar peringatan member.
5. .delwarn @user untuk menghapus peringatan member, termasuk peringatan antimedia.
6. .jomok untuk menandai stiker atau foto yang lolos. Balas media tersebut lalu ketik perintah ini.
7. .bukanjomok untuk membatalkan media yang salah ditandai jomok.
8. .antikudeta untuk mengaktifkan proteksi admin grup, khusus pembuat grup.

*Game*
1. .tebakblur untuk menebak gambar buram.
2. .tebakpuzzle untuk menebak gambar yang diacak.
3. .tebakemoji untuk menebak arti emoji.
4. .susunkata untuk menyusun huruf menjadi kata.
5. .game / .games untuk membuka menu game.

*Owner*
1. .accall untuk mengaktifkan bot di semua grup.
2. .dellimit untuk mengurangi limit user.
3. .listlimit untuk melihat daftar limit semua user.
4. .limitgrup untuk melihat daftar limit member di grup ini saja.
5. .limitgrup tag untuk menampilkan daftar limit sambil menandai member.
6. .addlimit allmember <jumlah> untuk menambah limit semua member grup ini.
7. .ceklimit untuk mengecek limit satu user.
8. .updatebot untuk mengirim info update ke user.
9. .ajakgrup untuk mengirim link grup ke user.
10. .restore <nama_file> untuk memulihkan database dari backup. Backup otomatis setiap 6 jam dan menyimpan 7 backup terbaru.
11. .statusapi untuk mengecek latensi dan status API, seperti YouTube dan Remini.
12. .resetpercobaan untuk mereset kuota percobaan satu user atau semua user.
13. .addbl / .delbl / .listbl untuk mengelola blacklist grup agar dilewati .jpm dan .jpmtag.
14. .jatah @user untuk melihat sisa jatah user lain. Bisa juga dengan membalas pesannya.
15. .upch / .upstiker untuk mengunggah media ke saluran. Mendukung stiker termasuk stiker bersuara, gambar, video, GIF, audio/VN, dan dokumen. Balas media lalu sertakan link atau ID saluran.`;

export const TEKS_VITUR_MENU = ISI_VITUR_BARU;

export const TEKS_VITUR_BARU = `*VITUR BARU*

*Update 1.5 by Reyy Syh*
${ISI_VITUR_BARU.split('*Update 1.5*\n')[1]}`;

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
