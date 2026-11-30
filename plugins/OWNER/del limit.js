import { findUser, updateUser } from '../../lib/users.js';
import { sendMessageWithMention } from '../../lib/utils.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command, senderLid, senderType } = messageInfo;

  if (!content?.trim()) {
    const tex =
      `_⚠️ Format: *${prefix + command} tag 5*_\n\n` +
      `_💬 Contoh: *${prefix + command} @tag 5*_\n` +
      `_💬 Contoh: *${prefix + command} me 3*_\n\n` +
      `_Mengurangi limit user. Limit tidak akan kurang dari 0._`;
    return sock.sendMessage(remoteJid, { text: tex }, { quoted: message });
  }

  const [rawNumber, rawLimit] = content.split(' ').map((s) => s.trim());

  if (!rawNumber || !rawLimit) {
    return sock.sendMessage(
      remoteJid,
      { text: `_Masukkan format yang benar_\n\n_Contoh: *${prefix + command} @tag 5*_` },
      { quoted: message },
    );
  }

  const limitToRemove = parseInt(rawLimit, 10);
  if (isNaN(limitToRemove) || limitToRemove <= 0) {
    return sock.sendMessage(
      remoteJid,
      { text: `⚠️ _Jumlah limit harus berupa angka positif_\n\n_Contoh: *${prefix + command} @tag 5*_` },
      { quoted: message },
    );
  }

  const targetId = rawNumber.toLowerCase() === 'me' ? senderLid : rawNumber;
  if (!targetId) {
    return sock.sendMessage(
      remoteJid,
      { text: `⚠️ _Target tidak valid, tidak bisa mengenali akun Anda._` },
      { quoted: message },
    );
  }

  const dataUsers = await findUser(targetId);
  const userData = Array.isArray(dataUsers) ? dataUsers[1] : null;

  if (!userData) {
    return sock.sendMessage(
      remoteJid,
      { text: `⚠️ _Pengguna dengan id ${rawNumber} tidak ditemukan._` },
      { quoted: message },
    );
  }

  const limitBaru = Math.max(0, (Number(userData.limit) || 0) - limitToRemove);

  await updateUser(targetId, { limit: limitBaru });

  await sendMessageWithMention(
    sock,
    remoteJid,
    `✅ _Limit berhasil dikurangi ${limitToRemove}, sisa limit: ${limitBaru}_`,
    message,
    senderType,
  );
}

export default {
  handle,
  Commands: ['dellimit'],
  OnlyPremium: false,
  OnlyOwner: true,
};
