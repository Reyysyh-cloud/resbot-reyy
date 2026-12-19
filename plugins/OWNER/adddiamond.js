import { resolveUser, updateUser } from '../../lib/users.js';
import { sendMessageWithMention } from '../../lib/utils.js';
import { bagikanKeSemuaMember } from '../../lib/distribusi.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command, senderLid, senderType, mentionedJid, isQuoted } =
    messageInfo;

  if (!content?.trim()) {
    const tex =
      `_⚠️ Format: *${prefix + command} tag 50*_\n\n` +
      `_💬 Contoh: *${prefix + command} @tag 50*_\n` +
      `_💬 Contoh: *${prefix + command} me 100*_\n` +
      `_💬 Atau reply pesan user lalu ketik: *${prefix + command} 100*_\n\n` +
      `_me = menambahkan diamond ke akun Anda sendiri_`;
    return sock.sendMessage(remoteJid, { text: tex }, { quoted: message });
  }

  // .adddiamond allmember 50: semua member grup ini
  if (/^allmember\s+\d+\s*$/i.test(content.trim())) {
    return bagikanKeSemuaMember(sock, messageInfo, 'diamond', parseInt(content.trim().split(/\s+/)[1], 10));
  }

  // Jumlah = kata terakhir (spasi ganda setelah mention tidak masalah).
  // Target = mention, atau pesan yang di-reply, atau kata pertama (me / username / nomor).
  const parts = content.trim().split(/\s+/);
  const rawDiamond = parts[parts.length - 1];
  const rawNumber =
    parts[0].toLowerCase() === 'me' && parts.length > 1
      ? 'me'
      : mentionedJid?.[0] || isQuoted?.sender || (parts.length > 1 ? parts[0] : null);

  if (!rawNumber || !rawDiamond) {
    return sock.sendMessage(
      remoteJid,
      {
        text: `_Masukkan format yang benar_\n\n_Contoh: *${prefix + command} @tag 50*_`,
      },
      { quoted: message },
    );
  }

  const diamondToAdd = parseInt(rawDiamond, 10);
  if (isNaN(diamondToAdd) || diamondToAdd <= 0) {
    return sock.sendMessage(
      remoteJid,
      {
        text: `⚠️ _Jumlah diamond harus berupa angka positif_\n\n_Contoh: *${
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
  // sehingga diamond masuk ke akun "hantu" dan bot tetap bilang berhasil.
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
  const newDiamond = (userData.diamond || 0) + diamondToAdd;

  const updated = updateUser(targetId, { diamond: newDiamond });
  if (!updated) {
    return sock.sendMessage(
      remoteJid,
      { text: `⚠️ _Gagal menambahkan diamond ke ${rawNumber}._` },
      { quoted: message },
    );
  }

  await sendMessageWithMention(
    sock,
    remoteJid,
    `✅ _Diamond berhasil ditambahkan ${diamondToAdd}._\n_Total diamond sekarang: ${newDiamond}_`,
    message,
    senderType,
  );
}

export default {
  handle,
  Commands: ['adddiamond'],
  OnlyPremium: false,
  OnlyOwner: true,
};