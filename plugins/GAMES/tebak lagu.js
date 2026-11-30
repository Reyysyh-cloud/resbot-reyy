import ApiAutoresbotModule from 'api-autoresbot';
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;

import config from '../../config.js';
const api = new ApiAutoresbot(config.APIKEY);
import mess from '../../strings.js';
import { logWithTime } from '../../lib/utils.js';

const WAKTU_GAMES = 60;

import { addUser, removeUser, isUserPlaying } from '../../database/temporary_db/tebak lagu.js';

function rapikanJawaban(teks) {
  return String(teks || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, fullText } = messageInfo;

  if (!String(fullText || '').toLowerCase().includes('lagu')) {
    return true;
  }

  if (isUserPlaying(remoteJid)) {
    return await sock.sendMessage(
      remoteJid,
      { text: mess.game.isPlaying },
      { quoted: message },
    );
  }

  try {
    const response = await api.get(`/api/game/tebaklagu`);

    const UrlData = response.data.link_song;
    const answer = response.data.jawaban;
    const artist = response.data.artist;

    if (!rapikanJawaban(answer)) {
      logWithTime('Tebak Lagu', `Soal tidak lengkap dari server: ${JSON.stringify(response?.data)}`);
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
        if (mess.game_handler.waktu_habis) {
          const messageWarning = mess.game_handler.waktu_habis.replace('@answer', answer);
          await sock.sendMessage(remoteJid, { text: messageWarning }, { quoted: message });
        }
      } catch (error) {
        logWithTime('Tebak Lagu', `Gagal kirim pesan waktu habis: ${error?.message || error}`);
      }
    }, WAKTU_GAMES * 1000);

    if (isUserPlaying(remoteJid)) {
      dataGame.timer = timer;
    } else {
      clearTimeout(timer);
    }

    await sock.sendMessage(
      remoteJid,
      { audio: { url: UrlData }, mimetype: 'audio/mp4' },
      { quoted: message },
    );

    await sock.sendMessage(
      remoteJid,
      {
        text: `Lagu Tersebut Adalah Lagu dari?\n\nArtist : ${artist}\nWaktu : ${WAKTU_GAMES}s`,
      },
      { quoted: message },
    );

    logWithTime('Tebak lagu', `Jawaban : ${answer}`);
  } catch (error) {
    console.log(error);
    removeUser(remoteJid);
    logWithTime('Tebak Lagu', `Gagal memulai permainan: ${error?.message || error}`);

    await sock.sendMessage(
      remoteJid,
      { text: '⚠️ _Gagal memuat soal. Coba lagi sebentar lagi._' },
      { quoted: message },
    );
  }
}

export default {
  handle,
  Commands: ['tebak', 'tebaklagu'],
  OnlyPremium: false,
  OnlyOwner: false,
};
