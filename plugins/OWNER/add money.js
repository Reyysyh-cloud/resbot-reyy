import { resolveUser, updateUser } from '../../lib/users.js';
import { sendMessageWithMention } from '../../lib/utils.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command, senderLid, senderType, mentionedJid, isQuoted } =
    messageInfo;

  if (!content?.trim()) {
    const tex =
      `_⚠️ Format: *${prefix + command} tag 50*_\n\n` +
      `_💬 Contoh: *${prefix + command} @tag 50*_\n` +
      `_💬 Contoh: *${prefix + command} me 100*_\n` +
      `_💬 Atau reply pesan user lalu ketik: *${prefix + command} 100*_\n\n` +
      `_me = menambahkan money ke akun Anda sendiri_`;
    return sock.sendMessage(remoteJid, { text: tex }, { quoted: message });
  }

  // Jumlah = kata terakhir (spasi ganda setelah mention tidak masalah).
  // Target = mention, atau pesan yang di-reply, atau kata pertama (me / username / nomor).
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

  // PENTING: pakai resolveUser (hanya mencari), BUKAN findUser.
  // findUser akan membuat akun baru otomatis kalau tidak ketemu,
  // sehingga money masuk ke akun "hantu" dan bot tetap bilang berhasil.
  const found = resolveUser(targetId);
  if (!found) {
    return sock.sendMessage(
      remoteJid,
      {
        text:
          `⚠️ _User *${rawNumber}* tidak ditemukan di database._\n\n` +
          `_Gunakan @tag atau reply pesan user tersebut. ` +
          `Pastikan user sudah pernah chat dengan bot._`,
      },
      { quoted: message },
    );
  }

  const userData = found[1] || {};
  const newMoney = (userData.money || 0) + moneyToAdd;

  const updated = updateUser(targetId, { money: newMoney });
  if (!updated) {
    return sock.sendMessage(
      remoteJid,
      { text: `⚠️ _Gagal menambahkan money ke ${rawNumber}._` },
      { quoted: message },
    );
  }

  await sendMessageWithMention(
    sock,
    remoteJid,
    `✅ _Money berhasil ditambahkan ${moneyToAdd}._\n_Total money sekarang: ${newMoney}_`,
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
