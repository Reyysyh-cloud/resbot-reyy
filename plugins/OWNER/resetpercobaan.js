import fs from 'fs';
import path from 'path';

const FILE_DATA = path.join('database', 'additional', 'percobaan.json');

async function handle(sock, messageInfo) {
  const { remoteJid, content, message } = messageInfo;

  if (content === 'all') {
    fs.writeFileSync(FILE_DATA, JSON.stringify({}));
    return sock.sendMessage(remoteJid, { text: '✅ Semua jatah percobaan telah di-reset!' }, { quoted: message });
  }

  // Jika dimasukkan nomor tertentu
  if (content) {
    try {
      const data = JSON.parse(fs.readFileSync(FILE_DATA, 'utf8')) || {};
      delete data[content];
      fs.writeFileSync(FILE_DATA, JSON.stringify(data));
      return sock.sendMessage(remoteJid, { text: `✅ Jatah percobaan untuk ${content} telah di-reset!` }, { quoted: message });
    } catch (e) {
      return sock.sendMessage(remoteJid, { text: '❌ Gagal mereset data.' }, { quoted: message });
    }
  }

  await sock.sendMessage(remoteJid, { text: 'Gunakan `.resetpercobaan all` atau `.resetpercobaan [nomor]`' }, { quoted: message });
}

export default { handle, Commands: ['resetpercobaan'], OnlyOwner: true };
