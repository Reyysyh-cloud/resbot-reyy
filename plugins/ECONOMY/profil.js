import { resolveUser } from '../../lib/users.js';
import { cariTarget, bacaProfil, daftarInventory } from '../../lib/econ_view.js';

const fmt = (n) => Number(n).toLocaleString('id-ID');

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, senderLid, sender, mentionedJid, isQuoted } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  const teks = String(content || '').trim().split(/\s+/)[0] || null;
  const adaTarget = Boolean(mentionedJid?.[0] || isQuoted?.sender || teks);
  const user = adaTarget ? cariTarget({ mentionedJid, isQuoted }, teks) : (resolveUser(senderLid) || resolveUser(sender));
  if (!user) return balas('⚠️ _User tidak ditemukan. Gunakan @tag atau reply pesan user, dan pastikan sudah pernah chat dengan bot._');

  const p = bacaProfil(user[0]);
  const items = daftarInventory(p.inventory);
  let t = `👤 *PROFIL ${p.nama.toUpperCase()}*\n\n`;
  t += `💰 Money: ${fmt(p.money)}\n💎 Diamond: ${fmt(p.diamond)}\n⭐ Level: ${p.level} | ✨ XP: ${fmt(p.xp)}\n🏦 Kekayaan: ${fmt(p.kekayaan)}\n\n`;
  t += `🎮 *Statistik*\n🔥 Streak login: ${p.streak} hari\n🏆 Achievement: ${p.achievement}\n\n`;
  t += `🌾 *Ladang*\nPetak aktif: ${p.petak}\nTotal tanaman: ${fmt(p.tanaman)}\nTotal panen: ${p.panen}\n\n`;
  t += `🐄 *Peternakan*\nJumlah hewan: ${p.hewan}\n\n`;
  t += `🎒 *Inventory* (${items.length} jenis)\n`;
  t += items.length ? items.map((i, n) => `${n + 1}. ${i.emoji} ${i.nama} x${fmt(i.amount)}`).join('\n') : '_Kosong_';
  return balas(t);
}

export default { handle, Commands: ['profil', 'profile'], OnlyPremium: false, OnlyOwner: false };
