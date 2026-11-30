import { getContextInfo, extractMedia } from '../../lib/utils.js';
import { ambilHash, tambahBan, hapusBan } from '../../lib/banMedia.js';

const JENIS_TEKS = { sticker: 'Stiker', audio: 'VN' };

async function handle(sock, messageInfo) {
  const { remoteJid, message, command } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  const perintah = String(command || '').replace(/^\W+/, '').toLowerCase();

  const quoted = getContextInfo(message)?.quotedMessage;
  if (!quoted) {
    return balas(`⚠️ _Reply stiker atau VN yang mau di-${perintah === 'unbanstiker' ? 'cabut ban-nya' : 'ban'}, lalu ketik .${perintah}._`);
  }

  const media = extractMedia(quoted);
  if (!media || !JENIS_TEKS[media.mediaType]) {
    return balas('⚠️ _Yang di-reply harus stiker atau VN (audio)._');
  }

  const hash = ambilHash(media.mediaMessage);
  if (!hash) return balas('❌ _Gagal membaca fingerprint file._');

  if (perintah === 'unbanstiker') {
    const dicabut = hapusBan(hash);
    return balas(dicabut ? '✅ _Ban dicabut._' : '⚠️ _File ini tidak ada di daftar ban._');
  }

  tambahBan(hash, media.mediaType, messageInfo.sender);
  return balas(
    `✅ _${JENIS_TEKS[media.mediaType]} ini sudah di-ban. Setiap pengiriman ulang akan dihapus otomatis._`,
  );
}

export default {
  handle,
  Commands: ['banstiker', 'unbanstiker'],
  OnlyPremium: false,
  OnlyOwner: true,
};
