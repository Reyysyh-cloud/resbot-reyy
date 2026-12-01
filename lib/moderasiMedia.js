import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import config from '../config.js';
import { getDb, initDatabase } from './database.js';
import { apiGet } from './apiClient.js';
import { uploadImageFile } from './uploader.js';

// Skor NSFW dari autoresbot (0–1). Di atas angka ini stiker dianggap jomok.
const AMBANG_JOMOK = 0.5;

initDatabase();

let tabelSiap = false;

function pastikanTabel() {
  if (tabelSiap) return;
  getDb()
    .prepare(
      `CREATE TABLE IF NOT EXISTS moderasi_media (
        hash TEXT PRIMARY KEY,
        flagged INTEGER,
        kategori TEXT,
        waktu INTEGER
      )`,
    )
    .run();
  tabelSiap = true;
}

// Sidik jari file dari fileSha256 WhatsApp. Hasil cek disimpan supaya file yang sama
// tidak diperiksa ulang (hemat kuota API).
export function ambilHash(mediaMessage) {
  const h = mediaMessage?.fileSha256;
  if (!h) return null;
  if (typeof h === 'string') return h;
  return Buffer.from(h).toString('base64');
}

export function cariHasil(hash) {
  if (!hash) return null;
  pastikanTabel();
  const baris = getDb()
    .prepare('SELECT flagged, kategori FROM moderasi_media WHERE hash = ?')
    .get(hash);
  return baris ? { flagged: !!baris.flagged, kategori: baris.kategori || '' } : null;
}

export function simpanHasil(hash, flagged, kategori) {
  if (!hash) return;
  pastikanTabel();
  getDb()
    .prepare(
      'INSERT OR REPLACE INTO moderasi_media (hash, flagged, kategori, waktu) VALUES (?, ?, ?, ?)',
    )
    .run(hash, flagged ? 1 : 0, kategori || '', Date.now());
}

export function moderasiAktif() {
  return Boolean(config.APIKEY);
}

// Ambil frame pertama dari stiker animasi (webp bergerak) sebagai PNG.
async function ambilFrameAwal(filePath) {
  const { default: ffmpegInstaller } = await import('@ffmpeg-installer/ffmpeg');
  const keluaran = path.join(
    os.tmpdir(),
    `frame_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.png`,
  );

  await new Promise((resolve, reject) => {
    const proses = spawn(ffmpegInstaller.path, [
      '-y',
      '-loglevel',
      'error',
      '-i',
      filePath,
      '-frames:v',
      '1',
      keluaran,
    ]);
    let stderr = '';
    proses.stderr.on('data', (d) => {
      stderr += d;
    });
    proses.on('error', reject);
    proses.on('close', (code) => {
      if (code === 0) return resolve();
      reject(new Error(stderr.trim().split('\n').pop() || `ffmpeg keluar dengan kode ${code}`));
    });
  });

  return keluaran;
}

// Cek satu gambar (stiker). File di-upload dulu ke server autoresbot supaya dapat URL publik,
// lalu URL itu dicek lewat /api/tools/check_nsfw.
// Mengembalikan { flagged, kategori } atau null kalau gagal (pesan dibiarkan, tidak dihapus).
export async function periksaGambar(filePath) {
  if (!moderasiAktif()) return null;
  try {
    // Folder sementara (tmp/sistem) dipakai saat gambar dikonversi, dan kadang hilang di panel.
    await fs.promises.mkdir(os.tmpdir(), { recursive: true });
    let url;
    try {
      url = await uploadImageFile(filePath, { label: 'ANTIMEDIA' });
    } catch (error) {
      console.warn('[ANTIMEDIA] konversi langsung gagal, coba frame pertama:', error?.message || error);
      const frame = await ambilFrameAwal(filePath);
      try {
        url = await uploadImageFile(frame, { label: 'ANTIMEDIA' });
      } finally {
        fs.promises.unlink(frame).catch(() => {});
      }
    }

    const res = await apiGet('/api/tools/check_nsfw', {
      feature: 'ANTIMEDIA',
      params: { apikey: config.APIKEY, url },
    });

    const data = res?.data?.data;
    const scores = data?.scores;
    if (!res?.data?.status || !scores) {
      console.warn('[ANTIMEDIA] respon check_nsfw tidak valid');
      return null;
    }

    const nilai = Math.max(
      Number(scores.porn) || 0,
      Number(scores.hentai) || 0,
      Number(scores.sexy) || 0,
    );
    const flagged = nilai >= AMBANG_JOMOK;

    console.log(
      `[ANTIMEDIA] skor nsfw=${nilai.toFixed(4)} ambang=${AMBANG_JOMOK} flagged=${flagged} scores=${JSON.stringify(scores)}`,
    );

    return { flagged, kategori: flagged ? 'jomok' : 'aman' };
  } catch (error) {
    console.warn('[ANTIMEDIA] gagal memeriksa stiker:', error?.message || error, error?.responseData ? JSON.stringify(error.responseData) : '');
    return null;
  }
}
