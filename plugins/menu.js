
import { loadMenuOnce } from '../database/menu.js';
import { readFileAsBuffer } from '../lib/fileHelper.js';
import { reply, style, getCurrentDate, readMore } from '../lib/utils.js';
import { isOwner, isPremiumUser } from '../lib/users.js';

const MENU_MEDIA_FILE = '@assets/allmenu.jpg';

function formatMenu(judul, items) {
  const isi = items.map((item) => {
    if (typeof item === 'string') return `• ${item}`;

    if (item?.command && item?.description) {
      return `• ${item.command} ${item.description}`;
    }

    return '';
  }).filter(Boolean);

  return `*${judul.toUpperCase()}*\n\n${isi.join('\n')}`;
}

function kategori(menu) {
  return Object.keys(menu);
}

function menuUtama(menu) {
  return `*MENU UTAMA*\n\n${kategori(menu)
    .map((x, i) => `${i + 1}. ${x}`)
    .join('\n')}

Ketik nomor atau nama kategori.
Contoh: *.menu 3* atau *.menu economy*.
Ketik *.allmenu* untuk semua perintah.

Ketik *.vitur* untuk melihat fitur baru RESBOT.`;
}

function semuaMenu(nama, status, tanggal, menu) {
  return `╭─────────────
│ Nama   : *${nama || 'Unknown'}*
│ Status : *${status}*
│ Tanggal: *${tanggal}*
╰─────────────

${readMore()}

${Object.entries(menu)
  .map(([key, items]) => formatMenu(key, items))
  .join('\n\n')}

Ketik *.vitur* untuk melihat fitur baru RESBOT.`;
}

async function handle(sock, info) {
  const {
    m,
    remoteJid,
    pushName,
    senderLid,
    content,
    command,
    message
  } = info;

  const status = isOwner(senderLid)
    ? 'Owner'
    : isPremiumUser(senderLid)
      ? 'Premium'
      : 'User';

  const menu = await loadMenuOnce();

  let pilih = ['game', 'games'].includes(command)
    ? 'games'
    : String(content || '').trim().toLowerCase();

  if (/^\d{1,3}$/.test(pilih)) {
    pilih = kategori(menu)[Number(pilih) - 1] || pilih;
  }

  if (pilih && menu[pilih]) {
    await reply(m, style(formatMenu(pilih, menu[pilih])));
    return;
  }

  if (command === 'menu') {
    await reply(m, style(menuUtama(menu)));
    return;
  }

  if (command === 'allmenu') {
    const teks = semuaMenu(
      pushName,
      status,
      getCurrentDate(),
      menu
    );

    const buffer = await readFileAsBuffer(MENU_MEDIA_FILE);

    await sock.sendMessage(
      remoteJid,
      {
        image: buffer,
        caption: style(teks)
      },
      {
        quoted: message
      }
    );
  }
}

export default {
  Commands: ['menu', 'allmenu', 'game', 'games'],
  OnlyPremium: false,
  OnlyOwner: false,
  handle,
};
