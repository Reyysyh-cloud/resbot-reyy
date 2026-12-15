import ApiAutoresbotModule from 'api-autoresbot';
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;

import config from '../../config.js';
const api = new ApiAutoresbot(config.APIKEY);
import mess from '../../strings.js';

import { logWithTime } from '../../lib/utils.js';
import { addUser, removeUser, isUserPlaying } from '../../lib/tebakPemainBolaSession.js';

const WAKTU_GAMES = 60;

function rapikanJawaban(teks) {
  return String(teks || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, fullText } = messageInfo;

  if (!String(fullText || '').toLowerCase().includes('pemainbola')) {
    return true;
  }

  if (isUserPlaying(remoteJid)) {
    return await sock.sendMessage(remoteJid, { text: mess.game.isPlaying }, { quoted: message });
  }

  try {
    const response = await api.get(`/api/game/pemain-bola`);

    const question_image = response?.data?.download_url || response?.data?.image || response?.data?.url;
    const answer = response?.data?.answer || response?.data?.jawaban;

    if (!rapikanJawaban(answer)) {
      logWithTime('Tebak Pemain Bola', `Soal tidak lengkap dari server: ${JSON.stringify(response?.data)}`);
      return await sock.sendMessage(
        remoteJid,
        { text: '⚠️ _Soal sedang tidak tersedia. Coba lagi sebentar lagi._' },
        { quoted: message },
      );
    }

    const dataGame = {
      answer: rapikanJawaban(answer),
      hadiah: 10,
      command: fullText,
      timer: null,
    };

    addUser(remoteJid, dataGame);

    const timer = setTimeout(async () => {
      if (!isUserPlaying(remoteJid)) return;

      removeUser(remoteJid);

      try {
        if (mess.game_handler?.waktu_habis) {
          const handlerTimeout = mess.game_handler.waktu_habis.replace('@answer', answer);
          await sock.sendMessage(remoteJid, { text: handlerTimeout }, { quoted: message });
        }
      } catch (error) {
        logWithTime('Tebak Pemain Bola', `Gagal kirim pesan waktu habis: ${error?.message || error}`);
      }
    }, WAKTU_GAMES * 1000);

    if (isUserPlaying(remoteJid)) {
      dataGame.timer = timer;
    } else {
      clearTimeout(timer);
    }

    // Unduh buffer gambar atau kirim via URL
    if (question_image) {
      try {
        const resImg = await fetch(question_image, { signal: AbortSignal.timeout(15000) });
        if (resImg.ok) {
          const buffer = Buffer.from(await resImg.arrayBuffer());
          await sock.sendMessage(
            remoteJid,
            {
              image: buffer,
              caption: `⚽ *TEBAK PEMAIN BOLA*\nSebutkan Nama Pemain Bola Di Atas!\n\nWaktu : ${WAKTU_GAMES}s\nKetik *nyerah* untuk menyerah.`,
            },
            { quoted: message },
          );
        } else {
          throw new Error(`HTTP ${resImg.status}`);
        }
      } catch {
        // Fallback jika fetch buffer gagal, kirim langsung via url
        await sock.sendMessage(
          remoteJid,
          {
            image: { url: question_image },
            caption: `⚽ *TEBAK PEMAIN BOLA*\nSebutkan Nama Pemain Bola Di Atas!\n\nWaktu : ${WAKTU_GAMES}s\nKetik *nyerah* untuk menyerah.`,
          },
          { quoted: message },
        );
      }
    } else {
      throw new Error('URL Gambar tidak ditemukan di respon API');
    }

    logWithTime('Tebak Pemain Bola', `Jawaban : ${answer}`);
  } catch (error) {
    removeUser(remoteJid);
    logWithTime('Tebak Pemain Bola', `Gagal memulai permainan: ${error?.message || error}`);

    await sock.sendMessage(
      remoteJid,
      { text: '⚠️ _Gagal memuat soal. Coba lagi sebentar lagi._' },
      { quoted: message },
    );
  }
}

export default {
  handle,
  Commands: ['tebak', 'tebakpemainbola'],
  OnlyPremium: false,
  OnlyOwner: false,
};
