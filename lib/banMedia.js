import { getDb, initDatabase } from './database.js';

initDatabase();

let tabelSiap = false;

function pastikanTabel() {
  if (tabelSiap) return;
  getDb()
    .prepare(
      `CREATE TABLE IF NOT EXISTS banned_media (
        hash TEXT PRIMARY KEY,
        jenis TEXT,
        dibuat_oleh TEXT,
        waktu INTEGER
      )`,
    )
    .run();
  tabelSiap = true;
}

// Fingerprint file media (stiker/VN) dari fileSha256 WhatsApp, disimpan sebagai base64
export function ambilHash(mediaMessage) {
  const h = mediaMessage?.fileSha256;
  if (!h) return null;
  if (typeof h === 'string') return h;
  return Buffer.from(h).toString('base64');
}

export function tambahBan(hash, jenis, oleh) {
  pastikanTabel();
  getDb()
    .prepare(
      'INSERT OR REPLACE INTO banned_media (hash, jenis, dibuat_oleh, waktu) VALUES (?, ?, ?, ?)',
    )
    .run(hash, jenis, oleh || '', Date.now());
}

export function hapusBan(hash) {
  pastikanTabel();
  const hasil = getDb().prepare('DELETE FROM banned_media WHERE hash = ?').run(hash);
  return hasil.changes > 0;
}

export function cekBan(hash) {
  if (!hash) return null;
  pastikanTabel();
  return getDb().prepare('SELECT * FROM banned_media WHERE hash = ?').get(hash) || null;
}
