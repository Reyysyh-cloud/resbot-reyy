import { findGroup, updateGroup } from '../../lib/group.js';
import { isOwner } from '../../lib/users.js';

const SETTING_ID = 'ownerchat_global';

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, sender, senderLid, content, message } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  if (isGroup) {
    return balas(
      '⚙️ Untuk mengatur bot ini saja, kirim perintah melalui chat pribadi bot ini.\n' +
      'Ini mencegah dua bot dalam satu grup mengubah pengaturan secara bersamaan.'
    );
  }
  if (!isOwner(senderLid) && !isOwner(sender)) {
    return balas('⚠️ Perintah ini khusus owner bot.');
  }

  const pilihan = String(content || '').trim().toLowerCase();
  const data = await findGroup(SETTING_ID);
  if (!data) return balas('⚠️ Gagal membaca pengaturan Owner Chat.');

  const aktif = data.fitur?.ownerchat !== false;

  if (pilihan === 'off') {
    if (!aktif) {
      return balas('🔕 Owner Chat sudah nonaktif. Bot ini mengabaikan semua pesan owner di grup.');
    }
    const berhasilSimpan = await updateGroup(SETTING_ID, { fitur: { ownerchat: false } });
    const verifikasi = await findGroup(SETTING_ID);
    if (!berhasilSimpan || verifikasi?.fitur?.ownerchat !== false) {
      return balas('❌ Gagal menyimpan status Owner Chat OFF. Pengaturan belum berubah, coba lagi.');
    }
    return balas(
      `🔕 *OWNER CHAT: NONAKTIF*\n\n` +
      `Bot ini akan mengabaikan semua pesan owner di grup, termasuk perintah seperti *.menu*, *.ping*, dan *.ai*.\n\n` +
      `Chat pribadi owner tetap dilayani. Pengaturan ini hanya berlaku untuk bot ini.\n\n` +
      `Aktifkan kembali melalui chat pribadi dengan *.ownerchat on*.`
    );
  }

  if (pilihan === 'on') {
    if (aktif) return balas('🔔 Owner Chat sudah aktif.');
    const berhasilSimpan = await updateGroup(SETTING_ID, { fitur: { ownerchat: true } });
    const verifikasi = await findGroup(SETTING_ID);
    if (!berhasilSimpan || verifikasi?.fitur?.ownerchat !== true) {
      return balas('❌ Gagal menyimpan status Owner Chat ON. Pengaturan belum berubah, coba lagi.');
    }
    return balas(
      '🔔 *OWNER CHAT: AKTIF*\\n\\nBot ini kembali memproses pesan owner di grup.'
    );
  }

  return balas(
    `⚙️ *PENGATURAN OWNER CHAT BOT INI*\\n` +
    `Status: ${aktif ? 'Aktif 🟢' : 'Nonaktif 🔴'}\\n\\n` +
    `• *.ownerchat on* untuk mengaktifkan balasan owner di grup.\\n` +
    `• *.ownerchat off* untuk mengabaikan semua pesan owner di grup, termasuk perintah.\\n\\n` +
    `_Jalankan perintah ini melalui chat pribadi bot. Pengaturan tersimpan khusus untuk bot ini._`
  );
}

export default {
  handle,
  Commands: ['ownerchat'],
  OnlyOwner: true,
};
