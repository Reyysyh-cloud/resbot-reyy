import axios from 'axios';
import config from '../config.js';
import { getDb, initDatabase } from './database.js';

// Alamat endpoint klasifikasi media (stiker & VN). Isi setelah endpoint autoresbot tersedia.
// Kosongkan ('') untuk mematikan pengecekan sama sekali.
// Format yang dikirim: POST { jenis: 'sticker'|'audio', mimetype, data: <base64> }
// Format balasan yang diharapkan: { flagged: true|false, kategori: 'jomok'|'desah'|'aman' }
const URL_MODERASI = '';
const TIMEOUT_MS = 20000;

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
  return Boolean(URL_MODERASI && config.APIKEY);
}

// Kirim isi file ke layanan klasifikasi. Mengembalikan { flagged, kategori } atau null
// kalau layanan belum siap / gagal (dalam kasus itu pesan dibiarkan, tidak dihapus).
export async function periksaBuffer(buffer, jenis, mimetype) {
  if (!moderasiAktif()) return null;
  try {
    const res = await axios.post(
      URL_MODERASI,
      {
        jenis,
        mimetype,
        data: buffer.toString('base64'),
      },
      {
        headers: { Authorization: `Bearer ${config.APIKEY}` },
        timeout: TIMEOUT_MS,
        validateStatus: () => true,
      },
    );

    if (res.status !== 200 || typeof res.data?.flagged !== 'boolean') {
      console.warn(`[MODERASI] respon tidak valid, HTTP ${res.status}`);
      return null;
    }

    return {
      flagged: res.data.flagged,
      kategori: String(res.data.kategori || '').toLowerCase(),
    };
  } catch (error) {
    console.warn('[MODERASI] gagal memeriksa media:', error?.message || error);
    return null;
  }
}
