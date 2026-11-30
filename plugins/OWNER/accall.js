import { accGroups, isAccGroup } from '../../lib/accGroups.js';
import { groupFetchAllParticipating } from '../../lib/cache.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, senderLid } = messageInfo;

  try {
    const semuaGrup = (await groupFetchAllParticipating(sock)) || {};
    const idGrup = Object.keys(semuaGrup).filter((id) => id.endsWith('@g.us'));

    if (idGrup.length === 0) {
      return sock.sendMessage(
        remoteJid,
        { text: '⚠️ _Bot belum berada di grup mana pun._' },
        { quoted: message },
      );
    }

    const belumAktif = idGrup.filter((id) => !isAccGroup(id));
    const baru = accGroups(belumAktif, senderLid);

    const teks =
      `✅ _Acc semua grup selesai._\n\n` +
      `• Total grup bot: ${idGrup.length}\n` +
      `• Diaktifkan sekarang: ${baru}\n` +
      `• Sudah aktif sebelumnya: ${idGrup.length - belumAktif.length}\n\n` +
      `_Cek daftarnya: *.listacc*_`;

    await sock.sendMessage(remoteJid, { text: teks }, { quoted: message });
  } catch (error) {
    console.error('Error accall:', error);
    await sock.sendMessage(
      remoteJid,
      { text: `_Error: ${error.message || 'Terjadi kesalahan tak dikenal.'}_` },
      { quoted: message },
    );
  }
}

export default {
  handle,
  Commands: ['accall'],
  OnlyPremium: false,
  OnlyOwner: true,
};
