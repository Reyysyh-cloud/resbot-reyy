import { getGroupMetadata } from '../../lib/cache.js';
import { isOwner } from '../../lib/users.js';
import { getContextInfo, extractMedia } from '../../lib/utils.js';
import { ambilHash, catatTerakhir, simpanHasil } from '../../lib/moderasiMedia.js';

const bagian = (jid) =>
  String(jid || '')
    .split('@')[0]
    .split(':')[0];

// Admin membalas stiker/foto yang lolos dari antimedia, lalu mengetik .jomok.
// Pesan itu dihapus, dan file yang sama di kiriman berikutnya ikut dihapus otomatis.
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

    const ctx = getContextInfo(message);
    if (!ctx?.quotedMessage) {
      return await balas('⚠️ _Balas stiker atau foto yang mau ditandai, lalu ketik .jomok._');
    }

    const media = extractMedia(ctx.quotedMessage);
    if (!media?.mediaMessage || !['sticker', 'image'].includes(media.mediaType)) {
      return await balas('⚠️ _Yang dibalas harus stiker atau foto._');
    }

    const hash = ambilHash(media.mediaMessage);
    if (!hash) {
      return await balas('⚠️ _Stiker/foto ini tidak punya sidik jari, tidak bisa ditandai._');
    }

    simpanHasil(hash, true, 'manual');
    catatTerakhir(remoteJid, { hash, jenis: media.mediaType, kunci: null });

    await sock.sendMessage(remoteJid, {
      delete: {
        remoteJid,
        id: ctx.stanzaId,
        participant: ctx.participant,
        fromMe: false,
      },
    });

    return await balas('✅ _Ditandai jomok. Kiriman yang sama akan otomatis dihapus._');
  } catch (error) {
    console.error('Error pada jomok:', error);
    await balas('❌ _Gagal menandai stiker/foto ini._');
  }
}

export default {
  handle,
  Commands: ['jomok'],
  OnlyPremium: false,
  OnlyOwner: false,
};
