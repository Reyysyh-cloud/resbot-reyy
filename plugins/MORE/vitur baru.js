export const TEKS_VITUR_BARU = `┏━『 *VITUR BARU* 』
┃
┣⌬ *Update V5.5.1*
┣⌬ .play & .playvid — cari YouTube lebih cepat (~1 detik), API Autoresbot jadi cadangan
┣⌬ .yts & .ytsearch — kembali normal
┣⌬ .sa — lebih cepat dan lancar, audio sampai 30 detik
┣⌬ Perbaikan audio stiker .sa, log console .sa / .wm lebih rapi
┣⌬ .upch (Owner) — upload media langsung ke Saluran WhatsApp
┣⌬ Chat pribadi khusus owner & premium — user lain diperingatkan 3x, lalu diblokir otomatis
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
┣⌬ .hdvideo — perjelas video (maks 60 detik; .hdvideo doc = kirim sebagai dokumen)
┣⌬ .addbl / .delbl / .listbl — blacklist grup agar dilewati .jpm dan .jpmtag (owner)
┣⌬ .jomok — balas stiker/foto yang lolos, lalu ketik ini (admin)
┣⌬ .bukanjomok — batalkan stiker/foto yang salah ditandai jomok (admin)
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
┣⌬ .upch / .upstiker — upload media ke saluran: stiker (termasuk bersuara), gambar, video, GIF, audio/VN, dokumen (reply media + link/ID saluran)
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
