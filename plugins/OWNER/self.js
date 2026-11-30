import { findGroup, updateGroup, deleteGroup } from "../../lib/group.js";

async function handle(sock, messageInfo) {
  const { remoteJid, message, command } = messageInfo;

  try {
    const dataGroup = await findGroup("owner", true);

    const isSelf = dataGroup?.fitur?.self;

    let responseText = "";
    let updateData = null;

    switch (command) {
      case "self":
        updateData = { fitur: { self: true } };
        responseText =
          "_Bot berhasil di-self. Bot hanya dapat digunakan oleh owner. Untuk menjadikannya agar semua orang bisa menggunakan ketik_ *.public*.";
        if (isSelf) {
          responseText = "_Bot Sebelumnya sudah self_";
        }

        break;

      case "public":
        if (dataGroup) {
          await deleteGroup("owner");
        } else {
          responseText = "_Bot Sebelumnya sudah public_";
          return await sock.sendMessage(
            remoteJid,
            { text: responseText },
            { quoted: message }
          );
        }
        updateData = { fitur: { public: false } };
        responseText = "_Bot berhasil diatur menjadi public._";
        break;

      default:
        responseText = "_Perintah tidak dikenali._";
    }

    if (updateData) {
      const dataGroup2 = await findGroup("owner");
      if (dataGroup2) {
        await updateGroup("owner", updateData);
      }
    }

    await sock.sendMessage(
      remoteJid,
      { text: responseText },
      { quoted: message }
    );
  } catch (error) {
    console.error(error.message);
    await sock.sendMessage(
      remoteJid,
      { text: "Terjadi kesalahan saat memproses perintah. Silakan coba lagi." },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["self", "public"],
  MenuCommands: "all",
  OnlyPremium: false,
  OnlyOwner: true,
};
