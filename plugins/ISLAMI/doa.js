import ApiAutoresbotModule from 'api-autoresbot';
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;

import config from '../../config.js';
import { logCustom } from '../../lib/logger.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, prefix, command, content } = messageInfo;

  try {
    await sock.sendMessage(remoteJid, {
      react: { text: '⏰', key: message.key },
    });

    const api = new ApiAutoresbot(config.APIKEY);

    const endpoint = content ? '/api/doa' : '/api/doa/random';
    const params = content ? { q: content } : {};
    const response = await api.get(endpoint, params);

    if (response?.data?.length) {
      const doaInfo = response.data[0];
      console.log(doaInfo);
      const msgNiatSholat = `_*${doaInfo.doa}*_

${doaInfo.ayat ? `_${doaInfo.ayat}_` : ''}
${doaInfo.latin ? `_${doaInfo.latin}_` : ''}
_${doaInfo.artinya}_`;

      await sock.sendMessage(remoteJid, { text: msgNiatSholat }, { quoted: message });
    } else {
      logCustom('info', content, `ERROR-COMMAND-${command}.txt`);
      const notFoundMessage =
        `_Doa *${content || 'yang Anda cari'}* tidak ditemukan._\n` +
        `_Coba gunakan kata kunci yang lebih spesifik atau pendek._\n\n` +
        `_Misalnya: *${prefix + command} tidur*._`;
      await sock.sendMessage(remoteJid, { text: notFoundMessage }, { quoted: message });
    }
  } catch (error) {
    console.error('Error saat memanggil API doa:', error);
    logCustom('info', content, `ERROR-COMMAND-${command}.txt`);

    const errorMessage = `Maaf, terjadi kesalahan saat memproses permintaan Anda. Coba lagi nanti.\n\nDetail Kesalahan: ${error.message}`;
    await sock.sendMessage(remoteJid, { text: errorMessage }, { quoted: message });
  }
}

export default {
  handle,
  Commands: ['doa'],
  OnlyPremium: false,
  OnlyOwner: false,
};
