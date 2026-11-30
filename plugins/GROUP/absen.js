import { findAbsen, updateAbsen, createAbsen, sudahAbsen } from "../../lib/absen.js";

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message, sender, senderLid } = messageInfo;
  if (!isGroup) return;

  try {
    const data = await findAbsen(remoteJid);
    let textNotif;

    const identitas = senderLid || sender;

    if (data) {
      if (sudahAbsen(data.member, sender, senderLid)) {
        textNotif = "⚠️ _Absen aja terus_ _Anda sudah absen hari ini!_";
      } else {
        const updateData = {
          member: [...data.member, identitas],
        };
        await updateAbsen(remoteJid, updateData);
        textNotif = "✅ _Absen berhasil!_";
      }
    } else {
      const insertData = {
        member: [identitas],
      };
      await createAbsen(remoteJid, insertData);
      textNotif = "✅ _Absen berhasil!_";
    }

    return await sock.sendMessage(
      remoteJid,
      { text: textNotif },
      { quoted: message }
    );
  } catch (error) {
    console.error("Error handling absen:", error);
    return await sock.sendMessage(
      remoteJid,
      { text: "Terjadi kesalahan saat memproses absen." },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["absen"],
  OnlyPremium: false,
  OnlyOwner: false,
};
