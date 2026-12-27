import fs from "fs";
import path from "path";
import ffmpeg from "fluent-ffmpeg";
import { tiktok } from "../../lib/scrape/tiktok.js";
import {
  downloadToBuffer,
  downloadQuotedMedia,
  extractLink,
} from "../../lib/utils.js";

function getQuotedText(message) {
  const context =
    message?.message?.extendedTextMessage?.contextInfo ||
    message?.message?.imageMessage?.contextInfo ||
    message?.message?.videoMessage?.contextInfo ||
    message?.message?.documentMessage?.contextInfo;
  const quoted = context?.quotedMessage;
  if (!quoted) return "";
  return [
    quoted.conversation,
    quoted.extendedTextMessage?.text,
    quoted.imageMessage?.caption,
    quoted.videoMessage?.caption,
    quoted.documentMessage?.caption,
  ].filter(Boolean).join("\n");
}

function extractTikTokLink(text) {
  const link = extractLink(String(text || ""));
  return link && /tiktok\.com\//i.test(link) ? link : null;
}

function convertVideoToMp3(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .noVideo()
      .audioCodec("libmp3lame")
      .audioBitrate("128k")
      .format("mp3")
      .on("end", resolve)
      .on("error", reject)
      .save(outputPath);
  });
}

async function sendText(sock, remoteJid, message, text) {
  return sock.sendMessage(remoteJid, { text }, { quoted: message });
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command } = messageInfo;
  const text = String(content || "").trim();
  const quotedText = getQuotedText(message);
  const link = extractTikTokLink(text) || extractTikTokLink(quotedText);

  let downloadedMedia = null;
  let convertedFile = null;

  try {
    await sock.sendMessage(remoteJid, {
      react: { text: "⏳", key: message.key },
    }).catch(() => {});

    if (link) {
      const result = await tiktok(link);
      if (!result?.music) throw new Error("Audio TikTok tidak tersedia dari sumber downloader.");

      const audioBuffer = await downloadToBuffer(result.music, "mp3", {
        timeout: 60000,
        retries: 3,
      });
      if (!audioBuffer?.length) throw new Error("File audio TikTok kosong.");

      await sock.sendMessage(remoteJid, {
        audio: audioBuffer,
        mimetype: "audio/mpeg",
        fileName: "tiktok.mp3",
        ptt: false,
      }, { quoted: message });
    } else {
      downloadedMedia = await downloadQuotedMedia(message);

      if (!downloadedMedia || typeof downloadedMedia !== "string") {
        return sendText(
          sock, remoteJid, message,
          `⚠️ Format penggunaan:\n\n1. Kirim link: ${prefix}${command} https://www.tiktok.com/...\n2. Atau balas video yang memiliki audio dengan perintah ${prefix}${command}`
        );
      }

      const tempDir = path.join(process.cwd(), "tmp");
      await fs.promises.mkdir(tempDir, { recursive: true });
      convertedFile = path.join(
        tempDir,
        `tomp3_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.mp3`
      );

      await convertVideoToMp3(downloadedMedia, convertedFile);
      const audioBuffer = await fs.promises.readFile(convertedFile);
      if (!audioBuffer.length) throw new Error("Hasil ekstraksi audio kosong.");

      await sock.sendMessage(remoteJid, {
        audio: audioBuffer,
        mimetype: "audio/mpeg",
        fileName: "audio.mp3",
        ptt: false,
      }, { quoted: message });
    }

    await sock.sendMessage(remoteJid, {
      react: { text: "✅", key: message.key },
    }).catch(() => {});
  } catch (error) {
    console.error(`[${command || "tomp3"}]`, error);
    await sock.sendMessage(remoteJid, {
      react: { text: "❌", key: message.key },
    }).catch(() => {});
    await sendText(sock, remoteJid, message,
      `❌ Gagal membuat audio MP3.\nDetail: ${error?.message || error}`);
  } finally {
    for (const file of [downloadedMedia, convertedFile]) {
      if (file && typeof file === "string") {
        await fs.promises.unlink(file).catch(() => {});
      }
    }
  }
}

export default {
  handle,
  Commands: ["ttmp3", "tomp3"],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
