import { removeUser, getUser, isUserPlaying } from '../../database/temporary_db/blackjack.js';
import { updateUser, findUser } from '../../lib/users.js';
import { danger } from '../../lib/utils.js';
import config from '../../config.js';

const kartu_blackjack = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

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

function getGameResult(userTotal, compTotal, taruhan, data) {
  let moneyChange = 0;
  let action = 'lost';
  let status = 'KAMU KALAH';

  if (userTotal > compTotal) {
    moneyChange = taruhan * 2;
    action = 'win';
    status = 'KAMU MENANG';
  } else if (userTotal === compTotal) {
    moneyChange = taruhan;
    action = 'draw';
    status = 'SERI';
  }

  const detail = `🎰 *${status}* 🎰

🃏 Kartu Kamu: ${data.playerCards.join(', ')}
🎯 Total: ${userTotal}

💻 Kartu Komputer: ${data.computerCards.join(', ')}
🎯 Total: ${compTotal}

${action === 'win'
    ? `💰 Hadiah dikembalikan beserta kemenangan: *+${moneyChange}*`
    : action === 'draw'
      ? `💰 Taruhan dikembalikan: *+${moneyChange}*`
      : `💰 Taruhan *${taruhan}* hangus.`}`;

  return { resultMessage: detail, moneyChange, action };
}

const rateLimiter = {};

async function process(sock, messageInfo) {
  const { remoteJid, pushName, fullText, message, senderLid } = messageInfo;

  if (!isUserPlaying(senderLid)) return true;

  const command = String(fullText || '').trim().toLowerCase();
  const isStand = /^(\.stand|stand)$/.test(command);
  const isHit = /^(\.hit|hit)$/.test(command);

  if (!isStand && !isHit) return true;

  const now = Date.now();
  const rateLimit = Number(config.rate_limit) || 0;

  if (rateLimiter[senderLid] && now - rateLimiter[senderLid] < rateLimit) {
    danger(pushName, `Rate limit [BJ] : ${fullText}`);
    return false;
  }
  rateLimiter[senderLid] = now;

  const data = getUser(senderLid);
  if (!data) return true;

  const user = await findUser(senderLid, 'Blackjack game');
  if (!user) {
    removeUser(senderLid);
    await sock.sendMessage(remoteJid, { text: 'Data pemain tidak ditemukan. Permainan dibatalkan.' }, { quoted: message });
    return false;
  }

  const [, userData] = user;
  const currentBalance = Number(userData.money) || 0;
  const userTotal = getNilaiKartu_Blackjack(data.playerCards);

  if (isHit) {
    if (userTotal >= 21) {
      await sock.sendMessage(
        remoteJid,
        { text: userTotal === 21
          ? 'Kartu kamu sudah 21. Jangan ambil kartu lagi. Ketik *.stand* untuk menyelesaikan permainan.'
          : 'Total kartu kamu sudah melewati 21. Permainan selesai.' },
        { quoted: message },
      );
      if (userTotal > 21) removeUser(senderLid);
      return false;
    }

    data.playerCards.push(getRandomCard());
    const newUserTotal = getNilaiKartu_Blackjack(data.playerCards);

    if (newUserTotal > 21) {
      const resultMessage = `🎰 *KAMU BUST / KALAH* 🎰

🃏 Kartu Kamu: ${data.playerCards.join(', ')}
🎯 Total: ${newUserTotal}

💻 Kartu Komputer: ${data.computerCards.join(', ')}
🎯 Total: ${getNilaiKartu_Blackjack(data.computerCards)}

💰 Taruhan *${data.taruhan}* hangus. Total kamu melewati 21.`;

      removeUser(senderLid);
      await sock.sendMessage(remoteJid, { text: resultMessage }, { quoted: message });
    } else {
      const instruksi = newUserTotal === 21
        ? 'Kamu mendapat 21. Ketik *.stand* untuk menyelesaikan permainan.'
        : 'Ketik *.hit* untuk mengambil kartu lagi atau *.stand* untuk berhenti.';

      await sock.sendMessage(
        remoteJid,
        { text: `🎰 *BLACKJACK* 🎰

🃏 Kartu Kamu: ${data.playerCards.join(', ')}
🎯 Total: ${newUserTotal}

💻 Kartu Komputer: ${data.computerCards[0]}, ?

${instruksi}` },
        { quoted: message },
      );
    }

    return false;
  }

  // Dealer membuka kartu kedua dan mengambil kartu sampai total minimal 17.
  while (getNilaiKartu_Blackjack(data.computerCards) < 17) {
    data.computerCards.push(getRandomCard());
  }

  const finalUserTotal = getNilaiKartu_Blackjack(data.playerCards);
  const compTotal = getNilaiKartu_Blackjack(data.computerCards);
  const { resultMessage, moneyChange, action } = getGameResult(
    finalUserTotal,
    compTotal,
    data.taruhan,
    data,
  );

  const newBalance = action === 'win' || action === 'draw'
    ? currentBalance + moneyChange
    : currentBalance;

  await updateUser(senderLid, { money: newBalance });
  removeUser(senderLid);

  await sock.sendMessage(remoteJid, { text: resultMessage }, { quoted: message });
  return false;
}

export const name = 'Blackjack';
export const priority = 10;
export { process };
