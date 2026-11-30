import mess from '../../strings.js';
import { getGroupMetadata } from '../../lib/cache.js';
import { findGroup, updateGroup } from '../../lib/group.js';
import { isOwner } from '../../lib/users.js';
import config from '../../config.js';

const bagian = (jid) =>
  String(jid || '')
    .split('@')[0]
    .split(':')[0];

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message, sender, senderLid, content, prefix, command } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  if (!isGroup) return await balas(mess.general.isGroup);

  try {
    const meta = await getGroupMetadata(sock, remoteJid);
    const peserta = meta?.participants || [];

    const cocok = (p, jid) => !!jid && [p.id, p.phoneNumber, p.lid].some((x) => x && bagian(x) === bagian(jid));
    const pengirim = peserta.find((p) => cocok(p, sender) || cocok(p, senderLid));
    const pembuatGrup =
      pengirim?.admin === 'superadmin' ||
      (!!meta?.owner && bagian(meta.owner) === bagian(pengirim?.phoneNumber || pengirim?.id));

    if (!pembuatGrup && !isOwner(senderLid) && !isOwner(sender)) {
      return await balas('⚠️ _Fitur ini hanya bisa diatur oleh *pembuat grup*._');
    }

    const data = await findGroup(remoteJid);
    if (!data) return await balas('⚠️ _Data grup belum tersedia, coba lagi sebentar._');

    const aktif = !!data.fitur?.antikudeta;
    const pilihan = (content || '').trim().toLowerCase();

    if (pilihan === 'on') {
      if (aktif) return await balas('Antikudeta sudah aktif. ✅');
      await updateGroup(remoteJid, { fitur: { antikudeta: true } });

      const nomorBot = bagian(global.phone_number_bot || config.phone_number_bot);
      const bot = peserta.find((p) => cocok(p, nomorBot));
      let teks = 'Antikudeta diaktifkan. ✅';
      if (!bot?.admin) {
        teks += '\n\n⚠️ _Bot belum jadi admin grup. Jadikan bot admin supaya bisa membatalkan kudeta._';
      }
      return await balas(teks);
    }

    if (pilihan === 'off') {
      if (!aktif) return await balas('Antikudeta memang belum aktif.');
      await updateGroup(remoteJid, { fitur: { antikudeta: false } });
      return await balas('Antikudeta dinonaktifkan.');
    }

    return await balas(
      `🛡️ *ANTIKUDETA* — ${aktif ? 'aktif 🟢' : 'nonaktif 🔴'}\n\n` +
        `Kalau ada admin yang mencopot atau mengeluarkan admin lain, bot otomatis mendemote admin itu, menjadikan admin yang dicopot kembali menjadi admin, dan menambahkan lagi admin yang dikeluarkan lalu menjadikannya admin.\n\n` +
        `• *${prefix + command} on* — aktifkan\n` +
        `• *${prefix + command} off* — nonaktifkan\n\n` +
        `_Hanya pembuat grup yang bisa mengaturnya. Bot harus jadi admin grup. Pembuat grup dan owner bot tidak ikut dihukum. Kalau admin yang dikeluarkan tidak bisa ditambahkan otomatis (misalnya privasinya melarang), bot akan memberi tahu supaya ditambahkan manual._`,
    );
  } catch (error) {
    console.error('Error pada antikudeta:', error);
    await balas('⚠️ _Terjadi kesalahan saat mengatur antikudeta._');
  }
}

export default {
  handle,
  Commands: ['antikudeta'],
  OnlyPremium: false,
  OnlyOwner: false,
};
