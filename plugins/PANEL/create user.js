import { createUser, saveUser ,panelReady } from "../../lib/panel.js";
import { random } from "../../lib/utils.js";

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
          text: `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${
            prefix + command
          } xxx@gmail.com pass123*_`,
        },
        { quoted: message }
      );
      return;
    }

    const [email, password] = content.split(/\s+/);

    let newPassword;
    if (password && password.length > 0) {
      newPassword = password;
    } else {
      newPassword = random(5);
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      await sock.sendMessage(
        remoteJid,
        {
          text: "_Format email tidak valid. Contoh: xxx@gmail.com_",
        },
        { quoted: message }
      );
      return;
    }

    const username = email.split("@")[0];

    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const result = await createUser(email, username, newPassword, false);

    if (result) {
      await saveUser();
    }

    await sock.sendMessage(
      remoteJid,
      {
        text: `✅ _Pengguna Panel berhasil dibuat_
            
☍ _*Email:*_ ${email}
☍ _*Username:*_ ${username}
☍ _*Password:*_ ${newPassword}`,
      },
      { quoted: message }
    );
  } catch (error) {
    console.error("Error in handle function:", error);

    let errorMessage = "❌ Terjadi kesalahan saat membuat pengguna.\n";
    if (error.errors && Array.isArray(error.errors)) {
      errorMessage += "\n";
      error.errors.forEach((err) => {
        errorMessage += `- ${err.detail}\n`;
      });
    }

    try {
      if (remoteJid) {
        await sock.sendMessage(
          remoteJid,
          {
            text: errorMessage.trim(),
          },
          { quoted: messageInfo?.message }
        );
      } else {
        console.error("RemoteJid tidak tersedia untuk mengirim pesan error");
      }
    } catch (sendError) {
      console.error("Error sending error message:", sendError);
    }
  }
}

export default {
  handle,
  Commands: ["createuser"],
  OnlyPremium: false,
  OnlyOwner: true,
};
