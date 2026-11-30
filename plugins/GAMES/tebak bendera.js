import ApiAutoresbotModule from "api-autoresbot";
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;

import config from "../../config.js";
const api = new ApiAutoresbot(config.APIKEY);
import mess from "../../strings.js";
import { logWithTime } from "../../lib/utils.js";

const WAKTU_GAMES = 60;

import {
  addUser,
  removeUser,
  isUserPlaying,
} from "../../database/temporary_db/tebak bendera.js";

function rapikanJawaban(teks) {
  return String(teks || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, fullText } = messageInfo;

  if (!String(fullText || '').toLowerCase().includes('bendera')) {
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
    const response = await api.get(`/api/game/bendera`);

    const UrlData = response.data.url_download;
    const answer = response.data.name;

    if (!rapikanJawaban(answer)) {
      logWithTime('Tebak Bendera', `Soal tidak lengkap dari server: ${JSON.stringify(response?.data)}`);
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
          const messageWarning = mess.game_handler.waktu_habis.replace(
            "@answer",
            answer
          );
          await sock.sendMessage(
            remoteJid,
            { text: messageWarning },
            { quoted: message }
          );
        }
      } catch (error) {
        logWithTime('Tebak Bendera', `Gagal kirim pesan waktu habis: ${error?.message || error}`);
      }
    }, WAKTU_GAMES * 1000);

    if (isUserPlaying(remoteJid)) {
      dataGame.timer = timer;
    } else {
      clearTimeout(timer);
    }

    await sock.sendMessage(
      remoteJid,
      {
        image: { url: UrlData },
        caption: `Sebutkan Nama Negara Di Atas Ini\n\nWaktu : ${WAKTU_GAMES}s`,
      },
      { quoted: message }
    );

    logWithTime("Tebak Bendera", `Jawaban : ${answer}`);
  } catch (error) {
    removeUser(remoteJid);
    logWithTime('Tebak Bendera', `Gagal memulai permainan: ${error?.message || error}`);

    await sock.sendMessage(
      remoteJid,
      { text: '⚠️ _Gagal memuat soal. Coba lagi sebentar lagi._' },
      { quoted: message },
    );
  }
}
export default {
  handle,
  Commands: ["tebak", "tebakbendera"],
  OnlyPremium: false,
  OnlyOwner: false,
};
