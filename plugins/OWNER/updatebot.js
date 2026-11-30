import { reply, sleep } from '../../lib/utils.js';
import { getUserTargets } from '../../lib/users.js';
import { groupFetchAllParticipating } from '../../lib/cache.js';

const HARI_AKTIF = 30;
const JEDA_KIRIM_MS = 3000;

const PESAN_UPDATE =
  '🔧 *BOT SEDANG UPDATE*\n\nBot sedang diperbarui, mohon jangan kirim perintah dulu. Bot akan aktif kembali sebentar lagi. Terima kasih atas pengertiannya 🙏';
const PESAN_SELESAI = '✅ *UPDATE SELESAI*\n\nBot sudah aktif kembali, silakan dipakai lagi. 🙌';

let sedangKirim = false;

async function kirimKeSemua(sock, daftar, teks) {
  let ok = 0;
  let gagal = 0;
  let galatPertama = '';
  for (const jid of daftar) {
    try {
      await sock.sendMessage(jid, { text: teks });
      ok++;
      console.log(`[updatebot] terkirim ke ${jid}`);
    } catch (e) {
      gagal++;
      const pesan = e?.message || String(e);
      if (!galatPertama) galatPertama = `${jid}: ${pesan}`;
      console.log(`[updatebot] gagal ke ${jid}: ${pesan}`);
    }
    await sleep(JEDA_KIRIM_MS);
  }
  return { ok, gagal, galatPertama };
}

async function handle(sock, messageInfo) {
  const { m, prefix, command, content } = messageInfo;
  const bagian = (content || '').trim().split(/\s+/).filter(Boolean);
  const target = (bagian[0] || '').toLowerCase();

  if (!['chat', 'grup', 'semua'].includes(target)) {
    return await reply(
      m,
      `*Peringatan bot sedang update*\n\n` +
        `• *${prefix + command} chat* → ke semua yang pernah chat bot (${HARI_AKTIF} hari terakhir)\n` +
        `• *${prefix + command} grup* → ke semua grup\n` +
        `• *${prefix + command} semua* → chat + grup\n\n` +
        `Tambah *selesai* di belakang kalau update sudah beres, contoh: *${prefix + command} semua selesai*\n` +
        `Mau teks sendiri? Tulis setelahnya, contoh: *${prefix + command} chat Bot update 10 menit*`,
    );
  }

  if (sedangKirim) return await reply(m, '_Pengiriman sebelumnya masih berjalan, tunggu selesai._');

  const selesai = (bagian[1] || '').toLowerCase() === 'selesai';
  const teksSendiri = selesai ? '' : bagian.slice(1).join(' ');
  const teks = selesai ? PESAN_SELESAI : teksSendiri ? `🔧 *INFO BOT*\n\n${teksSendiri}` : PESAN_UPDATE;

  const daftar = [];
  if (target === 'chat' || target === 'semua') daftar.push(...getUserTargets(HARI_AKTIF));
  if (target === 'grup' || target === 'semua') {
    const grup = await groupFetchAllParticipating(sock);
    if (grup) daftar.push(...Object.keys(grup));
  }

  const unik = [...new Set(daftar)].filter((j) => j !== m?.key?.remoteJid || target !== 'chat');
  if (!unik.length) return await reply(m, '_Tidak ada tujuan yang ditemukan._');

  sedangKirim = true;
  try {
    const menit = Math.ceil((unik.length * JEDA_KIRIM_MS) / 60000);
    await reply(m, `_Mengirim ke ${unik.length} tujuan, perkiraan ±${menit} menit..._`);
    const { ok, gagal, galatPertama } = await kirimKeSemua(sock, unik, teks);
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
  Commands: ['updatebot'],
  OnlyPremium: false,
  OnlyOwner: true,
};
