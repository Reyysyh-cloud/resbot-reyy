import fs from 'fs';
import path from 'path';
import { downloadQuotedMedia, extractMedia, getContextInfo } from '../../lib/utils.js';

const POLA_LINK = /whatsapp\.com\/channel\/([A-Za-z0-9]+)/i;
const POLA_JID = /(\d+@newsletter)/i;

const CONTOH =
  '_Contoh:_\n_.upstiker https://whatsapp.com/channel/xxxxxxxxxxxx_\n_.upstiker 120363xxxxxxxxxxxx@newsletter_';

function stikerAnimasi(buffer, mediaMessage) {
  if (mediaMessage?.isAnimated) return true;
  if (buffer.length > 21 && buffer.toString('ascii', 12, 16) === 'VP8X' && (buffer[20] & 0x02) !== 0) {
    return true;
  }
  return buffer.includes(Buffer.from('ANIM'));
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, fullText } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  try {
    const newsletter = sock.zapo?.newsletter;
    if (!newsletter) return balas('❌ _Fitur saluran tidak tersedia di koneksi bot ini._');

    const quoted = getContextInfo(message)?.quotedMessage;
    const media = quoted ? extractMedia(quoted) : null;
    if (!media || media.mediaType !== 'sticker') {
      return balas(
        `⚠️ _Reply stiker yang mau diunggah, lalu ketik .upstiker <link saluran>._\n\n${CONTOH}`,
      );
    }

    const teks = String(fullText || '');
    const link = teks.match(POLA_LINK);
    const jidLangsung = teks.match(POLA_JID);
    if (!link && !jidLangsung) {
      return balas(`⚠️ _Link atau ID saluran tidak valid._\n\n${CONTOH}`);
    }

    await sock.sendMessage(remoteJid, { react: { text: '⏰', key: message.key } });

    let tujuan = jidLangsung?.[1];
    let namaSaluran = '';
    if (!tujuan) {
      let info;
      try {
        info = await newsletter.fetchByInvite(link[1], { viewRole: 'GUEST' });
      } catch (err) {
        console.warn('[UPSTIKER] Saluran tidak ditemukan:', err.message);
      }
      if (!info?.jid) {
        return balas('❌ _Saluran tidak ditemukan. Pastikan link saluran benar._');
      }
      tujuan = info.jid;
      namaSaluran = info.name || '';
    }

    const namaFile = await downloadQuotedMedia(message);
    if (!namaFile) return balas('❌ _Gagal mengunduh stiker yang di-reply._');

    const filePath = path.join(process.cwd(), 'tmp', namaFile);
    try {
      const buffer = fs.readFileSync(filePath);
      const animasi = stikerAnimasi(buffer, media.mediaMessage);
      const isi = { type: 'sticker', media: buffer, mimetype: 'image/webp' };

      try {
        await newsletter.send(tujuan, animasi ? { ...isi, isAnimated: true } : isi);
      } catch (err) {
        // Kalau flag animasi ditolak, kirim ulang tanpa flag.
        if (!animasi) throw err;
        console.warn('[UPSTIKER] Kirim dengan isAnimated gagal, coba tanpa flag:', err.message);
        await newsletter.send(tujuan, isi);
      }
    } finally {
      fs.promises.unlink(filePath).catch(() => {});
    }

    return balas(`✅ _Stiker berhasil diunggah ke saluran ${namaSaluran}._`.replace(' ._', '._'));
  } catch (error) {
    console.error('Error upstiker:', error?.message || error);
    return balas(`❌ _Gagal mengunggah stiker ke saluran._\n${error?.message || ''}`);
  }
}

export default {
  handle,
  Commands: ['upstiker', 'upchstiker'],
  OnlyPremium: false,
  OnlyOwner: true,
};
