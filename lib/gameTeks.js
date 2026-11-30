import mess from '../strings.js';
import { logWithTime } from './utils.js';
import { rapikanJawaban } from './tebakVisual.js';
import {
  addUser,
  removeUser,
  getUser,
  isUserPlaying,
} from '../database/temporary_db/tebak visual.js';

const WAKTU_GAMES = 60;
const HADIAH = 10;

const SOAL_EMOJI = [
  { soal: '🦁👑', jawaban: 'raja singa' },
  { soal: '🐱🐭', jawaban: 'kucing dan tikus' },
  { soal: '☕🌅', jawaban: 'kopi pagi' },
  { soal: '🍳🥚', jawaban: 'telur dadar' },
  { soal: '🔥🚒', jawaban: 'pemadam kebakaran' },
  { soal: '🌧️☂️', jawaban: 'hujan' },
  { soal: '🏠🔑', jawaban: 'kunci rumah' },
  { soal: '🎂🕯️', jawaban: 'ulang tahun' },
  { soal: '🐘🐭', jawaban: 'gajah dan tikus' },
  { soal: '⚽🥅', jawaban: 'sepak bola' },
  { soal: '🚗💨', jawaban: 'ngebut' },
  { soal: '👨‍🍳🍝', jawaban: 'koki' },
];

const SOAL_SUSUN = [
  'komputer', 'jendela', 'sepatu', 'pelangi', 'bintang', 'gunung',
  'samudra', 'keyboard', 'kucing', 'sekolah', 'perpustakaan', 'matahari',
  'kereta', 'lapangan', 'telepon', 'kebun', 'senyum', 'jembatan',
];

function acak(teks) {
  const huruf = [...teks];
  do {
    for (let i = huruf.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [huruf[i], huruf[j]] = [huruf[j], huruf[i]];
    }
  } while (huruf.join('') === teks && teks.length > 1);
  return huruf.join(' ');
}

function pilihAcak(daftar) {
  return daftar[Math.floor(Math.random() * daftar.length)];
}

export async function mulaiGameTeks({ sock, message, remoteJid, jenis }) {
  if (isUserPlaying(remoteJid)) {
    return await sock.sendMessage(remoteJid, { text: mess.game.isPlaying }, { quoted: message });
  }

  let soal;
  let teks;
  let command;
  if (jenis === 'emoji') {
    soal = pilihAcak(SOAL_EMOJI);
    teks = `😀 *TEBAK EMOJI*\nArti dari emoji ini apa?\n\n${soal.soal}\n\nWaktu : ${WAKTU_GAMES}s\nKetik jawabanmu, atau *nyerah*.`;
    command = '.tebakemoji';
  } else {
    const kata = pilihAcak(SOAL_SUSUN);
    soal = { jawaban: kata };
    teks = `🔤 *SUSUN KATA*\nSusun huruf berikut jadi sebuah kata:\n\n*${acak(kata)}*\n\nWaktu : ${WAKTU_GAMES}s\nKetik jawabanmu, atau *nyerah*.`;
    command = '.susunkata';
  }

  const data = {
    jenis,
    answer: rapikanJawaban(soal.jawaban),
    hadiah: HADIAH,
    command,
    timers: [],
  };
  addUser(remoteJid, data);

  await sock.sendMessage(remoteJid, { text: teks }, { quoted: message });
  logWithTime('Game Teks', `${jenis} | jawaban: ${soal.jawaban}`);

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
        logWithTime('Game Teks', `Gagal kirim pesan waktu habis: ${error?.message || error}`);
      }
    }, WAKTU_GAMES * 1000),
  );
}

