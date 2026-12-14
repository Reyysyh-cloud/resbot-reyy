import { findUser, updateUser } from '../../lib/users.js';
import { sendMessageWithMention } from '../../lib/utils.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command, senderLid, senderType, mentionedJid, isQuoted } =
    messageInfo;

  if (!content?.trim()) {
    const tex =
      `_⚠️ Format: *${prefix + command} tag 50*_\n\n` +
      `_💬 Contoh: *${prefix + command} @tag 50*_\n` +
      `_💬 Contoh: *${prefix + command} me 100*_\n\n` +
      `_me = menambahkan money ke akun Anda sendiri_`;
    return sock.sendMessage(remoteJid, { text: tex }, { quoted: message });
  }

  // Jumlah = kata terakhir (spasi ganda setelah mention tidak masalah).
  // Target = mention, atau pesan yang di-reply, atau kata pertama (me / nomor).
  const parts = content.trim().split(/\s+/);
  const rawMoney = parts[parts.length - 1];
  const rawNumber =
    parts[0].toLowerCase() === 'me' && parts.length > 1
      ? 'me'
      : mentionedJid?.[0] || isQuoted?.sender || (parts.length > 1 ? parts[0] : null);

  if (!rawNumber || !rawMoney) {
    return sock.sendMessage(
      remoteJid,
      {
        text: `_Masukkan format yang benar_\n\n_Contoh: *${prefix + command} @tag 50*_`,
      },
      { quoted: message },
    );
  }

  const moneyToAdd = parseInt(rawMoney, 10);
  if (isNaN(moneyToAdd) || moneyToAdd <= 0) {
    return sock.sendMessage(
      remoteJid,
      {
        text: `⚠️ _Jumlah money harus berupa angka positif_\n\n_Contoh: *${
          prefix + command
        } @tag 50*_`,
      },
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
  const userData = Array.isArray(dataUsers) ? dataUsers[1] : {};

  const updated = await updateUser(targetId, {
    money: (userData.money || 0) + moneyToAdd,
  });

  if (!updated) {
    return sock.sendMessage(
      remoteJid,
      { text: `⚠️ _Pengguna dengan id ${rawNumber} tidak ditemukan._` },
      { quoted: message },
    );
  }

  await sendMessageWithMention(
    sock,
    remoteJid,
    `✅ _Money berhasil ditambahkan ${moneyToAdd}._`,
    message,
    senderType,
  );
}

export default {
  handle,
  Commands: ['addmoney'],
  OnlyPremium: false,
  OnlyOwner: true,
};
