import { reply, sleep } from '../../lib/utils.js';
import { getUserTargets, isOwner, isPremiumUser } from '../../lib/users.js';

const LINK_DEFAULT = '';
const HARI_AKTIF = 3650;
const JEDA_KIRIM_MS = 5000;

let sedangKirim = false;

function bentukPesan(link) {
  return (
    '👋 Halo! Kamu terdaftar sebagai pengguna bot. Kami mengundang kamu untuk bergabung ke grup WhatsApp kami:\n\n' +
    `${link}\n\n` +
    'Kalau tidak ingin menerima undangan ini, abaikan saja pesan ini. Terima kasih 🙏'
  );
}

async function handle(sock, messageInfo) {
  const { m, content } = messageInfo;
  const link = (content || '').trim().split(/\s+/)[0] || LINK_DEFAULT;

  if (!/^https:\/\/chat\.whatsapp\.com\//.test(link)) {
    return await reply(m, '_Link grup tidak valid. Pastikan diawali https://chat.whatsapp.com/_');
  }
  if (sedangKirim) return await reply(m, '_Pengiriman sebelumnya masih berjalan, tunggu selesai._');

  const semua = getUserTargets(HARI_AKTIF);
  const tujuan = [];
  let dilewati = 0;
  for (const jid of semua) {
    if (isOwner(jid) || isPremiumUser(jid)) {
      dilewati++;
      continue;
    }
    tujuan.push(jid);
  }
  if (!tujuan.length) return await reply(m, '_Tidak ada user non-premium yang bisa diajak._');

  sedangKirim = true;
  const teks = bentukPesan(link);
  let ok = 0;
  let gagal = 0;
  let galatPertama = '';
  try {
    const menit = Math.ceil((tujuan.length * JEDA_KIRIM_MS) / 60000);
    await reply(
      m,
      `_Mengirim undangan ke ${tujuan.length} user (dilewati ${dilewati} owner/premium), perkiraan ±${menit} menit..._`,
    );
    for (const jid of tujuan) {
      try {
        await sock.sendMessage(jid, { text: teks });
        ok++;
      } catch (e) {
        gagal++;
        if (!galatPertama) galatPertama = `${jid}: ${e?.message || e}`;
        console.log(`[ajakgrup] gagal ke ${jid}: ${e?.message || e}`);
      }
      await sleep(JEDA_KIRIM_MS);
    }
    return await reply(
      m,
      `✅ Selesai. Terkirim: ${ok}, gagal: ${gagal}.` +
        (galatPertama ? `\n\n_Error pertama:_ ${galatPertama}` : ''),
    );
  } finally {
    sedangKirim = false;
  }
}

export default {
  handle,
  Commands: ['ajakgrup'],
  OnlyPremium: false,
  OnlyOwner: true,
};
