import fs from 'fs';
import path from 'path';
import { downloadQuotedMedia, extractMedia, getContextInfo } from '../../lib/utils.js';

const POLA_LINK = /whatsapp\.com\/channel\/([A-Za-z0-9]+)/i;

async function handle(sock, messageInfo) {
  const { remoteJid, message, fullText } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  try {
    const newsletter = sock.zapo?.newsletter;
    if (!newsletter) return balas('❌ _Fitur saluran tidak tersedia di koneksi bot ini._');

    const quoted = getContextInfo(message)?.quotedMessage;
    const media = quoted ? extractMedia(quoted) : null;
    if (!media || media.mediaType !== 'audio') {
      return balas(
        '⚠️ _Reply audio atau VN yang mau diunggah, lalu ketik .upch <link saluran>._\n\n_Contoh:_ _.upch https://whatsapp.com/channel/xxxxxxxxxxxx_',
      );
    }

    const link = String(fullText || '').match(POLA_LINK);
    if (!link) {
      return balas('⚠️ _Link saluran tidak valid._\n\n_Contoh:_ _.upch https://whatsapp.com/channel/xxxxxxxxxxxx_');
    }

    await sock.sendMessage(remoteJid, { react: { text: '⏰', key: message.key } });

    let info;
    try {
      info = await newsletter.fetchByInvite(link[1], { viewRole: 'GUEST' });
    } catch (err) {
      console.warn('[UPCH] Saluran tidak ditemukan:', err.message);
    }
    if (!info?.jid) {
      return balas('❌ _Saluran tidak ditemukan. Pastikan link saluran benar._');
    }

    const namaFile = await downloadQuotedMedia(message);
    if (!namaFile) return balas('❌ _Gagal mengunduh audio yang di-reply._');

    const filePath = path.join(process.cwd(), 'tmp', namaFile);
    try {
      const buffer = fs.readFileSync(filePath);
      await newsletter.send(info.jid, {
        type: 'audio',
        media: buffer,
        mimetype: media.mediaMessage?.mimetype || 'audio/ogg; codecs=opus',
        ptt: true,
      });
    } finally {
      fs.promises.unlink(filePath).catch(() => {});
    }

    return balas(`✅ _Audio berhasil diunggah ke saluran ${info.name || ''}._`.replace(' ._', '._'));
  } catch (error) {
    console.error('Error upch:', error?.message || error);
    return balas(`❌ _Gagal mengunggah audio ke saluran._\n${error?.message || ''}`);
  }
}

export default {
  handle,
  Commands: ['upch'],
  OnlyPremium: false,
  OnlyOwner: true,
};
