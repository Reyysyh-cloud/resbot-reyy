import ApiAutoresbotModule from 'api-autoresbot';
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;

import config from '../../config.js';
import { sendImageAsSticker } from '../../lib/exif.js';
import { logCustom } from '../../lib/logger.js';

const ENDPOINT = {
  attp: '/api/maker/attp',
  attp2: '/api/maker/attp2',
  attp3: '/api/maker/attp3',
};

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, isQuoted, prefix, command } = messageInfo;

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

    const endpoint = ENDPOINT[String(command).toLowerCase()] ?? ENDPOINT.attp;

    const api = new ApiAutoresbot(config.APIKEY);
    const buffer = await api.getBuffer(endpoint, { text: encodeURIComponent(text.trim()) });

    const options = {
      packname: config.sticker_packname,
      author: config.sticker_author,
    };

    await sendImageAsSticker(sock, remoteJid, buffer, options, message);
  } catch (error) {
    logCustom('info', content, `ERROR-COMMAND-${command}.txt`);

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
  Commands: Object.keys(ENDPOINT),
  MenuCommands: 'all',
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
