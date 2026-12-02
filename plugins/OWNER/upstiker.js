import fs from 'fs';
import path from 'path';
<<<<<<< HEAD
import { createRequire } from 'module';
import { randomBytes } from 'crypto';
import { downloadQuotedMedia, extractMedia, getContextInfo } from '../../lib/utils.js';
import { audioDariStiker, bersihkanAudio, MIME_AUDIO_STIKER } from '../../lib/stickerSuara.js';
import { cariStikerSuara } from '../../lib/stickerAudioCache.js';
=======
import { downloadQuotedMedia, extractMedia, getContextInfo } from '../../lib/utils.js';
>>>>>>> 3ec180577c3d8b50fa1218fb1f7fc9ac73d8b9e0

const POLA_LINK = /whatsapp\.com\/channel\/([A-Za-z0-9]+)/i;
const POLA_JID = /(\d+@newsletter)/i;

const CONTOH =
<<<<<<< HEAD
  '_Contoh:_\n_.upstiker https://whatsapp.com/channel/xxxxxxxxxxxx_\n_.upstiker 120363xxxxxxxxxxxx@newsletter_\n_.upstiker 120363xxxxxxxxxxxx@newsletter vn_ (paksa suara dikirim sebagai VN)';
=======
  '_Contoh:_\n_.upstiker https://whatsapp.com/channel/xxxxxxxxxxxx_\n_.upstiker 120363xxxxxxxxxxxx@newsletter_';
>>>>>>> 3ec180577c3d8b50fa1218fb1f7fc9ac73d8b9e0

function stikerAnimasi(buffer, mediaMessage) {
  if (mediaMessage?.isAnimated) return true;
  if (buffer.length > 21 && buffer.toString('ascii', 12, 16) === 'VP8X' && (buffer[20] & 0x02) !== 0) {
    return true;
  }
  return buffer.includes(Buffer.from('ANIM'));
}

<<<<<<< HEAD
// Suara stiker bersuara: dari isi stiker yang di-reply, atau dari ingatan bot (handle/stickeraudio_ingat.js).
function cariAudioStiker(remoteJid, media, ctx) {
  const dariQuote = audioDariStiker(media.mediaMessage);
  if (dariQuote) return { audio: dariQuote };

  const dariIngatan = bersihkanAudio(cariStikerSuara(remoteJid, ctx?.stanzaId));
  if (dariIngatan) return { audio: dariIngatan };

  return { audio: null, adaTapiRusak: Boolean(media.mediaMessage?.audioMessage) };
}

async function unduhAudio(remoteJid, ctx, audio) {
  const namaFile = await downloadQuotedMedia({
    key: { remoteJid, id: ctx?.stanzaId },
    message: {
      extendedTextMessage: {
        text: '',
        contextInfo: {
          stanzaId: ctx?.stanzaId,
          participant: ctx?.participant,
          quotedMessage: { audioMessage: audio },
        },
      },
    },
  });
  if (!namaFile) throw new Error('Suara stiker tidak bisa diunduh.');

  const filePath = path.join(process.cwd(), 'tmp', namaFile);
  try {
    return fs.readFileSync(filePath);
  } finally {
    fs.promises.unlink(filePath).catch(() => {});
  }
}

async function kirimStikerBiasa(newsletter, tujuan, buffer, animasi) {
  const isi = { type: 'sticker', media: buffer, mimetype: 'image/webp' };
  try {
    await newsletter.send(tujuan, animasi ? { ...isi, isAnimated: true } : isi);
  } catch (err) {
    // Kalau flag animasi ditolak, kirim ulang tanpa flag.
    if (!animasi) throw err;
    console.warn('[UPSTIKER] Kirim dengan isAnimated gagal, coba tanpa flag:', err.message);
    await newsletter.send(tujuan, isi);
  }
}

function kirimVn(newsletter, tujuan, bufferAudio, audio) {
  return newsletter.send(tujuan, {
    type: 'audio',
    media: bufferAudio,
    mimetype: audio.mimetype || MIME_AUDIO_STIKER,
    ptt: true,
  });
}

// ---------------------------------------------------------------------------
// Stiker bersuara langsung ke saluran.
// zapo-js tidak membuka fungsi "unggah media saluran" ke publik, jadi dua fungsi
// internalnya dimuat lewat lokasi file paketnya (uploadNewsletterMedia + getMediaConn).
// ---------------------------------------------------------------------------
let internalZapo = null;

async function muatInternalZapo() {
  if (internalZapo) return internalZapo;

  let entri;
  if (typeof import.meta.resolve === 'function') {
    entri = import.meta.resolve('zapo-js');
  } else {
    entri = `file://${createRequire(import.meta.url).resolve('zapo-js').replace(/\\/g, '/')}`;
  }
  const akar = entri.replace(/\/dist\/(?:esm\/)?[^/]*$/, '/dist/esm/');
  if (akar === entri) throw new Error(`Lokasi zapo-js tidak dikenali: ${entri}`);

  const [konten, pesan] = await Promise.all([
    import(`${akar}client/newsletter/content.js`),
    import(`${akar}client/messaging/messages.js`),
  ]);
  if (typeof konten.uploadNewsletterMedia !== 'function' || typeof pesan.getMediaConn !== 'function') {
    throw new Error('Versi zapo-js ini tidak punya fungsi unggah media saluran yang dibutuhkan.');
  }
  internalZapo = {
    uploadNewsletterMedia: konten.uploadNewsletterMedia,
    getMediaConn: pesan.getMediaConn,
  };
  return internalZapo;
}

async function kirimStikerSuaraLangsung(zapo, tujuan, { webp, animasi, bufferAudio, audio }) {
  const { uploadNewsletterMedia, getMediaConn } = await muatInternalZapo();

  let cacheKoneksi = null;
  const mediaConn = await getMediaConn({
    getMediaConnCache: () => cacheKoneksi,
    setMediaConnCache: (koneksi) => {
      cacheKoneksi = koneksi;
    },
    queryWithContext: (...args) => zapo.queryWithContext(...args),
    iqTimeoutMs: 30000,
  });

  const noop = () => {};
  const opsi = {
    mediaTransfer: zapo.mediaTransfer,
    logger: zapo.logger ?? { debug: noop, info: noop, warn: noop, error: noop },
  };
  const mimeAudio = audio.mimetype || MIME_AUDIO_STIKER;

  const unggahStiker = await uploadNewsletterMedia(opsi, {
    mediaKind: 'sticker',
    media: webp,
    mimetype: 'image/webp',
    mediaConn,
  });
  const unggahAudio = await uploadNewsletterMedia(opsi, {
    mediaKind: 'audio',
    media: bufferAudio,
    mimetype: mimeAudio,
    mediaConn,
  });

  const pesan = {
    audioStickerMessage: {
      message: {
        stickerMessage: {
          url: unggahStiker.url,
          directPath: unggahStiker.directPath,
          fileSha256: unggahStiker.fileSha256,
          fileLength: unggahStiker.fileLength,
          mimetype: 'image/webp',
          isAnimated: Boolean(animasi),
          audioMessage: {
            url: unggahAudio.url,
            directPath: unggahAudio.directPath,
            fileSha256: unggahAudio.fileSha256,
            fileLength: unggahAudio.fileLength,
            mimetype: mimeAudio,
            seconds: Number(audio.seconds) || undefined,
            ptt: true,
          },
        },
      },
    },
    messageContextInfo: { messageSecret: randomBytes(32) },
  };

  // Sama seperti pengiriman stiker biasa: sertakan handle unggahan stiker sebagai media_id.
  const sendOptions = unggahStiker.handle
    ? { additionalAttributes: { media_id: unggahStiker.handle } }
    : undefined;
  return zapo.newsletter.send(tujuan, pesan, sendOptions);
}

=======
>>>>>>> 3ec180577c3d8b50fa1218fb1f7fc9ac73d8b9e0
async function handle(sock, messageInfo) {
  const { remoteJid, message, fullText } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  try {
    const newsletter = sock.zapo?.newsletter;
    if (!newsletter) return balas('❌ _Fitur saluran tidak tersedia di koneksi bot ini._');

<<<<<<< HEAD
    const ctx = getContextInfo(message);
    const quoted = ctx?.quotedMessage;
=======
    const quoted = getContextInfo(message)?.quotedMessage;
>>>>>>> 3ec180577c3d8b50fa1218fb1f7fc9ac73d8b9e0
    const media = quoted ? extractMedia(quoted) : null;
    if (!media || media.mediaType !== 'sticker') {
      return balas(
        `⚠️ _Reply stiker yang mau diunggah, lalu ketik .upstiker <link saluran>._\n\n${CONTOH}`,
      );
    }

    const teks = String(fullText || '');
    const link = teks.match(POLA_LINK);
    const jidLangsung = teks.match(POLA_JID);
    if (!link && !jidLangsung) {
      return balas(`⚠️ _Link atau ID saluran tidak valid._\n\n${CONTOH}`);
    }
<<<<<<< HEAD
    const sisaTeks = teks.replace(POLA_LINK, ' ').replace(POLA_JID, ' ');
    const paksaVn = /\bvn\b/i.test(sisaTeks);
=======
>>>>>>> 3ec180577c3d8b50fa1218fb1f7fc9ac73d8b9e0

    await sock.sendMessage(remoteJid, { react: { text: '⏰', key: message.key } });

    let tujuan = jidLangsung?.[1];
    let namaSaluran = '';
    if (!tujuan) {
      let info;
      try {
        info = await newsletter.fetchByInvite(link[1], { viewRole: 'GUEST' });
      } catch (err) {
        console.warn('[UPSTIKER] Saluran tidak ditemukan:', err.message);
      }
      if (!info?.jid) {
        return balas('❌ _Saluran tidak ditemukan. Pastikan link saluran benar._');
      }
      tujuan = info.jid;
      namaSaluran = info.name || '';
    }

    const namaFile = await downloadQuotedMedia(message);
    if (!namaFile) return balas('❌ _Gagal mengunduh stiker yang di-reply._');

    const filePath = path.join(process.cwd(), 'tmp', namaFile);
<<<<<<< HEAD
    let webp;
    try {
      webp = fs.readFileSync(filePath);
    } finally {
      fs.promises.unlink(filePath).catch(() => {});
    }
    const animasi = stikerAnimasi(webp, media.mediaMessage);

    // Siapkan suara dulu supaya tahu mau dikirim sebagai stiker bersuara atau stiker biasa.
    const { audio, adaTapiRusak } = cariAudioStiker(remoteJid, media, ctx);
    let bufferAudio = null;
    let catatan = '';
    if (audio) {
      try {
        bufferAudio = await unduhAudio(remoteJid, ctx, audio);
      } catch (err) {
        console.warn('[UPSTIKER] Suara stiker gagal diunduh:', err?.message || err);
        catatan = `\n⚠️ _Suara stiker gagal diunduh: ${err?.message || 'tidak diketahui'}_`;
      }
    } else if (adaTapiRusak) {
      catatan = '\n⚠️ _Suara stiker tidak ditemukan, hanya gambarnya yang terkirim._';
    }

    let terkirimLangsung = false;
    if (bufferAudio && !paksaVn) {
      try {
        await kirimStikerSuaraLangsung(sock.zapo, tujuan, { webp, animasi, bufferAudio, audio });
        terkirimLangsung = true;
        catatan = ' Stiker bersuara terkirim utuh.';
      } catch (err) {
        console.warn('[UPSTIKER] Kirim stiker bersuara langsung gagal:', err?.stack || err);
        catatan = `\n⚠️ _Kirim stiker bersuara langsung gagal (${err?.message || 'tidak diketahui'}), dikirim sebagai stiker + VN._`;
      }
    }

    if (!terkirimLangsung) {
      await kirimStikerBiasa(newsletter, tujuan, webp, animasi);
      if (bufferAudio) {
        try {
          await kirimVn(newsletter, tujuan, bufferAudio, audio);
          if (!catatan) catatan = ' Suaranya menyusul sebagai VN.';
        } catch (err) {
          console.warn('[UPSTIKER] Suara stiker gagal dikirim:', err?.message || err);
          catatan += `\n⚠️ _Suara stiker gagal dikirim: ${err?.message || 'tidak diketahui'}_`;
        }
      }
    }

    const nama = namaSaluran ? ` ${namaSaluran}` : '';
    return balas(`✅ _Stiker berhasil diunggah ke saluran${nama}._${catatan}`);
=======
    try {
      const buffer = fs.readFileSync(filePath);
      const animasi = stikerAnimasi(buffer, media.mediaMessage);
      const isi = { type: 'sticker', media: buffer, mimetype: 'image/webp' };

      try {
        await newsletter.send(tujuan, animasi ? { ...isi, isAnimated: true } : isi);
      } catch (err) {
        // Kalau flag animasi ditolak, kirim ulang tanpa flag.
        if (!animasi) throw err;
        console.warn('[UPSTIKER] Kirim dengan isAnimated gagal, coba tanpa flag:', err.message);
        await newsletter.send(tujuan, isi);
      }
    } finally {
      fs.promises.unlink(filePath).catch(() => {});
    }

    return balas(`✅ _Stiker berhasil diunggah ke saluran ${namaSaluran}._`.replace(' ._', '._'));
>>>>>>> 3ec180577c3d8b50fa1218fb1f7fc9ac73d8b9e0
  } catch (error) {
    console.error('Error upstiker:', error?.message || error);
    return balas(`❌ _Gagal mengunggah stiker ke saluran._\n${error?.message || ''}`);
  }
}

export default {
  handle,
  Commands: ['upstiker', 'upchstiker'],
  OnlyPremium: false,
  OnlyOwner: true,
};
