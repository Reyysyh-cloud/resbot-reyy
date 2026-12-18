import { useVoucher, indonesianToKey, getIndonesianItemName, MARKET_ITEMS } from '../../lib/resbot_econ.js';

const plugin = {
  command: ['pakai', 'use'],
  help: ['pakai voucher [jumlah]', 'use voucher [amount]'],
  tags: ['economy'],
  run: async (m, { conn, args, text, usedPrefix }) => {
    const sender = m.sender;
    const cmd = args[0]?.toLowerCase();

    if (!cmd) {
      return m.reply(`❌ Format salah!\nContoh: \`.pakai voucher 1\` atau \`.pakai voucher 5\`\n\nGunakan \`.tas\` untuk melihat voucher yang Anda miliki.`);
    }

    // Handle "pakai voucher [jumlah]"
    if ((indonesianToKey(cmd) || cmd) === 'voucher') {
      const count = parseInt(args[1], 10) || 1;

      if (count < 1) {
        return m.reply('❌ Jumlah minimal 1 voucher!');
      }

      const res = useVoucher(sender, count);

      if (!res.ok) {
        if (res.reason === 'insufficient_vouchers') {
          return m.reply(`❌ Voucher tidak cukup!\nAnda punya: ${res.have} voucher\nButuh: ${res.need} voucher`);
        }
        return m.reply(`❌ Gagal menggunakan voucher: ${res.reason}`);
      }

      // Format result message
      let teks = `🎁 **VOUCHER BERHASIL DIGUNAKAN!**\n\n`;
      teks += `📦 Jumlah voucher digunakan: ${res.count}\n\n`;

      if (res.money > 0) {
        teks += `💰 Money: +${res.money.toLocaleString()}\n`;
      }
      if (res.diamond > 0) {
        teks += `💎 Diamond: +${res.diamond}\n`;
      }

      if (Object.keys(res.items).length > 0) {
        teks += `\n🎒 **Item Diterima:**\n`;
        for (const [itemKey, amount] of Object.entries(res.items)) {
          const item = MARKET_ITEMS.items[itemKey];
          const displayName = getIndonesianItemName(itemKey) || (item?.name || itemKey);
          const emoji = item?.emoji || '📦';
          teks += `${emoji} ${displayName} x${amount}\n`;
        }
      }

      // Show reward details
      teks += `\n📋 **Detail Hadiah:**\n`;
      // Gabungkan hadiah yang sama supaya pesan tetap pendek berapa pun jumlah voucher.
      const rekap = new Map();
      for (const r of res.rewards) {
        const e = rekap.get(r.name) || { emoji: r.emoji, n: 0 };
        e.n++;
        rekap.set(r.name, e);
      }
      for (const [nama, { emoji, n }] of rekap) teks += `${emoji} ${nama} x${n}\n`;

      teks += `\n✅ Hadiah telah otomatis masuk ke saldo/inventory Anda!`;
      return m.reply(teks);
    }

    // Handle other "pakai" commands (existing items like potion, fertilizer, etc.)
    // This maintains compatibility with existing use commands
    return m.reply(`❌ Perintah tidak dikenal!\n\nGunakan:\n\`.pakai voucher [jumlah]\` - Membuka voucher hadiah\n\nUntuk item lain (pupuk, potion, dll), gunakan fitur yang sesuai di ladang/peternakan.`);
  }
};

// Adaptor: plugin ini ditulis gaya `command`/`run(m, ...)`, bot ini memanggil `Commands`/`handle(sock, messageInfo)`.
export default {
  Commands: plugin.command,
  OnlyPremium: false,
  OnlyOwner: false,
  async handle(sock, messageInfo) {
    const { remoteJid, message, senderLid, prefix, command, content } = messageInfo;
    const text = String(content || '').trim();
    const m = {
      sender: senderLid,
      reply: (teks) => sock.sendMessage(remoteJid, { text: teks }, { quoted: message }),
    };
    return plugin.run(m, {
      conn: sock,
      command,
      args: text ? text.split(/\s+/) : [],
      text,
      usedPrefix: prefix,
    });
  },
};