import mess from "../../strings.js";
import { getGroupMetadata } from "../../lib/cache.js";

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

    const groupMetadata = await getGroupMetadata(sock, remoteJid);
    const groupInviteCode = await sock.groupInviteCode(remoteJid);

    const text = `https://chat.whatsapp.com/${groupInviteCode}`;

    return await sock.sendMessage(remoteJid, { text }, { quoted: message });
  } catch (error) {
    await sock.sendMessage(
      remoteJid,
      {
        text: "⚠️ _Terjadi kesalahan saat menampilkan tautan grup._ \n\n_Pastikan Bot sudah menjadi admin_",
      },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["linkgrup", "linkgroup", "linkgc", "linkgrub", "linkgroub"],
  OnlyPremium: false,
  OnlyOwner: false,
};
