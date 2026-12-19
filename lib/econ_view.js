// Helper baca-saja (read-only) untuk profil, inventory member lain, dan peringkat.
// Tidak ada INSERT/UPDATE di file ini: melihat data tidak boleh mengubah data.
import { getDb, safeJsonParse } from './database.js';
import { resolveUser } from './users.js';
import { MARKET_ITEMS, getMarketItem, getIndonesianItemName, indonesianToKey, cropInfo } from './resbot_econ.js';

const DIAMOND_VALUE = MARKET_ITEMS.currency.diamond.price_money || 100;

export const namaTampil = (username) =>
  username && !String(username).startsWith('user_') ? username : 'Pengguna';

// Target dari @tag, reply, atau teks (username/nomor). Hanya MENCARI, tidak membuat akun baru.
export function cariTarget({ mentionedJid, isQuoted }, teks) {
  const id = mentionedJid?.[0] || isQuoted?.sender || teks;
  return id ? resolveUser(String(id)) : null;
}

// "<target?> <nama barang> <jumlah>" -> { target, item, jumlah }
export function parseTargetItemJumlah(content, { mentionedJid, isQuoted }) {
  const t = String(content || '').trim().split(/\s+/).filter(Boolean);
  const last = t.pop();
  if (!/^\d+$/.test(last || '')) return null;
  const adaTarget = Boolean(mentionedJid?.[0] || isQuoted?.sender);
  let target = null;
  if (adaTarget) {
    if (t[0]?.startsWith('@')) t.shift();
  } else {
    target = t.shift() || null;
  }
  if (!t.length) return null;
  return { target, item: t.join(' '), jumlah: Number(last) };
}

// Nama Indonesia / ID internal -> key. Hanya key yang ada di Market, atau sudah ada di inventory (hasil craft).
export function resolveItemKey(text, inventory = {}) {
  const key = indonesianToKey(text) || text.toLowerCase().replace(/\s+/g, '_');
  return getMarketItem(key) || inventory[key] ? key : null;
}

// Nilai item = harga beli Market (Money, atau Diamond x100). Item tanpa harga tidak dihitung.
function nilaiItem(key) {
  const it = getMarketItem(key);
  if (!it) return 0;
  return it.price_money || (it.price_diamond || 0) * DIAMOND_VALUE;
}

function hitung(row) {
  const inv = safeJsonParse(row.inventory, {}) || {};
  const animals = safeJsonParse(row.animals, {}) || {};
  const farms = safeJsonParse(row.farms, {}) || {};
  const ach = safeJsonParse(row.achievements, {}) || {};
  const achList = Object.values(ach);
  const kekayaanItem = Object.entries(inv).reduce((s, [k, n]) => s + nilaiItem(k) * n, 0);
  return {
    id: row.id,
    nama: namaTampil(row.username),
    money: row.money || 0,
    diamond: row.diamond || 0,
    level: row.level || 0,
    xp: row.xp || 0,
    inventory: inv,
    kekayaan: (row.money || 0) + (row.diamond || 0) * DIAMOND_VALUE + kekayaanItem,
    petak: Object.keys(farms).length,
    tanaman: Object.values(farms).reduce((n, f) => n + Math.max(1, Math.floor(f?.quantity || 1)), 0),
    // progres panen dilacak di achievement bertipe harvest_total (maksimal sampai Petani Master selesai)
    panen: Math.max(0, ...['first_harvest', 'master_farmer'].map((k) => ach[k]?.progress || 0)),
    hewan: Object.keys(animals).length,
    achievement: achList.filter((a) => a?.unlocked).length,
    streak: row.daily_login_streak || 0,
  };
}

const SQL = `
  SELECT u.id, u.username, u.money, u.diamond, e.inventory, e.animals, e.farms, e.achievements,
         e.xp, e.level, e.daily_login_streak
  FROM users u LEFT JOIN user_economy e ON e.user_id = u.id`;

// Profil satu member (read-only; member tanpa baris ekonomi tampil sebagai data kosong, tidak dibuat).
export function bacaProfil(docId) {
  const row = getDb().prepare(`${SQL} WHERE u.id = ?`).get(docId);
  return row ? hitung(row) : null;
}

export function daftarInventory(inv) {
  return Object.entries(inv).map(([key, amount]) => {
    const it = getMarketItem(key);
    const crop = !it && cropInfo(key);
    return { key, amount, emoji: it?.emoji || crop?.emoji || '📦', nama: it ? getIndonesianItemName(key) : crop ? `${crop.name} (hasil panen)` : key };
  });
}

// kategori -> [fungsi nilai, format tampilan]
export const KATEGORI = {
  money: ['💰 Money', (p) => p.money, (p) => `${p.money.toLocaleString('id-ID')} 💰`],
  diamond: ['💎 Diamond', (p) => p.diamond, (p) => `${p.diamond.toLocaleString('id-ID')} 💎`],
  level: ['⭐ Level', (p) => p.level * 1e9 + p.xp, (p) => `Lv ${p.level} (${p.xp.toLocaleString('id-ID')} XP)`],
  xp: ['✨ XP', (p) => p.xp, (p) => `${p.xp.toLocaleString('id-ID')} XP`],
  kekayaan: ['🏦 Kekayaan', (p) => p.kekayaan, (p) => `${p.kekayaan.toLocaleString('id-ID')} 💰`],
  ladang: ['🌾 Ladang', (p) => p.panen * 1e6 + p.petak, (p) => `${p.panen} panen, ${p.petak} petak`],
  peternakan: ['🐄 Peternakan', (p) => p.hewan, (p) => `${p.hewan} hewan`],
  achievement: ['🏆 Achievement', (p) => p.achievement, (p) => `${p.achievement} pencapaian`],
};
export const ALIAS_KATEGORI = {
  kaya: 'kekayaan', ternak: 'peternakan', pencapaian: 'achievement', ach: 'achievement', uang: 'money',
};

// Satu query untuk semua member. Urutan: nilai terbesar, lalu nama A-Z, lalu id (konsisten).
// Anggota dengan nilai 0 tidak ditampilkan.
export const semuaProfil = () => getDb().prepare(SQL).all().map(hitung);

export function peringkat(kategori, batas = 10, semua = semuaProfil()) {
  const [, nilai] = KATEGORI[kategori];
  return semua
    .map((p) => ({ p, v: nilai(p) }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v || a.p.nama.localeCompare(b.p.nama) || (a.p.id < b.p.id ? -1 : 1))
    .slice(0, batas)
    .map((x) => x.p);
}
