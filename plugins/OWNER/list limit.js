import { getDb } from '../../lib/database.js';

const PER_HALAMAN = 30;
const LIMIT_MAKS = 10;

// Ambil nomor HP dari aliases (format 628xxx@s.whatsapp.net), fallback ke id/username
function nomorUser(u) {
  let aliases = [];
  try {
    aliases = JSON.parse(u.aliases || '[]');
  } catch {
    aliases = [];
  }
  const wa = aliases.find((a) => /@s\.whatsapp\.net$/.test(String(a)));
  if (wa) return String(wa).split('@')[0];
  const angka = aliases
    .map((a) => String(a).replace(/\D/g, ''))
    .find((d) => d.length >= 8 && d.length <= 15);
  if (angka) return angka;
  return u.username || String(u.id).split('@')[0];
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content } = messageInfo;

  const halaman = Math.max(1, parseInt(content?.trim(), 10) || 1);

  try {
    const db = getDb();
    const { total } = db.prepare('SELECT COUNT(*) AS total FROM users').get();
    const totalHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN));

    if (halaman > totalHalaman) {
      return sock.sendMessage(
        remoteJid,
        { text: `⚠️ _Halaman ${halaman} tidak ada. Total halaman: ${totalHalaman}_` },
        { quoted: message },
      );
    }

    const rows = db
      .prepare(
        `SELECT id, username, aliases, limit_count
         FROM users
         ORDER BY limit_count ASC, username ASC
         LIMIT ? OFFSET ?`,
      )
      .all(PER_HALAMAN, (halaman - 1) * PER_HALAMAN);

    const baris = rows.map((u, i) => {
      const nomor = (halaman - 1) * PER_HALAMAN + i + 1;
      const sisa = Math.min(Number(u.limit_count) || 0, LIMIT_MAKS);
      return `┣⌬ ${nomor}. ${nomorUser(u)} — limit ${sisa}`;
    });

    const teks =
      `┏━『 *LIST LIMIT USER* 』\n┃\n` +
      `┃ Total: ${total} user | Halaman ${halaman}/${totalHalaman}\n┃\n` +
      (baris.length ? baris.join('\n') : '┣⌬ _Belum ada user_') +
      `\n┃\n┃ _Halaman lain: .listlimit 2 (dan seterusnya)_\n┗━━━━━━━◧`;

    await sock.sendMessage(remoteJid, { text: teks }, { quoted: message });
  } catch (error) {
    console.error('Error list limit:', error);
    await sock.sendMessage(
      remoteJid,
      { text: '❌ _Gagal mengambil daftar limit user._' },
      { quoted: message },
    );
  }
}

export default {
  handle,
  Commands: ['listlimit'],
  OnlyPremium: false,
  OnlyOwner: true,
};
