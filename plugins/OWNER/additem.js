import { resolveUser } from '../../lib/users.js';
import { addItemToInventory, getIndonesianItemName } from '../../lib/resbot_econ.js';
import { cariTarget, parseTargetItemJumlah, resolveItemKey } from '../../lib/econ_view.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command, senderLid, mentionedJid, isQuoted } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  // .addvoucher @user 99 = .additem @user voucher 99
  const isiPerintah = command === 'addvoucher' ? String(content || '').replace(/(\d+)\s*$/, 'voucher $1') : content;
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

  const key = resolveItemKey(arg.item);
  if (!key || key === 'money' || key === 'diamond') {
    return balas(key ? `⚠️ _Gunakan *${prefix}addmoney* / *${prefix}adddiamond*._` : `⚠️ _Item *${arg.item}* tidak ditemukan di Market._`);
  }

  addItemToInventory(ke[0], key, arg.jumlah);
  return balas(`✅ _Item *${getIndonesianItemName(key)}* x${arg.jumlah} berhasil ditambahkan ke ${ke[1].username}._`);
}

export default { handle, Commands: ['additem', 'addvoucher'], OnlyPremium: false, OnlyOwner: true };
