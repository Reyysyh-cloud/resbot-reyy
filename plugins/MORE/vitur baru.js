import { reply, style } from '../../lib/utils.js';
const ISI_VITUR_BARU = `*KATEGORI FITUR RESBOT 2.2*

🎮 *GAME & EKONOMI*
• UNO
• Mini Game
• Game Tebak Gambar
• Game Susun Kata
• Game Reward dan XP
• Market dan Shop
• Inventory dan Diamond
• Ladang dan Perkebunan
• Peternakan
• Mining dan Beliung
• Crafting dan Produksi
• Level dan Peringkat
• Quest dan Event
• Achievement dan Daily Login
• Kirim Money, Diamond, dan Item

🤖 *AI & ASSISTANT*
• AI Smart Reply
• AI Context
• AI Help & Support
• Bantuan penggunaan fitur
• Eskalasi kendala ke Owner atau Admin Grup

👥 *GROUP & ADMIN*
• Anti Media
• Aturan Grup
• Warn Member
• List Warn
• Hapus Warn
• Jomok dan Bukan Jomok
• Anti Kudeta
• Owner Chat
• Antiflood

📥 *MEDIA & DOWNLOAD*
• Cek Kualitas Video
• Stiker Bersuara
• AM Finder
• HD Video
• HD Video Dokumen
• Dukungan Gambar, Video, GIF, Audio, VN, dan Dokumen

👤 *USER*
• Cek Jatah
• Order Sewa Bot
• Profil Member
• Inventory Member
• Peringkat Member
• Informasi Aturan Grup

👑 *OWNER*
• Kelola Limit
• Kelola Member
• Kelola Blacklist
• Kelola Market dan Item
• Kelola Ekonomi Game
• Tambah Money dan Diamond
• Tambah Item dan Voucher
• Distribusi Item Massal
• Update Bot
• Backup dan Restore Database
• Status API
• Upload Media ke Saluran
• Aktifkan Bot di Semua Grup

Ketik perintah fitur untuk melihat penjelasan dan cara penggunaannya.

RESBOT 2.2
Update by Reyy Syh`;

export const TEKS_VITUR_MENU = ISI_VITUR_BARU;

export const TEKS_VITUR_BARU = `*VITUR BARU*
*Update 2.2 by Reyy Syh*

${ISI_VITUR_BARU}`;

async function handle(sock, info) {
  await reply(info.m, style(TEKS_VITUR_MENU));
}

export default {
  handle,
  Commands: ['vitur'],
  OnlyPremium: false,
  OnlyOwner: false,
};


