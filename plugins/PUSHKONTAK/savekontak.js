import fs from "fs";
import path from "path";
import { getGroupMetadata } from "../../lib/cache.js";

async function generateVCard(userId) {
  const displayName = `Pushkontak - ${userId.split("@")[0]}`;
  const phoneNumber = userId.split("@")[0];

  const vCard = `
BEGIN:VCARD
VERSION:3.0
FN:${displayName}
TEL;TYPE=CELL:${phoneNumber}
END:VCARD
    `.trim();
  return vCard;
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command } = messageInfo;

  try {
    if (!content || content.trim() === "") {
      return await sock.sendMessage(
        remoteJid,
        {
          text: `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${
            prefix + command
          } xxx@g.us*_`,
        },
        { quoted: message }
      );
    }

    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const Metadata = await getGroupMetadata(sock, content);
    if (!Metadata) {
      return await sock.sendMessage(
        remoteJid,
        { text: "Grup tidak ditemukan." },
        { quoted: message }
      );
    }

    const allUsers = Metadata.participants
      .map((v) => v.id || v.phoneNumber)
      .filter(Boolean);

    if (allUsers.length === 0) {
      return await sock.sendMessage(
        remoteJid,
        { text: "Tidak ada kontak yang sesuai filter." },
        { quoted: message }
      );
    }

    let textVCF = "";
    for (let user of allUsers) {
      const vCard = await generateVCard(user);
      textVCF += `${vCard}\n`;
    }

    const saveDir = path.join(process.cwd(), "tmp");
    if (!fs.existsSync(saveDir)) {
      fs.mkdirSync(saveDir, { recursive: true });
    }

    const filePath = path.join(
      saveDir,
      `${content.split("@")[0]}_contacts.vcf`
    );
    fs.writeFileSync(filePath, textVCF, "utf8");

    await sock.sendMessage(
      remoteJid,
      {
        document: fs.readFileSync(filePath),
        fileName: `${content.split("@")[0]}_contacts.vcf`,
        mimetype: "text/vcard",
      },
      { quoted: message }
    );
  } catch (error) {
    console.error("Error in handle function:", error);
    await sock.sendMessage(
      remoteJid,
      { text: `_Terjadi kesalahan: ${error.message}_` },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["savekontak"],
  OnlyPremium: false,
  OnlyOwner: true,
};
