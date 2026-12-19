import config from '../../config.js';
import { getDb, safeJsonParse, runTransaction } from '../../lib/database.js';
import { addItemToInventory, getIndonesianItemName, MARKET_ITEMS } from '../../lib/resbot_econ.js';
import { sendMessageWithMention } from '../../lib/utils.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command, senderLid, senderType } = messageInfo;

  // Check if sender is owner
  const isOwner = config.owner_number?.includes(senderLid);
  if (!isOwner) {
    return sock.sendMessage(remoteJid, { text: '❌ Perintah ini hanya untuk Owner bot.' }, { quoted: message });
  }

  // Parse command: .addvoucher allmember 50 | .adddiamond allmember 50 | .addmoney allmember 50 | .additem allmember bibit padi 10
  const args = content?.trim().split(/\s+/);
  if (!args || args.length < 2) {
    let help = `📦 **DISTRIBUSI MASSAL KE SEMUA MEMBER**\n\n`;
    help += `Format: \`.${command} allmember <item> <jumlah>\`\n\n`;
    help += `Contoh:\n`;
    help += `- \`.addvoucher allmember 50\` - Beri 50 voucher ke semua member\n`;
    help += `- \`.adddiamond allmember 100\` - Beri 100 diamond ke semua member\n`;
    help += `- \`.addmoney allmember 10000\` - Beri 10.000 money ke semua member\n`;
    help += `- \`.additem allmember bibit padi 10\` - Beri 10 bibit padi ke semua member\n\n`;
    help += `Item yang tersedia: Semua item di \`.market\` (currency, items, animals)`;
    return sock.sendMessage(remoteJid, { text: help }, { quoted: message });
  }

  const target = args[0].toLowerCase();
  if (target !== 'allmember' && target !== 'semua' && target !== 'all') {
    return sock.sendMessage(remoteJid, { text: '❌ Target harus "allmember" atau "semua".' }, { quoted: message });
  }

  // Get all group members
  const groupMetadata = await sock.groupMetadata(remoteJid).catch(() => null);
  if (!groupMetadata) {
    return sock.sendMessage(remoteJid, { text: '❌ Perintah ini hanya bisa digunakan di grup.' }, { quoted: message });
  }

  const participants = groupMetadata.participants || [];
  const memberIds = participants.map(p => p.id).filter(id => !id.includes('lid') || true); // Include all

  // Parse item and amount
  const itemArg = args.slice(1, -1).join(' ').toLowerCase();
  const amount = parseInt(args[args.length - 1], 10);

  if (isNaN(amount) || amount <= 0) {
    return sock.sendMessage(remoteJid, { text: '❌ Jumlah harus angka positif.' }, { quoted: message });
  }

  // Map special commands to items
  let itemKey = null;
  let isCurrency = false;

  if (command === 'addvoucher') {
    itemKey = 'voucher';
    isCurrency = true;
  } else if (command === 'adddiamond') {
    itemKey = 'diamond';
    isCurrency = true;
  } else if (command === 'addmoney') {
    itemKey = 'money';
    isCurrency = true;
  } else if (command === 'additem') {
    // Resolve item name to key
    for (const category of Object.values(MARKET_ITEMS)) {
      for (const [key, item] of Object.entries(category)) {
        if (item.name.toLowerCase() === itemArg || key.toLowerCase() === itemArg) {
          itemKey = key;
          break;
        }
      }
      if (itemKey) break;
    }
    if (!itemKey) {
      return sock.sendMessage(remoteJid, { text: `❌ Item "${itemArg}" tidak ditemukan di market.` }, { quoted: message });
    }
  }

  if (!itemKey) {
    return sock.sendMessage(remoteJid, { text: '❌ Item tidak valid.' }, { quoted: message });
  }

  // Send initial message
  const itemDisplay = getIndonesianItemName(itemKey);
  const startMsg = await sock.sendMessage(remoteJid, {
    text: `📤 **Memulai distribusi massal...**\n\n📦 Item: ${itemDisplay} x${amount}\n👥 Target: ${memberIds.length} member\n⏳ Sedang diproses...`
  }, { quoted: message });

  let success = 0;
  let failed = 0;
  const errors = [];

  // Process in batches to avoid rate limits
  const batchSize = 10;
  for (let i = 0; i < memberIds.length; i += batchSize) {
    const batch = memberIds.slice(i, i + batchSize);

    for (const memberId of batch) {
      try {
        // Skip bot itself
        if (memberId === sock.user.id || memberId === senderLid) continue;

        if (isCurrency && (itemKey === 'money' || itemKey === 'diamond' || itemKey === 'voucher')) {
          // For currency, update user table directly
          const db = getDb();
          const stmt = db.prepare(`UPDATE users SET ${itemKey} = COALESCE(${itemKey}, 0) + ? WHERE id = ?`);
          const result = stmt.run(amount, memberId);
          if (result.changes > 0) {
            success++;
          } else {
            failed++;
            errors.push(`${memberId}: user not found`);
          }
        } else {
          // For items, use economy system
          addItemToInventory(memberId, itemKey, amount);
          success++;
        }
      } catch (error) {
        failed++;
        errors.push(`${memberId}: ${error.message}`);
      }
    }

    // Small delay between batches
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  // Send final result
  const resultText = `✅ **Distribusi Massal Selesai**\n\n` +
    `📦 Item: ${itemDisplay} x${amount}\n` +
    `👥 Total Member: ${memberIds.length}\n` +
    `✅ Berhasil: ${success}\n` +
    `❌ Gagal: ${failed}\n\n` +
    `_Total ${itemDisplay} yang didistribusikan: ${success * amount}_`;

  await sock.sendMessage(remoteJid, { text: resultText, edit: startMsg.key }).catch(() =>
    sock.sendMessage(remoteJid, { text: resultText }, { quoted: message })
  );
}

export default { handle, Commands: ['addvoucherall', 'adddiamondall', 'addmoneyall', 'additemall', 'addall'], OnlyPremium: false, OnlyOwner: true };