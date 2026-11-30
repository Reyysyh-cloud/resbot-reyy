const limit = 4;

import ApiAutoresbotModule from "api-autoresbot";
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;

import config from "../../config.js";

import { logCustom } from "../../lib/logger.js";
import { resolveTiktokUrl } from "../../lib/scrape/tiktok.js";

function isTikTokUrl(url) {
  return /tiktok\.com/i.test(url);
}

async function sendMessageWithQuote(sock, remoteJid, message, text) {
  await sock.sendMessage(remoteJid, { text }, { quoted: message });
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command } = messageInfo;

  try {
    if (!content?.trim() || !isTikTokUrl(content)) {
      return sendMessageWithQuote(
        sock,
        remoteJid,
        message,
        `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${
          prefix + command
        } https://vt.tiktok.com/ZSjqUj8cc/*_`
      );
    }

    await sock.sendMessage(remoteJid, {
      react: { text: "⏳", key: message.key },
    });

    const validLink = await resolveTiktokUrl(content);

    const api = new ApiAutoresbot(config.APIKEY);

    const response = await api.get("/api/downloader/tiktok-slide", {
      url: validLink,
    });

    if (!response || !response.data || response.data.length === 0) {
      throw new Error("Tidak ada gambar yang ditemukan pada URL tersebut.");
    }

    const imagesToSend = response.data.slice(0, limit);
    for (const imageUrl of imagesToSend) {
      await sock.sendMessage(remoteJid, {
        image: { url: imageUrl },
        caption: ``,
      });
    }
  } catch (error) {
    console.error("Kesalahan saat memproses perintah TikTok:", error);
    logCustom("info", content, `ERROR-COMMAND-${command}.txt`);

    const errorMessage = `Maaf, terjadi kesalahan saat memproses permintaan Anda. Mohon coba lagi nanti.\n\n*Detail Kesalahan:* ${
      error.message || "Kesalahan tidak diketahui"
    }`;
    await sendMessageWithQuote(sock, remoteJid, message, errorMessage);
  }
}

export default {
  handle,
  Commands: ["ttslide", "tiktokslide"],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
