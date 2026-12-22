// Penyimpanan room UNO di database bot (database/bot.db) + pemberian hadiah sekali saja.
import { getDb, initDatabase, runTransaction, safeJsonParse, toJson } from '../database.js';
import { findUser, updateUser } from '../users.js';
import { addXp } from '../resbot_econ.js';
import { roomSehat, ATURAN } from './uno.js';

export const HADIAH_MONEY = 10000;
export const HADIAH_XP = 250; // XP pemenang; XP booster tetap mengikuti sistem RESBOT
export const HADIAH_XP_KALAH = 25; // XP partisipasi untuk pemain selain pemenang

const MAKS_UMUR_ROOM_MS = 6 * 60 * 60 * 1000;

initDatabase();
getDb().exec(`
  CREATE TABLE IF NOT EXISTS uno_rooms (
    group_id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS uno_hasil (
    room_id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    winner_id TEXT NOT NULL,
    money INTEGER DEFAULT 0,
    xp INTEGER DEFAULT 0,
    hadiah_diberikan INTEGER DEFAULT 0,
    finished_at INTEGER NOT NULL
  );
`);

export function hapusRoom(groupId) {
  getDb().prepare('DELETE FROM uno_rooms WHERE group_id = ?').run(groupId);
}

export function muatRoom(groupId) {
  const row = getDb().prepare('SELECT data FROM uno_rooms WHERE group_id = ?').get(groupId);
  if (!row) return null;
  const room = safeJsonParse(row.data, null);
  if (room?.groupId !== groupId || !roomSehat(room)) {
    console.warn(`[UNO] Data room ${groupId} rusak, dihapus.`);
    hapusRoom(groupId);
    return null;
  }
  return room;
}

/** Room berstatus 'batal' dihapus, selain itu disimpan. */
export function simpanRoom(room) {
  if (room.status === 'batal') return hapusRoom(room.groupId);
  getDb()
    .prepare(
      `INSERT INTO uno_rooms (group_id, data, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(group_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    )
    .run(room.groupId, toJson(room), Date.now());
}

export function daftarGrup() {
  return getDb().prepare('SELECT group_id FROM uno_rooms').all().map((r) => r.group_id);
}

/** Beri waktu baru pada room (dipakai setelah restart / saat koneksi putus). */
export function tundaBatasWaktu(room, now) {
  const tambahan = room.status === 'lobby' ? ATURAN.BATAS_LOBI_MS : ATURAN.BATAS_GILIRAN_MS;
  room.deadline = Math.max(room.deadline, now + tambahan);
  for (const p of room.players) {
    if (p.unoDeadline) p.unoDeadline = Math.max(p.unoDeadline, now + ATURAN.BATAS_UNO_MS);
  }
}

export function pulihkanSetelahRestart(now = Date.now()) {
  for (const groupId of daftarGrup()) {
    const room = muatRoom(groupId);
    if (!room) continue;
    if (now - room.createdAt > MAKS_UMUR_ROOM_MS) {
      hapusRoom(groupId);
      continue;
    }
    tundaBatasWaktu(room, now);
    simpanRoom(room);
  }
}

/**
 * Catat hasil, bayar hadiah, dan hapus room dalam SATU transaksi.
 * room_id adalah PRIMARY KEY, jadi satu permainan hanya bisa dibayar satu kali.
 */
export function selesaikanPermainan(room, winnerId) {
  const catat = (money, xp, dibayar) =>
    getDb()
      .prepare(
        `INSERT OR IGNORE INTO uno_hasil
         (room_id, group_id, winner_id, money, xp, hadiah_diberikan, finished_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(room.id, room.groupId, winnerId, money, xp, dibayar, Date.now()).changes === 1;

  try {
    return runTransaction(() => {
      hapusRoom(room.groupId);
      if (!catat(HADIAH_MONEY, HADIAH_XP, 1)) return { ok: false, alasan: 'sudah_dibayar' };

      const user = findUser(winnerId);
      if (!user) throw new Error('user pemenang tidak ditemukan');
      updateUser(user[0], { money: (user[1].money || 0) + HADIAH_MONEY });
      const xp = addXp(winnerId, HADIAH_XP, 'uno');

      // Pemain lain mendapat XP partisipasi. Semua pembayaran berada dalam
      // transaksi yang sama dan dilindungi room_id agar tidak dibayar dua kali.
      let loserCount = 0;
      for (const player of room.players) {
        if (!player?.id || player.id === winnerId) continue;
        addXp(player.id, HADIAH_XP_KALAH, 'uno_partisipasi');
        loserCount++;
      }

      return {
        ok: true,
        money: HADIAH_MONEY,
        xp: xp.gained,
        loserXp: HADIAH_XP_KALAH,
        loserCount,
        leveledUp: xp.leveledUp,
        level: xp.level,
      };
    });
  } catch (error) {
    // Transaksi dibatalkan seluruhnya; room tetap ditutup dan tercatat tanpa hadiah.
    console.error('[UNO] Gagal memberi hadiah:', error.message);
    hapusRoom(room.groupId);
    catat(0, 0, 0);
    return { ok: false, alasan: 'error' };
  }
}
