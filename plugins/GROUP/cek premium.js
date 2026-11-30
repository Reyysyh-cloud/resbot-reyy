import { findUser } from '../../lib/users.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, sender, senderLid } = messageInfo;

  try {
    const dataUsers = await findUser(senderLid, 'cek premium plugins');

    if (!dataUsers) {
      return;
    }

    const [docId, userData] = dataUsers;

    let premiumStatus;
    if (userData.premium) {
      const premiumEndDate = new Date(userData.premium);
      const now = new Date();

      if (premiumEndDate > now) {
        premiumStatus = `📋 _Masa Premium kamu hingga:_ ${premiumEndDate.toLocaleString()}`;
      } else {
        premiumStatus = '📋 _Masa Premium kamu sudah berakhir_';
      }
    } else {
      premiumStatus = '📋 _Saat ini kamu tidak memiliki masa premium_';
    }

    const responseText = `_Halo_ @${sender.split('@')[0]} \n\n${premiumStatus}`;

    await sock.sendMessage(
      remoteJid,
      { text: responseText, mentions: [sender] },
      { quoted: message },
    );
  } catch (error) {
    console.error('Error handling user data:', error);

    await sock.sendMessage(
      remoteJid,
      {
        text: 'Terjadi kesalahan saat memproses data. Silakan coba lagi nanti.',
      },
      { quoted: message },
    );
  }
}
export default {
  handle,
  Commands: ['cekprem', 'cekpremium'],
  OnlyPremium: false,
  OnlyOwner: false,
};
