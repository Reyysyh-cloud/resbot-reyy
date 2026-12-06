import { getGroupMetadata } from '../../lib/cache.js';
import { isOwner } from '../../lib/users.js';
import { findGroup, updateGroup } from '../../lib/group.js';
import { getContextInfo, extractMedia } from '../../lib/utils.js';
import {
  ambilHash,
  ambilTerakhir,
  cariHasil,
  simpanHasil,
  tarikCatatan,
} from '../../lib/moderasiMedia.js';

const bagian = (jid) =>
  String(jid || '')
    .split('@')[0]
    .split(':')[0];

// Kurangi 1 hitungan peringatan antimedia milik pengirim (kalau ada).
async function kurangiPelanggaran(remoteJid, kunci) {
  if (!kunci) return false;
  const data = await findGroup(remoteJid);
  const sekarang = data?.fitur?.pelanggaranMedia;
  const daftar = sekarang && typeof sekarang === 'object' ? { ...sekarang } : {};
  if (!(daftar[kunci] > 0)) return false;
  daftar[kunci] -= 1;
  await updateGroup(remoteJid, { fitur: { pelanggaranMedia: daftar } });
  return true;
}

// Membatalkan tanda jomok. Dua cara pakai:
// 1) Balas stiker/foto yang salah ditandai, lalu ketik .bukanjomok.
// 2) Tanpa membalas: batalkan stiker/foto terakhir yang dihapus bot di grup ini
//    (pesan aslinya sudah terhapus, jadi tidak bisa dibalas).
async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message, sender, senderLid } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  if (!isGroup) return await balas('⚠️ _Fitur ini hanya bisa dipakai di grup._');

  try {
    const meta = await getGroupMetadata(sock, remoteJid);
    const cocok = (p, jid) =>
      !!jid && [p.id, p.phoneNumber, p.lid].some((x) => x && bagian(x) === bagian(jid));
    const pengirim = (meta?.participants || []).find(
      (p) => cocok(p, sender) || cocok(p, senderLid),
    );
    if (!pengirim?.admin && !isOwner(senderLid) && !isOwner(sender)) {
      return await balas('⚠️ _Perintah ini hanya bisa dipakai admin grup._');
    }

    let hash = null;
    const ctx = getContextInfo(message);

    if (ctx?.quotedMessage) {
      const media = extractMedia(ctx.quotedMessage);
      if (!media?.mediaMessage || !['sticker', 'image'].includes(media.mediaType)) {
        return await balas('⚠️ _Yang dibalas harus stiker atau foto._');
      }
      hash = ambilHash(media.mediaMessage);
      if (!hash) {
        return await balas('⚠️ _Stiker/foto ini tidak punya sidik jari, tidak bisa dibatalkan._');
      }
    } else {
      const terakhir = ambilTerakhir(remoteJid);
      if (!terakhir) {
        return await balas(
          '⚠️ _Tidak ada stiker/foto yang baru dihapus di grup ini (catatan hilang kalau bot restart)._\n\n' +
            '_Kalau stikernya masih ada, balas stiker itu lalu ketik .bukanjomok._',
        );
      }
      hash = terakhir.hash;
    }

    const sebelumnya = cariHasil(hash);
    simpanHasil(hash, false, 'manual-aman');

    // Kembalikan hitungan peringatan pengirim yang tadi kena hapus.
    const dicatat = tarikCatatan(remoteJid, hash);
    const kunciUnik = [...new Set(dicatat.map((x) => x.kunci).filter(Boolean))];
    let dikurangi = 0;
    for (const kunci of kunciUnik) {
      if (await kurangiPelanggaran(remoteJid, kunci)) dikurangi += 1;
    }

    const tambahan =
      dikurangi > 0 ? `\n_Peringatan ${dikurangi} pengirim sudah dikurangi 1._` : '';

    if (sebelumnya?.flagged) {
      return await balas(
        `✅ _Tanda jomok dibatalkan. Stiker/foto ini tidak akan dihapus lagi di grup mana pun, silakan kirim ulang._${tambahan}`,
      );
    }
    return await balas(
      `✅ _Stiker/foto ini disimpan sebagai aman, jadi tidak akan dihapus._${tambahan}`,
    );
  } catch (error) {
    console.error('Error pada bukanjomok:', error);
    await balas('❌ _Gagal membatalkan tanda jomok._');
  }
}

export default {
  handle,
  Commands: ['bukanjomok'],
  OnlyPremium: false,
  OnlyOwner: false,
};
