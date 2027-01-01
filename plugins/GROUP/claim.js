
import { findUser, updateUser } from '../../lib/users.js';
import { formatRemainingTime } from '../../lib/utils.js';
import { addItemToInventory } from '../../lib/resbot_econ.js';

const claimInProgressUsers = new Set();

const RANDOM_CLAIM_ITEMS = [
  { key: 'material_coal', name: 'Batu Bara', min: 2, max: 5 },
  { key: 'material_iron', name: 'Besi', min: 1, max: 3 },
  { key: 'material_gold', name: 'Emas', min: 1, max: 2 },
  { key: 'material_copper', name: 'Tembaga', min: 2, max: 4 },
  { key: 'material_redstone', name: 'Redstone', min: 1, max: 3 },
  { key: 'seed_rice', name: 'Bibit Padi', min: 1, max: 3 },
  { key: 'seed_carrot', name: 'Bibit Wortel', min: 1, max: 3 },
  { key: 'seed_corn', name: 'Bibit Jagung', min: 1, max: 3 },
  { key: 'fertilizer', name: 'Pupuk', min: 1, max: 2 },
  { key: 'potion_xp', name: 'Ramuan XP', min: 1, max: 1 },
  { key: 'xp_booster_small', name: 'XP Booster Kecil', min: 1, max: 1 },
  { key: 'voucher', name: 'Voucher', min: 1, max: 1 },
];

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandomItems(count) {
  const pool = [...RANDOM_CLAIM_ITEMS];
  const picked = [];

  for (let i = 0; i < count && pool.length; i++) {
    const index = randomInt(0, pool.length - 1);
    picked.push(pool.splice(index, 1)[0]);
  }

  return picked;
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, senderLid } = messageInfo;

  const CLAIM_COOLDOWN_MINUTES = 120;
  const CLAIM_COOLDOWN = CLAIM_COOLDOWN_MINUTES * 60 * 1000;
  const MONEY_REWARD = 10000;

  if (!senderLid) return;

  if (claimInProgressUsers.has(senderLid)) {
    return await sock.sendMessage(
      remoteJid,
      {
        text: '⏳ _Proses claim kamu masih berjalan. Tunggu sebentar ya._',
      },
      { quoted: message },
    );
  }

  claimInProgressUsers.add(senderLid);

  try {
    const dataUsers = await findUser(senderLid);
    if (!dataUsers) return;

    const [docId, userData] = dataUsers;
    const currentTime = Date.now();
    const lastClaim = Number(userData.lastClaim) || 0;

    if (lastClaim && currentTime - lastClaim < CLAIM_COOLDOWN) {
      const remainingTime = Math.floor(
        (CLAIM_COOLDOWN - (currentTime - lastClaim)) / 1000,
      );

      const formattedTime = formatRemainingTime(remainingTime);

      return await sock.sendMessage(
        remoteJid,
        {
          text: `🔒 _Kamu sudah klaim sebelumnya!_ Tunggu *${formattedTime}* lagi sebelum bisa claim lagi.`,
        },
        { quoted: message },
      );
    }

    const limitClaim = randomInt(1, 10);
    const diamondClaim = randomInt(1, 3);

    // Pilih 5 jenis item berbeda secara acak.
    const pickedItems = pickRandomItems(5);
    const itemLines = [];

    for (const item of pickedItems) {
      const amount = randomInt(item.min, item.max);

      addItemToInventory(docId, item.key, amount);

      itemLines.push(`🎒 ${item.name}: *+${amount}*`);
    }

    await updateUser(docId, {
      money: (Number(userData.money) || 0) + MONEY_REWARD,
      diamond: (Number(userData.diamond) || 0) + diamondClaim,
      limit: (Number(userData.limit) || 0) + limitClaim,
      lastClaim: currentTime,
    });

    return await sock.sendMessage(
      remoteJid,
      {
        text:
          `🎁 *CLAIM BERHASIL!*\n\n` +
          `💰 Money: *+${MONEY_REWARD.toLocaleString('id-ID')}*\n` +
          `💎 Diamond: *+${diamondClaim}*\n` +
          `⚡ Limit: *+${limitClaim}*\n\n` +
          `*5 ITEM ACAK:*\n${itemLines.join('\n')}\n\n` +
          `_Klaim lagi dalam 2 jam._`,
      },
      { quoted: message },
    );
  } finally {
    claimInProgressUsers.delete(senderLid);
  }
}

export default {
  handle,
  Commands: ['claim'],
  OnlyPremium: false,
  OnlyOwner: false,
};
