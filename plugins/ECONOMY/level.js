import { getLevelInfo, getActiveXpBooster, getIndonesianItemName, formatSisaWaktu } from '../../lib/resbot_econ.js';

const fmt = (n) => Number(n).toLocaleString('id-ID');

async function handle(sock, messageInfo) {
  const { remoteJid, message, senderLid, prefix } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  const l = getLevelInfo(senderLid);
  const b = getActiveXpBooster(senderLid);
  let t = `⭐ *LEVEL SAYA*\n\n`;
  t += `🏅 Level: ${l.level}\n✨ Total XP: ${fmt(l.xp)}\n`;
  t += `📊 XP level ini: ${fmt(l.progress)} / ${fmt(l.needed)}\n`;
  t += `🎯 Butuh ${fmt(Math.max(0, l.nextLevelXp - l.xp))} XP lagi untuk level ${l.level + 1}\n\n`;
  t += b
    ? `📈 Booster aktif: ${getIndonesianItemName(b.type)} (XP ×${b.multiplier}), sisa ${formatSisaWaktu(b.remainingMs)}`
    : `📈 Booster XP: tidak aktif`;
  t += `\n\n_XP didapat dari tambang, panen, ternak, dan crafting. Peringkat: ${prefix}peringkat level_`;
  return balas(t);
}

export default { handle, Commands: ['level', 'rank'], OnlyPremium: false, OnlyOwner: false };
