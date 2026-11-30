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

    await sock.groupParticipantsUpdate(remoteJid, [sender], "promote");

    await sock.sendMessage(
      remoteJid,
      { text: "✅ _Berhasil Menjadi Admin_" },
      { quoted: message }
    );
  } catch (error) {
    console.error("Error in promoteme command:", error);

    await sock.sendMessage(
      remoteJid,
      {
        text: "⚠️ Terjadi kesalahan saat mencoba menaikkan menjadi admin. Pastikan Bot Sudah Admin",
      },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["promoteme"],
  OnlyPremium: false,
  OnlyOwner: true,
};
