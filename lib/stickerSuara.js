import fs from 'fs';
import path from 'path';
import webpmux from 'node-webpmux';

import { downloadQuotedMedia } from './utils.js';
import { ingatStikerSuara } from './stickerAudioCache.js';

const webp = webpmux.default || webpmux;

export const MIME_AUDIO_STIKER = 'audio/ogg; codecs=opus';

export function fieldMedia(up, mimetype) {
  return {
    url: up.url,
    directPath: up.directPath,
    mediaKey: up.mediaKey,
    fileSha256: up.fileSha256,
    fileEncSha256: up.fileEncSha256,
    fileLength: up.fileLength,
    mediaKeyTimestamp: up.mediaKeyTimestamp,
    mimetype,
  };
}

export function audioDariStiker(stickerMessage) {
  return bersihkanAudio(stickerMessage?.audioMessage);
}

export function bersihkanAudio(audio) {
  if (!audio) return null;
  if (!audio.mediaKey || !(audio.directPath || audio.url)) return null;
  const { contextInfo: _buang, ...bersih } = audio;
  return bersih;
}

export async function unggahUlangAudio(sock, remoteJid, audioLama, asal = {}) {
  const namaFile = await downloadQuotedMedia({
    key: { remoteJid, id: asal.stanzaId },
    message: {
      extendedTextMessage: {
        text: '',
        contextInfo: {
          stanzaId: asal.stanzaId,
          participant: asal.participant,
          quotedMessage: { audioMessage: audioLama },
        },
      },
    },
  });
  const filePath = namaFile ? path.join('tmp', namaFile) : null;
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error('Suara stiker tidak bisa diunduh.');
  }

  try {
    const buffer = fs.readFileSync(filePath);
    const mimetype = audioLama.mimetype || MIME_AUDIO_STIKER;
    const up = await sock.waUploadToServer(buffer, { type: 'audio', mimetype });
    return {
      ...fieldMedia(up, mimetype),
      seconds: audioLama.seconds ?? undefined,
      ptt: false,
      ...(up.streamingSidecar ? { streamingSidecar: up.streamingSidecar } : {}),
    };
  } finally {
    fs.rmSync(filePath, { force: true });
  }
}

async function ukuranWebp(webpBuffer) {
  try {
    const img = new webp.Image();
    await img.load(webpBuffer);
    if (img.width > 0 && img.height > 0) return { width: img.width, height: img.height };
  } catch {
  }
  return { width: 512, height: 512 };
}

export async function kirimStikerSuara(
  sock,
  remoteJid,
  { webpBuffer, isAnimated, audioMessage, quoted, channel = false, langkah = (_n, _ms, fn) => fn() },
) {
  const upSticker = await langkah('upload stiker', 60_000, () =>
    sock.waUploadToServer(webpBuffer, { type: 'sticker', mimetype: 'image/webp' }),
  );

  const stickerMessage = {
    ...fieldMedia(upSticker, 'image/webp'),
    ...(await ukuranWebp(webpBuffer)),
    isAnimated: !!isAnimated,
    audioMessage,
  };

  if (channel) {
    if (typeof sock.zapo?.newsletter?.send !== 'function') {
      throw new Error('Koneksi zapo-js belum mendukung pengiriman ke WhatsApp Channel.');
    }

    const audioStickerMessage = {
      audioStickerMessage: {
        message: { stickerMessage },
      },
    };

    return langkah('kirim stiker suara ke Channel', null, () =>
      sock.zapo.newsletter.send(remoteJid, audioStickerMessage),
    );
  }

  const hasil = await langkah('kirim stiker suara', null, () =>
    sock.sendMessage(remoteJid, { stickerMessage }, quoted ? { quoted } : {}),
  );

  ingatStikerSuara(remoteJid, hasil?.key?.id, audioMessage);
  return hasil;
}
