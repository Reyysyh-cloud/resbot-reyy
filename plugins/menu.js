import menuProxy, { loadMenuOnce } from '../database/menu.js';
import config from '../config.js';

import { readFileAsBuffer } from '../lib/fileHelper.js';

import { reply, style, getCurrentDate, readMore } from '../lib/utils.js';

import { isOwner, isPremiumUser } from '../lib/users.js';

import { buatThumbnailJpeg } from '../lib/zapo/mediaProcessor.js';

const GROUP_LINK = ''; // isi link grup kalau ingin tombol Join Grup muncul

const MENU_MEDIA_FILE = '@assets/allmenu.jpg';

function getUserRole(sender) {
  if (isOwner(sender)) {
    return 'Owner';
  }

  if (isPremiumUser(sender)) {
    return 'Premium';
  }

  return 'User';
}

function formatMenu(title, items) {
  const formattedItems = items.map((item) => {
    if (typeof item === 'string') {
      return `┣⌬ ${item}`;
    }

    if (typeof item === 'object' && item.command && item.description) {
      return `┣⌬ ${item.command} ${item.description}`;
    }

    return '┣⌬ [Invalid item]';
  });

  return `┏━『 *${title.toUpperCase()}* 』
┃
${formattedItems.join('\n')}
┗━━━━━━━◧`;
}

const FITUR_BARU = [
  {
    command: '.cek',
    description: 'cek kualitas video (resolusi, bitrate, dll)',
    contoh: [
      'Kirim/balas video dengan caption .cek',
      '.cek https://vt.tiktok.com/xxxx',
    ],
  },
  {
    command: '.sa',
    description: 'bikin stiker bersuara (maks 30 detik)',
    contoh: [
      'Gambar + teks: caption .sa halo semua',
      'Video bersuara: caption .sa atau balas video dengan .sa',
      'Gabung stiker + VN: balas keduanya dengan .sa',
      '.sa batal untuk membatalkan pilihan',
    ],
  },
  {
    command: '.amfinder',
    description: 'cari link preset Alight Motion',
    contoh: [
      '.amfinder https://vt.tiktok.com/xxxx',
      '.amfinder https://youtu.be/xxxxxxxxxxx',
      'TikTok: baca deskripsi, komentar, balasan & YouTube pembuat',
      'YouTube: baca deskripsi video',
    ],
  },
  {
    command: '.antikudeta',
    description: 'proteksi grup dari kudeta admin (admin)',
    contoh: [
      '.antikudeta on / .antikudeta off',
      'Bot harus jadi admin, hanya pembuat grup yang bisa atur',
    ],
  },
];

function buildFiturBaru() {
  const baris = FITUR_BARU.map(({ command, description, contoh }) =>
    [
      `┣⌬ *${command}* — ${description}`,
      ...contoh.map((c) => `┃   ◦ _${c}_`),
    ].join('\n'),
  );

  return `┏━『 *FITUR BARU* 』\n┃\n${baris.join('\n┃\n')}\n┗━━━━━━━◧`;
}

const GAME_BARU = [
  { command: '.tebakblur', description: 'tebak gambar buram, petunjuk di detik ke-30' },
  { command: '.tebakpuzzle', description: 'tebak gambar yang dipotong dan diacak' },
  { command: '.tebakemoji', description: 'tebak arti dari deretan emoji' },
  { command: '.susunkata', description: 'susun huruf yang diacak jadi kata' },
];

function buildGameBaru() {
  const baris = GAME_BARU.map(({ command, description }) => `┣⌬ *${command}* — ${description}`);
  return `┏━『 *UPDATE GAME BARU* 』\n┃\n${baris.join('\n')}\n┗━━━━━━━◧`;
}

const OWNER_BARU = [
  { command: '.accall', description: 'aktifkan bot di semua grup sekaligus' },
  { command: '.dellimit', description: 'kurangi limit satu user' },
  { command: '.listlimit', description: 'daftar limit semua user (30 per halaman)' },
  { command: '.ceklimit', description: 'cek limit satu user' },
  { command: '.updatebot', description: 'kirim info update ke semua user' },
  { command: '.ajakgrup', description: 'kirim link grup ke user (isi link di command)' },
];

function buildOwnerBaru() {
  const baris = OWNER_BARU.map(({ command, description }) => `┣⌬ *${command}* — ${description}`);
  return `┏━『 *UPDATE OWNER BARU* 』\n┃\n${baris.join('\n')}\n┗━━━━━━━◧`;
}

function buildMainMenu(menuData) {
  return `
┏━『 *MENU UTAMA* 』
┃
${Object.keys(menuData)
  .map((key) => `┣⌬ ${key}`)
  .join('\n')}
┗━━━━━━━◧

_Ketik nama kategori untuk melihat isinya._
_Contoh: *.menu ai* atau *.allmenu* untuk menampilkan semua menu_`;
}

function buildAllMenu(pushName, roleUser, date, menuData) {
  return `
╭─────────────
│ ᴺᵃᵐᵉ  : *${pushName || 'Unknown'}*
│ ˢᵗᵃᵗᵘˢ : *${roleUser}*
│ ᴰᵃᵗᵉ   : *${date}*
├────
╰──────────────

${readMore()}

${Object.keys(menuData)
  .map((key) => formatMenu(key, menuData[key]))
  .join('\n\n')}`;
}

async function sendInteractiveMenu(sock, jid, quoted, pushName, text, imageBuffer) {
  try {
    const uploaded = await sock.zapo.message.upload(imageBuffer, {
      type: 'image',
      mimetype: 'image/jpeg',
    });

    const jpegThumbnail = await buatThumbnailJpeg(imageBuffer);

    const imageMessage = {
      url: uploaded.url,
      directPath: uploaded.directPath,
      mediaKey: uploaded.mediaKey,
      fileSha256: uploaded.fileSha256,
      fileEncSha256: uploaded.fileEncSha256,
      fileLength: uploaded.fileLength,
      mediaKeyTimestamp: uploaded.mediaKeyTimestamp,
      mimetype: uploaded.mimetype ?? 'image/jpeg',
      ...(jpegThumbnail ? { jpegThumbnail } : {}),
    };

    const content = {
      viewOnceMessage: {
        message: {
          interactiveMessage: {
            body: {
              text,
            },

            footer: {
              text: `Resbot ${global.version}`,
            },

            header: {
              title: `Halo ${pushName}`,
              hasMediaAttachment: true,
              imageMessage,
            },

            ...(GROUP_LINK ? {
              nativeFlowMessage: {
                buttons: [
                  {
                    name: 'cta_url',
                    buttonParamsJson: JSON.stringify({
                      display_text: 'Join Grup',
                      url: GROUP_LINK,
                    }),
                  },
                ],
              },
            } : {}),
          },
        },
      },
    };

    return await sock.sendMessage(jid, content, { quoted });
  } catch (err) {
    console.error('Interactive Menu Error:', err);

    return await sock.sendMessage(
      jid,
      {
        image: imageBuffer,
        caption: text,
      },
      {
        quoted,
      },
    );
  }
}

async function handle(sock, messageInfo) {
  const { m, remoteJid, pushName, sender, senderLid, content, command, message } = messageInfo;

  const roleUser = getUserRole(senderLid);

  const date = getCurrentDate();

  const category = ['game', 'games'].includes(command)
    ? 'games'
    : (content || '').toLowerCase();

  const menuData = await loadMenuOnce();

  if (category && menuData[category]) {
    const response = formatMenu(category, menuData[category]);

    await reply(
      m,
      category === 'games'
        ? `${style(response)}\n\n${buildGameBaru()}`
        : category === 'owner'
          ? `${style(response)}\n\n${buildOwnerBaru()}`
          : style(response),
    );
  } else if (command === 'menu') {
    const response = buildMainMenu(menuData);

    await reply(m, `${style(response)}\n\n${buildFiturBaru()}\n\n${buildGameBaru()}\n\n${buildOwnerBaru()}`);
  } else if (command === 'allmenu') {
    const response = buildAllMenu(pushName, roleUser, date, menuData);

    const buffer = await readFileAsBuffer(MENU_MEDIA_FILE);

    const caption = `
${style(response)}

${GROUP_LINK ? `──────────────────
👥 GRUP:
${GROUP_LINK}
` : ''}`;

    const msg = {
      caption,
    };

    const lowerFile = MENU_MEDIA_FILE.toLowerCase();

    if (lowerFile.endsWith('.mp4')) {
      msg.video = buffer;
    } else if (lowerFile.endsWith('.gif')) {
      msg.video = buffer;
      msg.gifPlayback = true;
    } else {
      msg.image = buffer;
    }

    await sock.sendMessage(remoteJid, msg, {
      quoted: message,
    });
  }
}

export default {
  Commands: ['menu', 'allmenu', 'game', 'games'],

  OnlyPremium: false,

  OnlyOwner: false,

  handle,
};
