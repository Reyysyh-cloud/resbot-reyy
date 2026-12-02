import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import ff from 'fluent-ffmpeg';
import { path as ffmpegPath } from '@ffmpeg-installer/ffmpeg';
import webpmux from 'node-webpmux';

import mess from '../../strings.js';
import { isOwner, isPremiumUser, findUser, updateUser } from '../../lib/users.js';
import { findGroup } from '../../lib/group.js';
import { imageToWebp, videoToWebp, writeExif } from '../../lib/exif.js';
import {
  downloadQuotedMedia,
  downloadMedia,
  getContextInfo,
  extractMedia,
} from '../../lib/utils.js';
import { getVoiceBuffer } from '../AI/vn.js';
import {
  mediaSa,
  visualDibalasAudio,
  cariVisualDibalasVN,
  simpanPilihan,
  ambilPilihan,
  hapusPilihan,
  MASA_PILIHAN,
} from '../../lib/stickerAudioCache.js';
import { fieldMedia, kirimStikerSuara, MIME_AUDIO_STIKER as MIME_AUDIO } from '../../lib/stickerSuara.js';

ff.setFfmpegPath(ffmpegPath);

const webp = webpmux.default || webpmux;

const DURASI_MAKS = 30;

const GAMBAR_ANIMASI = true;

// Video di atas batas ini otomatis dikecilkan dulu (tetap dengan suaranya)
const BATAS_VIDEO_BYTES = 1024 * 1024;

function kompresVideo(inputPath) {
  const out = fileSementara('mp4');
  return new Promise((resolve, reject) => {
    ff(inputPath)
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
      .on('error', (err) => {
        hapus(out);
        reject(err);
      })
      .on('end', () => resolve(out))
      .save(out);
  });
}

function fileSementara(ext) {
  return path.join(os.tmpdir(), `sa_${crypto.randomBytes(6).toString('hex')}.${ext}`);
}

function hapus(...files) {
  for (const f of files) {
    if (typeof f !== 'string') continue;
    try {
      fs.unlinkSync(f);
    } catch {
    }
  }
}

function ekstrakAudio(inputPath, label) {
  const out = fileSementara('ogg');
  let durasiInput = 0;
  const bisu = () => new Error(`${label} tidak punya suara.`);

  return new Promise((resolve, reject) => {
    ff(inputPath, { timeout: 50 })
      .noVideo()
      .audioCodec('libopus')
      .audioChannels(1)
      .audioFrequency(48000)
      .audioBitrate('64k')
      .duration(DURASI_MAKS)
      .format('ogg')
      .on('codecData', (data) => {
        const [h = 0, m = 0, s = 0] = String(data?.duration || '0')
          .split(':')
          .map(Number);
        durasiInput = h * 3600 + m * 60 + s;
      })
      .on('error', (err) => {
        hapus(out);
        const pesan = String(err?.message || err);
        reject(/does not contain any stream|matches no streams|no audio/i.test(pesan) ? bisu() : err);
      })
      .on('end', () => {
        if (!fs.existsSync(out) || fs.statSync(out).size === 0) {
          hapus(out);
          return reject(bisu());
        }
        const seconds = Math.max(
          1,
          Math.round(durasiInput ? Math.min(durasiInput, DURASI_MAKS) : DURASI_MAKS),
        );
        resolve({ file: out, seconds });
      })
      .save(out);
  });
}

const metaPaket = () => ({ packname: 'REYY SYH', author: '' });

async function stikerDariGambar(imagePath, detikAudio) {
  const hasil = await imageToWebp(fs.readFileSync(imagePath));
  const statis = Buffer.isBuffer(hasil) ? hasil : fs.readFileSync(hasil);

  let webpBuffer = statis;
  if (GAMBAR_ANIMASI) {
    const frame = await webp.Image.generateFrame({
      buffer: statis,
      delay: Math.round((detikAudio * 1000) / 2),
    });
    webpBuffer = await webp.Image.save(null, {
      width: 512,
      height: 512,
      frames: [frame, { ...frame }],
      loops: 0,
      bgColor: [0, 0, 0, 0],
    });
  }

  return { ...(await pasangPaket(webpBuffer)), isAnimated: GAMBAR_ANIMASI };
}

async function pasangPaket(webpBuffer) {
  const tmp = await writeExif({ mimetype: 'image/webp', data: webpBuffer }, metaPaket());
  return { webpBuffer: tmp ? fs.readFileSync(tmp) : webpBuffer, tmp };
}

async function stikerDariStiker(stickerPath, detikAudio) {
  const buffer = fs.readFileSync(stickerPath);
  const img = new webp.Image();
  try {
    await img.load(buffer);
  } catch {
    return stikerDariGambar(stickerPath, detikAudio);
  }
  if (img.hasAnim) return { ...(await pasangPaket(buffer)), isAnimated: true };
  return stikerDariGambar(stickerPath, detikAudio);
}

async function stikerDariVideo(videoPath) {
  const webpBuffer = await videoToWebp(fs.readFileSync(videoPath), DURASI_MAKS);
  if (!webpBuffer?.length) throw new Error('Gagal mengubah video menjadi stiker.');
  return { ...(await pasangPaket(webpBuffer)), isAnimated: true };
}

function visualBersarang(message, remoteJid) {
  const ctx = getContextInfo(message);
  if (!ctx?.quotedMessage) return null;
  const hasil = visualDibalasAudio(ctx.quotedMessage) ?? cariVisualDibalasVN(remoteJid, ctx.stanzaId);
  if (!hasil) return null;
  return { ...hasil, jenis: extractMedia(hasil.quoted)?.mediaType };
}

function unduhDariProto(message, remoteJid, media) {
  return downloadQuotedMedia({
    key: { remoteJid, id: message?.key?.id },
    message: {
      extendedTextMessage: {
        text: '',
        contextInfo: {
          stanzaId: media.stanzaId,
          participant: media.participant,
          quotedMessage: media.quoted,
        },
      },
    },
  });
}

async function kirimStikerAudio(sock, remoteJid, message, stiker, audio, langkah, tujuan = remoteJid) {
  const upAudio = await langkah('upload audio', 60_000, () =>
    sock.waUploadToServer(fs.readFileSync(audio.file), { type: 'audio', mimetype: MIME_AUDIO }),
  );

  await kirimStikerSuara(sock, tujuan, {
    webpBuffer: stiker.webpBuffer,
    isAnimated: stiker.isAnimated,
    audioMessage: {
      ...fieldMedia(upAudio, MIME_AUDIO),
      seconds: audio.seconds,
      ptt: false,
      ...(upAudio.streamingSidecar ? { streamingSidecar: upAudio.streamingSidecar } : {}),
    },
    quoted: tujuan.endsWith('@newsletter') ? undefined : message,
    channel: tujuan.endsWith('@newsletter'),
    langkah,
  });
}

function pathMedia(namaFile, jenis) {
  const p = namaFile ? path.join('tmp', namaFile) : null;
  if (!p || !fs.existsSync(p)) throw new Error(`File ${jenis} tidak ditemukan setelah diunduh.`);
  return p;
}

function teksBantuan(cmd) {
  const menit = MASA_PILIHAN / 60_000;
  return (
    `🔊 *Cara pakai ${cmd}* — stiker bersuara (maks ${DURASI_MAKS} detik)\n\n` +
    `*1. Gambar/stiker + teks*\n` +
    `Kirim gambar dengan caption *${cmd} halo semua*\n` +
    `atau balas gambar/stiker dengan *${cmd} halo semua*\n` +
    `_Teksnya dibacakan seperti .vn_\n\n` +
    `*2. Video bersuara*\n` +
    `Kirim video dengan caption *${cmd}*, atau balas video dengan *${cmd}*\n` +
    `_Video tanpa suara/GIF: tambahkan teks, mis. *${cmd} halo*_\n\n` +
    `*3. Gabungkan stiker/gambar/video + VN yang sudah ada*\n` +
    `Balas stiker/gambar/videonya dengan *${cmd}*, lalu balas VN/audionya dengan *${cmd}*\n` +
    `_Urutan bebas, maks ${menit} menit. Batal: *${cmd} batal*_\n\n` +
    `*4. VN/audio/file mp3 yang membalas stiker/gambar/video*\n` +
    `Cukup balas VN/audio itu dengan *${cmd}*\n\n` +
    `*5. Kirim gambar/video sambil membalas VN*\n` +
    `Geser/balas VN-nya, lampirkan gambar/video, beri caption *${cmd}*`
  );
}

function infoDibalas(message) {
  const ctx = getContextInfo(message);
  const quoted = ctx?.quotedMessage;
  if (!quoted) return { jenis: null, media: null };
  return {
    jenis: mediaSa(quoted)?.mediaType ?? null,
    media: { quoted, stanzaId: ctx.stanzaId, participant: ctx.participant },
  };
}

const JENIS_VISUAL = new Set(['image', 'sticker', 'video']);
const namaVisual = (jenis) =>
  jenis === 'sticker' ? 'stiker' : jenis === 'video' ? 'video' : 'gambar';

function susunRencana({ type, dibalas, teks, remoteJid, user, cmd, message }) {
  const tersimpan = ambilPilihan(remoteJid, user);

  if (type === 'image' || type === 'video') {
    const visual = { asal: 'langsung', jenis: type };
    if (dibalas.jenis === 'audio') return { rencana: { visual, suara: { asal: 'dibalas' } } };
    if (teks) return { rencana: { visual, suara: { asal: 'tts' } } };
    if (tersimpan?.jenis === 'audio') {
      return { rencana: { visual, suara: { asal: 'proto', media: tersimpan } } };
    }
    if (type === 'video') return { rencana: { visual, suara: { asal: 'visual' } } };
    return {
      balas:
        `⚠️ Gambarnya belum ada suara. Tulis teks setelah *${cmd}*, mis. *${cmd} halo semua*, ` +
        `atau kirim gambar ini sambil membalas VN.\n\n` +
        teksBantuan(cmd),
    };
  }

  if (JENIS_VISUAL.has(dibalas.jenis)) {
    const visual = { asal: 'dibalas', jenis: dibalas.jenis };
    if (teks) return { rencana: { visual, suara: { asal: 'tts' } } };
    if (tersimpan?.jenis === 'audio') {
      return { rencana: { visual, suara: { asal: 'proto', media: tersimpan } } };
    }
    if (dibalas.jenis === 'video') return { rencana: { visual, suara: { asal: 'visual' } } };
    simpanPilihan(remoteJid, user, 'visual', { ...dibalas.media, jenisMedia: dibalas.jenis });
    return {
      balas:
        `✅ ${namaVisual(dibalas.jenis)} dipilih.\n\n` +
        `Sekarang *balas VN/audio* yang mau dipakai dengan *${cmd}* ` +
        `(dalam ${MASA_PILIHAN / 60_000} menit).\n` +
        `_Atau balas ${namaVisual(dibalas.jenis)} ini dengan *${cmd} teks* untuk suara dari teks._`,
    };
  }

  if (dibalas.jenis === 'audio') {
    const suara = { asal: 'dibalas' };
    if (tersimpan?.jenis === 'visual') {
      return {
        rencana: {
          visual: { asal: 'proto', jenis: tersimpan.jenisMedia, media: tersimpan },
          suara,
        },
      };
    }
    const bersarang = visualBersarang(message, remoteJid);
    if (bersarang) {
      return {
        rencana: { visual: { asal: 'proto', jenis: bersarang.jenis, media: bersarang }, suara },
      };
    }
    simpanPilihan(remoteJid, user, 'audio', dibalas.media);
    return {
      balas:
        `✅ VN/audio dipilih.\n\n` +
        `Sekarang *balas stiker/gambar/video* yang mau dipakai dengan *${cmd}* ` +
        `(dalam ${MASA_PILIHAN / 60_000} menit).\n` +
        `_Kalau VN/audio ini membalas stiker tapi stikernya tidak terbaca ` +
        `(mis. dikirim saat bot belum aktif), balas stiker itu dengan *${cmd}*._`,
    };
  }

  const catatan = tersimpan
    ? `📌 Kamu sudah memilih ${tersimpan.jenis === 'audio' ? 'VN/audio' : namaVisual(tersimpan.jenisMedia)}. ` +
      `Tinggal balas ${tersimpan.jenis === 'audio' ? 'stiker/gambar' : 'VN/audio'}-nya dengan *${cmd}*.\n\n`
    : '';
  return { balas: catatan + teksBantuan(cmd) };
}

function buatJejak() {
  const mulai = Date.now();
  const selesai = [];
  let gagalDi = null;

  async function langkah(nama, ms, fn) {
    const t0 = Date.now();
    let timer;
    try {
      const hasil =
        ms == null
          ? await fn()
          : await Promise.race([
              fn(),
              new Promise((_, reject) => {
                timer = setTimeout(
                  () => reject(new Error(`Macet di langkah "${nama}" (lebih dari ${ms / 1000} detik).`)),
                  ms,
                );
              }),
            ]);
      selesai.push(`${nama} ${Date.now() - t0}ms`);
      return hasil;
    } catch (error) {
      gagalDi ??= nama;
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  const detik = () => ((Date.now() - mulai) / 1000).toFixed(1);

  return {
    langkah,
    berhasil(ringkas) {
      console.log(`[SA] ✔ ${ringkas} | ${detik()} dtk (${selesai.join(' · ')})`);
    },
    gagal(ringkas, error) {
      const di = gagalDi ? ` di langkah "${gagalDi}"` : '';
      console.log(`[SA] ✘ ${ringkas} | gagal${di} setelah ${detik()} dtk: ${error?.message || error}`);
    },
  };
}

async function suaraDariTeks(teks) {
  const buffer = await getVoiceBuffer(teks);
  if (!buffer?.length) throw new Error('Gagal mengubah teks menjadi suara. Coba lagi nanti.');
  const file = fileSementara('mp3');
  fs.writeFileSync(file, buffer);
  return file;
}

function pesanGagal(error) {
  const detail = String(error?.message || error);
  const batas = `Kirim video *maksimal ${DURASI_MAKS} detik*, *jangan HD*, dan ukuran *maks 1 MB*, lalu coba lagi.`;
  if (/413|too large|terlalu besar/i.test(detail)) {
    return `❌ Gagal membuat sticker audio.\n\nVideo terlalu besar, batas upload *1 MB*.\n\n${batas}`;
  }
  if (/SIGKILL|killed/i.test(detail)) {
    return `❌ Gagal membuat sticker audio.\n\nVideo terlalu berat diproses server (kehabisan memori).\n\n${batas}`;
  }
  return `❌ Gagal membuat sticker audio.\n\n${detail}\n\n${batas}`;
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, type, content, prefix, command, sender, senderLid } = messageInfo;
  const cmd = prefix + command;
  const teksAsli = String(content || '').trim();
  const user = senderLid || sender;
  const modeChannel = command === 'sachannel';
  const batal = teksAsli.toLowerCase() === 'batal';
  const cocokChannel = modeChannel ? teksAsli.match(/\\b(\\d{8,}@newsletter)\\b/i) : null;
  const tujuanChannel = cocokChannel?.[1] ?? null;
  const teks = modeChannel && tujuanChannel
    ? teksAsli.replace(cocokChannel[0], '').trim()
    : teksAsli;

  if (modeChannel && !batal && !tujuanChannel) {
    return sock.sendMessage(
      remoteJid,
      { text: 'Format: *.sachannel 120xxxxxxxxxxxx@newsletter*\\n\\nBalas video/gambar atau kirim video dengan caption tersebut. Bot harus menjadi admin Channel.' },
      { quoted: message },
    );
  }

  if (tujuanChannel && !isOwner(user)) {
    return sock.sendMessage(
      remoteJid,
      { text: '❌ Perintah kirim ke Channel hanya bisa digunakan owner bot.' },
      { quoted: message },
    );
  }

  // Folder sementara (tmp/sistem) kadang belum ada di panel; ffmpeg gagal kalau folder hilang
  try {
    fs.mkdirSync(os.tmpdir(), { recursive: true });
  } catch {
  }

  if (teks.toLowerCase() === 'batal') {
    const ada = ambilPilihan(remoteJid, user);
    hapusPilihan(remoteJid, user);
    return sock.sendMessage(
      remoteJid,
      { text: ada ? '✅ Pilihan .sa dibatalkan.' : 'Tidak ada pilihan .sa yang tersimpan.' },
      { quoted: message },
    );
  }

  if (typeof sock.waUploadToServer !== 'function') {
    return sock.sendMessage(
      remoteJid,
      { text: '❌ Fitur ini butuh koneksi zapo-js (upload media manual tidak tersedia).' },
      { quoted: message },
    );
  }

  const hasil = susunRencana({
    type,
    dibalas: infoDibalas(message),
    teks,
    remoteJid,
    user,
    cmd,
    message,
  });
  if (hasil.balas) {
    return sock.sendMessage(remoteJid, { text: hasil.balas }, { quoted: message });
  }
  const mode = hasil.rencana;

  const sampah = [];
  const jejak = buatJejak();
  const { langkah } = jejak;
  const namaSuara = { tts: 'teks/TTS', visual: 'suara video', dibalas: 'VN/audio', proto: 'VN/audio' };
  const ringkas =
    `${namaVisual(mode.visual.jenis)} (${mode.visual.asal}) + ` +
    `${namaSuara[mode.suara.asal] ?? mode.suara.asal} (${mode.suara.asal})`;

  try {
    await sock.sendMessage(remoteJid, { react: { text: '⏰', key: message.key } });

    let audio;
    let stiker;

    const unduh = (asal, media) =>
      asal === 'proto'
        ? unduhDariProto(message, remoteJid, media)
        : asal === 'dibalas'
          ? downloadQuotedMedia(message)
          : downloadMedia(message);

    const jenisVisual = namaVisual(mode.visual.jenis);
    let visualPath = await langkah(`unduh ${jenisVisual}`, 60_000, async () =>
      pathMedia(await unduh(mode.visual.asal, mode.visual.media), jenisVisual),
    );
    sampah.push(visualPath);

    if (mode.visual.jenis === 'video' && fs.statSync(visualPath).size > BATAS_VIDEO_BYTES) {
      const kecil = await langkah('kompres video', 90_000, () => kompresVideo(visualPath));
      sampah.push(kecil);
      visualPath = kecil;
    }

    let audioPath;
    if (mode.suara.asal === 'visual') {
      audioPath = visualPath;
    } else if (mode.suara.asal === 'tts') {
      audioPath = await langkah('suara TTS (.vn)', 40_000, () => suaraDariTeks(teks));
      sampah.push(audioPath);
    } else {
      audioPath = await langkah('unduh VN/audio', 60_000, async () =>
        pathMedia(await unduh(mode.suara.asal, mode.suara.media), 'audio'),
      );
      sampah.push(audioPath);
    }

    audio = await langkah('ubah audio ke opus', 60_000, () =>
      ekstrakAudio(
        audioPath,
        mode.suara.asal === 'tts' ? 'Suara TTS' : mode.suara.asal === 'visual' ? 'Video ini' : 'Audio itu',
      ),
    ).catch((error) => {
      if (mode.suara.asal === 'visual' && /tidak punya suara/.test(error?.message || '')) {
        throw new Error(
          `Video ini tidak punya suara.\nTambahkan teks, mis. *${cmd} halo semua*, ` +
            `atau kirim videonya sambil membalas VN.`,
        );
      }
      throw error;
    });
    sampah.push(audio.file);

    stiker = await langkah(
      `buat stiker dari ${jenisVisual}`,
      mode.visual.jenis === 'video' ? 90_000 : 60_000,
      () =>
        mode.visual.jenis === 'video'
          ? stikerDariVideo(visualPath)
          : mode.visual.jenis === 'sticker'
            ? stikerDariStiker(visualPath, audio.seconds)
            : stikerDariGambar(visualPath, audio.seconds),
    );
    sampah.push(stiker.tmp);

    await kirimStikerAudio(sock, remoteJid, message, stiker, audio, langkah, tujuanChannel || remoteJid);
    jejak.berhasil(ringkas);
    if (tujuanChannel) {
      await sock.sendMessage(
        remoteJid,
        { text: `✅ Stiker suara berhasil dikirim ke Channel.\\n\\nID: ${tujuanChannel}` },
        { quoted: message },
      );
    }
    hapusPilihan(remoteJid, user);
  } catch (error) {
    jejak.gagal(ringkas, error);
    await sock.sendMessage(
      remoteJid,
      { text: pesanGagal(error) },
      { quoted: message },
    );
    try {
      await sock.sendMessage(remoteJid, { react: { text: '❌', key: message.key } });
    } catch {
    }
  } finally {
    hapus(...sampah);
  }
}

export default {
  handle,
  Commands: ['sa', 'stickeraudio', 'stikeraudio', 'sachannel'],
  MenuCommands: ['sa', 'sachannel'],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 0,
};
