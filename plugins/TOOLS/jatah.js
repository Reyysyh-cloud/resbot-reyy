import { sisaPercobaan } from '../../lib/percobaan.js';
import { isOwner } from '../../lib/users.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, senderLid, mentionedJid, isQuoted } = messageInfo;

  // Hitungan disimpan per senderLid (lihat autoresbot.js), jadi baca dengan kunci yang sama
  const target = mentionedJid?.[0] || isQuoted?.sender;
  if (target && !isOwner(senderLid)) {
    return sock.sendMessage(remoteJid, { text: '❌ Hanya owner yang bisa melihat jatah user lain.' }, { quoted: message });
  }

  const id = target || senderLid;
  const teks = target
    ? `🎟️ Sisa percobaan @${String(target).split('@')[0].split(':')[0]}: ${sisaPercobaan(id)}`
    : `🎟️ Sisa percobaan kamu: ${sisaPercobaan(id)}`;
  await sock.sendMessage(remoteJid, { text: teks, mentions: target ? [target] : [] }, { quoted: message });
}

export default { handle, Commands: ['jatah'] };
