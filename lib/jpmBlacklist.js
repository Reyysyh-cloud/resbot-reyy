import { getDb, initDatabase } from './database.js';
import { createBoundedMap } from './boundedStore.js';

// Daftar grup yang dilewati oleh .jpm dan .jpmtag. Disimpan di database/bot.db (tabel jpm_blacklist),
// jadi tetap ada setelah bot restart atau .update.
initDatabase();

let tabelSiap = false;

function pastikanTabel() {
  if (tabelSiap) return;
  getDb()
    .prepare(
      `CREATE TABLE IF NOT EXISTS jpm_blacklist (
        group_id TEXT PRIMARY KEY,
        added_by TEXT,
        added_at INTEGER
      )`,
    )
    .run();
  tabelSiap = true;
}

// true = baru ditambahkan, false = sudah ada sebelumnya
function tambahBlacklist(groupId, oleh = 'owner') {
  pastikanTabel();
  const hasil = getDb()
    .prepare('INSERT OR IGNORE INTO jpm_blacklist (group_id, added_by, added_at) VALUES (?, ?, ?)')
    .run(groupId, String(oleh || 'owner'), Date.now());
  return hasil.changes > 0;
}

// true = dihapus, false = memang tidak ada di daftar
function hapusBlacklist(groupId) {
  pastikanTabel();
  return getDb().prepare('DELETE FROM jpm_blacklist WHERE group_id = ?').run(groupId).changes > 0;
}

function isBlacklist(groupId) {
  pastikanTabel();
  return !!getDb().prepare('SELECT 1 AS ada FROM jpm_blacklist WHERE group_id = ?').get(groupId);
}

function daftarBlacklist() {
  pastikanTabel();
  return getDb()
    .prepare('SELECT group_id FROM jpm_blacklist ORDER BY added_at, group_id')
    .all()
    .map((baris) => baris.group_id);
}

function setBlacklist() {
  return new Set(daftarBlacklist());
}

// Nomor urut dari .listbl, dipakai untuk .delbl <nomor>. Terpisah dari daftar milik .listacc.
const pilihan = createBoundedMap({ max: 100, ttl: 60 * 60 * 1000 });

function simpanPilihanBl(ownerId, groupIds) {
  if (ownerId) pilihan.set(ownerId, groupIds);
}

function ambilPilihanBl(ownerId, nomor) {
  const daftar = pilihan.get(ownerId);
  if (!Array.isArray(daftar)) return null;
  return daftar[nomor - 1] || null;
}

// Menentukan grup target dari perintah: di dalam grup tanpa argumen = grup itu sendiri,
// atau sebutkan ID grup. Nomor dari .listbl hanya diterima kalau terimaNomor = true (.delbl).
function targetBlacklist({ content, senderLid, remoteJid, isGroup, prefix, command, terimaNomor = false }) {
  const isi = (content || '').trim();

  if (!isi) {
    if (isGroup) return { id: remoteJid, pesan: null };
    return {
      id: null,
      pesan:
        `_⚠️ Ketik *${prefix}${command}* di dalam grup, atau sebutkan ID grupnya dari sini._\n\n` +
        `_Contoh:_\n_*${prefix}${command} 120363212819490620@g.us*_` +
        (terimaNomor ? `\n_*${prefix}${command} 2* (nomor dari ${prefix}listbl)_` : ''),
    };
  }

  if (/^\d{1,4}$/.test(isi)) {
    if (!terimaNomor) {
      return {
        id: null,
        pesan: `_⚠️ ${prefix}${command} butuh ID grup lengkap (contoh: 120363212819490620@g.us), atau ketik di dalam grupnya._`,
      };
    }
    const dariDaftar = ambilPilihanBl(senderLid, Number(isi));
    if (dariDaftar) return { id: dariDaftar, pesan: null };
    return {
      id: null,
      pesan: `_⚠️ Nomor *${isi}* tidak ada di daftar._\n\n_Ketik *${prefix}listbl* dulu untuk melihat daftarnya._`,
    };
  }

  const id = isi.includes('@') ? isi : `${isi.replace(/\D/g, '')}@g.us`;
  if (!/^\d+@g\.us$/.test(id)) {
    return { id: null, pesan: `_⚠️ ID grup tidak valid: ${isi}_` };
  }
  return { id, pesan: null };
}

export {
  tambahBlacklist,
  hapusBlacklist,
  isBlacklist,
  daftarBlacklist,
  setBlacklist,
  simpanPilihanBl,
  ambilPilihanBl,
  targetBlacklist,
};
