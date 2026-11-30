import { createUser, saveUser, panelReady } from "../../lib/panel.js";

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

    if (!content || !content.includes(" ")) {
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

    const [email, password] = content.split(" ");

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

    const result = await createUser(email, username, password, true);

    if (result) {
      await saveUser();
    }

    await sock.sendMessage(
      remoteJid,
      {
        text: `✅ _Pengguna Admin Panel berhasil dibuat_\n\n- Email: ${email}\n- Username: ${username}\n- Password: ${password}`,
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
  Commands: ["createadminpanel"],
  OnlyPremium: false,
  OnlyOwner: true,
};
