/**
 * Penghitung pemakaian untuk mode 'percobaan' (lihat lib/modeBot.js).
 *
 * Tiap user punya jatah MAKS_PERCOBAAN perintah. Hitungan disimpan di
 * database/additional/percobaan.json, jadi tidak reset saat bot restart.
 * Folder `database` tidak ditimpa oleh .update.
 *
 * Mengatur ulang dari konsol/skrip: hapus entri user di file itu (atau
 * kosongkan jadi {}) lalu restart bot.
 */

import fs from 'fs';
import path from 'path';

import { MAKS_PERCOBAAN } from './modeBot.js';

const FILE_DATA = path.join('database', 'additional', 'percobaan.json');

let data = null; // { [idUser]: jumlah pemakaian }
function muat() {
  if (data) return data;
  try {
    data = JSON.parse(fs.readFileSync(FILE_DATA, 'utf8')) || {};
  } catch {
    data = {};
  }
  return data;
}

let timerSimpan = null;
function simpan() {
  if (timerSimpan) return;
  timerSimpan = setTimeout(() => {
    timerSimpan = null;
    try {
      fs.mkdirSync(path.dirname(FILE_DATA), { recursive: true });
      fs.writeFileSync(FILE_DATA, JSON.stringify(muat()));
    } catch (error) {
      console.warn('[PERCOBAAN] hitungan gagal disimpan:', error?.message || error);
    }
  }, 1000);
  timerSimpan.unref?.();
}

/** Sisa jatah user (tanpa mengubah hitungan). */
function sisaPercobaan(idUser) {
  return Math.max(0, MAKS_PERCOBAAN - (Number(muat()[idUser]) || 0));
}

/**
 * Pakai satu jatah. Bila jatah sudah habis, hitungan TIDAK bertambah.
 * @returns {{ ok: boolean, dipakai: number, sisa: number }}
 */
function pakaiPercobaan(idUser) {
  const d = muat();
  const dipakai = Number(d[idUser]) || 0;
  if (dipakai >= MAKS_PERCOBAAN) return { ok: false, dipakai, sisa: 0 };

  d[idUser] = dipakai + 1;
  simpan();
  return { ok: true, dipakai: dipakai + 1, sisa: MAKS_PERCOBAAN - (dipakai + 1) };
}

/**
 * Reset jatah satu user (cocok lewat angka di depan @, jadi LID/nomor sama saja),
 * atau semua user bila `nomor` kosong. Lewat memori supaya tidak ditimpa simpan().
 * @returns {number} jumlah entri yang dihapus
 */
function resetPercobaan(nomor) {
  const d = muat();
  const angka = (id) => String(id).split('@')[0].split(':')[0];
  const kunci = Object.keys(d).filter((k) => !nomor || angka(k) === angka(nomor));
  kunci.forEach((k) => delete d[k]);
  simpan();
  return kunci.length;
}

export { pakaiPercobaan, sisaPercobaan, resetPercobaan };
