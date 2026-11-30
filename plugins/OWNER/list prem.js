import { readUsers } from "../../lib/users.js";
import { sendMessageWithMention } from "../../lib/utils.js";

async function handle(sock, messageInfo) {
  const { remoteJid, message, senderType } = messageInfo;

  try {
    const users = await readUsers();

    const premiumUsers = Object.entries(users)
      .filter(
        ([docId, userData]) =>
          userData.premium && new Date(userData.premium) > new Date()
      )
      .map(([docId, userData]) => ({
        docId,
        username: userData.username,
        premium: userData.premium,
        aliases: userData.aliases,
      }));

    if (premiumUsers.length === 0) {
      return await sock.sendMessage(
        remoteJid,
        { text: "⚠️ Tidak ada pengguna yang premium saat ini." },
        { quoted: message }
      );
    }

    function cleanJid(jid) {
      return String(jid ?? "").split("@")[0];
    }

    const mentions = premiumUsers.map((user) => user.aliases?.[0]).filter(Boolean);

   const premiumList = premiumUsers
  .map((user, index) => {
    const uname = cleanJid(user.aliases?.[0]);
    return `◧ *@${uname}* (Premium hingga: ${new Date(
      user.premium
    ).toLocaleDateString()})`;
  })
  .join("\n");

    const textNotif = `📋 *LIST PREMIUM:*\n\n${premiumList}\n\n_Total:_ *${premiumUsers.length}*`;

    await sendMessageWithMention(
      sock,
      remoteJid,
      textNotif,
      message,
      senderType,
      mentions
    );
  } catch (error) {
    console.error("Error fetching users:", error);
    await sock.sendMessage(
      remoteJid,
      { text: "Terjadi kesalahan saat memproses data pengguna." },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["listprem", "listpremium"],
  OnlyPremium: false,
  OnlyOwner: true,
};
