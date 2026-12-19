import { resolveUser } from '../../lib/users.js';
import { addItemToInventory, getIndonesianItemName } from '../../lib/resbot_econ.js';
import { cariTarget, parseTargetItemJumlah, resolveItemKey } from '../../lib/econ_view.js';
import { ALIAS_ITEM, bagikanKeSemuaMember } from '../../lib/distribusi.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command, senderLid, mentionedJid, isQuoted } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  // .add<alias> (addvoucher, addpadi, addpupuk, ...) = .additem <user> <barang> <jumlah> dengan barang sudah ditentukan.
  const itemAlias = ALIAS_ITEM[command];
  const isi = String(content || '').trim();

  // .additem allmember <barang> <jumlah> | .addvoucher allmember <jumlah>: semua member grup ini
  if (/^allmember\b/i.test(isi)) {
    const sisa = isi.replace(/^allmember\s*/i, '').split(/\s+/).filter(Boolean);
    const jumlahAll = /^\d+$/.test(sisa[sisa.length - 1] || '') ? parseInt(sisa.pop(), 10) : NaN;
    const kunci = itemAlias || resolveItemKey(sisa.join(' '));
    if (!kunci || kunci === 'money' || kunci === 'diamond' || Number.isNaN(jumlahAll)) {
      return balas(`_⚠️ Format: *${prefix + command} allmember ${itemAlias ? '' : 'nama_barang '}jumlah*_\n_💬 Contoh: *${prefix}addvoucher allmember 50*_`);
    }
    return bagikanKeSemuaMember(sock, messageInfo, kunci, jumlahAll);
  }

  const isiPerintah = itemAlias ? isi.replace(/(\d+)\s*$/, 'x $1') : content;
  const arg = parseTargetItemJumlah(isiPerintah, { mentionedJid, isQuoted });
  if (!arg || arg.jumlah < 1) {
    return balas(
      `_⚠️ Format: *${prefix + command} @user nama_barang jumlah*_\n\n` +
        `_💬 Contoh: *${prefix + command} @user bibit padi 10*_\n_💬 Contoh: *${prefix + command} me voucher 5*_`,
    );
  }

  // resolveUser/cariTarget hanya mencari; tidak membuat akun hantu.
  const ke = arg.target?.toLowerCase() === 'me' && !mentionedJid?.[0] && !isQuoted?.sender
    ? resolveUser(senderLid)
    : cariTarget({ mentionedJid, isQuoted }, arg.target);
  if (!ke) return balas('⚠️ _User tidak ditemukan. Gunakan @tag atau reply pesan user, dan pastikan sudah pernah chat dengan bot._');

  const key = itemAlias || resolveItemKey(arg.item);
  if (!key || key === 'money' || key === 'diamond') {
    return balas(key ? `⚠️ _Gunakan *${prefix}addmoney* / *${prefix}adddiamond*._` : `⚠️ _Item *${arg.item}* tidak ditemukan di Market._`);
  }

  addItemToInventory(ke[0], key, arg.jumlah);
  return balas(`✅ _Item *${getIndonesianItemName(key)}* x${arg.jumlah} berhasil ditambahkan ke ${ke[1].username}._`);
}

export default { handle, Commands: ['additem', ...Object.keys(ALIAS_ITEM)], OnlyPremium: false, OnlyOwner: true };
