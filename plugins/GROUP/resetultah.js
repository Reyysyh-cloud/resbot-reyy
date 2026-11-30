import mess from '../../strings.js';
import { getGroupMetadata, pesertaAdalahAdmin } from '../../lib/cache.js';
import { isOwner, getAllUsersWithBirthday, updateUser } from '../../lib/users.js';
import { hapusUltahGrup, hapusUltahSemua } from '../../lib/ultahGrup.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, sender, senderLid, isGroup, content } = messageInfo;

  const mode = (content || '').trim().toLowerCase();
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  if (mode === 'all') {
    if (!isOwner(senderLid) && !isOwner(sender)) return balas(mess.general.isOwner);

    const total = hapusUltahSemua();

    for (const [id] of getAllUsersWithBirthday() || []) {
      try {
        await updateUser(id, { birthday: null, birthYear: null, lastBirthdayWish: null });
      } catch {
      }
    }

    return balas(`♻️ _Berhasil menghapus ${total} data ulang tahun di semua grup._`);
  }

  if (!isGroup) return balas(mess.general.isGroup);

  const groupMetadata = await getGroupMetadata(sock, remoteJid);
  const isAdmin =
    pesertaAdalahAdmin(groupMetadata?.participants, sender, senderLid) ||
    isOwner(senderLid) ||
    isOwner(sender);
  if (!isAdmin) return balas(mess.general.isAdmin);

  const total = hapusUltahGrup(remoteJid);

  return balas(
    total > 0
      ? `♻️ _Berhasil menghapus ${total} data ulang tahun di grup ini._\n_Data di grup lain tidak terpengaruh._`
      : `ℹ️ _Belum ada data ulang tahun di grup ini._`,
  );
}

export default {
  handle,
  Commands: ['resetultah'],
  OnlyPremium: false,
  OnlyOwner: false,
};
