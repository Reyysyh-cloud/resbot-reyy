import { sendMessageWithMention } from "../../lib/utils.js";
import { getGroupMetadata } from "../../lib/cache.js";
import mess from "../../strings.js";

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message, sender, senderType } = messageInfo;
  if (!isGroup) return;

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

    const mentions = participants
      .filter((p) => p.admin !== null)
      .map((admin) => admin.phoneNumber || admin.id)
      .filter((jid) => typeof jid === "string");

    const adminList = mentions.map((jid) => `◧ @${jid.split("@")[0]}`).join("\n");

    if (!adminList || adminList.trim() === "") {
      return await sock.sendMessage(
        remoteJid,
        { text: "⚠️ _Tidak ada admin dalam grup ini._" },
        { quoted: message }
      );
    }

    const textNotif = `📋 *Daftar Admin Grup:*\n\n${adminList}`;

    await sendMessageWithMention(
      sock,
      remoteJid,
      textNotif,
      message,
      senderType,
      mentions
    );
  } catch (error) {
    console.error("Error handling listadmin:", error);
    await sock.sendMessage(
      remoteJid,
      { text: "⚠️ Terjadi kesalahan saat menampilkan daftar admin." },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["listadmin"],
  OnlyPremium: false,
  OnlyOwner: false,
};
