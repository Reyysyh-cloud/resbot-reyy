import ApiAutoresbotModule from 'api-autoresbot';
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;

import config from '../../config.js';
import mess from '../../strings.js';
import { logCustom } from '../../lib/logger.js';

const MAKS_KARAKTER = 3000;

function bacaGalatApi(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return 'Balasan API kosong';
  if (buffer[0] !== 0x7b) return null;

  try {
    const data = JSON.parse(buffer.toString('utf8'));
    return data?.message || 'API menolak permintaan';
  } catch {
    return null;
  }
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, isQuoted, prefix, command } = messageInfo;

  try {
    const teks = content && content.trim() !== '' ? content : (isQuoted?.text ?? null);

    if (!teks || !teks.trim()) {
      await sock.sendMessage(
        remoteJid,
        {
          text:
            `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${prefix + command} console.log('halo')*_` +
            `\n\n_Bisa juga dengan membalas sebuah pesan berisi kode._`,
        },
        { quoted: message },
      );
      return;
    }

    if (teks.length > MAKS_KARAKTER) {
      await sock.sendMessage(
        remoteJid,
        {
          text: `_⚠️ Teks terlalu panjang (${teks.length} karakter)._\n\n_Maksimal *${MAKS_KARAKTER}* karakter._`,
        },
        { quoted: message },
      );
      return;
    }

    await sock.sendMessage(remoteJid, {
      react: { text: '⏰', key: message.key },
    });

    const api = new ApiAutoresbot(config.APIKEY);
    const buffer = await api.getBuffer('/api/maker/carbon', {
      text: encodeURIComponent(teks),
    });

    const galat = bacaGalatApi(buffer);
    if (galat) throw new Error(galat);

    await sock.sendMessage(
      remoteJid,
      { image: buffer, caption: mess.general.success },
      { quoted: message },
    );
  } catch (error) {
    console.error('Kesalahan di fungsi handle:', error);
    logCustom('info', content, `ERROR-COMMAND-${command}.txt`);

    const errorMessage = error.message || 'Terjadi kesalahan tak dikenal.';
    await sock.sendMessage(
      remoteJid,
      { text: `_Error: ${errorMessage}_` },
      { quoted: message },
    );
  }
}

export default {
  handle,
  Commands: ['carbon'],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
