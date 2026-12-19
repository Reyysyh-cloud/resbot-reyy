// Pembagian hadiah ke semua member grup (khusus Owner). Hanya member yang sudah terdaftar di database
// dan ada di grup tempat command dijalankan; akun baru tidak dibuat.
import { getDb, runTransaction } from './database.js';
import { getGroupMetadata } from './cache.js';
import { MARKET_ITEMS, getMarketItem, addItemToInventory, getIndonesianItemName } from './resbot_econ.js';

const bagian = (jid) => String(jid || '').split('@')[0].split(':')[0];
const slug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');

// Command .add<alias> dibuat dari daftar Market yang sudah ada (tidak ada daftar item kedua).
// Alias yang bentrok dengan command lain (addmoney, adddiamond, addlimit, ...) dilewati.
const DIPAKAI = new Set(['additem', 'adddiamond', 'addmoney', 'addlimit', 'addlevel', 'addowner', 'addprem',
  'addpremium', 'addpremgrub', 'addpremiumgrub', 'addbl', 'addbadword', 'addalarm', 'addmember', 'addgroup']);
export const ALIAS_ITEM = {};
// Item inventory = kategori `items` + voucher/tiket (kategori `currency`, kecuali money dan diamond yang disimpan di saldo).
const KUNCI_ITEM = [
  ...Object.keys(MARKET_ITEMS.currency).filter((k) => k !== 'money' && k !== 'diamond'),
  ...Object.keys(MARKET_ITEMS.items),
];
for (const key of KUNCI_ITEM) {
  const nama = getIndonesianItemName(key) || getMarketItem(key).name;
  const kandidat = [key, slug(key), slug(nama), slug(getMarketItem(key).name)];
  if (/^bibit\s/i.test(nama)) kandidat.push(slug(nama.replace(/^bibit\s+/i, ''))); // addpadi, addwortel
  for (const k of kandidat) {
    const cmd = `add${k}`;
    if (k && !DIPAKAI.has(cmd) && !ALIAS_ITEM[cmd]) ALIAS_ITEM[cmd] = key;
  }
}

const sudahDiproses = new Set(); // cegah pesan yang sama dijalankan dua kali (mis. kirim ulang)

export async function bagikanKeSemuaMember(sock, messageInfo, jenis, jumlah) {
  const { remoteJid, message, isGroup } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });
  if (!isGroup) return balas('⚠️ _allmember hanya bisa dipakai di grup._');
  if (!Number.isInteger(jumlah) || jumlah < 1) return balas('⚠️ _Jumlah harus berupa angka positif._');

  const idPesan = message?.key?.id;
  if (idPesan && sudahDiproses.has(idPesan)) return;
  if (idPesan) {
    sudahDiproses.add(idPesan);
    if (sudahDiproses.size > 200) sudahDiproses.delete(sudahDiproses.values().next().value);
  }

  const meta = await getGroupMetadata(sock, remoteJid);
  if (!meta?.participants?.length) return balas('⚠️ _Data anggota grup belum tersedia, coba lagi sebentar._');

  const bot = new Set([sock.user?.id, sock.user?.lid].filter(Boolean).map(bagian));
  const index = new Map(); // nomor/lid -> id user di database
  for (const u of getDb().prepare('SELECT id, aliases FROM users').all()) {
    let aliases = [];
    try { aliases = JSON.parse(u.aliases || '[]'); } catch { /* aliases rusak: abaikan */ }
    for (const a of [u.id, ...aliases]) index.set(bagian(a), u.id);
  }

  const penerima = new Set(); // id user unik: satu orang tidak pernah dapat dua kali
  let belumTerdaftar = 0;
  let bots = 0;
  for (const p of meta.participants) {
    const ids = [p.id, p.lid, p.phoneNumber].filter(Boolean).map(bagian);
    if (ids.some((i) => bot.has(i))) { bots++; continue; }
    const docId = ids.map((i) => index.get(i)).find(Boolean);
    if (!docId) belumTerdaftar++;
    else penerima.add(docId);
  }

  let berhasil = 0;
  let gagal = belumTerdaftar;
  for (const docId of penerima) {
    try {
      runTransaction(() => {
        if (jenis === 'diamond') {
          getDb().prepare('UPDATE users SET diamond = COALESCE(diamond, 0) + ?, updated_at = ? WHERE id = ?')
            .run(jumlah, new Date().toISOString(), docId);
        } else {
          addItemToInventory(docId, jenis, jumlah);
        }
      });
      berhasil++;
    } catch (e) {
      gagal++;
      console.error(`[DISTRIBUSI] gagal untuk ${docId}: ${e.message}`);
    }
  }

  const nama = jenis === 'diamond' ? 'Diamond 💎' : `${getMarketItem(jenis)?.emoji || ''} ${getIndonesianItemName(jenis)}`.trim();
  const fmt = (n) => n.toLocaleString('id-ID');
  return balas(
    `🎁 *DISTRIBUSI HADIAH BERHASIL*\n\n` +
      `Item: ${nama}\n` +
      `Jumlah per member: ${fmt(jumlah)}\n` +
      `Member berhasil: ${fmt(berhasil)}\n` +
      `Member gagal: ${fmt(gagal)}${belumTerdaftar ? ` (belum terdaftar di bot: ${fmt(belumTerdaftar)})` : ''}\n` +
      `Total item dibagikan: ${fmt(berhasil * jumlah)}` +
      (bots ? `\n\n_Bot diabaikan: ${bots}_` : ''),
  );
}
