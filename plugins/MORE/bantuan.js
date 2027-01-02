import config from '../../config.js';
import { findUser } from '../../lib/users.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, senderLid, sender, pushName } = messageInfo;
  const found = findUser(senderLid || sender, 'bantuan');
  const user = found?.[1];
  const limit = Number(user?.limit) || 0;
  const premium = user?.premium && new Date(user.premium) > new Date();
  const rateSeconds = Math.max(1, Math.ceil((Number(config.rate_limit) || 3000) / 1000));

  const response = [
    '╭─「 *RESBOT HELP & SUPPORT* 」',
    '│',
    '│ Halo ' + (pushName || user?.username || 'kak') + ' 👋',
    '│ Aku bantu kalau kamu kesulitan memakai fitur.',
    '│',
    '├─ *AKUN & LIMIT*',
    '│ • Sisa limit: *' + limit + '*',
    '│ • Status: *' + (premium ? 'Premium' : user?.role === 'owner' ? 'Owner' : 'User') + '*',
    '│ • Cek detail akun: *.me*',
    '│ • Beli limit: *.buylimit jumlah*',
    '│ • Kirim limit: *.sendlimit @tag jumlah*',
    '│ • Harga beli: *20 money per 1 limit*',
    '│',
    '├─ *BANTUAN FITUR*',
    '│ • Ketik *.menu* atau *.allmenu* untuk daftar fitur.',
    '│ • Ketik *.bantuan* untuk melihat panduan ini.',
    '│ • Jelaskan nama fitur dan error yang muncul agar aku bisa bantu.',
    '│',
    '├─ *FITUR STIKER*',
    '│ • *.s teks <tulisan>*',
    '│   Membuat stiker gambar atau video dengan tulisan.',
    '│ • *.sa teks <tulisan>*',
    '│   Membuat sound sticker dengan tulisan.',
    '│',
    '├─ *KENDALA UMUM*',
    '│ • Perintah terlalu cepat: tunggu ' + rateSeconds + ' detik lalu coba lagi.',
    '│ • Limit habis: cek saldo dan gunakan *.buylimit* jika money cukup.',
    '│ • Fitur gagal: kirim nama perintah, waktu kejadian, dan teks error.',
    '│',
    '╰─ _Limit akun mengikuti saldo yang tersimpan. Tidak ada jadwal reset otomatis yang ditampilkan sistem._'
  ].join('\n');

  await sock.sendMessage(remoteJid, { text: response }, { quoted: message });
}

export default {
  handle,
  Commands: ['bantuan', 'help', 'support'],
  OnlyPremium: false,
  OnlyOwner: false,
};
