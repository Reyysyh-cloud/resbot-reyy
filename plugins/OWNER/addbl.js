import { tambahBlacklist, targetBlacklist } from '../../lib/jpmBlacklist.js';
import { getGroupMetadata } from '../../lib/cache.js';

// Blacklist grup supaya tidak kena kiriman .jpm dan .jpmtag.
async function handle(sock, messageInfo) {
  const { remoteJid, message, isGroup, senderLid, content, prefix, command } = messageInfo;

  const { id: groupId, pesan } = targetBlacklist({
    content,
    senderLid,
    remoteJid,
    isGroup,
    prefix,
    command,
  });

  if (!groupId) {
    await sock.sendMessage(remoteJid, { text: pesan }, { quoted: message });
    return;
  }

  const baru = tambahBlacklist(groupId, senderLid);

  const metadata = await getGroupMetadata(sock, groupId).catch(() => null);
  const nama = metadata?.subject ? `\n\n_Grup:_ *${metadata.subject}*` : `\n\n_ID:_ ${groupId}`;

  await sock.sendMessage(
    remoteJid,
    {
      text: baru
        ? `✅ _Grup masuk blacklist JPM. Kiriman *${prefix}jpm* dan *${prefix}jpmtag* akan melewatinya._${nama}\n\n_Untuk mengeluarkan: *${prefix}delbl*_`
        : `ℹ️ _Grup ini sudah ada di blacklist JPM._${nama}`,
    },
    { quoted: message },
  );
}

export default {
  handle,
  Commands: ['addbl'],
  OnlyPremium: false,
  OnlyOwner: true,
};
