async function delay(duration) {
  return new Promise((resolve) => setTimeout(resolve, duration * 1000));
}

const clearAllChats = async (sock) => {
  let cleared = 0;

  try {
    await sock.refreshChats?.();

    const chats = Object.keys(sock.chats || {});

    if (chats.length === 0) {
      console.log("⚠️ Tidak ada chat yang bisa dihapus.");
      return cleared;
    }

    for (const jid of chats) {
      try {
        await sock.chatModify({ clear: { type: "all" } }, jid);

        await delay(300);

        await sock.chatModify({ delete: true }, jid);

        cleared++;
        console.log(`✅ Chat ${jid} dibersihkan & dihapus`);
      } catch (err) {
        console.error(`⚠️ Gagal hapus chat ${jid}:`, err.message);
      }
    }

    console.log("🎉 Semua chat sudah dibersihkan!");
  } catch (err) {
    console.error("❌ Gagal membersihkan semua chat:", err.message);
  }

  return cleared;
};

async function handle(sock, messageInfo) {
  const { remoteJid } = messageInfo;

  await sock.sendMessage(remoteJid, {
    text: "⏳ Sedang menghapus semua chat...",
  });
  const cleared = await clearAllChats(sock);

  await sock.sendMessage(remoteJid, {
    text: cleared
      ? `✅ ${cleared} chat berhasil dihapus total!`
      : "⚠️ Tidak ada chat yang bisa dihapus.\n\n_Daftar chat baru terisi setelah bot menerima pesan atau selesai sinkronisasi._",
  });
}

export default {
  handle,
  Commands: ["clearchat"],
  OnlyPremium: false,
  OnlyOwner: true,
};
