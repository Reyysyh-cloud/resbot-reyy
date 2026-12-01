import fs from 'fs';
import path from 'path';
import { downloadMedia, extractMedia, logTracking } from '../lib/utils.js';
import { isOwner } from '../lib/users.js';
import { findGroup } from '../lib/group.js';
import {
  ambilHash,
  cariHasil,
  moderasiAktif,
  periksaBuffer,
  simpanHasil,
} from '../lib/moderasiMedia.js';

const JENIS_TEKS = { sticker: 'stiker', audio: 'VN' };
const ALASAN_TEKS = {
  jomok: 'konten jomok',
  desah: 'suara desah',
};

// Unduh media pesan, periksa lewat layanan klasifikasi, lalu hapus file sementaranya.
async function periksaMedia(message, media) {
  let namaFile = null;
  try {
    namaFile = await downloadMedia(message);
    if (!namaFile) return null;

    const buffer = await fs.promises.readFile(path.join(process.cwd(), 'tmp', namaFile));
    return await periksaBuffer(buffer, media.mediaType, media.mediaMessage?.mimetype || '');
  } catch (error) {
    console.warn('[MODERASI] gagal membaca media:', error?.message || error);
    return null;
  } finally {
    if (namaFile) {
      fs.promises.unlink(path.join(process.cwd(), 'tmp', namaFile)).catch(() => {});
    }
  }
}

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
      hasil = await periksaMedia(message, media);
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
    const jenis = JENIS_TEKS[media.mediaType];
    const alasan = ALASAN_TEKS[hasil.kategori] || 'konten dewasa';
    await sock.sendMessage(remoteJid, {
      text: `⚠️ ${nama}, ${jenis} ini mengandung ${alasan} sehingga dilarang di grup ini dan sudah dihapus.`,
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
