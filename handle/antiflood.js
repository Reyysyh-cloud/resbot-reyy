import { setSilent } from '../lib/silent.js';

// Memori sementara simpan per-grup & user
const messageTracker = new Map();

async function process(sock, messageInfo) {
  const { remoteJid, isGroup, sender, senderLid } = messageInfo;
  if (!isGroup) return true;

  const now = Date.now();
  const key = `${remoteJid}_${sender}`;

  if (!messageTracker.has(key)) {
    messageTracker.set(key, []);
  }

  const timestamps = messageTracker.get(key);
  timestamps.push(now);

  // Hapus timestamp yang lebih dari 3 detik lalu
  const validTimestamps = timestamps.filter(t => now - t < 3000);
  messageTracker.set(key, validTimestamps);

  // Jika pesan > 5 dalam 3 detik, aktifkan Mute / Silent 5 menit!
  if (validTimestamps.length > 5) {
    messageTracker.delete(key); // Reset tracker
    setSilent(remoteJid, senderLid || sender, { sampai: now + 5 * 60 * 1000, alasan: 'Spam/Flood' });

    await sock.sendMessage(remoteJid, {
      text: `⚠️ @${sender.split('@')[0]} dideteksi melakukan flood! Kamu dibisukan sementara selama 5 menit.`,
      mentions: [sender]
    });
    return false; // Hentikan pemrosesan pesan lebih lanjut
  }

  return true;
}

export default {
  name: 'Antiflood',
  priority: 2,
  process,
};
