import ApiAutoresbotModule from 'api-autoresbot';
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;

import config from '../../config.js';

import { findUser, isOwner, isPremiumUser } from '../../lib/users.js';
import { getGroupMetadata, getProfilePictureUrl } from '../../lib/cache.js';

const getCountryFlag = (sender) => {
  const countryCode = sender.slice(0, 2);
  const flagMap = {
    62: './62.png',
    60: './60.png',
  };
  return flagMap[countryCode] || './0.png';
};

const getAchievementBadge = (achievement) => {
  const achievementsList = [
    'gamers',
    'coding',
    'conqueror',
    '100',
    'content creator',
    'fotografer',
    'music',
    'ilmuwan',
    'petualang',
    'hacker',
    'snake',
    'bull',
    'bear',
    'tiger',
    'cobra',
    'wolf',
    'imortal',
  ];
  return achievementsList.includes(achievement) ? `./${achievement}.png` : './gamers.png';
};

const angka = (id) => String(id).split('@')[0].split(':')[0];

/**
 * Kirim kartu profil. `target` = id (LID/jid) pemilik kartu; kosong = pengirim sendiri.
 * Dipakai juga oleh .cekuser.
 */
export async function kirimKartuProfil(sock, messageInfo, target) {
  const { remoteJid, isGroup, message, sender, senderLid, pushName } = messageInfo;
  const idTarget = target || senderLid;
  const diriSendiri = angka(idTarget) === angka(senderLid);
  const Nosender = angka(idTarget);

  const dataUsers = await findUser(idTarget);
  if (!dataUsers?.[1]) {
    return sock.sendMessage(remoteJid, { text: '❌ User tidak ditemukan' }, { quoted: message });
  }
  const userData = dataUsers[1];

  await sock.sendMessage(remoteJid, { react: { text: '⏰', key: message.key } });

  let roleInGrub = '-';
  if (isGroup) {
    const { participants } = await getGroupMetadata(sock, remoteJid);
    const admin = participants.some(
      (p) =>
        p.admin &&
        [p.id, p.lid, p.phoneNumber].some((x) => x && angka(x) === Nosender),
    );
    roleInGrub = admin ? 'Admin' : 'Member';
  }

  const role = isOwner(idTarget)
    ? 'Owner'
    : isPremiumUser(idTarget)
      ? 'Premium'
      : userData.role;

  const api = new ApiAutoresbot(config.APIKEY);
  const buffer = await api.getBuffer('/api/maker/profile4', {
    name: userData.username || (diriSendiri ? pushName : Nosender),
    level_cache: userData.level_cache || 0,
    nosender: Nosender,
    role,
    level: userData.level || 0,
    money: userData.money || 0,
    limit: userData.limit || 0,
    roleInGrub,
    flag: getCountryFlag(Nosender),
    badge: getAchievementBadge(userData.achievement),
    pp: await getProfilePictureUrl(sock, idTarget),
  });

  await sock.sendMessage(remoteJid, { image: buffer, caption: '' }, { quoted: message });
}

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message, mentionedJid, isQuoted } = messageInfo;
  try {
    if (!isGroup) {
      return sock.sendMessage(remoteJid, { text: 'Gunakan .me2 ya kak' }, { quoted: message });
    }
    // .me @user atau balas pesan user lalu .me -> kartu milik user itu
    await kirimKartuProfil(sock, messageInfo, mentionedJid?.[0] || isQuoted?.sender);
  } catch (error) {
    console.error('Error in handle function:', error.message);
  }
}

export default {
  handle,
  Commands: ['me', 'limit'],
  OnlyPremium: false,
  OnlyOwner: false,
};
