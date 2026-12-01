import { getDb } from '../../lib/database.js';
import { getGroupMetadata } from '../../lib/cache.js';

const PER_HALAMAN = 30;
const LIMIT_MAKS = 10;

const bagian = (jid) =>
  String(jid || '')
    .split('@')[0]
    .split(':')[0];

// Ambil nomor HP dari aliases (format 628xxx@s.whatsapp.net), fallback ke id/username
function nomorUser(u) {
  let aliases = [];
  try {
    aliases = JSON.parse(u.aliases || '[]');
  } catch {
    aliases = [];
  }
  const wa = aliases.find((a) => /@s\.whatsapp\.net$/.test(String(a)));
  if (wa) return String(wa).split('@')[0];
  const angka = aliases
    .map((a) => String(a).replace(/\D/g, ''))
    .find((d) => d.length >= 8 && d.length <= 15);
  if (angka) return angka;
  return u.username || String(u.id).split('@')[0];
}

// Kumpulkan identitas anggota grup, peta identitas -> nomor HP asli, dan peta identitas -> jid
export function idAnggotaGrup(meta) {
  const set = new Set();
  const peta = new Map();
  const jidPeta = new Map();
  for (const p of meta?.participants || []) {
    const ids = [p.id, p.lid, p.phoneNumber].filter(Boolean);
    const sumberNomor = p.phoneNumber || (String(p.id || '').endsWith('@s.whatsapp.net') ? p.id : null);
    const nomorHp = sumberNomor ? bagian(sumberNomor) : null;
    for (const x of ids) {
      set.add(bagian(x));
      if (nomorHp) peta.set(bagian(x), nomorHp);
      if (p.id) jidPeta.set(bagian(x), p.id);
    }
  }
  return { set, peta, jidPeta };
}

export function anggotaGrup(u, idGrup) {
  if (idGrup.has(bagian(u.id))) return true;
  let aliases = [];
  try {
    aliases = JSON.parse(u.aliases || '[]');
  } catch {
    aliases = [];
  }
  return aliases.some((a) => idGrup.has(bagian(a)));
}

// Utamakan nomor HP asli dari data grup, fallback ke nomor dari database
function cariKandidat(u, peta) {
  let aliases = [];
  try {
    aliases = JSON.parse(u.aliases || '[]');
  } catch {
    aliases = [];
  }
  return [u.id, ...aliases];
}

// Nomor HP asli dari data grup, atau null kalau tidak diketahui
function nomorHpGrup(u, peta) {
  for (const c of cariKandidat(u, peta)) {
    const nomor = peta.get(bagian(c));
    if (nomor) return nomor;
  }
  return null;
}

function jidTampil(u, jidPeta) {
  for (const c of cariKandidat(u, jidPeta)) {
    const jid = jidPeta.get(bagian(c));
    if (jid) return jid;
  }
  return null;
}

// Mode grup: hanya member yang ada di grup ini. tag = true untuk versi dengan mention.
async function listGrup(sock, messageInfo, halaman, tag) {
  const { remoteJid, message, isGroup } = messageInfo;
  const balas = (text, opsi = {}) => sock.sendMessage(remoteJid, { text, ...opsi }, { quoted: message });

  if (!isGroup) return balas('⚠️ _Perintah ini hanya bisa dipakai di grup._');

  const meta = await getGroupMetadata(sock, remoteJid);
  const { set: idGrup, peta, jidPeta } = idAnggotaGrup(meta);
  if (idGrup.size === 0) return balas('⚠️ _Data anggota grup belum tersedia, coba lagi sebentar._');

  const semua = getDb()
    .prepare(
      `SELECT id, username, aliases, limit_count
       FROM users
       ORDER BY limit_count ASC, username ASC`,
    )
    .all();
  const rows = semua.filter((u) => anggotaGrup(u, idGrup));

  const total = rows.length;
  const totalHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN));
  if (halaman > totalHalaman) {
    return balas(`⚠️ _Halaman ${halaman} tidak ada. Total halaman: ${totalHalaman}_`);
  }

  const mentions = [];
  const awal = (halaman - 1) * PER_HALAMAN;
  const baris = rows.slice(awal, awal + PER_HALAMAN).map((u, i) => {
    const sisa = Math.min(Number(u.limit_count) || 0, LIMIT_MAKS);
    const hp = nomorHpGrup(u, peta);
    const nomor = hp || nomorUser(u);
    let nama = nomor;
    if (tag && hp) {
      // Mention dengan JID nomor HP, supaya WhatsApp menampilkannya seperti tag biasa
      mentions.push(`${hp}@s.whatsapp.net`);
      nama = `@${hp}`;
    }
    return `┣⌬ ${awal + i + 1}. ${nama} — limit ${sisa}`;
  });

  const judul = tag ? 'MEMBER GRUP & LIMIT' : 'LIMIT MEMBER GRUP';
  const catatan = tag
    ? `┃ _Pakai bot lebih sering supaya limit bertambah._\n┃ _Halaman lain: .limitgrup tag 2_`
    : `┃ _Member yang belum pernah pakai bot belum punya data limit._\n┃ _Halaman lain: .limitgrup 2_`;

  const teks =
    `┏━『 *${judul}* 』\n┃\n` +
    `┃ Total: ${total} member | Halaman ${halaman}/${totalHalaman}\n┃\n` +
    (baris.length ? baris.join('\n') : '┣⌬ _Belum ada member grup ini yang punya data limit_') +
    `\n┃\n${catatan}\n┗━━━━━━━◧`;

  return balas(teks, tag ? { mentions } : {});
}

// Mode semua user (perilaku lama)
async function listSemua(sock, messageInfo, halaman) {
  const { remoteJid, message } = messageInfo;

  const db = getDb();
  const { total } = db.prepare('SELECT COUNT(*) AS total FROM users').get();
  const totalHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN));

  if (halaman > totalHalaman) {
    return sock.sendMessage(
      remoteJid,
      { text: `⚠️ _Halaman ${halaman} tidak ada. Total halaman: ${totalHalaman}_` },
      { quoted: message },
    );
  }

  const rows = db
    .prepare(
      `SELECT id, username, aliases, limit_count
       FROM users
       ORDER BY limit_count ASC, username ASC
       LIMIT ? OFFSET ?`,
    )
    .all(PER_HALAMAN, (halaman - 1) * PER_HALAMAN);

  const baris = rows.map((u, i) => {
    const nomor = (halaman - 1) * PER_HALAMAN + i + 1;
    const sisa = Math.min(Number(u.limit_count) || 0, LIMIT_MAKS);
    return `┣⌬ ${nomor}. ${nomorUser(u)} — limit ${sisa}`;
  });

  const teks =
    `┏━『 *LIST LIMIT USER* 』\n┃\n` +
    `┃ Total: ${total} user | Halaman ${halaman}/${totalHalaman}\n┃\n` +
    (baris.length ? baris.join('\n') : '┣⌬ _Belum ada user_') +
    `\n┃\n┃ _Halaman lain: .listlimit 2 (dan seterusnya)_\n┗━━━━━━━◧`;

  return sock.sendMessage(remoteJid, { text: teks }, { quoted: message });
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, command } = messageInfo;
  const kata = String(content || '').trim().toLowerCase().split(/\s+/).filter(Boolean);

  const modeGrup = command === 'limitgrup' || kata[0] === 'grup';
  const tag = kata.includes('tag');
  const angka = kata.map((k) => parseInt(k, 10)).find((n) => !Number.isNaN(n));
  const halaman = Math.max(1, angka || 1);

  try {
    if (modeGrup) return await listGrup(sock, messageInfo, halaman, tag);
    return await listSemua(sock, messageInfo, halaman);
  } catch (error) {
    console.error('Error list limit:', error);
    await sock.sendMessage(
      remoteJid,
      { text: '❌ _Gagal mengambil daftar limit user._' },
      { quoted: message },
    );
  }
}

export default {
  handle,
  Commands: ['listlimit', 'limitgrup'],
  OnlyPremium: false,
  OnlyOwner: true,
};
