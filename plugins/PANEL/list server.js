import { listServer, panelReady } from "../../lib/panel.js";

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

    let page;
    if (content && !isNaN(content) && Number(content) > 0) {
      page = Number(content);
    } else {
      page = 1;
    }

    const result = await listServer(page);

    if (!result.data || result.data.length === 0) {
      await sock.sendMessage(
        remoteJid,
        {
          text: `⚠️ Tidak ada data server yang ditemukan.`,
        },
        { quoted: message }
      );
      return;
    }
    let userList = "📋 *Daftar Server:*\n\n";
    result.data.forEach((server, index) => {
      const { attributes } = server;
      const id = attributes.id || "Tidak ada id";
      const identifier = attributes.identifier || "Tidak ada id";
      const uuid = attributes.uuid || "Tidak ada uuid";
      const name = attributes.name || "Tidak ada nama";

      userList += `*${index + 1}. ID:* ${id}\n`;
      userList += `*Name:* ${name}\n`;
      userList += `*Identifier:* ${identifier}\n`;
      userList += `*Uuid:* ${uuid}\n\n`;
    });

    if (result.data.length >= 50) {
      userList += `"_📄 Setiap halaman menampilkan hingga 50 server. Untuk melihat halaman berikutnya, gunakan perintah:_ .listserver [nomor halaman] Contoh: _*.listserver 2*_"`;
    }

    await sock.sendMessage(
      remoteJid,
      {
        text: userList.trim(),
      },
      { quoted: message }
    );
  } catch (error) {
    console.error("Error in handle function:", error);

    let errorMessage = "❌ Terjadi kesalahan saat mengambil daftar server.\n";
    if (error.errors && Array.isArray(error.errors)) {
      errorMessage += "\n";
      error.errors.forEach((err) => {
        errorMessage += `- ${err.detail}\n`;
      });
    }

    try {
      await sock.sendMessage(
        remoteJid,
        {
          text: errorMessage.trim(),
        },
        { quoted: messageInfo?.message }
      );
    } catch (sendError) {
      console.error("Error sending error message:", sendError);
    }
  }
}

export default {
  handle,
  Commands: ["listserver"],
  OnlyPremium: false,
  OnlyOwner: true,
};
