import { logCustom } from "../../lib/logger.js";
import { downloadToBuffer } from "../../lib/utils.js";

import ApiAutoresbotModule from "api-autoresbot";
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;
import config from "../../config.js";

async function sendMessageWithQuote(sock, remoteJid, message, text) {
  await sock.sendMessage(remoteJid, { text }, { quoted: message });
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command } = messageInfo;

  try {
    if (!content.trim() || content.trim() == "") {
      return sendMessageWithQuote(
        sock,
        remoteJid,
        message,
        `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${
          prefix + command
        } kucing lucu*_`
      );
    }

    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const api = new ApiAutoresbot(config.APIKEY);

    const response = await api.get("/api/search/tiktoksearch", {
      text: content,
    });

    const result = response?.data || response;

    if (!result || !result.no_watermark) {
      throw new Error("API tidak mengembalikan data valid");
    }

    const audioBuffer = await downloadToBuffer(result.no_watermark, "mp4");

    await sock.sendMessage(
      remoteJid,
      {
        video: audioBuffer,
        caption: result.title,
      },
      { quoted: message }
    );
  } catch (error) {
    console.error("Kesalahan saat memproses perintah TikTok:", error);
    logCustom("info", content, `ERROR-COMMAND-${command}.txt`);
    const errorMessage = `Maaf, terjadi kesalahan saat memproses permintaan Anda. Mohon coba lagi nanti.\n\n*Detail Kesalahan:* ${
      error.message || error
    }`;
    await sendMessageWithQuote(sock, remoteJid, message, errorMessage);
  }
}

export default {
  handle,
  Commands: ["tiktoksearch", "ttsearch", "tts"],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
