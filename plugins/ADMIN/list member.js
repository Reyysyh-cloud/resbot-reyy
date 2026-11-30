import { sendMessageWithMention } from "../../lib/utils.js";
import mess from "../../strings.js";
import { getGroupMetadata } from "../../lib/cache.js";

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

    const nonAdmin = participants.filter((participant) => participant.admin === null);

    const mentions = nonAdmin.map((m) => m.phoneNumber || m.id).filter(Boolean);

    const memberList = mentions.map((jid) => `◧ @${jid.split("@")[0]}`).join("\n");

    if (!memberList) {
      return await sock.sendMessage(
        remoteJid,
        { text: "⚠️ Tidak ada member non-admin dalam grup ini." },
        { quoted: message }
      );
    }

    const textNotif = `📋 *Daftar Member Non-Admin:*\n\n${memberList}`;

    await sendMessageWithMention(
      sock,
      remoteJid,
      textNotif,
      message,
      senderType,
      mentions
    );
  } catch (error) {
    console.error("Error handling listmember:", error);
    await sock.sendMessage(
      remoteJid,
      {
        text: "⚠️ Terjadi kesalahan saat menampilkan daftar member non-admin.",
      },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["listmember"],
  OnlyPremium: false,
  OnlyOwner: false,
};
