import { addUser, isUserPlaying } from '../../database/temporary_db/blackjack.js';
import { findUser, updateUser } from '../../lib/users.js';

const kartu_blackjack = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const mode = 'normal';

function getRandomCard() {
  return kartu_blackjack[Math.floor(Math.random() * kartu_blackjack.length)];
}

function getNilaiKartu_Blackjack(kartu) {
  let total = 0;
  let jumlahAs = 0;

  for (const nilai of kartu) {
    if (nilai === 'A') {
      total += 11;
      jumlahAs += 1;
    } else if (['J', 'Q', 'K'].includes(nilai)) {
      total += 10;
    } else {
      total += Number(nilai) || 0;
    }
  }

  while (total > 21 && jumlahAs > 0) {
    total -= 10;
    jumlahAs -= 1;
  }

  return total;
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, senderLid } = messageInfo;

  if (isUserPlaying(senderLid)) {
    return await sock.sendMessage(
      remoteJid,
      { text: '⚠️ _Permainan Blackjack kamu masih berlangsung. Ketik hit atau stand terlebih dahulu._' },
      { quoted: message },
    );
  }

  const taruhan = Number.parseInt(content, 10);
  if (!Number.isSafeInteger(taruhan) || taruhan <= 0) {
    return await sock.sendMessage(
      remoteJid,
      { text: '_Masukkan taruhan yang valid. Contoh: *.bj 500*_.' },
      { quoted: message },
    );
  }

  const dataUsers = await findUser(senderLid, 'blackjack game');
  if (!dataUsers) {
    return await sock.sendMessage(
      remoteJid,
      { text: 'Data user tidak ditemukan!' },
      { quoted: message },
    );
  }

  const [, userData] = dataUsers;
  const moneyUsers = Number(userData.money) || 0;

  if (moneyUsers < taruhan) {
    return await sock.sendMessage(
      remoteJid,
      { text: `Money kamu tidak cukup.\nMoney kamu: ${moneyUsers}\nTaruhan: ${taruhan}` },
      { quoted: message },
    );
  }

  const playerCards = [getRandomCard(), getRandomCard()];
  const computerCards = [getRandomCard(), getRandomCard()];
  const totalPlayer = getNilaiKartu_Blackjack(playerCards);

  await updateUser(senderLid, { money: moneyUsers - taruhan });

  addUser(senderLid, {
    playerCards,
    computerCards,
    taruhan,
    mode,
  });

  const instruksi = totalPlayer === 21
    ? 'Kamu mendapat 21. Ketik *.stand* untuk mengakhiri giliran.'
    : 'Ketik *.hit* untuk mengambil kartu atau *.stand* untuk berhenti.';

  const replyMessage = `🎰 *BLACKJACK* 🎰

🃏 Kartu Kamu: ${playerCards.join(', ')}
🎯 Total: ${totalPlayer}

💻 Kartu Komputer: ${computerCards[0]}, ?

💰 Taruhan: *${taruhan}*

${instruksi}
Aturan: As bernilai 1 atau 11, kartu J/Q/K bernilai 10.`;

  await sock.sendMessage(remoteJid, { text: replyMessage }, { quoted: message });
}

export default {
  handle,
  Commands: ['bj', 'blackjack'],
  OnlyPremium: false,
  OnlyOwner: false,
};
