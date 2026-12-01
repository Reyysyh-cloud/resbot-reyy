import { getGroupMetadata } from '../../lib/cache.js';
import { findGroup, updateGroup } from '../../lib/group.js';
import { isOwner } from '../../lib/users.js';
import { moderasiAktif } from '../../lib/moderasiMedia.js';

const bagian = (jid) =>
  String(jid || '')
    .split('@')[0]
    .split(':')[0];

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message, sender, senderLid, content, prefix, command } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  if (!isGroup) return await balas('⚠️ _Fitur ini hanya bisa dipakai di grup._');

  try {
    const meta = await getGroupMetadata(sock, remoteJid);
    const peserta = meta?.participants || [];
    const cocok = (p, jid) =>
      !!jid && [p.id, p.phoneNumber, p.lid].some((x) => x && bagian(x) === bagian(jid));
    const pengirim = peserta.find((p) => cocok(p, sender) || cocok(p, senderLid));

    if (!pengirim?.admin && !isOwner(senderLid) && !isOwner(sender)) {
      return await balas('⚠️ _Fitur ini hanya bisa diatur oleh admin grup._');
    }

    const data = await findGroup(remoteJid);
    if (!data) return await balas('⚠️ _Data grup belum tersedia, coba lagi sebentar._');

    const aktif = !!data.fitur?.antimedia;
    const pilihan = (content || '').trim().toLowerCase();

    if (pilihan === 'on') {
      if (aktif) return await balas('Antimedia sudah aktif. ✅');
      await updateGroup(remoteJid, { fitur: { antimedia: true } });
      let teks = 'Antimedia diaktifkan. ✅';
      if (!moderasiAktif()) {
        teks += '\n\n⚠️ _Layanan pengecek belum tersambung, jadi belum ada media yang dihapus._';
      }
      return await balas(teks);
    }

    if (pilihan === 'off') {
      if (!aktif) return await balas('Antimedia memang belum aktif.');
      await updateGroup(remoteJid, { fitur: { antimedia: false } });
      return await balas('Antimedia dinonaktifkan.');
    }

    return await balas(
      `🛡️ *ANTIMEDIA* — ${aktif ? 'aktif 🟢' : 'nonaktif 🔴'}\n\n` +
        `Stiker dan VN yang berisi konten jomok atau suara desah otomatis dihapus, dan pengirimnya diberi peringatan.\n\n` +
        `• *${prefix + command} on* — aktifkan\n` +
        `• *${prefix + command} off* — nonaktifkan`,
    );
  } catch (error) {
    console.error('Error pada antimedia:', error);
    await balas('⚠️ _Terjadi kesalahan saat mengatur antimedia._');
  }
}

export default {
  handle,
  Commands: ['antimedia'],
  OnlyPremium: false,
  OnlyOwner: false,
};
