import fs from 'fs';
import path from 'path';
import { migrate, bufferJsonReviver } from 'wa-store-migrate';
import { createSessionStore, hasBaileysCreds, hasZapoStore, SQLITE_FILENAME } from './store.js';

function readBaileysMultiFile(dir) {
  const creds = JSON.parse(fs.readFileSync(path.join(dir, 'creds.json'), 'utf-8'), bufferJsonReviver);
  const keys = {};

  for (const file of fs.readdirSync(dir)) {
    if (file === 'creds.json' || !file.endsWith('.json')) continue;
    const matched = /^([a-z-]+)-(.+)\.json$/i.exec(file);
    if (!matched) continue;

    const id = matched[2].replace(/__/g, '/').replace(/--/g, '::');
    (keys[matched[1]] ??= {})[id] = JSON.parse(
      fs.readFileSync(path.join(dir, file), 'utf-8'),
      bufferJsonReviver,
    );
  }

  return { creds, keys };
}

async function writeSnapshot(store, data) {
  const session = store.session('default');

  await session.auth.save(data.credentials);

  for (const preKey of data.preKeys ?? []) {
    await session.preKey.putPreKey(preKey);
  }

  if (data.identities?.length) {
    await session.identity.setRemoteIdentities(
      data.identities.map((i) => ({ address: i.address, identityKey: i.identityKey })),
    );
  }

  if (data.sessions?.length) {
    await session.session.setSessionsBatch(
      data.sessions.map((s) => ({ address: s.address, session: s.record })),
    );
  }

  for (const senderKey of data.senderKeys ?? []) {
    await session.senderKey.upsertSenderKey(senderKey.record);
  }

  if (data.appState?.keys?.length) {
    await session.appState.upsertSyncKeys(data.appState.keys);
  }

  if (data.privacyTokens?.length) {
    await session.privacyToken.upsertBatch(data.privacyTokens);
  }
}

export async function migrateSessionIfNeeded(sessionDir, log = console.log) {
  if (hasZapoStore(sessionDir)) return 'already-migrated';
  if (!hasBaileysCreds(sessionDir)) return 'no-baileys-session';

  const backupDir = backupBaileysAuth(sessionDir, log);

  log(`[MIGRASI] Mengonversi sesi Baileys di ${sessionDir} ...`);

  const snapshot = readBaileysMultiFile(sessionDir);
  const { data, losses } = migrate({ from: 'baileys', to: 'zapo', data: snapshot });

  for (const loss of losses) {
    log(`[MIGRASI] ${loss.severity} ${loss.domain} x${loss.count}: ${loss.reason}`);
  }

  const store = createSessionStore(sessionDir);
  await writeSnapshot(store, data);

  log(`[MIGRASI] Selesai. Cadangan auth Baileys: ${backupDir}`);
  return 'migrated';
}

function backupBaileysAuth(sessionDir, log) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const parent = path.dirname(path.resolve(sessionDir));
  const backupDir = path.join(parent, `${path.basename(sessionDir)}-baileys-backup-${stamp}`);

  fs.mkdirSync(backupDir, { recursive: true });

  let copied = 0;
  for (const file of fs.readdirSync(sessionDir)) {
    if (!file.endsWith('.json')) continue;
    fs.copyFileSync(path.join(sessionDir, file), path.join(backupDir, file));
    copied++;
  }

  log(`[MIGRASI] ${copied} file auth Baileys dicadangkan ke ${backupDir}`);
  return backupDir;
}

export function restoreBaileysBackup(backupDir, sessionDir) {
  if (!fs.existsSync(backupDir)) {
    throw new Error(`Folder cadangan tidak ditemukan: ${backupDir}`);
  }

  fs.mkdirSync(sessionDir, { recursive: true });

  for (const file of fs.readdirSync(sessionDir)) {
    if (file.startsWith(SQLITE_FILENAME)) {
      fs.rmSync(path.join(sessionDir, file), { force: true });
    }
  }

  let restored = 0;
  for (const file of fs.readdirSync(backupDir)) {
    fs.copyFileSync(path.join(backupDir, file), path.join(sessionDir, file));
    restored++;
  }

  return restored;
}
