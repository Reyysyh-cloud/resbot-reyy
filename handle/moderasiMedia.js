import fs from 'fs';
import path from 'path';
import { downloadMedia, extractMedia, logTracking } from '../lib/utils.js';
import { isOwner } from '../lib/users.js';
import { findGroup, updateGroup } from '../lib/group.js';
import {
  ambilHash,
  cariHasil,
  catatTerakhir,
  moderasiAktif,
  periksaGambar,
  simpanHasil,
} from '../lib/moderasiMedia.js';

// Stiker dan foto dicek. Video dan VN/audio belum didukung layanan ini.
const JENIS_TEKS = { sticker: 'stiker', image: 'foto' };

// Jumlah pelanggaran sebelum pengirim dikeluarkan dari grup
const BATAS_PELANGGARAN = 3;

// Unduh stiker/foto, periksa lewat check_nsfw, lalu hapus file sementaranya.
async function periksaMedia(message) {
  let namaFile = null;
  try {
    // Folder tmp kadang hilang di panel, dan itu membuat unduhan gagal dengan ENOENT.
    await fs.promises.mkdir(path.resolve('tmp'), { recursive: true });
    namaFile = await downloadMedia(message);
    if (!namaFile) {
      console.log('[ANTIMEDIA] gagal unduh media (nama file kosong)');
      return null;
    }
    return await periksaGambar(path.resolve('tmp', namaFile));
  } catch (error) {
    console.warn('[ANTIMEDIA] gagal membaca media:', error?.message || error);
    return null;
  } finally {
    if (namaFile) {
      fs.promises.unlink(path.resolve('tmp', namaFile)).catch(() => {});
    }
  }
}

const ALASAN_TEKS = {
  jomok: 'konten jomok atau pornografi',
};

// Tambah hitungan pelanggaran pengirim di grup ini. Hitungan disimpan di data grup.
async function catatPelanggaran(remoteJid, kunci) {
  const data = await findGroup(remoteJid);
  const daftar =
    data?.fitur?.pelanggaranMedia && typeof data.fitur.pelanggaranMedia === 'object'
      ? { ...data.fitur.pelanggaranMedia }
      : {};
  daftar[kunci] = (daftar[kunci] || 0) + 1;
  const jumlah = daftar[kunci];

  if (jumlah >= BATAS_PELANGGARAN) {
    delete daftar[kunci];
  }
  await updateGroup(remoteJid, { fitur: { pelanggaranMedia: daftar } });

  return jumlah;
}

async function prosesAntimedia(sock, messageInfo) {
  const { remoteJid, isGroup, sender, senderLid, id, message } = messageInfo;
  if (!isGroup) return true;

  try {
    const media = extractMedia(message);
    if (media) {
      console.log(`[ANTIMEDIA] media masuk: tipe=${media.mediaType} pengirim=${senderLid || sender}`);
    }

    if (!moderasiAktif()) {
      if (media) console.log('[ANTIMEDIA] lewati: API key kosong');
      return true;
    }

    if (isOwner(senderLid)) {
      if (media) console.log('[ANTIMEDIA] lewati: pengirim owner');
      return true;
    }

    if (!media || !JENIS_TEKS[media.mediaType]) return true;

    const data = await findGroup(remoteJid);
    if (!data?.fitur?.antimedia) {
      console.log('[ANTIMEDIA] lewati: fitur antimedia nonaktif di grup ini');
      return true;
    }

    const hash = ambilHash(media.mediaMessage);
    let hasil = cariHasil(hash);

    if (hasil) {
      console.log(`[ANTIMEDIA] hasil dari cache: flagged=${hasil.flagged}`);
    } else {
      hasil = await periksaMedia(message);
      if (!hasil) {
        console.log('[ANTIMEDIA] pengecekan gagal, pesan dibiarkan');
        return true;
      }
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
    const kunci = senderLid || sender;
    catatTerakhir(remoteJid, { hash, jenis: media.mediaType, kunci });
    const jumlah = await catatPelanggaran(remoteJid, kunci);

    if (jumlah < BATAS_PELANGGARAN) {
      await sock.sendMessage(remoteJid, {
        text: `⚠️ ${nama}, ${JENIS_TEKS[media.mediaType]} ini mengandung ${alasan} sehingga sudah dihapus.\n\nPeringatan ${jumlah}/${BATAS_PELANGGARAN}. Jika sudah ${BATAS_PELANGGARAN} kali, kamu akan dikeluarkan dari grup.`,
        mentions: sender ? [sender] : [],
      });
      return false;
    }

    // Peringatan ke-3: keluarkan pengirim. Bot harus jadi admin grup supaya ini berhasil.
    try {
      await sock.groupParticipantsUpdate(remoteJid, [kunci], 'remove');
      await sock.sendMessage(remoteJid, {
        text: `❌ ${nama} sudah ${BATAS_PELANGGARAN} kali mengirim ${alasan} dan dikeluarkan dari grup.`,
        mentions: sender ? [sender] : [],
      });
    } catch (error) {
      console.warn(`[ANTIMEDIA] gagal mengeluarkan ${kunci}:`, error?.message || error);
      await sock.sendMessage(remoteJid, {
        text: `⚠️ ${nama} sudah ${BATAS_PELANGGARAN} kali melanggar, tapi bot tidak bisa mengeluarkannya. Pastikan bot menjadi admin grup.`,
        mentions: sender ? [sender] : [],
      });
    }

    return false;
  } catch (error) {
    console.error('Error dalam proses Antimedia:', error?.message || error);
    return true;
  }
}

export default {
  name: 'Antimedia',
  priority: 2,
  process: prosesAntimedia,
};
