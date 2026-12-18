import { loadMenuOnce } from '../database/menu.js';
import { readFileAsBuffer } from '../lib/fileHelper.js';
import { reply, style, getCurrentDate, readMore } from '../lib/utils.js';
import { isOwner, isPremiumUser } from '../lib/users.js';
import { TEKS_VITUR_BARU, TEKS_VITUR_MENU } from './MORE/vitur baru.js';

const KATEGORI_VITUR = 'vitur baru';
const MENU_MEDIA_FILE = '@assets/allmenu.jpg';

const GAME_BARU = [
  { command: '.tebakblur', description: 'tebak gambar buram' },
  { command: '.tebakpuzzle', description: 'tebak gambar yang dipotong dan diacak' },
  { command: '.tebakemoji', description: 'tebak arti deretan emoji' },
  { command: '.susunkata', description: 'susun huruf acak menjadi kata' },
];

const EKONOMI_BARU = [
  ['.market', 'buka market dan katalog barang'],
  ['.shop', 'lihat toko barang'],
  ['.buy', 'beli barang atau Diamond'],
  ['.sell', 'jual barang dari inventory'],
  ['.price', 'lihat harga barang'],
  ['.diamond', 'cek saldo Diamond dan Money'],
  ['.topdiamond', 'cek saldo Diamond'],
  ['.inventory', 'lihat isi inventory'],
  ['.inv', 'alias inventory'],
  ['.use', 'gunakan item'],
  ['.item', 'lihat informasi item'],
  ['.farm', 'buka peternakan'],
  ['.ternak', 'alias peternakan'],
  ['.belihewan', 'beli hewan ternak'],
  ['.kandang', 'lihat kandang ternak'],
  ['.kasihmakan', 'beri makan hewan'],
  ['.panenhewan', 'ambil hasil ternak'],
  ['.ladang', 'lihat lahan pertanian'],
  ['.tanam', 'tanam bibit'],
  ['.siram', 'siram tanaman'],
  ['.pupuk', 'beri pupuk tanaman'],
  ['.panen', 'panen tanaman'],
  ['.lahanku', 'lihat lahan milikmu'],
  ['.belilahan', 'beli atau tambah lahan'],
  ['.craft', 'buat barang dari bahan'],
  ['.resep', 'lihat resep crafting'],
  ['.produksi', 'lihat proses produksi'],
  ['.quest', 'lihat misi aktif'],
  ['.dailyquest', 'lihat misi harian'],
  ['.event', 'lihat event game'],
  ['.claimquest', 'klaim hadiah quest'],
].map(([command, description]) => ({ command, description }));

const OWNER_BARU = [
  ['.accall', 'aktifkan bot di semua grup'],
  ['.dellimit', 'kurangi limit satu user'],
  ['.listlimit', 'daftar limit semua user'],
  ['.ceklimit', 'cek limit satu user'],
  ['.updatebot', 'kirim informasi update'],
  ['.ajakgrup', 'kirim link grup ke user'],
  ['.adddiamond', 'tambahkan Diamond ke akun user'],
].map(([command, description]) => ({ command, description }));

function gabungItem(lama = [], baru = []) {
  const hasil = [...lama];
  const norm = (s) => String(s || '').split(/\s/)[0].replace(/^\./, '').toLowerCase();
  for (const item of baru) {
    const ada = hasil.some((x) => norm(typeof x === 'string' ? x : x?.command) === norm(item.command));
    if (!ada) hasil.push(item);
  }
  return hasil;
}

function gabungMenu(data) {
  const menu = { ...data };
  menu.games = gabungItem(menu.games, GAME_BARU);
  menu.economy = gabungItem(menu.economy, EKONOMI_BARU);
  menu.owner = gabungItem(menu.owner, OWNER_BARU);
  return menu;
}

function formatMenu(judul, items) {
  const isi = items.map((item) => {
    if (typeof item === 'string') return `• ${item}`;
    if (item?.command && item?.description) return `• ${item.command} ${item.description}`;
    return '';
  }).filter(Boolean);
  return `*${judul.toUpperCase()}*\n\n${isi.join('\n')}`;
}

function kategori(menu) {
  return [...Object.keys(menu), KATEGORI_VITUR];
}

function menuUtama(menu) {
  return `*MENU UTAMA*\n\n${kategori(menu).map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nKetik nomor atau nama kategori.\nContoh: *.menu 3* atau *.menu economy*.\nKetik *.allmenu* untuk semua perintah.`;
}

function semuaMenu(nama, status, tanggal, menu) {
  return `╭─────────────
│ Nama   : *${nama || 'Unknown'}*
│ Status : *${status}*
│ Tanggal: *${tanggal}*
╰─────────────

${readMore()}

${Object.entries(menu).map(([key, items]) => formatMenu(key, items)).join('\n\n')}`;
}

async function handle(sock, info) {
  const { m, remoteJid, pushName, senderLid, content, command, message } = info;
  const status = isOwner(senderLid) ? 'Owner' : isPremiumUser(senderLid) ? 'Premium' : 'User';
  const menu = gabungMenu(await loadMenuOnce());

  let pilih = ['game', 'games'].includes(command) ? 'games' : String(content || '').trim().toLowerCase();
  if (/^\d{1,3}$/.test(pilih)) pilih = kategori(menu)[Number(pilih) - 1] || pilih;

  if (pilih === KATEGORI_VITUR) {
    await reply(m, style(TEKS_VITUR_MENU));
    return;
  }

  if (pilih && menu[pilih]) {
    await reply(m, style(formatMenu(pilih, menu[pilih])));
    return;
  }

  if (command === 'menu') {
    await reply(m, `${style(menuUtama(menu))}\n\n${style(TEKS_VITUR_MENU)}`);
    return;
  }

  if (command === 'allmenu') {
    const teks = `${semuaMenu(pushName, status, getCurrentDate(), menu)}\n\n${style(TEKS_VITUR_MENU)}`;
    const buffer = await readFileAsBuffer(MENU_MEDIA_FILE);
    await sock.sendMessage(
      remoteJid,
      { image: buffer, caption: style(teks) },
      { quoted: message }
    );
  }
}

export default {
  Commands: ['menu', 'allmenu', 'game', 'games'],
  OnlyPremium: false,
  OnlyOwner: false,
  handle,
};
