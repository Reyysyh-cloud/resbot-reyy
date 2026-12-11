import { hapusBlacklist, targetBlacklist } from '../../lib/jpmBlacklist.js';
import { getGroupMetadata } from '../../lib/cache.js';

// Keluarkan grup dari blacklist JPM.
async function handle(sock, messageInfo) {
  const { remoteJid, message, isGroup, senderLid, content, prefix, command } = messageInfo;

  const { id: groupId, pesan } = targetBlacklist({
    content,
    senderLid,
    remoteJid,
    isGroup,
    prefix,
    command,
    terimaNomor: true,
  });

  if (!groupId) {
    await sock.sendMessage(remoteJid, { text: pesan }, { quoted: message });
    return;
  }

  const dihapus = hapusBlacklist(groupId);

  const metadata = await getGroupMetadata(sock, groupId).catch(() => null);
  const nama = metadata?.subject ? `\n\n_Grup:_ *${metadata.subject}*` : `\n\n_ID:_ ${groupId}`;

  await sock.sendMessage(
    remoteJid,
    {
      text: dihapus
        ? `✅ _Grup dikeluarkan dari blacklist JPM. Sekarang ikut menerima *${prefix}jpm* dan *${prefix}jpmtag*._${nama}`
        : `ℹ️ _Grup ini memang tidak ada di blacklist JPM._${nama}`,
    },
    { quoted: message },
  );
}

export default {
  handle,
  Commands: ['delbl'],
  OnlyPremium: false,
  OnlyOwner: true,
};
