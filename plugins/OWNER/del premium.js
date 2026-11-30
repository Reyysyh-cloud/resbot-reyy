import { findUser, updateUser } from '../../lib/users.js';
import { sendMessageWithMention } from '../../lib/utils.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, sender, content, prefix, command, senderType } = messageInfo;

  try {
    if (!content || content.trim() === '') {
      const tex = `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${prefix + command} 628xxxxxxxxxx*_`;
      return await sock.sendMessage(remoteJid, { text: tex }, { quoted: message });
    }

    let nomorHp = content;

    if (!nomorHp) {
      const tex = '_Pastikan format yang benar : .delprem 628xxxxxxxxxx_';
      return await sock.sendMessage(remoteJid, { text: tex }, { quoted: message });
    }

    nomorHp = nomorHp.replace(/\D/g, '');

    let dataUsers = await findUser(nomorHp);

    if (!dataUsers) {
      return await sock.sendMessage(
        remoteJid,
        { text: 'tidak ada user di temukan' },
        { quoted: message },
      );
    }

    const [docId, userData] = dataUsers;

    userData.premium = null;

    await updateUser(nomorHp, userData);

    const responseText = `_Pengguna_ @${nomorHp.split('@')[0]} _telah di hapus dari premium:_`;

    await sendMessageWithMention(sock, remoteJid, responseText, message, senderType);
  } catch (error) {
    console.error('Error processing premium addition:', error);

    await sock.sendMessage(
      remoteJid,
      {
        text: 'Terjadi kesalahan saat memproses data. Silakan coba lagi nanti.',
      },
      { quoted: message },
    );
  }
}

export default {
  handle,
  Commands: ['delprem', 'delpremium'],
  OnlyPremium: false,
  OnlyOwner: true,
};
