export const TEKS_VITUR_BARU = `┏━『 *VITUR BARU* 』
┃
┣⌬ *Fitur*
┣⌬ .cek — cek kualitas video
┣⌬ .sa — stiker bersuara (maks 30 detik)
┣⌬ .amfinder — cari preset TikTok, YouTube, saluran
┣⌬ .antikudeta — proteksi admin grup
┣⌬ .antimedia — hapus otomatis stiker dan foto jomok (admin grup)
┣⌬ .aturan — lihat aturan grup
┣⌬ .aturan set <teks> — atur aturan grup (admin)
┣⌬ .warn @user — beri peringatan, 3x dikeluarkan dari grup
┣⌬ .jomok — balas stiker/foto yang lolos, lalu ketik ini (admin)
┃
┣⌬ *Game*
┣⌬ .tebakblur — tebak gambar buram
┣⌬ .tebakpuzzle — tebak gambar yang diacak
┣⌬ .tebakemoji — tebak arti dari emoji
┣⌬ .susunkata — susun huruf jadi kata
┣⌬ .game / .games — buka menu game
┃
┣⌬ *Owner*
┣⌬ .accall — aktifkan semua grup
┣⌬ .dellimit — kurangi limit user
┣⌬ .listlimit — daftar limit semua user
┣⌬ .limitgrup — daftar limit member di grup ini saja
┣⌬ .limitgrup tag — sama, tapi member di-tag
┣⌬ .addlimit allmember <jumlah> — tambah limit semua member grup ini
┣⌬ .ceklimit — cek limit satu user
┣⌬ .updatebot — kirim info update ke user
┣⌬ .ajakgrup — kirim link grup ke user
┣⌬ .upch — upload VN ke saluran (reply audio)
<<<<<<< HEAD
┣⌬ .upstiker — upload stiker ke saluran, termasuk stiker bersuara (reply stiker + link/ID saluran)
=======
┣⌬ .upstiker — upload stiker ke saluran (reply stiker + link/ID saluran)
>>>>>>> 3ec180577c3d8b50fa1218fb1f7fc9ac73d8b9e0
┗━━━━━━━◧`;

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
