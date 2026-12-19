import { mineBlock, MINING_AREAS } from '../../lib/resbot_econ.js';

const ALIAS_AREA = { permukaan: 'surface', gua: 'cave', dalam: 'deep', 'dalam-bumi': 'deep', nether: 'nether' };
const fmt = (n) => Number(n).toLocaleString('id-ID');

async function handle(sock, messageInfo) {
  const { remoteJid, message, senderLid, prefix, command, content } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  const arg = String(content || '').trim().toLowerCase();
  if (arg === 'area' || arg === 'list') {
    return balas(`⛏️ *AREA TAMBANG*\n\n` + Object.entries(MINING_AREAS)
      .map(([k, a]) => `${a.emoji} *${a.name}* (${k}) - Level ${a.minLevel}+, cooldown ${a.cooldown / 1000} dtk\n   Contoh: ${prefix}${command} ${k}`).join('\n\n'));
  }
  const area = ALIAS_AREA[arg] || arg || 'surface';
  const r = mineBlock(senderLid, area);

  if (!r.ok) {
    const pesan = {
      invalid_area: `❌ Area tidak dikenal. Lihat \`${prefix}${command} area\`.`,
      level_too_low: `❌ Area ${r.areaName} butuh level ${r.requiredLevel}.`,
      no_pickaxe: `❌ Kamu belum punya beliung. Beli dulu: \`${prefix}buy beliung kayu\``,
      pickaxe_broken: `🪓 Beliungmu rusak (durability 0). Perbaiki dengan \`${prefix}repairbeliung\` (butuh Kit Perbaikan).`,
      cooldown: `⏳ Tunggu ${Math.ceil(r.remainingMs / 1000)} detik lagi sebelum menambang.`,
      pickaxe_cant_mine_area: `❌ Beliungmu tidak bisa menambang di area ${r.areaName}. Naikkan dengan \`${prefix}upgradebeliung\`.`,
    }[r.reason];
    return balas(pesan || `❌ Gagal menambang: ${r.reason}`);
  }

  let t = `⛏️ *HASIL TAMBANG* ${r.areaEmoji} ${r.areaName}\n\n`;
  t += `${r.materialEmoji} ${r.materialName} x${r.amount}\n`;
  t += `✨ XP: +${fmt(r.xp)}${r.multiplier > 1 ? ` (booster ×${r.multiplier})` : ''}\n`;
  t += `🔧 ${r.pickaxeName}: ${r.pickaxeDurability}/${r.pickaxeMaxDurability}`;
  if (r.pickaxeDurability === 0) t += ' — *rusak!*';
  if (r.leveledUp) {
    const h = r.levelUpRewards || {};
    t += `\n\n🎉 *NAIK LEVEL ${r.level}!* Hadiah: ${fmt(h.money || 0)} 💰, ${h.diamond || 0} 💎`;
  }
  return balas(t);
}

export default { handle, Commands: ['tambang', 'menambang', 'mining', 'maining'], OnlyPremium: false, OnlyOwner: false };
