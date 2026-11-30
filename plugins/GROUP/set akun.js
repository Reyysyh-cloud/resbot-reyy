import { findUser, updateUser } from '../../lib/users.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, senderLid, command, prefix } = messageInfo;

  const roleArr = [
    'gamers',
    'coding',
    'conqueror',
    '100',
    'content creator',
    'fotografer',
    'music',
    'ilmuwan',
    'petualang',
    'hacker',
    'snake',
    'bull',
    'bear',
    'tiger',
    'cobra',
    'wolf',
    'imortal',
  ];

  if (!content || !content.trim()) {
    const roleERR = `_Pilih Role Di Bawah:_\n\n${roleArr
      .map((role) => `◧ ${role}`)
      .join('\n')}\n\n_Contoh_: _*${prefix + command} music*_`;
    return await sock.sendMessage(remoteJid, { text: roleERR }, { quoted: message });
  }

  if (!roleArr.includes(content.toLowerCase())) {
    return await sock.sendMessage(
      remoteJid,
      {
        text: `⚠️ Role "${content}" tidak valid. Silakan pilih salah satu role di bawah:\n\n${roleArr
          .map((role) => `◧ ${role}`)
          .join('\n')}`,
      },
      { quoted: message },
    );
  }

  try {
    const dataUsers = findUser(senderLid);

    const [docId, userData] = dataUsers;

    if (userData.level < 10) {
      return await sock.sendMessage(
        remoteJid,
        {
          text: `⚠️ _Untuk mengganti role akun, level minimal adalah 10._\n\n_Level kamu saat ini: ${userData.level}_`,
        },
        { quoted: message },
      );
    }

    updateUser(senderLid, { achievement: content });

    return await sock.sendMessage(
      remoteJid,
      {
        text: `✅ _Berhasil mengganti role akun ke_ "${content}".\n\n_Ketik *.me* untuk melihat detail akun._`,
      },
      { quoted: message },
    );
  } catch (error) {
    console.error('Error saat memproses pengguna:', error);

    return await sock.sendMessage(
      remoteJid,
      {
        text: '⚠️ Terjadi kesalahan saat memproses permintaan Anda. Silakan coba lagi nanti.',
      },
      { quoted: message },
    );
  }
}

export default {
  handle,
  Commands: ['setakun'],
  OnlyPremium: false,
  OnlyOwner: false,
};
