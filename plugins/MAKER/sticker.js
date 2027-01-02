import { downloadQuotedMedia, downloadMedia } from "../../lib/utils.js";
import { sendImageAsSticker } from "../../lib/exif.js";
import { ambilTulisan } from "../../lib/stickerTeks.js";
import config from "../../config.js";
import fs from "fs";
import path from "path";

async function handle(sock, messageInfo) {
  const { remoteJid, message, type, isQuoted, content, prefix, command } =
    messageInfo;
  const panduan = `*${prefix + command} teks <tulisan>*\nMembuat stiker gambar atau video dengan tulisan.`;

  try {
    const tulisan = ambilTulisan(content);

    if (tulisan === "") {
      await sock.sendMessage(
        remoteJid,
        { text: `⚠️ Tulisannya belum ada.\n\n${panduan}` },
        { quoted: message }
      );
      return;
    }

    const mediaType = isQuoted ? isQuoted.type : type;

    if (mediaType === "image" || mediaType === "video") {
      const media = isQuoted
        ? await downloadQuotedMedia(message)
        : await downloadMedia(message);

      const mediaPath = path.join("tmp", media);

      if (!fs.existsSync(mediaPath)) {
        throw new Error("File media tidak ditemukan setelah diunduh.");
      }

      const buffer = fs.readFileSync(mediaPath);

      const options = {
        packname: config.sticker_packname,
        author: config.sticker_author,
      };

      await sendImageAsSticker(
        sock,
        remoteJid,
        buffer,
        options,
        message,
        tulisan || ""
      );

      fs.unlinkSync(mediaPath);
    } else {
      await sock.sendMessage(
        remoteJid,
        {
          text: `⚠️ _Kirim/Balas gambar atau video dengan caption *${prefix + command}*_\n\n${panduan}`,
        },
        { quoted: message }
      );
    }
  } catch (error) {
    console.error("Terjadi kesalahan saat memproses stiker:", error);
    await sock.sendMessage(
      remoteJid,
      {
        text: error?.untukUser
          ? `⚠️ ${error.message}`
          : "Maaf, terjadi kesalahan. Coba lagi nanti!",
      },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["sticker", "stiker", "s"],
  OnlyPremium: false,
  OnlyOwner: false,
};
