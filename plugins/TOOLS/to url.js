import { downloadQuotedMedia, downloadMedia, reply } from '../../lib/utils.js';
import { uploadImageFile, logShort } from '../../lib/uploader.js';
import fs from 'fs-extra';
import path from 'path';

async function handle(sock, messageInfo) {
  const { m, remoteJid, message, isQuoted, type, content, prefix, command } = messageInfo;
  try {
    const mediaType = isQuoted ? isQuoted.type : type;
    if (mediaType !== 'image' && mediaType !== 'sticker') {
      return await reply(m, `⚠️ _Kirim/Balas gambar/sticker dengan caption *${prefix + command}*_`);
    }

    await sock.sendMessage(remoteJid, {
      react: { text: '⏰', key: message.key },
    });

    const media = isQuoted ? await downloadQuotedMedia(message) : await downloadMedia(message);
    const mediaPath = path.join('tmp', media);

    if (!fs.existsSync(mediaPath)) {
      throw new Error('File media tidak ditemukan setelah diunduh.');
    }

    const url = await uploadImageFile(mediaPath, {
      convert: false,
      label: 'TOURL',
    });

    await reply(
      m,
      `_✅ Upload sukses!_
📎 *Link*: ${url}

_File ini akan otomatis kadaluarsa 1 minggu setelah diunggah. Namun, jika file diakses lagi sebelum kadaluarsa, masa aktifnya akan otomatis diperpanjang 1 minggu ke depan._`,
    );
  } catch (error) {
    const detail = error?.serverMessage || error?.message || String(error);
    logShort('TOURL', `Error: ${detail}`, error);

    const label = error?.serverMessage ? 'Respon server' : 'Detail';
    await sock.sendMessage(
      remoteJid,
      { text: `❌ Gagal mengupload file.\n\n*${label}:* ${detail}` },
      { quoted: message },
    );
  }
}
export default {
  handle,
  Commands: ['tourl'],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
