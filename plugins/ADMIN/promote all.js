import mess from "../../strings.js";
import { sendMessageWithMention } from "../../lib/utils.js";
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

    const members = groupMetadata.participants;

    const nonAdmins = members
      .filter((participant) => !participant.admin)
      .map((participant) => participant.id);

    if (nonAdmins.length === 0) {
      return await sock.sendMessage(
        remoteJid,
        { text: "_Semua anggota sudah menjadi admin._" },
        { quoted: message }
      );
    }

    await sock.groupParticipantsUpdate(remoteJid, nonAdmins, "promote");

    await sendMessageWithMention(
      sock,
      remoteJid,
      `*${nonAdmins.length}* _anggota telah dipromosikan menjadi admin._`,
      message,
      senderType
    );
  } catch (error) {
    console.error("Error in promoteall command:", error);

    await sock.sendMessage(
      remoteJid,
      {
        text: "⚠️ Terjadi kesalahan saat mencoba menaikkan anggota menjadi admin.",
      },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["promoteall"],
  OnlyPremium: false,
  OnlyOwner: false,
};
