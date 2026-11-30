import { createBoundedMap } from './boundedStore.js';
import { extractMedia, getContextInfo } from './utils.js';

const JENIS_VISUAL = new Set(['sticker', 'image', 'video']);

const ingatan = createBoundedMap({ max: 1000, ttl: 6 * 60 * 60 * 1000 });

const EKSTENSI_AUDIO = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|amr|wma|3gp)$/i;

function mediaSa(content) {
  const media = extractMedia(content);
  if (media?.mediaType !== 'document') return media;
  const m = media.mediaMessage || {};
  const audio = /^audio\//i.test(m.mimetype || '') || EKSTENSI_AUDIO.test(m.fileName || '');
  return audio ? { ...media, mediaType: 'audio' } : media;
}

const kunci = (remoteJid, id) => `${remoteJid}|${id}`;

function visualDibalasAudio(audioContent) {
  const media = mediaSa(audioContent);
  if (media?.mediaType !== 'audio') return null;

  const ctx = media.mediaMessage?.contextInfo ?? getContextInfo(audioContent);
  const quoted = ctx?.quotedMessage;
  if (!quoted) return null;

  const visual = extractMedia(quoted);
  if (!visual || !JENIS_VISUAL.has(visual.mediaType)) return null;
  const m = visual.mediaMessage;
  if (!m?.mediaKey || !(m.directPath || m.url)) return null;

  return { quoted, stanzaId: ctx.stanzaId, participant: ctx.participant };
}

function ingatVisualDibalasVN(remoteJid, message) {
  const id = message?.key?.id;
  if (!remoteJid || !id) return;
  const hasil = visualDibalasAudio(message);
  if (hasil) ingatan.set(kunci(remoteJid, id), hasil);
}

function cariVisualDibalasVN(remoteJid, idVN) {
  if (!remoteJid || !idVN) return null;
  return ingatan.get(kunci(remoteJid, idVN)) ?? null;
}

const MASA_PILIHAN = 60 * 1000;
const pilihan = createBoundedMap({ max: 500, ttl: MASA_PILIHAN });

function simpanPilihan(remoteJid, user, jenis, media) {
  pilihan.set(kunci(remoteJid, user), { jenis, ...media });
}

function ambilPilihan(remoteJid, user) {
  return pilihan.get(kunci(remoteJid, user)) ?? null;
}

function hapusPilihan(remoteJid, user) {
  pilihan.delete(kunci(remoteJid, user));
}

const stikerSuara = createBoundedMap({ max: 1000, ttl: 6 * 60 * 60 * 1000 });

function ingatStikerSuara(remoteJid, id, audioMessage) {
  if (!remoteJid || !id || !audioMessage) return;
  stikerSuara.set(kunci(remoteJid, id), audioMessage);
}

function cariStikerSuara(remoteJid, id) {
  if (!remoteJid || !id) return null;
  return stikerSuara.get(kunci(remoteJid, id)) ?? null;
}

function ingatStikerSuaraMasuk(remoteJid, message) {
  const media = extractMedia(message);
  if (media?.mediaType !== 'sticker') return;
  const audio = media.mediaMessage?.audioMessage;
  if (audio?.mediaKey) ingatStikerSuara(remoteJid, message?.key?.id, audio);
}

export {
  mediaSa,
  ingatStikerSuara,
  cariStikerSuara,
  ingatStikerSuaraMasuk,
  visualDibalasAudio,
  ingatVisualDibalasVN,
  cariVisualDibalasVN,
  simpanPilihan,
  ambilPilihan,
  hapusPilihan,
  MASA_PILIHAN,
};
