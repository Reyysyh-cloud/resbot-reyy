import fs from 'fs';
import path from 'path';
import cron from 'node-cron';
import { createBackup } from './utils.js';

const BACKUP_DIR = path.join(process.cwd(), 'database', 'backups');
const MAX_BACKUPS = 7;

async function rotateBackups() {
  try {
    if (!fs.existsSync(BACKUP_DIR)) return;

    const files = fs.readdirSync(BACKUP_DIR)
      .map(file => ({ name: file, time: fs.statSync(path.join(BACKUP_DIR, file)).ctimeMs }))
      .sort((a, b) => a.time - b.time);

    while (files.length >= MAX_BACKUPS) {
      const oldest = files.shift();
      fs.unlinkSync(path.join(BACKUP_DIR, oldest.name));
      console.log(`[BACKUP] Rotasi: Menghapus backup lama ${oldest.name}`);
    }
  } catch (err) {
    console.error('[BACKUP] Gagal rotasi:', err);
  }
}

export async function runAutoBackup() {
  console.log('[BACKUP] Menjalankan backup otomatis...');
  try {
    if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });

    const backup = await createBackup();
    const dest = path.join(BACKUP_DIR, `backup-${Date.now()}.zip`);
    fs.copyFileSync(backup.path, dest);

    await rotateBackups();
    console.log(`[BACKUP] Berhasil tersimpan di ${dest}`);
  } catch (err) {
    console.error('[BACKUP] Gagal otomatis:', err);
  }
}

export function initBackupCron() {
  // Jalankan tiap 6 jam
  cron.schedule('0 */6 * * *', runAutoBackup);
  console.log('[BACKUP] Cron backup otomatis aktif (tiap 6 jam)');
}
