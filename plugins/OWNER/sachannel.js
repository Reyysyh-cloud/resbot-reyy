import fs from 'fs';
import path from 'path';
import ff from 'fluent-ffmpeg';
import { path as ffmpegPath } from '@ffmpeg-installer/ffmpeg';
import { downloadQuotedMedia, downloadMedia, extractMedia, getContextInfo } from '../../lib/utils.js';

ff.setFfmpegPath(ffmpegPath);

const POLA_URL = /https?:\/\/(?:www\.)?whatsapp\.com\/channel\/[A-Za-z0-9]+\/?/i;
const POLA_KODE = /whatsapp\.com\/channel\/([A-Za-z0-9]+)/i;
const DURASI_MAKS = 30;

// Video dikecilkan ke 360p dan dipotong maks 30 detik, suara tetap ikut
function kompresKeMp4(input, output) {
  return new Promise((resolve, reject) => {
    ff(input)
      .outputOptions([
        '-t',
        String(DURASI_MAKS),
        '-vf',
        "scale='min(360,iw)':-2",
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '32',
        '-maxrate',
        '200k',
        '-bufsize',
        '400k',
        '-c:a',
        'aac',
        '-b:a',
        '32k',
        '-ac',
        '1',
        '-movflags',
        '+faststart',
      ])
      .on('error', reject)
      .on('end', () => resolve(output))
      .save(output);
  });
}

// .sachannel <link saluran> [caption]
// Balas video (atau kirim video dengan caption perintah ini). Owner saja.
async function handle(sock, messageInfo) {
  const { remoteJid, message, fullText } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  try {
    const newsletter = sock.zapo?.newsletter;
    if (!newsletter) return balas('❌ _Fitur saluran tidak tersedia di koneksi bot ini._');

    const teksPerintah = String(fullText || '');
    const url = teksPerintah.match(POLA_URL);
    const kode = teksPerintah.match(POLA_KODE);
    if (!url || !kode) {
      return balas(
        '⚠️ _Format: *.sachannel <link saluran> [caption]*_\n\n_Balas video, atau kirim video dengan caption perintah ini._',
      );
    }

    const ctx = getContextInfo(message);
    const dibalas = ctx?.quotedMessage ? extractMedia(ctx.quotedMessage) : null;
    const langsung = extractMedia(message);
    const dariBalasan = dibalas?.mediaType === 'video';
    const media = dariBalasan ? dibalas : langsung?.mediaType === 'video' ? langsung : null;
    if (!media) {
      return balas('⚠️ _Balas video atau kirim video dengan caption perintah ini._');
    }

    const caption = teksPerintah.replace(/^\S+\s*/, '').replace(url[0], '').trim();

    await sock.sendMessage(remoteJid, { react: { text: '⏰', key: message.key } });

    let info;
    try {
      info = await newsletter.fetchByInvite(kode[1], { viewRole: 'GUEST' });
    } catch (err) {
      console.warn('[SACHANNEL] Saluran tidak ditemukan:', err?.message || err);
    }
    if (!info?.jid) {
      return balas('❌ _Saluran tidak ditemukan. Pastikan link saluran benar._');
    }

    await fs.promises.mkdir(path.resolve('tmp'), { recursive: true });
    const namaFile = dariBalasan ? await downloadQuotedMedia(message) : await downloadMedia(message);
    if (!namaFile) return balas('❌ _Gagal mengunduh video._');

    const asal = path.resolve('tmp', namaFile);
    const keluar = path.resolve('tmp', `ch_${Date.now()}.mp4`);
    try {
      await kompresKeMp4(asal, keluar);
      const buffer = fs.readFileSync(keluar);
      await newsletter.send(info.jid, {
        type: 'video',
        media: buffer,
        mimetype: 'video/mp4',
        ...(caption ? { caption } : {}),
      });
    } finally {
      fs.promises.unlink(asal).catch(() => {});
      fs.promises.unlink(keluar).catch(() => {});
    }

    return balas(`✅ _Video berhasil diunggah ke saluran ${info.name || ''}._`.replace(' ._', '._'));
  } catch (error) {
    console.error('Error sachannel:', error?.message || error);
    return balas(`❌ _Gagal mengunggah video ke saluran._\n${error?.message || ''}`);
  }
}

export default {
  handle,
  Commands: ['sachannel'],
  OnlyPremium: false,
  OnlyOwner: true,
};
