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
  getUser,
  isUserPlaying,
} from "../../database/temporary_db/tebak kata.js";

function rapikanJawaban(teks) {
  return String(teks || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, fullText } = messageInfo;

  if (!String(fullText || "").toLowerCase().includes("kata")) {
    return true;
  }

  if (isUserPlaying(remoteJid)) {
    return await sock.sendMessage(
      remoteJid,
      { text: mess.game.isPlaying },
      { quoted: message }
    );
  }

  try {
    const response = await api.get(`/api/game/tebakkata`);

    const soal = response?.data?.soal;
    const jawaban =
      typeof response?.data?.jawaban === "string"
        ? response.data.jawaban.trim()
        : "";

    if (!soal || !jawaban) {
      logWithTime(
        "Tebak kata",
        `Soal tidak lengkap dari server: ${JSON.stringify(response?.data)}`
      );
      return await sock.sendMessage(
        remoteJid,
        { text: "⚠️ _Soal sedang tidak tersedia. Coba lagi sebentar lagi._" },
        { quoted: message }
      );
    }

    addUser(remoteJid, {
      answer: rapikanJawaban(jawaban),
      hadiah: 10,
      command: fullText,
      timer: null,
    });

    const timer = setTimeout(async () => {
      if (!isUserPlaying(remoteJid)) return;

      removeUser(remoteJid);

      try {
        if (mess.game_handler.waktu_habis) {
          const messageWarning = mess.game_handler.waktu_habis.replace(
            "@answer",
            jawaban
          );
          await sock.sendMessage(
            remoteJid,
            { text: messageWarning },
            { quoted: message }
          );
        }
      } catch (error) {
        logWithTime(
          "Tebak kata",
          `Gagal kirim pesan waktu habis: ${error?.message || error}`
        );
      }
    }, WAKTU_GAMES * 1000);

    const data = getUser(remoteJid);
    if (data) {
      data.timer = timer;
    } else {
      clearTimeout(timer);
    }

    logWithTime("Tebak kata", `Jawaban : ${jawaban}`);

    await sock.sendMessage(
      remoteJid,
      {
        text: `Silahkan Jawab Pertanyaan Berikut\n\n${soal}\nWaktu : ${WAKTU_GAMES}s`,
      },
      { quoted: message }
    );
  } catch (error) {
    removeUser(remoteJid);
    logWithTime(
      "Tebak kata",
      `Gagal memulai permainan: ${error?.message || error}`
    );

    await sock.sendMessage(
      remoteJid,
      { text: "⚠️ _Gagal memuat soal. Coba lagi sebentar lagi._" },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["tebak", "tebakkata"],
  OnlyPremium: false,
  OnlyOwner: false,
};
