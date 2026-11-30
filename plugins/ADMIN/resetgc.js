import { getGroupMetadata } from "../../lib/cache.js";
import { deleteBadword } from "../../lib/badword.js";
import { deleteGroup } from "../../lib/group.js";
import { deleteAllListInGroup } from "../../lib/list.js";
import { deleteAbsen } from "../../lib/absen.js";
import { resetTotalChatPerGroup } from "../../lib/totalchat.js";
import { addSlr } from "../../lib/slr.js";
import { getDb } from "../../lib/database.js";
import mess from "../../strings.js";

async function isAdmin(sock, remoteJid, sender) {
  try {
    const groupMetadata = await getGroupMetadata(sock, remoteJid);
    const participants = groupMetadata.participants;
    return participants.some(
      (p) => (p.phoneNumber === sender || p.id === sender) && p.admin
    );
  } catch (error) {
    return false;
  }
}

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message, sender } = messageInfo;

  if (!isGroup) return;

  try {
    const adminStatus = await isAdmin(sock, remoteJid, sender);
    if (!adminStatus) {
      await sock.sendMessage(
        remoteJid,
        { text: mess.general.isAdmin },
        { quoted: message }
      );
      return;
    }

    await resetGroupSettings(remoteJid);

    await sock.sendMessage(
      remoteJid,
      { text: "Pengaturan grup ini telah berhasil direset." },
      { quoted: message }
    );
  } catch (error) {
    console.error("Error in resetgc command:", error);

    await sock.sendMessage(
      remoteJid,
      { text: "⚠️ Terjadi kesalahan saat mereset pengaturan grup." },
      { quoted: message }
    );
  }
}

async function resetGroupSettings(remoteJid) {
  try {
    await deleteAbsen(remoteJid);

    try {
      const db = getDb();
      db.prepare('DELETE FROM participants WHERE id = ?').run(remoteJid);
    } catch (e) {
    }

    await resetTotalChatPerGroup(remoteJid);

    await deleteBadword(remoteJid);

    try {
      const db = getDb();
      db.prepare('DELETE FROM slr WHERE id = ?').run(remoteJid);
    } catch (e) {
    }

    await deleteAllListInGroup(remoteJid);

    await deleteGroup(remoteJid);
  } catch (error) {
    throw new Error("Gagal mereset pengaturan grup.");
  }
}

export default {
  handle,
  Commands: ["resetgc"],
  OnlyPremium: false,
  OnlyOwner: false,
};
