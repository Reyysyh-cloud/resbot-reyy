import fs from 'fs';
import path from 'path';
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

// Ingatan suara stiker disimpan ke disk supaya tidak hilang saat bot restart/update.
// WhatsApp membuang audio di dalam stiker yang di-reply, jadi satu-satunya sumber
// audio adalah pesan aslinya saat pertama kali masuk/terkirim.
const MASA_STIKER_SUARA = 7 * 24 * 60 * 60 * 1000;
const MAKS_STIKER_SUARA = 1000;
const FILE_STIKER_SUARA = path.join(process.cwd(), 'database', 'sticker_audio_cache.json');

const stikerSuara = createBoundedMap({ max: MAKS_STIKER_SUARA, ttl: MASA_STIKER_SUARA });
const cadanganDisk = new Map(); // kunci -> { t, audio }

function keJson(audio) {
  return JSON.stringify(audio, (_k, v) => {
    if (v instanceof Uint8Array) return { __b64: Buffer.from(v).toString('base64') };
    if (v && typeof v === 'object' && v.type === 'Buffer' && Array.isArray(v.data)) {
      return { __b64: Buffer.from(v.data).toString('base64') };
    }
    if (v && typeof v === 'object' && typeof v.toNumber === 'function') return v.toNumber();
    return v;
  });
}

function dariJson(teks) {
  return JSON.parse(teks, (_k, v) =>
    v && typeof v === 'object' && typeof v.__b64 === 'string' ? Buffer.from(v.__b64, 'base64') : v,
  );
}

function muatDariDisk() {
  try {
    if (!fs.existsSync(FILE_STIKER_SUARA)) return;
    const data = dariJson(fs.readFileSync(FILE_STIKER_SUARA, 'utf8'));
    const sekarang = Date.now();
    for (const [k, v] of Object.entries(data || {})) {
      if (!v?.audio || sekarang - v.t > MASA_STIKER_SUARA) continue;
      cadanganDisk.set(k, v);
      stikerSuara.set(k, v.audio);
    }
    console.log(`[SA] ${cadanganDisk.size} suara stiker dimuat dari disk.`);
  } catch (err) {
    console.warn('[SA] Gagal memuat cache suara stiker:', err?.message || err);
  }
}

let timerSimpan = null;
function jadwalkanSimpan() {
  if (timerSimpan) return;
  timerSimpan = setTimeout(() => {
    timerSimpan = null;
    try {
      while (cadanganDisk.size > MAKS_STIKER_SUARA) {
        cadanganDisk.delete(cadanganDisk.keys().next().value);
      }
      fs.mkdirSync(path.dirname(FILE_STIKER_SUARA), { recursive: true });
      const obj = Object.fromEntries(cadanganDisk);
      fs.writeFileSync(FILE_STIKER_SUARA, keJson(obj));
    } catch (err) {
      console.warn('[SA] Gagal menyimpan cache suara stiker:', err?.message || err);
    }
  }, 2000);
  timerSimpan.unref?.();
}

muatDariDisk();

function simpanIngatan(k, audioMessage) {
  stikerSuara.set(k, audioMessage);
  cadanganDisk.delete(k);
  cadanganDisk.set(k, { t: Date.now(), audio: audioMessage });
  jadwalkanSimpan();
}

// Kunci kedua: sidik jari isi stiker (fileSha256). ID pesan berubah saat stiker diteruskan
// (forward) atau dikirim ulang, tapi isi stiker tetap sama, jadi suaranya tetap bisa ditemukan.
function kunciSha(sha) {
  if (!sha) return null;
  try {
    const b64 = typeof sha === 'string' ? sha : Buffer.from(sha).toString('base64');
    return b64 ? `sha|${b64}` : null;
  } catch {
    return null;
  }
}

function ingatStikerSuaraSha(sha, audioMessage) {
  const k = kunciSha(sha);
  if (!k || !audioMessage) return;
  simpanIngatan(k, audioMessage);
}

function cariStikerSuaraSha(sha) {
  const k = kunciSha(sha);
  return k ? (stikerSuara.get(k) ?? null) : null;
}

function ingatStikerSuara(remoteJid, id, audioMessage) {
  if (!remoteJid || !id || !audioMessage) return;
  simpanIngatan(kunci(remoteJid, id), audioMessage);
}

function cariStikerSuara(remoteJid, id) {
  if (!remoteJid || !id) return null;
  return stikerSuara.get(kunci(remoteJid, id)) ?? null;
}

function ingatStikerSuaraMasuk(remoteJid, message) {
  const media = extractMedia(message);
  if (media?.mediaType !== 'sticker') return;
  const audio = media.mediaMessage?.audioMessage;
  if (audio?.mediaKey) {
    ingatStikerSuara(remoteJid, message?.key?.id, audio);
    ingatStikerSuaraSha(media.mediaMessage?.fileSha256, audio);
    console.log(`[SA] Suara stiker diingat (${remoteJid}, id ${message?.key?.id}).`);
  } else {
    console.log(
      `[SA] Stiker masuk TANPA audioMessage (${message?.key?.id}). Field stiker: ${Object.keys(media.mediaMessage || {}).join(',')}`,
    );
  }
}

export {
  mediaSa,
  ingatStikerSuara,
  ingatStikerSuaraSha,
  cariStikerSuara,
  cariStikerSuaraSha,
  ingatStikerSuaraMasuk,
  visualDibalasAudio,
  ingatVisualDibalasVN,
  cariVisualDibalasVN,
  simpanPilihan,
  ambilPilihan,
  hapusPilihan,
  MASA_PILIHAN,
};
