import mess from '../../strings.js';
import { getGroupMetadata, pesertaAdalahAdmin, nomorDari } from '../../lib/cache.js';

function identitasBot(sock) {
  const kredensial = sock?.zapo?.auth?.getCurrentCredentials?.() ?? null;
  return [
    kredensial?.meJid,
    kredensial?.meLid,
    sock?.user?.id,
    global.phone_number_bot,
  ].filter(Boolean);
}

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message, isQuoted, sender, senderLid } = messageInfo;
  if (!isGroup) return;

  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  try {
    const groupMetadata = await getGroupMetadata(sock, remoteJid);
    const participants = groupMetadata?.participants ?? [];

    const isAdmin = pesertaAdalahAdmin(participants, sender, senderLid);
    if (!isAdmin) {
      return balas(mess.general.isAdmin);
    }

    if (!isQuoted) {
      return balas('⚠️ _Balas pesan yang mau di hapus_');
    }

    const identitas = identitasBot(sock);
    const nomorBot = new Set(identitas.map(nomorDari).filter(Boolean));

    const fromMe = nomorBot.has(nomorDari(isQuoted.sender));

    if (!fromMe && !pesertaAdalahAdmin(participants, ...identitas)) {
      return balas(
        '⚠️ _Bot harus jadi admin grup dulu untuk menghapus pesan anggota._\n' +
          '_Pesan bot sendiri tetap bisa dihapus tanpa itu._',
      );
    }

    await sock.sendMessage(remoteJid, {
      delete: {
        remoteJid,
        id: isQuoted.id,
        participant: isQuoted.sender,
        fromMe,
      },
    });
  } catch (error) {
    console.error('Error handling command .del:', error);
    await balas(`⚠️ _Gagal menghapus pesan: ${error?.message || error}_`);
  }
}

export default {
  handle,
  Commands: ['del', 'delete'],
  OnlyPremium: false,
  OnlyOwner: false,
};
