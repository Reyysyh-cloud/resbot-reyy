import { findUser } from '../../lib/users.js';

const LIMIT_MAKS = 10;

function nomorDariAliases(aliases) {
  const list = Array.isArray(aliases) ? aliases : [];
  const wa = list.find((a) => /@s\.whatsapp\.net$/.test(String(a)));
  if (wa) return String(wa).split('@')[0];
  const angka = list
    .map((a) => String(a).replace(/\D/g, ''))
    .find((d) => d.length >= 8 && d.length <= 15);
  return angka || null;
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command, senderLid } = messageInfo;

  const rawTarget = content?.trim().split(/\s+/)[0];

  if (!rawTarget) {
    return sock.sendMessage(
      remoteJid,
      {
        text:
          `_⚠️ Format: *${prefix + command} @tag*_\n\n` +
          `_💬 Contoh: *${prefix + command} @tag*_\n` +
          `_💬 Contoh: *${prefix + command} me*_`,
      },
      { quoted: message },
    );
  }

  const targetId = rawTarget.toLowerCase() === 'me' ? senderLid : rawTarget;

  try {
    const dataUsers = await findUser(targetId);
    if (!Array.isArray(dataUsers) || !dataUsers[1]) {
      return sock.sendMessage(
        remoteJid,
        { text: `⚠️ _User ${rawTarget} tidak ditemukan._` },
        { quoted: message },
      );
    }

    const userData = dataUsers[1];
    const nomor = nomorDariAliases(userData.aliases) || userData.username || rawTarget;
    const limit = Number(userData.limit) || 0;
    const sisa = Math.min(limit, LIMIT_MAKS);
    const tanda = userData.role === 'owner' || userData.premium ? ' ⭐' : '';

    const teks =
      `┏━『 *CEK LIMIT USER* 』\n┃\n` +
      `┣⌬ User: ${nomor}${tanda}\n` +
      `┣⌬ Limit: ${sisa}\n┃\n` +
      `┗━━━━━━━◧`;

    await sock.sendMessage(remoteJid, { text: teks }, { quoted: message });
  } catch (error) {
    console.error('Error cek limit:', error);
    await sock.sendMessage(
      remoteJid,
      { text: '❌ _Gagal mengambil data limit user._' },
      { quoted: message },
    );
  }
}

export default {
  handle,
  Commands: ['ceklimit'],
  OnlyPremium: false,
  OnlyOwner: true,
};
