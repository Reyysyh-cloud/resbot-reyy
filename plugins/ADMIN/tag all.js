import mess from "../../strings.js";
import { getGroupMetadata } from "../../lib/cache.js";

async function sendTextMessage(sock, remoteJid, text, quoted) {
  return await sock.sendMessage(remoteJid, { text }, { quoted });
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, sender, content, isQuoted } = messageInfo;

  try {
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

    const messageContent = content?.trim() || "kosong";

    let teks = `══✪〘 *👥 Tag All* 〙✪══\n➲ *Pesan: ${messageContent}*\n\n`;
    const mentions = participants.map((member) => {
      teks += `⭔ @${member.id.split("@")[0]}\n`;
      return member.id;
    });

    await sock.sendMessage(
      remoteJid,
      { text: teks, mentions },
      { quoted: message }
    );
  } catch (error) {
    console.error("Error:", error);
    await sendTextMessage(
      sock,
      remoteJid,
      `⚠️ Terjadi kesalahan: ${error.message}`,
      message
    );
  }
}

export default {
  handle,
  Commands: ["tagall"],
  OnlyPremium: false,
  OnlyOwner: false,
};
