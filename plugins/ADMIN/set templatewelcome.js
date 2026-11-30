import { setTemplateWelcome } from "../../lib/participants.js";
import { getGroupMetadata } from "../../lib/cache.js";
import mess from "../../strings.js";

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message, content, sender, command, prefix } =
    messageInfo;

  if (!isGroup) return;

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

  if (!content || !content.trim()) {
    const usageMessage = `⚠️ *Format Penggunaan:*

💬 *Contoh:* 
_${prefix}${command} 2_

_Hanya tersedia *1 sampai 7*_
_atau *text*_

_Untuk melihat gambar welcome silakan ketik *.teswelcome*_`;

    await sock.sendMessage(
      remoteJid,
      { text: usageMessage },
      { quoted: message }
    );
    return;
  }

  if (content == "text") {
    await setTemplateWelcome(remoteJid, content);

    const successMessage = `✅ _Template Welcome Berhasil Diatur_`;
    await sock.sendMessage(
      remoteJid,
      { text: successMessage },
      { quoted: message }
    );
    return;
  }

  const validNumbers = /^[1-7]$/;
  if (!validNumbers.test(content.trim())) {
    const invalidMessage = `⚠️ _Input tidak valid!_

_Hanya diperbolehkan angka dari *1* sampai *7*._`;
    await sock.sendMessage(
      remoteJid,
      { text: invalidMessage },
      { quoted: message }
    );
    return;
  }

  await setTemplateWelcome(remoteJid, content);

  const successMessage = `✅ _Template Welcome Berhasil Diatur_`;
  await sock.sendMessage(
    remoteJid,
    { text: successMessage },
    { quoted: message }
  );
}

export default {
  handle,
  Commands: ["settemplatewelcome", "templatewelcome"],
  OnlyPremium: false,
  OnlyOwner: false,
};
