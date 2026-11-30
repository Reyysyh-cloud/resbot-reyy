import mess from "../../strings.js";

async function handle(sock, messageInfo) {
  const { remoteJid, message, sender, isGroup } = messageInfo;

  try {
    if (!isGroup) {
      return await sock.sendMessage(
        remoteJid,
        { text: mess.general.isGroup },
        { quoted: message }
      );
    }

    await sock.groupParticipantsUpdate(remoteJid, [sender], "demote");

    await sock.sendMessage(
      remoteJid,
      { text: "✅ _Berhasil Menjadi Member_" },
      { quoted: message }
    );
  } catch (error) {
    console.error("Error in promoteme command:");

    await sock.sendMessage(
      remoteJid,
      {
        text: "⚠️ Terjadi kesalahan saat mencoba menurutkan menjadi member. Pastikan Bot Sudah Admin",
      },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["demoteme"],
  OnlyPremium: false,
  OnlyOwner: true,
};
