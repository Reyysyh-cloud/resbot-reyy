import { listSewa } from '../../lib/sewa.js';
import { selisihHari } from '../../lib/utils.js';
import { groupFetchAllParticipating } from '../../lib/cache.js';

async function handle(sock, messageInfo) {
  const { remoteJid, sender, message } = messageInfo;

  try {
    const sewa = await listSewa();

    if (!sewa || Object.keys(sewa).length === 0) {
      await sock.sendMessage(remoteJid, {
        text: '⚠️ _Tidak Ada daftar sewa ditemukan_',
      });
      return;
    }

    const sortedSewa = Object.entries(sewa).sort(([, a], [, b]) => a.expired - b.expired);

    const allGroups = await groupFetchAllParticipating(sock);

    let listMessage = '*▧ 「 LIST SEWA* 」\n\n';
    sortedSewa.forEach(([groupId, data], index) => {
      const subject = allGroups[groupId] ? allGroups[groupId].subject : 'Nama Grup Tidak Ditemukan';

      listMessage += `╭─
│ Subject : ${subject}
│ ID Grup : ${groupId}
│ Expired : ${selisihHari(data.expired)}
╰────────────────────────\n`;
    });

    listMessage += `\n*Total : ${sortedSewa.length}*`;

    await sock.sendMessage(remoteJid, {
      text: listMessage,
    });
  } catch (error) {
    await sock.sendMessage(remoteJid, {
      text: '_Terjadi kesalahan saat mengambil daftar sewa_',
    });
  }
}

export default {
  handle,
  Commands: ['listsewa'],
  OnlyPremium: false,
  OnlyOwner: true,
};
