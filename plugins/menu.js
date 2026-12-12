import menuProxy, { loadMenuOnce } from '../database/menu.js';
import config from '../config.js';

import { readFileAsBuffer } from '../lib/fileHelper.js';

import { reply, style, getCurrentDate, readMore } from '../lib/utils.js';

import { isOwner, isPremiumUser } from '../lib/users.js';

import { buatThumbnailJpeg } from '../lib/zapo/mediaProcessor.js';

import { TEKS_VITUR_BARU } from './MORE/vitur baru.js';

const GROUP_LINK = ''; // isi link grup kalau ingin tombol Join Grup muncul

const MENU_MEDIA_FILE = '@assets/allmenu.jpg';

const KATEGORI_VITUR = 'vitur baru';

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
      return `• ${item}`;
    }

    if (typeof item === 'object' && item.command && item.description) {
      return `• ${item.command} ${item.description}`;
    }

    return '• [Invalid item]';
  });

  return `*${title.toUpperCase()}*

${formattedItems.join('\n')}`;
}

const GAME_BARU = [
  { command: '.tebakblur', description: 'tebak gambar buram, petunjuk di detik ke-30' },
  { command: '.tebakpuzzle', description: 'tebak gambar yang dipotong dan diacak' },
  { command: '.tebakemoji', description: 'tebak arti dari deretan emoji' },
  { command: '.susunkata', description: 'susun huruf yang diacak jadi kata' },
];

const OWNER_BARU = [
  { command: '.accall', description: 'aktifkan bot di semua grup sekaligus' },
  { command: '.dellimit', description: 'kurangi limit satu user' },
  { command: '.listlimit', description: 'daftar limit semua user (30 per halaman)' },
  { command: '.ceklimit', description: 'cek limit satu user' },
  { command: '.updatebot', description: 'kirim info update ke semua user' },
  { command: '.ajakgrup', description: 'kirim link grup ke user (isi link di command)' },
];

// Tambahkan item baru ke daftar lama, lewati yang command-nya sudah ada.
function gabungItemBaru(itemLama, itemBaru) {
  const hasil = [...itemLama];
  const namaPerintah = (teks) =>
    String(teks || '')
      .split(/\s/)[0]
      .replace(/^\./, '')
      .toLowerCase();

  for (const { command, description } of itemBaru) {
    const sudahAda = hasil.some((item) => {
      const teks = typeof item === 'string' ? item : item?.command;
      return namaPerintah(teks) === namaPerintah(command);
    });
    if (!sudahAda) hasil.push({ command, description });
  }
  return hasil;
}

function gabungMenu(menuData) {
  const hasil = { ...menuData };
  if (hasil.games) hasil.games = gabungItemBaru(hasil.games, GAME_BARU);
  if (hasil.owner) hasil.owner = gabungItemBaru(hasil.owner, OWNER_BARU);
  return hasil;
}

// Urutan kategori di menu utama. Dipakai untuk tampilan dan untuk .menu <nomor>.
function daftarKategoriMenu(menuData) {
  return [...Object.keys(menuData), KATEGORI_VITUR];
}

function buildMainMenu(menuData) {
  return `
*MENU UTAMA*

${daftarKategoriMenu(menuData)
  .map((key, i) => `${i + 1}. ${key}`)
  .join('\n')}

_Ketik nomor atau nama kategori._
_Contoh: *.menu 3* atau *.menu ai*, *.allmenu* untuk menampilkan semua menu_`;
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

  const menuData = gabungMenu(await loadMenuOnce());

  let category = ['game', 'games'].includes(command)
    ? 'games'
    : (content || '').trim().toLowerCase();

  // .menu <nomor> membuka kategori bernomor itu di menu utama
  if (/^\d{1,3}$/.test(category)) {
    category = daftarKategoriMenu(menuData)[Number(category) - 1] || category;
  }

  if (category === KATEGORI_VITUR) {
    await reply(m, TEKS_VITUR_BARU);
  } else if (category && menuData[category]) {
    const response = formatMenu(category, menuData[category]);

    await reply(m, style(response));
  } else if (command === 'menu') {
    const response = buildMainMenu(menuData);

    await reply(m, `${style(response)}\n\n${TEKS_VITUR_BARU}`);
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
