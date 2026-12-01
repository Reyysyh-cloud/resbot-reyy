import fs from 'fs';
import path from 'path';
import { downloadMedia, extractMedia, logTracking } from '../lib/utils.js';
import { isOwner } from '../lib/users.js';
import { findGroup } from '../lib/group.js';
import {
  ambilHash,
  cariHasil,
  moderasiAktif,
  periksaGambar,
  simpanHasil,
} from '../lib/moderasiMedia.js';

// Stiker dan foto dicek. Video dan VN/audio belum didukung layanan ini.
const JENIS_TEKS = { sticker: 'stiker', image: 'foto' };

// Unduh stiker, periksa lewat check_nsfw, lalu hapus file sementaranya.
async function periksaMedia(message) {
  let namaFile = null;
  try {
    namaFile = await downloadMedia(message);
    if (!namaFile) return null;
    return await periksaGambar(path.join(process.cwd(), 'tmp', namaFile));
  } catch (error) {
    console.warn('[ANTIMEDIA] gagal membaca stiker:', error?.message || error);
    return null;
  } finally {
    if (namaFile) {
      fs.promises.unlink(path.join(process.cwd(), 'tmp', namaFile)).catch(() => {});
    }
  }
}

const ALASAN_TEKS = {
  jomok: 'konten jomok',
};

async function process(sock, messageInfo) {
  const { remoteJid, isGroup, sender, senderLid, id, message } = messageInfo;
  if (!isGroup || !moderasiAktif()) return true;

  try {
    if (isOwner(senderLid)) return true;

    const media = extractMedia(message);
    if (!media || !JENIS_TEKS[media.mediaType]) return true;

    const data = await findGroup(remoteJid);
    if (!data?.fitur?.antimedia) return true;

    const hash = ambilHash(media.mediaMessage);
    let hasil = cariHasil(hash);

    if (!hasil) {
      hasil = await periksaMedia(message);
      if (!hasil) return true;
      simpanHasil(hash, hasil.flagged, hasil.kategori);
    }

    if (!hasil.flagged) return true;

    logTracking(`Antimedia - hapus ${media.mediaType} (${hasil.kategori}) dari ${sender} di ${remoteJid}`);

    await sock
      .sendMessage(remoteJid, {
        delete: { remoteJid, id, participant: senderLid, fromMe: false },
      })
      .catch((error) => {
        console.warn(`[ANTIMEDIA] Gagal menghapus pesan di ${remoteJid}: ${error?.message || error}`);
      });

    const nama = `@${String(sender || '').split('@')[0]}`;
    const alasan = ALASAN_TEKS[hasil.kategori] || 'konten dewasa';
    await sock.sendMessage(remoteJid, {
      text: `⚠️ ${nama}, ${JENIS_TEKS[media.mediaType]} ini mengandung ${alasan} sehingga dilarang di grup ini dan sudah dihapus.`,
      mentions: sender ? [sender] : [],
    });

    return false;
  } catch (error) {
    console.error('Error dalam proses Antimedia:', error?.message || error);
    return true;
  }
}

export default {
  name: 'Antimedia',
  priority: 2,
  process,
};
