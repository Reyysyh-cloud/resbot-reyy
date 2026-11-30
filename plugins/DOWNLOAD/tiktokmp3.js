import { tiktok } from "../../lib/scrape/tiktok.js";
import { logCustom } from "../../lib/logger.js";
import {
  forceConvertToM4a,
  extractLink,
  downloadToBuffer,
} from "../../lib/utils.js";

async function sendMessageWithQuote(sock, remoteJid, message, text) {
  await sock.sendMessage(remoteJid, { text }, { quoted: message });
}

function isTikTokUrl(url) {
  return /tiktok\.com/i.test(url);
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command } = messageInfo;

  try {
    const trimmedContent = content.trim();

    if (!trimmedContent) {
      return sendMessageWithQuote(
        sock,
        remoteJid,
        message,
        `_⚠️ Format Penggunaan:_\n_💬 Contoh:_ _*${prefix + command} linknya*_`
      );
    }

    const validLink = extractLink(trimmedContent);

    if (!isTikTokUrl(validLink)) {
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

    const response = await tiktok(validLink);

    if (!response?.music) {
      console.error(
        "Error: Tidak ada URL musik yang ditemukan dalam response."
      );
      logCustom("info", trimmedContent, `ERROR-COMMAND-${command}.txt`);
      return sendMessageWithQuote(
        sock,
        remoteJid,
        message,
        "Gagal mengambil audio dari TikTok. Coba lagi nanti."
      );
    }

    let outputUrl = response.music;

    try {
      outputUrl = await forceConvertToM4a({ url: response.music });
      const audioBuffer = await downloadToBuffer(outputUrl, "mp3");

      await sock.sendMessage(
        remoteJid,
        {
          audio: audioBuffer,
          fileName: "tiktok.mp3",
          mimetype: "audio/mp4",
        },
        { quoted: message }
      );
    } catch (conversionError) {
      await sock.sendMessage(
        remoteJid,
        {
          audio: { url: outputUrl },
          fileName: "tiktok.mp3",
          mimetype: "audio/mp4",
        },
        { quoted: message }
      );
    }
  } catch (error) {
    logCustom("info", content, `ERROR-COMMAND-${command}.txt`);

    const errorMessage = `Maaf, terjadi kesalahan saat memproses permintaan Anda.\n\n*Detail Kesalahan:* ${
      error.message || error
    }`;
    await sendMessageWithQuote(sock, remoteJid, message, errorMessage);
  }
}

export default {
  handle,
  Commands: ["tiktokmp3", "ttmp3"],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
