export const TEKS_VITUR_BARU = `*VITUR BARU*

*Update V5.5.1*
1. .play & .playvid — cari YouTube lebih cepat (~1 detik), API Autoresbot jadi cadangan
2. .yts & .ytsearch — kembali normal
3. .sa — lebih cepat dan lancar, audio sampai 30 detik
4. Perbaikan audio stiker .sa, log console .sa / .wm lebih rapi
5. .upch (Owner) — upload media langsung ke Saluran WhatsApp
6. Chat pribadi khusus owner & premium — user lain diperingatkan 3x, lalu diblokir otomatis

*Fitur User (semua member)*
1. .cek — cek kualitas video
2. .sa — stiker bersuara (maks 30 detik)
3. .amfinder — cari preset TikTok, YouTube, saluran
4. .hdvideo — perjelas video (maks 60 detik; .hdvideo doc = kirim sebagai dokumen)
5. .aturan — lihat aturan grup
6. .order <jumlah_hari> — pesan sewa bot, menunggu konfirmasi owner
7. .jatah — cek sisa jatah pemakaian (mode percobaan)
8. Antiflood — kirim lebih dari 5 pesan dalam 3 detik di grup, otomatis dibisukan 5 menit

*Fitur Admin Grup*
1. .antimedia — hapus otomatis stiker dan foto jomok
2. .aturan set <teks> — atur aturan grup
3. .warn @user — beri peringatan, 3x dikeluarkan dari grup
4. .listwarn — daftar peringatan member
5. .delwarn @user — hapus peringatan member (termasuk peringatan antimedia)
6. .jomok — balas stiker/foto yang lolos, lalu ketik ini
7. .bukanjomok — batalkan stiker/foto yang salah ditandai jomok
8. .antikudeta — proteksi admin grup (khusus pembuat grup)

*Game*
1. .tebakblur — tebak gambar buram
2. .tebakpuzzle — tebak gambar yang diacak
3. .tebakemoji — tebak arti dari emoji
4. .susunkata — susun huruf jadi kata
5. .game / .games — buka menu game

*Owner*
1. .accall — aktifkan semua grup
2. .dellimit — kurangi limit user
3. .listlimit — daftar limit semua user
4. .limitgrup — daftar limit member di grup ini saja
5. .limitgrup tag — sama, tapi member di-tag
6. .addlimit allmember <jumlah> — tambah limit semua member grup ini
7. .ceklimit — cek limit satu user
8. .updatebot — kirim info update ke user
9. .ajakgrup — kirim link grup ke user
10. .restore <nama_file> — pulihkan database dari backup (backup otomatis tiap 6 jam, simpan 7 terbaru)
11. .statusapi — cek latensi dan status API (YouTube, Remini, dll.)
12. .resetpercobaan — reset kuota percobaan satu user / semua user
13. .addbl / .delbl / .listbl — blacklist grup agar dilewati .jpm dan .jpmtag
14. .jatah @user — lihat sisa jatah user lain (atau balas pesannya)
15. .upch / .upstiker — upload media ke saluran: stiker (termasuk bersuara), gambar, video, GIF, audio/VN, dokumen (reply media + link/ID saluran)`;

async function handle(sock, messageInfo) {
  const { remoteJid, message } = messageInfo;
  return await sock.sendMessage(remoteJid, { text: TEKS_VITUR_BARU }, { quoted: message });
}

export default {
  handle,
  Commands: ['vitur'],
  OnlyPremium: false,
  OnlyOwner: false,
};
