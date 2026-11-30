import { igdl } from "btch-downloader";

import mess from "../../strings.js";
import { logCustom } from "../../lib/logger.js";
import { downloadToBuffer } from "../../lib/utils.js";
async function sendMessageWithQuote(sock, remoteJid, message, text) {
  await sock.sendMessage(remoteJid, { text }, { quoted: message });
}

function isIGUrl(url) {
  return /instagram\.com/i.test(url);
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command } = messageInfo;

  try {
    if (!content?.trim() || !isIGUrl(content)) {
      return sendMessageWithQuote(
        sock,
        remoteJid,
        message,
        `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${
          prefix + command
        } https://www.instagram.com/xxx*_`
      );
    }

    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const response = await igdl(content);

    if (!response || response.length === 0) {
      throw new Error("Tidak ada media yang ditemukan pada URL tersebut.");
    }

    const seen = new Set();

    const uniqueImages = response
      .filter((media) => {
        if (!media.url || seen.has(media.url)) return false;
        seen.add(media.url);
        return true;
      })
      .slice(0, 4);

    for (const media of uniqueImages) {
      const urlMedia = media.url;
      const buffer = await downloadToBuffer(urlMedia, "jpg");

      await sock.sendMessage(remoteJid, {
        image: buffer,
        caption: mess.general.success,
      });
    }
  } catch (error) {
    console.error("Kesalahan saat memproses Instagram:", error);
    logCustom("info", content, `ERROR-COMMAND-${command}.txt`);

    const errorMessage = `Maaf, terjadi kesalahan saat memproses permintaan Anda. Mohon coba lagi nanti.\n\n*Detail Kesalahan:* ${
      error.message || "Kesalahan tidak diketahui"
    }`;
    await sendMessageWithQuote(sock, remoteJid, message, errorMessage);
  }
}

export default {
  handle,
  Commands: ["igfoto", "instagramfoto"],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
