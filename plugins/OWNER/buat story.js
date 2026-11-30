import { downloadQuotedMedia, downloadMedia } from '../../lib/utils.js';
import fs from 'fs';
import { readUsers } from '../../lib/users.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, type, isQuoted, prefix, command } = messageInfo;

  try {
    const pengguna = await readUsers();

    const nomorTanpaBroadcast = [
      ...new Set(
        Object.values(pengguna)
          .map((user) =>
            (user?.aliases ?? []).find(
              (jid) => typeof jid === 'string' && /@(s\.whatsapp\.net|lid)$/.test(jid),
            ),
          )
          .filter(Boolean),
      ),
    ];

    const media = isQuoted ? await downloadQuotedMedia(message) : await downloadMedia(message);
    const mediaType = isQuoted ? `${isQuoted.type}Message` : `${type}Message`;
    let mediaContent = content?.trim() ? content : isQuoted?.content?.caption || '';

    if (!media && (!mediaContent || mediaContent.trim() === '')) {
      const tex = `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${prefix + command} tes*_`;
      return await sock.sendMessage(remoteJid, { text: tex }, { quoted: message });
    }

    if (media) {
      const mediaPath = `tmp/${media}`;

      if (!fs.existsSync(mediaPath)) {
        throw new Error(`File media tidak ditemukan: ${mediaPath}`);
      }

      await sendMedia(
        sock,
        'status@broadcast',
        mediaType,
        mediaPath,
        mediaContent,
        nomorTanpaBroadcast,
      );
    } else {
      await sock.sendMessage(
        'status@broadcast',
        { text: mediaContent },
        { statusJidList: nomorTanpaBroadcast },
      );
    }

    return await sock.sendMessage(
      remoteJid,
      { text: 'Sukses mengirim status whatsapp' },
      { quoted: message },
    );
  } catch (error) {
    console.error('Error processing message:', error);
    await sock.sendMessage(remoteJid, {
      text: `❌ Gagal mengirim status

${error.message}`,
    });
  }
}

async function sendMedia(sock, remoteJid, type, mediaPath, caption, statusJidList) {
  const mediaOptions = {
    audioMessage: { audio: fs.readFileSync(mediaPath) },
    imageMessage: { image: fs.readFileSync(mediaPath), caption },
    videoMessage: { video: fs.readFileSync(mediaPath), caption },
    documentMessage: { document: fs.readFileSync(mediaPath), caption },
  };

  if (mediaOptions[type]) {
    await sock.sendMessage(remoteJid, mediaOptions[type], { statusJidList });
  } else {
    throw new Error(`Tipe media tidak didukung: ${type}`);
  }
}

export default {
  handle,
  Commands: ['buatstory', 'buatstori', 'upsw'],
  OnlyPremium: false,
  OnlyOwner: true,
};
