import fs from 'fs';
import path from 'path';
import { spawn, execSync } from 'child_process';

const PENANDA = path.join(process.cwd(), 'database', '.zapo-update.json');

const PAKET = ['zapo-js', '@zapo-js/store-sqlite'];

function versiTerpasang(nama) {
  try {
    const pkgPath = path.join(process.cwd(), 'node_modules', ...nama.split('/'), 'package.json');
    const data = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    return data.version || null;
  } catch {
    return null;
  }
}

function versiNpm(nama) {
  try {
    const out = execSync(`npm view ${nama} version`, {
      encoding: 'utf8',
      timeout: 60_000,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return String(out).trim() || null;
  } catch {
    return null;
  }
}

function lebihBaru(a, b) {
  const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

function bacaPenanda() {
  try {
    return JSON.parse(fs.readFileSync(PENANDA, 'utf8'));
  } catch {
    return null;
  }
}

function tulisPenanda(obj) {
  try {
    fs.writeFileSync(PENANDA, JSON.stringify(obj, null, 2));
  } catch (error) {
    console.warn('[ZAPO] Gagal menulis penanda update:', error?.message || error);
  }
}

function hapusPenanda() {
  try {
    fs.unlinkSync(PENANDA);
  } catch {
  }
}

function npmInstall(specs) {
  return new Promise((resolve) => {
    try {
      const proc = spawn('npm', ['install', ...specs], { stdio: 'inherit', shell: true });
      proc.on('close', (code) => resolve(code === 0));
      proc.on('error', () => resolve(false));
    } catch {
      resolve(false);
    }
  });
}

async function sinkronkanZapo({ autoUpdate = true } = {}) {
  const penanda = bacaPenanda();
  if (penanda && penanda.verified === false && penanda.previous) {
    console.warn(
      '[ZAPO] Update sebelumnya tidak terverifikasi (bot tidak berhasil konek). Rollback ke versi lama...',
    );
    const specs = PAKET.map((n) => (penanda.previous[n] ? `${n}@${penanda.previous[n]}` : null)).filter(
      Boolean,
    );
    if (specs.length) {
      const ok = await npmInstall(specs);
      console.warn(
        ok
          ? `[ZAPO] Rollback berhasil: ${specs.join(', ')}`
          : '[ZAPO] Rollback gagal dijalankan (cek jaringan/npm).',
      );
    }
    hapusPenanda();
    return;
  }

  if (!autoUpdate) return;

  const perluUpdate = [];
  const previous = {};
  for (const nama of PAKET) {
    const terpasang = versiTerpasang(nama);
    previous[nama] = terpasang;
    const terbaru = versiNpm(nama);
    if (terpasang && terbaru && lebihBaru(terbaru, terpasang)) {
      perluUpdate.push(nama);
      console.log(`[ZAPO] ${nama}: ${terpasang} -> ${terbaru} (update tersedia)`);
    }
  }

  if (!perluUpdate.length) {
    console.log('[ZAPO] zapo-js sudah versi terbaru.');
    return;
  }

  tulisPenanda({ previous, at: Date.now(), verified: false });

  const ok = await npmInstall(perluUpdate.map((n) => `${n}@latest`));
  if (ok) {
    console.log('[ZAPO] Update selesai — akan diverifikasi setelah koneksi berhasil.');
  } else {
    console.warn('[ZAPO] Update gagal dijalankan (npm). Tetap pakai versi lama.');
    hapusPenanda();
  }
}

function pantauVerifikasiZapo({ timeoutMs = 15 * 60 * 1000 } = {}) {
  const penanda = bacaPenanda();
  if (!penanda || penanda.verified !== false) return;

  const mulai = Date.now();
  const timer = setInterval(() => {
    const terhubung = Object.values(global.statusConnected || {}).some(Boolean);
    if (terhubung) {
      clearInterval(timer);
      hapusPenanda();
      console.log('[ZAPO] ✅ Update zapo-js terverifikasi (koneksi berhasil).');
    } else if (Date.now() - mulai > timeoutMs) {
      clearInterval(timer);
      console.warn(
        '[ZAPO] ⚠️ Koneksi belum berhasil sampai batas waktu — zapo-js akan di-rollback saat restart berikutnya.',
      );
    }
  }, 5_000);
  timer.unref?.();
}

export { sinkronkanZapo, pantauVerifikasiZapo };
