import sharp from 'sharp';
import ApiAutoresbotModule from 'api-autoresbot';
import config from '../config.js';
import mess from '../strings.js';
import { logWithTime } from './utils.js';
import {
  addUser,
  removeUser,
  getUser,
  isUserPlaying,
} from '../database/temporary_db/tebak visual.js';

const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;

const WAKTU_GAMES = 60;
const HADIAH = 10;
const JEDA_PETUNJUK_MS = 30000;
const LEBAR_MAKS = 400;
const GRID = 3;
const BLUR_AWAL = 25;
const BLUR_PETUNJUK = 8;

function denganBatas(promise, ms, label) {
  let timer;
  const batas = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} melebihi ${ms / 1000} detik`)), ms);
  });
  return Promise.race([promise, batas]).finally(() => clearTimeout(timer));
}

export function rapikanJawaban(teks) {
  return String(teks || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

async function ambilSoal() {
  const api = new ApiAutoresbot(config.APIKEY);
  const response = await denganBatas(api.get('/api/game/tebakgambar'), 15000, 'Server soal');
  const { img, jawaban, deskripsi } = response?.data || {};
  if (!img || !rapikanJawaban(jawaban)) throw new Error('Soal tidak lengkap dari server');
  return { img, jawaban, deskripsi };
}

async function unduh(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Gagal mengunduh gambar (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

async function bacaGambar(buf) {
  const awal = await sharp(buf).rotate().metadata();
  const lebar = Math.min(awal.width || LEBAR_MAKS, LEBAR_MAKS);
  const kecil = await sharp(buf)
    .rotate()
    .resize({ width: lebar, withoutEnlargement: true })
    .png()
    .toBuffer();
  const info = await sharp(kecil).metadata();
  return { buf: kecil, width: info.width, height: info.height };
}

async function gambarBlur(buf, radius) {
  const { buf: kecil } = await bacaGambar(buf);
  return sharp(kecil)
    .blur(Math.max(0.3, radius / 2))
    .jpeg({ quality: 85 })
    .toBuffer();
}

async function gambarPuzzle(buf) {
  const { buf: kecil, width, height } = await bacaGambar(buf);
  const w = Math.floor(width / GRID);
  const h = Math.floor(height / GRID);
  const jumlah = GRID * GRID;

  const urutan = Array.from({ length: jumlah }, (_, i) => i);
  do {
    for (let i = urutan.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [urutan[i], urutan[j]] = [urutan[j], urutan[i]];
    }
  } while (urutan.every((v, i) => v === i));

  const bagian = [];
  for (let posisi = 0; posisi < jumlah; posisi++) {
    const asal = urutan[posisi];
    const potongan = await sharp(kecil)
      .extract({
        left: (asal % GRID) * w,
        top: Math.floor(asal / GRID) * h,
        width: w,
        height: h,
      })
      .toBuffer();
    bagian.push({
      input: potongan,
      left: (posisi % GRID) * w,
      top: Math.floor(posisi / GRID) * h,
    });
  }

  return sharp({
    create: { width: w * GRID, height: h * GRID, channels: 3, background: '#ffffff' },
  })
    .composite(bagian)
    .jpeg({ quality: 85 })
    .toBuffer();
}

function teksMulai(jenis, deskripsi) {
  const judul = jenis === 'puzzle' ? '🧩 *TEBAK PUZZLE*' : '🖼️ *TEBAK GAMBAR BLUR*';
  const info =
    jenis === 'puzzle'
      ? 'Gambar dipotong dan diacak. Susun dalam pikiran lalu tebak isinya.'
      : `Gambar masih buram. Petunjuk datang setelah ${JEDA_PETUNJUK_MS / 1000} detik.`;
  return (
    `${judul}\n${info}\n\n` +
    (deskripsi ? `Deskripsi : ${deskripsi}\n` : '') +
    `Waktu : ${WAKTU_GAMES}s\nKetik jawabanmu, atau *nyerah* untuk menyerah.`
  );
}

export async function mulaiTebakVisual({ sock, message, remoteJid, jenis }) {
  if (isUserPlaying(remoteJid)) {
    return await sock.sendMessage(remoteJid, { text: mess.game.isPlaying }, { quoted: message });
  }

  try {
    logWithTime('Tebak Visual', `${jenis} | mengambil soal`);
    const soal = await ambilSoal();
    logWithTime('Tebak Visual', `${jenis} | mengunduh gambar`);
    const buf = await unduh(soal.img);
    logWithTime('Tebak Visual', `${jenis} | memproses gambar`);
    const gambarAwal = await denganBatas(
      jenis === 'puzzle' ? gambarPuzzle(buf) : gambarBlur(buf, BLUR_AWAL),
      30000,
      'Pemrosesan gambar',
    );

    const data = {
      jenis,
      answer: rapikanJawaban(soal.jawaban),
      hadiah: HADIAH,
      command: jenis === 'puzzle' ? '.tebakpuzzle' : '.tebakblur',
      timers: [],
    };
    addUser(remoteJid, data);

    logWithTime('Tebak Visual', `${jenis} | mengirim soal`);
    await sock.sendMessage(
      remoteJid,
      { image: gambarAwal, caption: teksMulai(jenis, soal.deskripsi) },
      { quoted: message },
    );
    logWithTime('Tebak Visual', `${jenis} | jawaban: ${soal.jawaban}`);

    if (jenis === 'blur') {
      data.timers.push(
        setTimeout(async () => {
          if (!isUserPlaying(remoteJid) || getUser(remoteJid) !== data) return;
          try {
            const petunjuk = await gambarBlur(buf, BLUR_PETUNJUK);
            await sock.sendMessage(
              remoteJid,
              { image: petunjuk, caption: '💡 _Petunjuk: gambar mulai terlihat._' },
              { quoted: message },
            );
          } catch (error) {
            logWithTime('Tebak Visual', `Gagal kirim petunjuk: ${error?.message || error}`);
          }
        }, JEDA_PETUNJUK_MS),
      );
    }

    data.timers.push(
      setTimeout(async () => {
        if (!isUserPlaying(remoteJid) || getUser(remoteJid) !== data) return;
        removeUser(remoteJid);
        try {
          await sock.sendMessage(
            remoteJid,
            { text: mess.game_handler.waktu_habis.replace('@answer', soal.jawaban) },
            { quoted: message },
          );
        } catch (error) {
          logWithTime('Tebak Visual', `Gagal kirim pesan waktu habis: ${error?.message || error}`);
        }
      }, WAKTU_GAMES * 1000),
    );
  } catch (error) {
    removeUser(remoteJid);
    logWithTime('Tebak Visual', `Gagal memulai permainan: ${error?.message || error}`);
    await sock.sendMessage(
      remoteJid,
      { text: '⚠️ _Gagal memuat soal. Coba lagi sebentar lagi._' },
      { quoted: message },
    );
  }
}

export { removeUser, getUser, isUserPlaying };
