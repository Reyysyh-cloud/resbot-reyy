import { extractMedia, logTracking } from '../lib/utils.js';
import { ambilHash, cekBan } from '../lib/banMedia.js';
import { isOwner } from '../lib/users.js';

async function process(sock, messageInfo) {
  const { remoteJid, isGroup, sender, senderLid, id, message } = messageInfo;
  if (!isGroup) return true;

  try {
    if (isOwner(senderLid)) return true;

    const media = extractMedia(message);
    if (!media) return true;

    const hash = ambilHash(media.mediaMessage);
    const ban = cekBan(hash);
    if (!ban) return true;

    logTracking(`Ban Media - hapus ${ban.jenis} dari ${sender} di ${remoteJid}`);

    await sock
      .sendMessage(remoteJid, {
        delete: { remoteJid, id, participant: senderLid, fromMe: false },
      })
      .catch((error) => {
        console.warn(`[BAN MEDIA] Gagal menghapus pesan di ${remoteJid}: ${error?.message || error}`);
      });

    const nama = `@${String(sender || '').split('@')[0]}`;
    const jenisTeks = ban.jenis === 'audio' ? 'VN' : 'stiker';
    await sock.sendMessage(remoteJid, {
      text: `⚠️ ${nama}, ${jenisTeks} ini dilarang di grup ini dan sudah dihapus.`,
      mentions: sender ? [sender] : [],
    });

    return false;
  } catch (error) {
    console.error('Error dalam proses Ban Media:', error?.message || error);
    return true;
  }
}

export default {
  name: 'Ban Media',
  priority: 2,
  process,
};
