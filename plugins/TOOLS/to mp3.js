import { downloadQuotedMedia, downloadMedia, reply } from "../../lib/utils.js";

import fs from "fs-extra";
import path from "path";
import ffmpeg from "fluent-ffmpeg";
import { v4 as uuidv4 } from "uuid";

async function handle(sock, messageInfo) {
  const { m, remoteJid, message, isQuoted, type, content, prefix, command } =
    messageInfo;
  try {
    const mediaType = isQuoted ? isQuoted.type : type;
    if (mediaType !== "video") {
      return await reply(
        m,
        `⚠️ _Kirim/Balas video dengan caption *${prefix + command}*_`
      );
    }

    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const media = isQuoted
      ? await downloadQuotedMedia(message)
      : await downloadMedia(message);

    const mediaPath = path.join("tmp", media);
    if (!fs.existsSync(mediaPath)) {
      throw new Error("File media tidak ditemukan setelah diunduh.");
    }

    const inputPath = path.join("tmp", `${uuidv4()}.mp4`);
    const outputPath = path.join("tmp", `${uuidv4()}.mp3`);

    const mediaBuffer = fs.readFileSync(mediaPath);
    await fs.writeFile(inputPath, mediaBuffer);

    await new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .toFormat("mp3")
        .on("end", resolve)
        .on("error", reject)
        .save(outputPath);
    });

    const outputBuffer = await fs.readFile(outputPath);

    await sock.sendMessage(
      remoteJid,
      { audio: { url: outputPath }, mimetype: "audio/mp4" },
      { quoted: message }
    );

    await fs.unlink(inputPath);
    await fs.unlink(outputPath);
  } catch (error) {
    console.error("Error in handler:", error);
    await sock.sendMessage(
      remoteJid,
      { text: "Maaf, terjadi kesalahan. Coba lagi nanti!" },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["tomp3"],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
