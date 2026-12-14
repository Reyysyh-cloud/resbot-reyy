const batasPeringatan = 3;

import mess from "../../strings.js";
import { getGroupMetadata } from "../../lib/cache.js";
import { findGroup, updateGroup } from "../../lib/group.js";
import { sendMessageWithMention, determineUser } from "../../lib/utils.js";

// Peringatan disimpan di data grup (tidak hilang saat bot restart)
async function ambilPeringatan(remoteJid) {
  const data = await findGroup(remoteJid);
  const daftar = data?.fitur?.peringatan;
  return {
    daftar: daftar && typeof daftar === "object" ? { ...daftar } : {},
    aturan: String(data?.fitur?.aturan || "").trim(),
  };
}

async function simpanPeringatan(remoteJid, daftar) {
  await updateGroup(remoteJid, { fitur: { peringatan: daftar } });
}

async function handle(sock, messageInfo) {
  const {
    remoteJid,
    isGroup,
    message,
    sender,
    content,
    prefix,
    command,
    mentionedJid,
    isQuoted,
    senderType,
  } = messageInfo;

  if (!isGroup) return;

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

  const { daftar, aturan } = await ambilPeringatan(remoteJid);

  if (command === "debugwarn") {
    console.log("🔧 Debug peringatan grup:", daftar);
    return await sock.sendMessage(
      remoteJid,
      {
        text: "📦 Debug log dikirim ke console.",
      },
      { quoted: message }
    );
  }

  if (command === "listwarning" || command === "listwarn") {
    let warningText = "⚠️ *Daftar Peringatan:*\n\n";
    let mentions = [];
    let found = false;

    for (const user in daftar) {
      if (daftar[user] > 0) {
        warningText += `👤 @${user.split("@")[0]}: ${
          daftar[user]
        }/${batasPeringatan} peringatan\n`;
        mentions.push(user);
        found = true;
      }
    }

    if (!found) warningText = "✅ Tidak ada pengguna yang memiliki peringatan.";

    await sock.sendMessage(
      remoteJid,
      {
        text: warningText,
        mentions: mentions,
      },
      { quoted: message }
    );
    return;
  }

  if (["deletewarning", "delwarning", "delwarn"].includes(command)) {
    const userToDelete = determineUser(mentionedJid, isQuoted, content);
    if (!userToDelete) {
      return await sock.sendMessage(
        remoteJid,
        {
          text: `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ *${
            prefix + command
          } 628xxxx*`,
        },
        { quoted: message }
      );
    }

    // Peringatan antimedia disimpan terpisah (pelanggaranMedia) dan kuncinya bisa LID, jadi cocokkan lewat nomor
    const nomor = (jid) => String(jid).split("@")[0].split(":")[0];
    const dataGrup = await findGroup(remoteJid);
    const media = { ...(dataGrup?.fitur?.pelanggaranMedia || {}) };
    const kunciMedia = Object.keys(media).filter((k) => nomor(k) === nomor(userToDelete));
    const kunciWarn = Object.keys(daftar).filter((k) => nomor(k) === nomor(userToDelete));

    if (kunciWarn.length || kunciMedia.length) {
      kunciWarn.forEach((k) => delete daftar[k]);
      kunciMedia.forEach((k) => delete media[k]);
      if (kunciWarn.length) await simpanPeringatan(remoteJid, daftar);
      if (kunciMedia.length)
        await updateGroup(remoteJid, { fitur: { pelanggaranMedia: media } });
      await sendMessageWithMention(
        sock,
        remoteJid,
        `✅ Peringatan untuk @${userToDelete.split("@")[0]} telah dihapus.`,
        message,
        senderType
      );
    } else {
      await sendMessageWithMention(
        sock,
        remoteJid,
        `❌ @${userToDelete.split("@")[0]} tidak memiliki peringatan.`,
        message,
        senderType
      );
    }
    return;
  }

  if (command === "warn" || command === "warning") {
    const userToWarn = determineUser(mentionedJid, isQuoted, content);
    if (!userToWarn) {
      return await sock.sendMessage(
        remoteJid,
        {
          text: `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ *${
            prefix + command
          } 628xxxx*`,
        },
        { quoted: message }
      );
    }

    const whatsappJid = userToWarn;
    const nama = whatsappJid.split("@")[0];
    const blokAturan = aturan
      ? `\n\n📜 *Aturan grup:*\n${aturan}`
      : "";

    try {
      daftar[whatsappJid] = (daftar[whatsappJid] || 0) + 1;

      if (daftar[whatsappJid] >= batasPeringatan) {
        delete daftar[whatsappJid];
        await simpanPeringatan(remoteJid, daftar);
        await sendMessageWithMention(
          sock,
          remoteJid,
          `❌ _@${nama} telah mencapai batas peringatan (${batasPeringatan}x) dan dikeluarkan dari grup._`,
          message,
          senderType
        );
        await sock.groupParticipantsUpdate(remoteJid, [whatsappJid], "remove");
        return;
      }

      await simpanPeringatan(remoteJid, daftar);
      await sendMessageWithMention(
        sock,
        remoteJid,
        `⚠️ @${nama} telah diperingati (${daftar[whatsappJid]}/${batasPeringatan})${blokAturan}`,
        message,
        senderType
      );
    } catch (error) {
      await sendMessageWithMention(
        sock,
        remoteJid,
        `❌ _Tidak dapat memberikan warning ke nomor_ @${nama}`,
        message,
        senderType
      );
    }
  }
}

export default {
  handle,
  Commands: [
    "warn",
    "warning",
    "listwarning",
    "listwarn",
    "deletewarning",
    "delwarning",
    "delwarn",
    "debugwarn",
  ],
  MenuCommands: ["warn", "listwarn", "delwarn", "debugwarn"],
  OnlyPremium: false,
  OnlyOwner: false,
};
