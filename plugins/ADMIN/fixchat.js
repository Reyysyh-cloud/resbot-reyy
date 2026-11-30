import mess from "../../strings.js";
import { getGroupMetadata } from "../../lib/cache.js";

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message, sender } = messageInfo;

  if (!isGroup) {
    await sock.sendMessage(
      remoteJid,
      { text: mess.general.isGroup },
      { quoted: message }
    );
    return;
  }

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

  try {
    const participantIds = participants
      .map((p) => p.id)
      .filter((id) => typeof id === "string" && id.includes("@"));

    await sock.sendMessage(remoteJid, {
      text: `✅ Grup *${groupMetadata.subject}* telah diperbaiki!\nPeserta: ${participantIds.length} anggota.`,
      mentions: participantIds,
    });

    if (message && message.key && message.key.id) {
      try {
        await sock.chatModify(
          {
            clear: {
              messages: [{ id: message.key.id, fromMe: message.key.fromMe }],
            },
          },
          remoteJid
        );
      } catch (clearErr) {
        console.warn("[FIXCHAT] clear chat dilewati:", clearErr.message);
      }
    }

    await sock.sendMessage(
      remoteJid,
      { text: "✔️ Fix chat berhasil!" },
      { quoted: message }
    );
  } catch (err) {
    console.error("Terjadi kesalahan saat fix chat:", err);
    await sock.sendMessage(
      remoteJid,
      { text: "❌ Gagal memperbaiki chat!" },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["fixchat"],
  OnlyPremium: false,
  OnlyOwner: false,
};
