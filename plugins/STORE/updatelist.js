import { updateList, getDataByGroupId } from "../../lib/list.js";
import { downloadQuotedMedia, downloadMedia } from "../../lib/utils.js";
import { getGroupMetadata } from "../../lib/cache.js";
import { deleteCache } from "../../lib/globalCache.js";
import mess from "../../strings.js";

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message, content, sender, command, prefix } =
    messageInfo;

  try {
    let idList = remoteJid;

    if (!isGroup) {
      idList = "owner";
    } else {
      const groupMetadata = await getGroupMetadata(sock, remoteJid);
      const participants = groupMetadata.participants;
      const isAdmin = participants.some(
        (p) => (p.phoneNumber === sender || p.id === sender) && p.admin
      );
      if (!isAdmin) {
        await sock.sendMessage(
          remoteJid,
          { text: mess.general.isAdmin },
          { quoted: message }
        );
        return;
      }
    }
    if (!content.trim()) {
      return sendMessageWithTemplate(
        sock,
        remoteJid,
        `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${
          prefix + command
        } payment | Pembayaran  Hanya Melalui Dana ...*_ \n\n_Apabila ingin menambah list dan gambar, silakan kirim/reply gambarnya dengan caption_ *${
          prefix + command
        }*`,
        message
      );
    }

    let text = "";
    let keyword = "";

    const parts = content.split("|");
    keyword = parts.shift().trim();
    text = parts.join("|");

    const lowercaseKeyword = keyword.trim().toLowerCase();

    if (!keyword || !text) {
      return sendMessageWithTemplate(
        sock,
        remoteJid,
        `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${
          prefix + command
        } payment | Pembayaran  Hanya Melalui Dana ...*_ \n\n_Apabila ingin menambah list dan gambar, silakan kirim/reply gambarnya dengan caption_ *${
          prefix + command
        }*`,
        message
      );
    }

    const currentList = await getDataByGroupId(idList);
    if (!currentList?.list?.[lowercaseKeyword]) {
      return sendMessageWithTemplate(
        sock,
        remoteJid,
        `⚠️ _Keyword *${lowercaseKeyword}* tidak ditemukan._`,
        message
      );
    }

    deleteCache(`list-${idList}`);

    const mediaUrl = await handleMedia(messageInfo);

    const result = await updateList(idList, lowercaseKeyword, {
      text,
      media: mediaUrl,
    });
    if (result.success) {
      return sendMessageWithTemplate(
        sock,
        remoteJid,
        `${lowercaseKeyword} _berhasil di perbarui_\n\n_Ketik *list* untuk melihat daftar list._`,
        message
      );
    }

    return sendMessageWithTemplate(
      sock,
      remoteJid,
      `❌ ${result.message}`,
      message
    );
  } catch (error) {
    console.error("Error processing command:", error);
    return sendMessageWithTemplate(
      sock,
      remoteJid,
      "_❌ Maaf, terjadi kesalahan saat memproses data._",
      message
    );
  }
}

function sendMessageWithTemplate(sock, remoteJid, text, quoted) {
  return sock.sendMessage(remoteJid, { text }, { quoted });
}

async function handleMedia({ isQuoted, type, message }) {
  const supportedMediaTypes = [
    "image",
    "audio",
    "sticker",
    "video",
    "document",
  ];

  if (isQuoted && supportedMediaTypes.includes(isQuoted.type)) {
    return await downloadQuotedMedia(message, true);
  } else if (supportedMediaTypes.includes(type)) {
    return await downloadMedia(message, true);
  }
  return null;
}

export default {
  handle,
  Commands: ["updatelist"],
  OnlyPremium: false,
  OnlyOwner: false,
};
