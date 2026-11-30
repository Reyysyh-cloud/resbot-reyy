import fs from 'fs';
import Database from 'better-sqlite3';
import { decodeSenderKeyRecord, decodeSignalSessionRecord } from 'zapo-js/signal';
import { sessionDbPath } from './store.js';

const POLA_RUSAK =
  /invalid wire type|index out of range|invalid varint|buffer overrun|invalid bytes value for (sender_keys|signal_sessions)\.record|missing sender_keys\.record|missing signal_sessions\.record/i;

export function isSignalStoreCorruptError(error) {
  return POLA_RUSAK.test(String(error?.message ?? error ?? ''));
}

function bukaReadOnly(sessionDir) {
  const file = sessionDbPath(sessionDir);
  if (!fs.existsSync(file)) return null;

  const db = new Database(file, { readonly: true, fileMustExist: true });
  db.pragma('busy_timeout = 5000');
  return db;
}

export function scanCorruptSignalRows(sessionDir, sessionId = 'default') {
  const hasil = { senderKeys: [], sessions: [] };
  const db = bukaReadOnly(sessionDir);
  if (!db) return hasil;

  try {
    const senderRows = db
      .prepare(
        `SELECT group_id, sender_user, sender_server, sender_device, record
           FROM sender_keys WHERE session_id = ?`,
      )
      .all(sessionId);

    for (const row of senderRows) {
      const address = {
        user: row.sender_user,
        server: row.sender_server,
        device: row.sender_device,
      };
      try {
        decodeSenderKeyRecord(row.record, row.group_id, address);
      } catch (error) {
        hasil.senderKeys.push({ groupId: row.group_id, address, alasan: error?.message || String(error) });
      }
    }

    const sessionRows = db
      .prepare(
        `SELECT user, server, device, record FROM signal_session WHERE session_id = ?`,
      )
      .all(sessionId);

    for (const row of sessionRows) {
      const address = { user: row.user, server: row.server, device: row.device };
      try {
        decodeSignalSessionRecord(row.record);
      } catch (error) {
        hasil.sessions.push({ address, alasan: error?.message || String(error) });
      }
    }
  } finally {
    db.close();
  }

  return hasil;
}

function tulisAlamat(address) {
  return `${address.user}@${address.server}:${address.device}`;
}

export async function purgeCorruptSignalRows(storeSession, sessionDir, log = console.warn) {
  const rusak = scanCorruptSignalRows(sessionDir);
  let senderKeys = 0;
  let sessions = 0;

  for (const item of rusak.senderKeys) {
    try {
      await storeSession.senderKey.deleteDeviceSenderKey(item.address, item.groupId);
      senderKeys++;
      log(`[STORE RUSAK] sender key dibuang: ${item.groupId} / ${tulisAlamat(item.address)} - ${item.alasan}`);
    } catch (error) {
      log(`[STORE RUSAK] gagal membuang sender key ${item.groupId}: ${error?.message || error}`);
    }
  }

  for (const item of rusak.sessions) {
    try {
      await storeSession.session.deleteSession(item.address);
      sessions++;
      log(`[STORE RUSAK] sesi Signal dibuang: ${tulisAlamat(item.address)} - ${item.alasan}`);
    } catch (error) {
      log(`[STORE RUSAK] gagal membuang sesi ${tulisAlamat(item.address)}: ${error?.message || error}`);
    }
  }

  return { senderKeys, sessions };
}
