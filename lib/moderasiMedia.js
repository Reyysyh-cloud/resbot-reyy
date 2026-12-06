import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import config from '../config.js';
import { getDb, initDatabase } from './database.js';
import { apiGet } from './apiClient.js';
import { uploadImageFile } from './uploader.js';

// Skor NSFW dari autoresbot (0–1). Di atas angka ini stiker dianggap jomok.
const AMBANG_JOMOK = 0.4;

// Stiker animasi dicek di beberapa titik waktu, supaya bagian yang jomok di tengah ikut kena
const TITIK_DETIK = [1, 2];

// Versi kunci cache. Ganti angka ini kalau logika cek berubah, supaya hasil lama dicek ulang.
const VERSI_CACHE = 'v2';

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
  const teks = typeof h === 'string' ? h : Buffer.from(h).toString('base64');
  return `${VERSI_CACHE}:${teks}`;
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

// Catatan sementara (di memori) stiker/foto yang baru dihapus di tiap grup. Pesan aslinya sudah
// terhapus dan tidak bisa dibalas lagi, jadi .bukanjomok memakai catatan ini. Hilang saat bot restart.
const BATAS_CATATAN = 10;
const catatanTerakhir = new Map();

export function catatTerakhir(remoteJid, item) {
  if (!remoteJid || !item?.hash) return;
  const daftar = catatanTerakhir.get(remoteJid) || [];
  daftar.push({ ...item, waktu: Date.now() });
  while (daftar.length > BATAS_CATATAN) daftar.shift();
  catatanTerakhir.set(remoteJid, daftar);
}

export function ambilTerakhir(remoteJid) {
  const daftar = catatanTerakhir.get(remoteJid) || [];
  return daftar.length ? daftar[daftar.length - 1] : null;
}

// Ambil dan buang semua catatan dengan hash itu (satu stiker bisa dikirim beberapa orang).
export function tarikCatatan(remoteJid, hash) {
  const daftar = catatanTerakhir.get(remoteJid) || [];
  const diambil = daftar.filter((x) => x.hash === hash);
  catatanTerakhir.set(
    remoteJid,
    daftar.filter((x) => x.hash !== hash),
  );
  return diambil;
}

export function moderasiAktif() {
  return Boolean(config.APIKEY);
}

// Ambil satu frame dari stiker/gambar sebagai PNG. detik = 0 berarti frame pertama.
async function ambilFrame(filePath, detik = 0) {
  const { default: ffmpegInstaller } = await import('@ffmpeg-installer/ffmpeg');
  const keluaran = path.join(
    os.tmpdir(),
    `frame_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.png`,
  );

  const args = ['-y', '-loglevel', 'error'];
  if (detik > 0) args.push('-ss', String(detik));
  args.push('-i', filePath, '-frames:v', '1', keluaran);

  await new Promise((resolve, reject) => {
    const proses = spawn(ffmpegInstaller.path, args);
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

// Cek satu file gambar lewat autoresbot. Mengembalikan skor tertinggi (porn/hentai/sexy) atau null.
async function skorSatuFile(file, opsiUpload = {}) {
  const url = await uploadImageFile(file, { label: 'ANTIMEDIA', ...opsiUpload });
  const res = await apiGet('/api/tools/check_nsfw', {
    feature: 'ANTIMEDIA',
    params: { apikey: config.APIKEY, url },
  });

  const scores = res?.data?.data?.scores;
  if (!res?.data?.status || !scores) return null;

  const nilai = Math.max(
    Number(scores.porn) || 0,
    Number(scores.hentai) || 0,
    Number(scores.sexy) || 0,
  );
  return { nilai, scores };
}

// Cek stiker/gambar. Stiker animasi dicek beberapa frame, dan hasil tertinggi yang dipakai.
// Mengembalikan { flagged, kategori } atau null kalau gagal (pesan dibiarkan, tidak dihapus).
export async function periksaGambar(filePath) {
  if (!moderasiAktif()) return null;

  const sementara = [];
  try {
    await fs.promises.mkdir(os.tmpdir(), { recursive: true });

    // File asli dikirim tanpa konversi lokal, karena konversi ffmpeg sering gagal di stiker animasi
    const daftar = [{ file: filePath, label: 'asli', opsi: { convert: false } }];
    for (const detik of TITIK_DETIK) {
      try {
        const frame = await ambilFrame(filePath, detik);
        sementara.push(frame);
        daftar.push({ file: frame, label: `${detik}s`, opsi: {} });
      } catch (error) {
        console.warn(`[ANTIMEDIA] frame ${detik}s gagal diambil:`, error?.message || error);
      }
    }

    let tertinggi = null;
    for (const { file, label, opsi } of daftar) {
      try {
        const hasil = await skorSatuFile(file, opsi);
        if (!hasil) continue;
        console.log(
          `[ANTIMEDIA] ${label} skor nsfw=${hasil.nilai.toFixed(4)} scores=${JSON.stringify(hasil.scores)}`,
        );
        if (!tertinggi || hasil.nilai > tertinggi.nilai) tertinggi = hasil;
      } catch (error) {
        console.warn(`[ANTIMEDIA] gagal cek ${label}:`, error?.message || error);
      }
    }

    if (!tertinggi) {
      console.warn('[ANTIMEDIA] tidak ada hasil cek yang valid');
      return null;
    }

    const flagged = tertinggi.nilai >= AMBANG_JOMOK;
    console.log(
      `[ANTIMEDIA] hasil nilai=${tertinggi.nilai.toFixed(4)} ambang=${AMBANG_JOMOK} flagged=${flagged}`,
    );

    return { flagged, kategori: flagged ? 'jomok' : 'aman' };
  } catch (error) {
    console.warn('[ANTIMEDIA] gagal memeriksa stiker:', error?.message || error);
    return null;
  } finally {
    for (const f of sementara) {
      fs.promises.unlink(f).catch(() => {});
    }
  }
}
