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
    if (!aktif) return balas('Mode Owner Chat sudah nonaktif. Bot ini akan mengabaikan chat biasa dari owner di semua grup. ✅');
    await updateGroup(SETTING_ID, { fitur: { ownerchat: false } });
    return balas(
      '🔕 *OWNER CHAT: NONAKTIF*\n\nBot ini tidak akan membalas chat biasa dari owner di grup mana pun.\nPerintah berawalan prefix seperti *.menu* dan *.ai* tetap bisa digunakan.\n\nAktifkan kembali dengan *.ownerchat on*.'
    );
  }

  if (pilihan === 'on') {
    if (aktif) return balas('Mode Owner Chat sudah aktif. ✅');
    await updateGroup(SETTING_ID, { fitur: { ownerchat: true } });
    return balas('🔔 *OWNER CHAT: AKTIF*\n\nBot ini kembali memproses chat biasa dari owner di grup.');
  }

  return balas(
    `⚙️ *PENGATURAN OWNER CHAT BOT INI*\nStatus: ${aktif ? 'Aktif 🟢' : 'Nonaktif 🔴'}\n\n` +
    '• *.ownerchat on* untuk mengaktifkan balasan chat biasa owner.\n' +
    '• *.ownerchat off* agar bot mengabaikan chat biasa owner di semua grup.\n\n' +
    '_Pengaturan tersimpan khusus untuk bot ini. Jalankan perintah melalui chat pribadi masing-masing bot._'
  );
}

export default {
  handle,
  Commands: ['ownerchat'],
  OnlyOwner: true,
};
