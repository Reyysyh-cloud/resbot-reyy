import { resolveUserAny, resolveUser } from '../../lib/users.js';
import { runTransaction } from '../../lib/database.js';
import {
  getUserEconomyData, addItemToInventory, removeItemFromInventory, getIndonesianItemName, getMarketItem,
} from '../../lib/resbot_econ.js';
import { cariTarget, parseTargetItemJumlah, resolveItemKey } from '../../lib/econ_view.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command, sender, senderLid, mentionedJid, isQuoted } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  const arg = parseTargetItemJumlah(content, { mentionedJid, isQuoted });
  if (!arg || arg.jumlah < 1) {
    return balas(
      `⚠️ _Format: *${prefix + command} @user nama_barang jumlah*_\n\n` +
        `_Contoh:_\n_${prefix + command} @user bibit padi 10_\n_${prefix + command} @user voucher 5_\n_${prefix + command} @user potion xp 2_`,
    );
  }

  const dari = resolveUserAny([senderLid, sender]);
  if (!dari) return balas('⚠️ _Anda belum terdaftar, silakan chat di grup terlebih dahulu._');
  const ke = cariTarget({ mentionedJid, isQuoted }, arg.target);
  if (!ke) return balas('⚠️ _Penerima tidak ditemukan. Gunakan @tag atau reply pesan user, dan pastikan sudah pernah chat dengan bot._');
  if (ke[0] === dari[0]) return balas('⚠️ _Anda tidak bisa mengirim item ke diri sendiri._');

  const key = resolveItemKey(arg.item, getUserEconomyData(dari[0]).inventory);
  if (!key || key === 'money' || key === 'diamond') {
    return balas(
      key
        ? `⚠️ _Money/Diamond tidak dikirim lewat item. Gunakan *${prefix}sendmoney* atau *${prefix}senddiamond*._`
        : `⚠️ _Item *${arg.item}* tidak ditemukan._`,
    );
  }

  // Satu transaksi: stok pengirim berkurang dan penerima bertambah, atau tidak sama sekali.
  const ok = runTransaction(() => {
    if (!removeItemFromInventory(dari[0], key, arg.jumlah)) return false;
    addItemToInventory(ke[0], key, arg.jumlah);
    return true;
  });
  const nama = getIndonesianItemName(key);
  if (!ok) {
    const punya = getUserEconomyData(dari[0]).inventory[key] || 0;
    return balas(`⚠️ _Stok *${nama}* tidak cukup. Anda punya ${punya}, butuh ${arg.jumlah}._`);
  }
  const emoji = getMarketItem(key)?.emoji || '📦';
  return balas(`✅ _Berhasil mengirim ${emoji} *${nama}* x${arg.jumlah} ke ${ke[1].username?.startsWith('user_') ? 'penerima' : ke[1].username}._`);
}

export default { handle, Commands: ['senditem', 'kirimitem'], OnlyPremium: false, OnlyOwner: false };
