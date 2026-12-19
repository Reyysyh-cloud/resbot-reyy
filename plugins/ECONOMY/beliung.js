import { getMiningInfo, buyPickaxe, upgradePickaxe, repairPickaxe, PICKAXES, MARKET_ITEMS, getIndonesianItemName, indonesianToKey } from '../../lib/resbot_econ.js';

const fmt = (n) => Number(n).toLocaleString('id-ID');
const namaMat = (m) => MARKET_ITEMS.items[`material_${m}`]?.name || m;
const harga = (k) => `${fmt(MARKET_ITEMS.items[k].price_money)} 💰 / ${MARKET_ITEMS.items[k].price_diamond} 💎`;

const GAGAL = (r, prefix) => ({
  insufficient_balance: `❌ Saldo tidak cukup. Butuh ${fmt(r.needed || 0)}, saldo kamu ${fmt(r.balance || 0)}.`,
  level_too_low: `❌ Level belum cukup, butuh level ${r.requiredLevel}.`,
  already_owned: `❌ Kamu sudah punya ${getIndonesianItemName(r.owned || '')}. Gunakan \`${prefix}upgradebeliung\`.`,
  no_pickaxe: `❌ Kamu belum punya beliung. Beli: \`${prefix}buy beliung kayu\``,
  max_tier: '❌ Beliungmu sudah tingkat tertinggi (Netherite).',
  invalid_pickaxe: '❌ Beliung tidak dikenal. Pilihan: kayu, batu, besi, berlian, netherite.',
}[r.reason] || `❌ Gagal: ${r.reason}`);

async function handle(sock, messageInfo) {
  const { remoteJid, message, senderLid, prefix, command, content } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });
  const args = String(content || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const pakaiDiamond = args[args.length - 1] === 'diamond';
  if (pakaiDiamond) args.pop();

  if (command === 'upgradebeliung') {
    const r = upgradePickaxe(senderLid, pakaiDiamond);
    if (!r.ok) return balas(GAGAL(r, prefix));
    return balas(`⬆️ *UPGRADE BERHASIL*\n\n${getIndonesianItemName(r.from)} → ${r.pickaxeEmoji} *${r.pickaxeName}*\nDurability penuh: ${r.durability}\nBiaya: ${fmt(r.totalPrice)} ${r.currency === 'diamond' ? '💎' : '💰'}`);
  }

  if (command === 'repairbeliung') {
    const r = repairPickaxe(senderLid);
    if (!r.ok) {
      if (r.reason === 'already_full') return balas('✅ Beliungmu masih utuh, tidak perlu diperbaiki.');
      if (r.reason === 'no_repair_kit') return balas(`❌ Kamu tidak punya *${getIndonesianItemName(r.kit)}*.\nBeli: \`${prefix}buy ${getIndonesianItemName(r.kit).toLowerCase()}\` (${harga(r.kit)})`);
      return balas(GAGAL(r, prefix));
    }
    return balas(`🔧 *${r.pickaxeName}* diperbaiki +${r.repaired}\nDurability: ${r.durability}/${r.maxDurability}\n(1 ${getIndonesianItemName(r.kit)} terpakai)`);
  }

  // .beliung beli <kayu|batu|besi|berlian|netherite> [diamond]
  if (args[0] === 'beli') {
    const key = indonesianToKey(`beliung ${args.slice(1).join(' ')}`.trim());
    if (!key || !PICKAXES[key]) return balas(GAGAL({ reason: 'invalid_pickaxe' }, prefix));
    const r = buyPickaxe(senderLid, key, pakaiDiamond);
    if (!r.ok) return balas(GAGAL(r, prefix));
    return balas(`✅ Berhasil membeli *${getIndonesianItemName(key)}* seharga ${fmt(r.totalPrice)} ${r.currency === 'diamond' ? '💎' : '💰'}.`);
  }

  const i = getMiningInfo(senderLid);
  let t = `⛏️ *BELIUNG SAYA*\n\n`;
  if (i.pickaxe) {
    t += `${i.pickaxeEmoji} *${i.pickaxeName}*\n🔧 Durability: ${i.pickaxeDurability}/${i.pickaxeMaxDurability}${i.pickaxeDurability === 0 ? ' (RUSAK)' : ''}\n⚡ Kecepatan: ${i.pickaxeSpeed}x\n`;
    t += `🪨 Bisa menambang: ${i.mineable.map(namaMat).join(', ')}\n`;
    t += i.nextPickaxe ? `⬆️ Upgrade: ${getIndonesianItemName(i.nextPickaxe)} (${harga(i.nextPickaxe)}, level ${PICKAXES[i.nextPickaxe].requiredLevel}) → \`${prefix}upgradebeliung\`\n` : `🏆 Tingkat tertinggi\n`;
    t += `🔧 Perbaiki: \`${prefix}repairbeliung\` (pakai ${getIndonesianItemName(i.pickaxe.replace('pickaxe_', 'repair_kit_'))})\n`;
  } else {
    t += `Kamu belum punya beliung. Beli: \`${prefix}buy beliung kayu\`\n`;
  }
  t += `\n*Daftar Beliung*\n` + Object.entries(PICKAXES)
    .map(([k, p]) => `${p.emoji} ${p.name} - Lv ${p.requiredLevel}, dur ${p.durability}, ${p.miningSpeed}x, ${harga(k)}`).join('\n');
  t += `\n\n⛏️ Menambang: \`${prefix}tambang\``;
  return balas(t);
}

export default { handle, Commands: ['beliung', 'upgradebeliung', 'repairbeliung'], OnlyPremium: false, OnlyOwner: false };
