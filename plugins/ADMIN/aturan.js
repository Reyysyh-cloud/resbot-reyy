import { getGroupMetadata } from '../../lib/cache.js';
import { findGroup, updateGroup } from '../../lib/group.js';
import { isOwner } from '../../lib/users.js';

const PANJANG_MAKS = 1000;

const bagian = (jid) =>
  String(jid || '')
    .split('@')[0]
    .split(':')[0];

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message, sender, senderLid, content, prefix, command } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  if (!isGroup) return await balas('⚠️ _Fitur ini hanya bisa dipakai di grup._');

  try {
    const data = await findGroup(remoteJid);
    const aturan = String(data?.fitur?.aturan || '').trim();

    const teks = String(content || '').trim();
    const [sub = ''] = teks.split(/\s+/);
    const subLower = sub.toLowerCase();

    // Tanpa argumen: siapa pun bisa melihat aturan grup
    if (!subLower) {
      if (!aturan) {
        return await balas(
          `📜 _Belum ada aturan di grup ini._\n\n_Admin bisa atur dengan *${prefix + command} set <teks aturan>*_`,
        );
      }
      return await balas(`📜 *ATURAN GRUP*\n\n${aturan}`);
    }

    // Mengubah aturan: hanya admin grup atau owner
    const meta = await getGroupMetadata(sock, remoteJid);
    const cocok = (p, jid) =>
      !!jid && [p.id, p.phoneNumber, p.lid].some((x) => x && bagian(x) === bagian(jid));
    const pengirim = (meta?.participants || []).find(
      (p) => cocok(p, sender) || cocok(p, senderLid),
    );
    if (!pengirim?.admin && !isOwner(senderLid) && !isOwner(sender)) {
      return await balas('⚠️ _Hanya admin grup yang bisa mengatur aturan._');
    }

    if (subLower === 'set') {
      const isi = teks.slice(sub.length).trim();
      if (!isi) {
        return await balas(
          `⚠️ _Tulis aturannya setelah set._\n\n_Contoh: *${prefix + command} set Dilarang kirim konten jomok dan kata kasar._*`,
        );
      }
      if (isi.length > PANJANG_MAKS) {
        return await balas(`⚠️ _Aturan terlalu panjang, maksimal ${PANJANG_MAKS} karakter._`);
      }
      await updateGroup(remoteJid, { fitur: { aturan: isi } });
      return await balas('✅ _Aturan grup sudah disimpan._');
    }

    if (subLower === 'hapus') {
      if (!aturan) return await balas('_Aturan grup memang belum ada._');
      await updateGroup(remoteJid, { fitur: { aturan: '' } });
      return await balas('✅ _Aturan grup dihapus._');
    }

    return await balas(
      `📜 *ATURAN GRUP*\n\n` +
        `• *${prefix + command}* — lihat aturan\n` +
        `• *${prefix + command} set <teks>* — atur aturan\n` +
        `• *${prefix + command} hapus* — hapus aturan`,
    );
  } catch (error) {
    console.error('Error pada aturan:', error);
    await balas('⚠️ _Terjadi kesalahan saat mengatur aturan grup._');
  }
}

export default {
  handle,
  Commands: ['aturan', 'rules'],
  OnlyPremium: false,
  OnlyOwner: false,
};
