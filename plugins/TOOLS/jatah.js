import { sisaPercobaan } from '../../lib/percobaan.js';

async function handle(sock, messageInfo) {
  const sisa = sisaPercobaan(messageInfo.sender);
  await sock.sendMessage(messageInfo.remoteJid, { text: `🎟️ Sisa percobaan kamu: ${sisa}` }, { quoted: messageInfo.message });
}

export default { handle, Commands: ['jatah'] };
