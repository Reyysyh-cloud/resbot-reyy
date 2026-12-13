import { restoreBackup } from '../../lib/backupService.js';
import fs from 'fs';
import path from 'path';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content } = messageInfo;
  const backupDir = path.join(process.cwd(), 'database', 'backups');

  if (!content) {
    const files = fs.readdirSync(backupDir).join('\n');
    return sock.sendMessage(remoteJid, { text: `Pilih file backup:\n\n${files}\n\nKetik .restore nama_file` }, { quoted: message });
  }

  try {
    await restoreBackup(content);
    await sock.sendMessage(remoteJid, { text: '✅ Berhasil restore! Bot akan restart dalam 5 detik...' }, { quoted: message });
    setTimeout(() => process.exit(0), 5000);
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Gagal: ${e.message}` }, { quoted: message });
  }
}

export default {
  handle,
  Commands: ['restore'],
  OnlyOwner: true,
};
