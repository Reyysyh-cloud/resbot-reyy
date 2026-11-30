import { findUserByEmail, panelReady } from "../../lib/panel.js";

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command } = messageInfo;

  try {

    const isConfigReady = await panelReady();
    if (!isConfigReady) {
      await sock.sendMessage(
        remoteJid,
        {
          text: "⚠️ _Konfigurasi panel belum selesai._\n\n_Silakan lengkapi bagian :_ *PANEL_URL*, *PANEL_PLTA*, dan *PANEL_ID_EGG* _di file *config.js*_.\n\n_Pastikan Anda adalah pemilik *server panel* atau *admin panel* untuk mendapatkan informasi tersebut._",
        },
        { quoted: message }
      );

      return;
    }

    if (!content) {
      await sock.sendMessage(
        remoteJid,
        {
          text: `_Contoh: *${prefix + command} xxx@gmail.com*_`,
        },
        { quoted: message }
      );
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(content)) {
      await sock.sendMessage(
        remoteJid,
        {
          text: "_Format email tidak valid. Contoh: xxx@gmail.com_",
        },
        { quoted: message }
      );
      return;
    }

    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const result = await findUserByEmail(content);
    const { id, uuid, username, email, root_admin } = result.attributes;

    const adminStatus = root_admin ? "✅ Admin" : "❌ Bukan Admin";

    await sock.sendMessage(
      remoteJid,
      {
        text: `*Informasi Pengguna* 
        
🔹 *ID Pengguna*: ${id}
🔹 *UUID*: ${uuid}
🔹 *Username*: ${username}
🔹 *Email*: ${email}
🔹 *Status Admin*: ${adminStatus}`,
      },
      { quoted: message }
    );
  } catch (error) {
    await sock.sendMessage(
      remoteJid,
      {
        text: error.message || "Terjadi Kesalahan",
      },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["finduser"],
  OnlyPremium: false,
  OnlyOwner: true,
};
