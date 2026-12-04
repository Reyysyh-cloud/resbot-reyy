/**
 * Gerbang chat pribadi khusus VIP (owner + premium).
 *
 * Bot tetap bisa dipakai di chat pribadi DAN grup (config DESTINATION = both),
 * tetapi di chat pribadi hanya owner dan user yang ditambahkan lewat .addprem
 * yang dilayani. User lain:
 *   - percobaan ke-1 s.d. MAKS_PERINGATAN : dibalas peringatan (link grup +
 *     kontak owner), perintahnya TIDAK dijalankan.
 *   - percobaan setelah itu (lebih dari MAKS_PERINGATAN) : nomornya diblokir
 *     otomatis.
 *
 * Yang dihitung sebagai "percobaan" hanya pesan yang terbaca sebagai perintah
 * bot. Obrolan biasa dari user non-VIP tidak diproses dan tidak dihitung.
 *
 * Hitungan disimpan di database/additional/chat_pribadi.json, jadi tidak
 * reset saat bot restart.
 *
 * Pengaturan (opsional, di config.js; kalau tidak ada dipakai nilai bawaan):
 *   private_vip_only       : false = matikan fitur ini           (bawaan: true)
 *   private_vip_group_link : link grup untuk peringatan          (bawaan: LINK_GRUP)
 *   private_vip_max_warn   : jumlah peringatan sebelum diblokir  (bawaan: 3)
 */

import fs from 'fs';
import path from 'path';

import config from '../config.js';
import { listOwner } from './users.js';
import { convertToJid, logWithTime } from './utils.js';

const LINK_GRUP = 'https://chat.whatsapp.com/DLo5VsfUH2u3AdNjEjvW2g';
const MAKS_PERINGATAN = 3;

/** Percobaan yang datang lebih cepat dari ini dianggap satu rentetan: tidak dihitung, tidak dibalas. */
const JEDA_HITUNG_MS = 5000;
/** Hitungan dihapus bila user tidak mencoba lagi selama ini. */
const MASA_HITUNGAN_MS = 30 * 24 * 60 * 60 * 1000;
const JEDA_SEBELUM_BLOKIR_MS = 1500;

const FILE_DATA = path.join('database', 'additional', 'chat_pribadi.json');

let data = null; // { [jid]: { n: jumlah percobaan, t: waktu percobaan terakhir yang dihitung } }
function muat() {
  if (data) return data;
  try {
    data = JSON.parse(fs.readFileSync(FILE_DATA, 'utf8')) || {};
  } catch {
    data = {};
  }
  return data;
}

let timerSimpan = null;
function simpan() {
  if (timerSimpan) return;
  timerSimpan = setTimeout(() => {
    timerSimpan = null;
    try {
      const batas = Date.now() - MASA_HITUNGAN_MS;
      const bersih = Object.fromEntries(Object.entries(muat()).filter(([, v]) => v?.t > batas));
      data = bersih;
      fs.mkdirSync(path.dirname(FILE_DATA), { recursive: true });
      fs.writeFileSync(FILE_DATA, JSON.stringify(bersih));
    } catch (error) {
      console.warn('[CHAT PRIBADI] hitungan gagal disimpan:', error?.message || error);
    }
  }, 1000);
  timerSimpan.unref?.();
}

function aktif() {
  return config.private_vip_only !== false;
}

function batasPeringatan() {
  const n = Number(config.private_vip_max_warn);
  return Number.isInteger(n) && n > 0 ? n : MAKS_PERINGATAN;
}

/** Nomor owner yang bisa dihubungi (hasil sama dengan command .owner). Entri yang tidak bisa jadi nomor dilewati. */
async function nomorOwner(sock) {
  const hasil = [];
  let daftar = [];
  try {
    daftar = listOwner() || [];
  } catch {
    return hasil;
  }
  for (const item of daftar) {
    try {
      const jid = await convertToJid(sock, item);
      if (typeof jid !== 'string' || !jid.endsWith('@s.whatsapp.net')) continue;
      const nomor = jid.split('@')[0].replace(/\D/g, '');
      if (nomor && !hasil.includes(nomor)) hasil.push(nomor);
    } catch {
      // owner ini dilewati
    }
  }
  return hasil;
}

async function teksPeringatan(sock, ke, maks) {
  const link = config.private_vip_group_link || LINK_GRUP;
  const owner = await nomorOwner(sock);
  const kontak = owner.length
    ? owner.map((n) => `https://wa.me/${n}`).join('\n')
    : '_(ketik .owner di grup)_';

  return (
    `⚠️ *PERINGATAN ${ke}/${maks}*\n\n` +
    `Bot tidak dapat dijalankan di chat pribadi.\n\n` +
    `Silakan join grup ini:\n${link}\n\n` +
    `atau hubungi owner bot:\n${kontak}\n\n` +
    `_Jika tetap memaksa chat pribadi setelah ${maks} peringatan, nomor kamu akan diblokir otomatis._`
  );
}

/**
 * Periksa satu pesan masuk di chat pribadi dari user yang BUKAN owner/premium.
 * Panggil hanya untuk user non-VIP.
 *
 * @returns {Promise<boolean>} true = lanjutkan pemrosesan, false = pesan sudah ditangani (hentikan)
 */
async function jagaChatPribadi(sock, messageInfo) {
  if (!aktif()) return true;

  const { remoteJid, isGroup, fromMe, message, command } = messageInfo;
  if (isGroup || fromMe) return true;
  if (!remoteJid || /@(newsletter|broadcast)$/.test(remoteJid) || remoteJid === 'status@broadcast') {
    return true;
  }

  // Obrolan biasa: tidak dilayani, tapi juga tidak dihitung.
  if (!command) return false;

  const d = muat();
  const sekarang = Date.now();
  const catatan = d[remoteJid] || { n: 0, t: 0 };

  if (sekarang - catatan.t < JEDA_HITUNG_MS) return false;

  catatan.n += 1;
  catatan.t = sekarang;
  d[remoteJid] = catatan;
  simpan();

  const maks = batasPeringatan();

  if (catatan.n <= maks) {
    try {
      await sock.sendMessage(
        remoteJid,
        { text: await teksPeringatan(sock, catatan.n, maks) },
        { quoted: message },
      );
    } catch (error) {
      console.warn('[CHAT PRIBADI] peringatan gagal terkirim:', error?.message || error);
    }
    logWithTime('CHAT PRIBADI', `Peringatan ${catatan.n}/${maks} -> ${remoteJid}`);
    return false;
  }

  try {
    await sock.sendMessage(
      remoteJid,
      {
        text:
          '⛔ Kamu tetap memaksa memakai bot di chat pribadi setelah ' +
          `${maks} peringatan, jadi nomor ini diblokir otomatis.`,
      },
      { quoted: message },
    );
  } catch {
    // tetap lanjut memblokir
  }

  await new Promise((r) => setTimeout(r, JEDA_SEBELUM_BLOKIR_MS));
  try {
    await sock.updateBlockStatus(remoteJid, 'block');
    logWithTime('CHAT PRIBADI', `DIBLOKIR (${catatan.n} percobaan) -> ${remoteJid}`);
  } catch (error) {
    console.warn('[CHAT PRIBADI] gagal memblokir', remoteJid, error?.message || error);
  }
  return false;
}

export { jagaChatPribadi, nomorOwner, LINK_GRUP, MAKS_PERINGATAN };
