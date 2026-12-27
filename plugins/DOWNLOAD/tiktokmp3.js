import { tiktok } from "../../lib/scrape/tiktok.js";
import { logCustom } from "../../lib/logger.js";
import { extractLink, downloadToBuffer } from "../../lib/utils.js";

async function sendMessageWithQuote(sock, remoteJid, message, text) {
  await sock.sendMessage(remoteJid, { text }, { quoted: message });
}

async function sendReaction(sock, message, reaction) {
  return sock.sendMessage(message.key.remoteJid, {
    react: { text: reaction, key: message.key },
  });
}

function isTikTokUrl(url) {
  return /(?:^https?:\/\/)?(?:[\w-]+\.)*tiktok\.com\//i.test(String(url || ""));
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command } = messageInfo;
  const input = String(content || "").trim();

  try {
    if (!input) {
      return sendMessageWithQuote(
        sock, remoteJid, message,
        `_⚠️ Format Penggunaan:_\n\n_Contoh:_ _*${prefix}${command} https://www.tiktok.com/@username/video/123456789*_`
      );
    }

    const validLink = extractLink(input);
    if (!validLink || !isTikTokUrl(validLink)) {
      await sendReaction(sock, message, "❗").catch(() => {});
      return sendMessageWithQuote(sock, remoteJid, message,
        "❌ Link tidak valid. Kirim link video TikTok yang benar.");
    }

    await sendReaction(sock, message, "⏳").catch(() => {});
    const response = await tiktok(validLink);
    if (!response?.music) {
      throw new Error("URL audio TikTok tidak ditemukan dari layanan downloader.");
    }

    // Unduh langsung dari URL audio. Jangan gunakan forceConvertToM4a()
    // karena fungsi itu menghasilkan path lokal, bukan URL untuk downloadToBuffer().
    const audioBuffer = await downloadToBuffer(response.music, "mp3", {
      timeout: 60000,
      retries: 3,
    });

    if (!audioBuffer || !audioBuffer.length) {
      throw new Error("File audio kosong atau gagal diunduh.");
    }

    await sock.sendMessage(remoteJid, {
      audio: audioBuffer,
      mimetype: "audio/mpeg",
      fileName: "tiktok.mp3",
      ptt: false,
    }, { quoted: message });

    await sendReaction(sock, message, "✅").catch(() => {});
  } catch (error) {
    console.error(`[${command || "tomp3"}]`, error);
    logCustom("info", `${input} :: ${error?.message || error}`,
      `ERROR-COMMAND-${command || "tomp3"}.txt`);
    await sendReaction(sock, message, "❗").catch(() => {});
    await sendMessageWithQuote(sock, remoteJid, message,
      `❌ Gagal mengambil audio TikTok.\n\nDetail: ${error?.message || error}\n\nCoba lagi beberapa saat.`);
  }
}

export default {
  handle,
  Commands: ["ttmp3", "tomp3"],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
