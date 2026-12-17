import { removeUser, getUser, isUserPlaying } from '../../database/temporary_db/cak lontong.js';
import { updateUser, findUser } from '../../lib/users.js';

function rapikanJawaban(teks) {
  return String(teks || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.,!?]+$/g, '');
}

async function process(sock, messageInfo) {
  const { remoteJid, fullText, message, sender, senderLid } = messageInfo;

  if (!isUserPlaying(remoteJid)) return true;

  const data = getUser(remoteJid);
  if (!data) return true;

  const jawabanPemain = rapikanJawaban(fullText);

  // Perintah menyerah harus ditangani sampai selesai agar tidak muncul "Command tidak ditemukan".
  if (/^(?:\.nyerah|nyerah)$/i.test(String(fullText || '').trim())) {
    if (data.timer) clearTimeout(data.timer);
    removeUser(remoteJid);

    await sock.sendMessage(
      remoteJid,
      {
        text: `Yahh, kamu menyerah.\nJawaban: ${data.answer}\nDeskripsi: ${data.deskripsi}\n\nIngin bermain lagi? Ketik *.cak lontong*.`,
      },
      { quoted: message },
    );
    return false;
  }

  // Jawaban benar.
  if (jawabanPemain === rapikanJawaban(data.answer)) {
    if (data.timer) clearTimeout(data.timer);

    const userId = senderLid || sender;
    const user = await findUser(userId);

    if (user) {
      const [, userData] = user;
      const moneyAdd = (Number(userData.money) || 0) + (Number(data.hadiah) || 0);
      await updateUser(userId, { money: moneyAdd });
    }

    removeUser(remoteJid);

    await sock.sendMessage(
      remoteJid,
      {
        text: `🎉 Selamat! Tebakan kamu benar. Kamu mendapatkan ${data.hadiah} Money.`,
      },
      { quoted: message },
    );
    return false;
  }

  // Abaikan pesan kosong, tetapi beri umpan balik untuk tebakan yang salah.
  if (!jawabanPemain) return true;

  await sock.sendMessage(
    remoteJid,
    {
      text: '❌ Jawaban kamu belum tepat. Coba tebak lagi!\nKetik *.nyerah* jika ingin menyerah.',
    },
    { quoted: message },
  );

  return false;
}

export const name = 'Cak Lontong';
export const priority = 10;
export { process };
