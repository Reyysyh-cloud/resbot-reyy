import fs from 'fs';
import path from 'path';
import { createStore } from 'zapo-js';
import { createSqliteStore } from '@zapo-js/store-sqlite';

export const SQLITE_FILENAME = 'zapo.sqlite';

export function sessionDbPath(sessionDir) {
  return path.join(sessionDir, SQLITE_FILENAME);
}

export function createSessionStore(sessionDir) {
  fs.mkdirSync(sessionDir, { recursive: true });

  return createStore({
    backends: {
      sqlite: createSqliteStore({ path: sessionDbPath(sessionDir), driver: 'auto' }),
    },
    providers: {
      auth: 'sqlite',
      signal: 'sqlite',
      preKey: 'sqlite',
      session: 'sqlite',
      identity: 'sqlite',
      senderKey: 'sqlite',
      appState: 'sqlite',
      privacyToken: 'sqlite',
      messages: 'none',
      threads: 'sqlite',
      contacts: 'none',
    },
  });
}

export function hasZapoStore(sessionDir) {
  return fs.existsSync(sessionDbPath(sessionDir));
}

export function hasBaileysCreds(sessionDir) {
  return fs.existsSync(path.join(sessionDir, 'creds.json'));
}
