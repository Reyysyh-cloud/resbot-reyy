import ApiAutoresbotModule from 'api-autoresbot';
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;

import config from '../../config.js';
import { getProfilePictureUrl } from '../../lib/cache.js';
import { sendImageAsSticker } from '../../lib/exif.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, sender, content, isQuoted, prefix, command, pushName } = messageInfo;

  try {
    const text = content && content.trim() !== '' ? content : (isQuoted?.text ?? null);

    if (!text) {
      await sock.sendMessage(
        remoteJid,
        {
          text: `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${prefix + command} resbot*_`,
        },
        { quoted: message },
      );
      return;
    }

    await sock.sendMessage(remoteJid, {
      react: { text: '⏰', key: message.key },
    });

    const ppUser = await getProfilePictureUrl(sock, sender);

    const api = new ApiAutoresbot(config.APIKEY);
    const buffer = await api.getBuffer('/api/maker/qc2', {
      name: pushName,
      pp: ppUser,
      text: text,
    });

    const options = {
      packname: config.sticker_packname,
      author: config.sticker_author,
    };

    await sendImageAsSticker(sock, remoteJid, buffer, options, message);
  } catch (error) {
    console.log(error);
    const errorMessage = `Maaf, terjadi kesalahan saat memproses permintaan Anda. Coba lagi nanti.\n\nError: ${error.message}`;
    await sock.sendMessage(
      remoteJid,
      {
        text: errorMessage,
      },
      { quoted: message },
    );
  }
}

export default {
  handle,
  Commands: ['qc2'],
  OnlyPremium: false,
  OnlyOwner: false,
};
