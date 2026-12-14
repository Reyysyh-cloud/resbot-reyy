import ApiAutoresbotModule from 'api-autoresbot';
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;

import config from '../../config.js';

import { findUser, resolveUser, isOwner, isPremiumUser } from '../../lib/users.js';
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
  const { remoteJid, isGroup, message, senderLid, pushName } = messageInfo;
  let idTarget = target || senderLid;

  // Target berupa nomor / username yang diketik (tanpa '@') -> hanya CARI, jangan buat akun baru.
  // Target dari tag / reply sudah berupa jid lengkap, jadi tetap pakai findUser seperti biasa.
  const diketik = Boolean(target) && !String(target).includes('@');

  let dataUsers;
  if (diketik) {
    dataUsers = resolveUser(String(target));
    if (!dataUsers?.[1]) {
      return sock.sendMessage(
        remoteJid,
        {
          text:
            '❌ User tidak ditemukan.\n\n' +
            '_Coba pakai @tag atau reply pesan user tersebut. ' +
            'Pastikan user sudah pernah chat dengan bot._',
        },
        { quoted: message },
      );
    }
    // Ganti dengan jid asli milik user supaya foto profil, role, dan admin grup bisa dicek.
    const aliases = Array.isArray(dataUsers[1].aliases) ? dataUsers[1].aliases : [];
    idTarget =
      aliases.find((a) => String(a).endsWith('@s.whatsapp.net')) ||
      aliases.find((a) => String(a).endsWith('@lid')) ||
      aliases[0] ||
      `${String(target).replace(/\D/g, '')}@s.whatsapp.net`;
  } else {
    dataUsers = await findUser(idTarget);
    if (!dataUsers?.[1]) {
      return sock.sendMessage(remoteJid, { text: '❌ User tidak ditemukan' }, { quoted: message });
    }
  }

  const diriSendiri = angka(idTarget) === angka(senderLid);
  const Nosender = angka(idTarget);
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
  const { remoteJid, isGroup, message, content, mentionedJid, isQuoted } = messageInfo;
  try {
    // Prioritas target: @tag -> reply pesan -> nomor / username yang diketik.
    // Contoh: .me @tag | .me (reply) | .me 6281234567890 | .me username
    const teks = String(content || '').trim();
    const angkaDiketik = teks.replace(/[^0-9]/g, '');
    const targetDiketik = teks ? (angkaDiketik.length >= 8 ? angkaDiketik : teks.split(/\s+/)[0]) : null;
    const target = mentionedJid?.[0] || isQuoted?.sender || targetDiketik || undefined;

    // Tanpa target di chat pribadi -> arahkan ke .me2. Dengan target, boleh di mana saja.
    if (!isGroup && !target) {
      return sock.sendMessage(remoteJid, { text: 'Gunakan .me2 ya kak' }, { quoted: message });
    }

    await kirimKartuProfil(sock, messageInfo, target);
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
