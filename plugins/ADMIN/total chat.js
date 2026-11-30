import mess from "../../strings.js";
import { getTotalChatPerGroup } from "../../lib/totalchat.js";
import { sendMessageWithMention } from "../../lib/utils.js";
import { getGroupMetadata, nomorDari } from "../../lib/cache.js";

async function handle(sock, messageInfo) {
  const { remoteJid, message, sender, isGroup, senderType } = messageInfo;
  if (!isGroup) return;

  try {
    const groupMetadata = await getGroupMetadata(sock, remoteJid);
    const participants = groupMetadata?.participants || [];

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

    const totalChatData = await getTotalChatPerGroup(remoteJid);

    const chatWithParticipants = participants.map((participant) => {
      const jid = participant.phoneNumber || participant.id;
      const nomorUnik = [
        ...new Set(
          [participant.phoneNumber, participant.id, participant.jid, participant.lid]
            .map(nomorDari)
            .filter(Boolean)
        ),
      ];
      const totalChat = nomorUnik.reduce((sum, n) => sum + (totalChatData[n] || 0), 0);
      return { jid, totalChat };
    });

    if (chatWithParticipants.length === 0) {
      return await sock.sendMessage(
        remoteJid,
        { text: "_Belum ada data chat untuk grup ini._" },
        { quoted: message }
      );
    }

    const totalChatCount = chatWithParticipants.reduce(
      (sum, p) => sum + p.totalChat,
      0
    );

    const sortedMembers = chatWithParticipants.sort(
      (a, b) => b.totalChat - a.totalChat
    );

    let response = `══✪〘 *👥 Total Chat* 〙✪══\n\n`;
    sortedMembers.forEach(({ jid, totalChat }) => {
      const clean = typeof jid === "string" ? jid.split("@")[0] : "unknown";
      response += `◧ @${clean}: ${totalChat} chat\n`;
    });

    response += `\n\n📊 _Total chat di grup ini:_ *${totalChatCount}*`;

    const mentionList = sortedMembers
      .map((m) => m.jid)
      .filter((j) => typeof j === "string");

    await sendMessageWithMention(sock, remoteJid, response, message, senderType, {
      mentions: mentionList,
    });
  } catch (error) {
    console.error("Error handling total chat command:", error);
    await sock.sendMessage(
      remoteJid,
      { text: "❌ Terjadi kesalahan saat memproses permintaan Anda." },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["totalchat"],
  OnlyPremium: false,
  OnlyOwner: false,
};
