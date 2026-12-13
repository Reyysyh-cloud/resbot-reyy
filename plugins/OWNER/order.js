import { getDb } from '../../lib/database.js';

async function handle(sock, messageInfo) {
  const { remoteJid, sender, content, message } = messageInfo;
  const hari = parseInt(content);

  if (isNaN(hari)) return sock.sendMessage(remoteJid, { text: 'Format: .order [jumlah hari]' }, { quoted: message });

  const id = `${remoteJid}_${sender}`;
  getDb().prepare("INSERT OR REPLACE INTO pending_sewa (id, group_id, user_id, hari) VALUES (?, ?, ?, ?)").run(id, remoteJid, sender, hari);

  await sock.sendMessage(remoteJid, { text: `Order ${hari} hari diterima. Silakan tunggu konfirmasi owner.` }, { quoted: message });
}

export default { handle, Commands: ['order'] };
