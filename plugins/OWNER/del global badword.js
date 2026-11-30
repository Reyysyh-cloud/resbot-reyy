import { addBadword, updateBadword, findBadword } from "../../lib/badword.js";

async function handle(sock, messageInfo) {
  const { remoteJid, message, sender, command, fullText } = messageInfo;

  try {
    let dataGrub = await ensureGroupData("global-badword");

    const args = fullText.trim().split(" ").slice(1);
    let responseMessage = await removeBadwordFromList(
      "global-badword",
      dataGrub,
      args
    );

    await sendResponse(sock, remoteJid, responseMessage, message);
  } catch (error) {
    await sendResponse(
      sock,
      remoteJid,
      "Terjadi kesalahan saat memproses perintah.",
      message
    );
  }
}

async function ensureGroupData(remoteJid) {
  let dataGrub = await findBadword(remoteJid);
  if (!dataGrub) {
    await addBadword(remoteJid, { listBadword: [] });
    dataGrub = { listBadword: [] };
  }
  return dataGrub;
}

async function removeBadwordFromList(remoteJid, dataGrub, words) {
  if (words.length === 0) {
    return "⚠️ _Mohon berikan kata yang ingin dihapus._";
  }

  const deletedWords = [];
  dataGrub.listBadword = dataGrub.listBadword.filter((word) => {
    const lowerCaseWord = word.toLowerCase();
    const lowerCaseWords = words.map((w) => w.toLowerCase());

    if (lowerCaseWords.includes(lowerCaseWord)) {
      deletedWords.push(word);
      return false;
    }
    return true;
  });

  if (deletedWords.length === 0) {
    return "⚠️ _Tidak ada kata yang ditemukan di dalam daftar badword._";
  }

  await updateBadword(remoteJid, { listBadword: dataGrub.listBadword });
  return `✅ _Kata berikut berhasil dihapus dari daftar badword:_ ${deletedWords.join(
    ", "
  )}`;
}

async function sendResponse(sock, remoteJid, text, quotedMessage) {
  await sock.sendMessage(remoteJid, { text }, { quoted: quotedMessage });
}

export default {
  handle,
  Commands: ["delglobalbadword"],
  OnlyPremium: false,
  OnlyOwner: true,
};
