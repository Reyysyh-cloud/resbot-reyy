import { logCustom } from "../../lib/logger.js";
import { downloadToBuffer } from "../../lib/utils.js";
import { resolveTiktokUrl } from "../../lib/scrape/tiktok.js";

import ApiAutoresbotModule from 'api-autoresbot';
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;
import config from '../../config.js';
async function sendMessageWithQuote(sock, remoteJid, message, text) {
  await sock.sendMessage(remoteJid, { text }, { quoted: message });
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Timeout: ${label} tidak merespons dalam ${ms / 1000}s`)),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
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
        } linknya*_`
      );
    }

    if (!/tiktok\.com/i.test(content)) {
      return sendMessageWithQuote(
        sock,
        remoteJid,
        message,
        "URL yang Anda masukkan tidak valid. Pastikan URL berasal dari TikTok."
      );
    }

    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const validLink = await withTimeout(
      resolveTiktokUrl(content),
      15000,
      "resolve URL TikTok",
    );

      const api = new ApiAutoresbot(config.APIKEY);

     const response = await withTimeout(
        api.get('/api/downloader/tiktok', { url: validLink }),
        30000,
        "API TikTok",
      );

      if (!response || response.code !== 200 || !response.data) {
        throw new Error('Server TikTok tidak mengembalikan data valid');
      }

    const audioBuffer = await withTimeout(
      downloadToBuffer(response.data.url, "mp4"),
      60000,
      "download video TikTok",
    );

    await sock.sendMessage(
      remoteJid,
      {
        video: audioBuffer,
        caption: response.data.title,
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
  Commands: ["tt", "tiktok"],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
