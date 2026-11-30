import ApiAutoresbotModule from "api-autoresbot";
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;
import config from "../../config.js";

import { logWithTime } from "../../lib/utils.js";
import mess from "../../strings.js";

import {
  addUser,
  removeUser,
  getUser,
  isUserPlaying,
} from "../../database/temporary_db/cak lontong.js";

const WAKTU_GAMES = 60;

const api = new ApiAutoresbot(config.APIKEY);

const sendMessage = async (sock, remoteJid, content, options = {}) => {
  try {
    await sock.sendMessage(remoteJid, content, options);
  } catch (error) {
    console.error(`Gagal mengirim pesan ke ${remoteJid}:`, error);
  }
};

function rapikanJawaban(teks) {
  return String(teks || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const handle = async (sock, messageInfo) => {
  const { remoteJid, message, fullText } = messageInfo;

  if (!String(fullText || '').toLowerCase().includes('lontong')) {
    return true;
  }

  if (isUserPlaying(remoteJid)) {
    await sendMessage(
      sock,
      remoteJid,
      { text: mess.game.isPlaying },
      { quoted: message }
    );
    return;
  }

  try {
    const response = await api.get("/api/game/caklontong");
    const { soal, jawaban, deskripsi } = response.data;

    if (!rapikanJawaban(jawaban)) {
      logWithTime('Caklontong', `Soal tidak lengkap dari server: ${JSON.stringify(response?.data)}`);
      return await sendMessage(
        sock,
        remoteJid,
        { text: '⚠️ _Soal sedang tidak tersedia. Coba lagi sebentar lagi._' },
        { quoted: message }
      );
    }

    const dataGame = {
      answer: rapikanJawaban(jawaban),
      hadiah: 10,
      deskripsi,
      command: fullText,
      timer: null,
    };

    addUser(remoteJid, dataGame);

    const timer = setTimeout(async () => {
      if (!isUserPlaying(remoteJid)) return;

      removeUser(remoteJid);

      try {
        await sendMessage(
          sock,
          remoteJid,
          {
            text: `Waktu Habis\nJawaban: ${jawaban}\nDeskripsi: ${deskripsi}\n\nIngin bermain? Ketik .cak lontong`,
          },
          { quoted: message }
        );
      } catch (error) {
        logWithTime('Caklontong', `Gagal kirim pesan waktu habis: ${error?.message || error}`);
      }
    }, WAKTU_GAMES * 1000);

    if (isUserPlaying(remoteJid)) {
      dataGame.timer = timer;
    } else {
      clearTimeout(timer);
    }

    await sendMessage(
      sock,
      remoteJid,
      { text: `*Jawablah Pertanyaan Berikut :*\n${soal}\n*Waktu : 60s*` },
      { quoted: message }
    );

    logWithTime("Caklontong", `Jawaban : ${jawaban}`);
  } catch (error) {
    removeUser(remoteJid);
    logWithTime('Caklontong', `Gagal memulai permainan: ${error?.message || error}`);

    await sendMessage(
      sock,
      remoteJid,
      { text: '⚠️ _Gagal memuat soal. Coba lagi sebentar lagi._' },
      { quoted: message }
    );
  }
};

export default {
  handle,
  Commands: ["cak", "caklontong"],
  OnlyPremium: false,
  OnlyOwner: false,
};
