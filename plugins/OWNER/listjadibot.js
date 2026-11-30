import fs from "fs";
import path from "path";

async function handle(sock, messageInfo) {
  const { remoteJid, message, sender } = messageInfo;

  try {
    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const SESSION_PATH = "./session/";

    if (!fs.existsSync(SESSION_PATH)) {
      await sock.sendMessage(
        remoteJid,
        { text: `⚠️ Folder sesi tidak ditemukan.` },
        { quoted: message }
      );
      return;
    }

    const sessionFolders = fs.readdirSync(SESSION_PATH).filter((folderName) => {
      const folderPath = path.join(SESSION_PATH, folderName);
      return fs.lstatSync(folderPath).isDirectory();
    });

    if (sessionFolders.length === 0) {
      await sock.sendMessage(
        remoteJid,
        { text: `📂 Tidak ada jadibot yang ditemukan.` },
        { quoted: message }
      );
      return;
    }

    const listMessage = `📜 *Daftar Jadibot:*\n\n${sessionFolders
      .map((folder, index) => `*${index + 1}.* ${folder}`)
      .join("\n")}`;

    await sock.sendMessage(
      remoteJid,
      { text: listMessage },
      { quoted: message }
    );
  } catch (error) {
    console.error("Terjadi kesalahan:", error);
    await sock.sendMessage(
      remoteJid,
      { text: `⚠️ Terjadi kesalahan saat memproses perintah.` },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["listjadibot"],
  OnlyPremium: false,
  OnlyOwner: true,
};
