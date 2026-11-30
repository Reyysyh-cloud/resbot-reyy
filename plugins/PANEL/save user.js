import { saveUser, panelReady } from "../../lib/panel.js";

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

    
    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const result = await saveUser();

    if (result) {
      await sock.sendMessage(
        remoteJid,
        {
          text: `✅ Berhasil menyimpan ${result} pengguna.`,
        },
        { quoted: message }
      );
    } else {
      await sock.sendMessage(
        remoteJid,
        {
          text: "❌ Tidak ada pengguna yang disimpan. Pastikan data pengguna tersedia.",
        },
        { quoted: message }
      );
    }
  } catch (error) {
    console.error("Error in handle function:", error);

    await sock.sendMessage(
      remoteJid,
      {
        text:
          error.message || "❌ Terjadi Kesalahan saat menyimpan data pengguna.",
      },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["saveuser"],
  OnlyPremium: false,
  OnlyOwner: true,
};
