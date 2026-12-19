import { useVoucher, useItem, updateQuestProgress, indonesianToKey, getIndonesianItemName, MARKET_ITEMS } from '../../lib/resbot_econ.js';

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

    // Item lain (ramuan, booster XP, dll): nama bisa lebih dari satu kata, jumlah opsional di belakangnya.
    const angka = args.findIndex((a, i) => i > 0 && /^\d+$/.test(a));
    const nama = (angka > 0 ? args.slice(0, angka) : args).join(' ');
    const jumlah = angka > 0 ? parseInt(args[angka], 10) : 1;
    const kunci = indonesianToKey(nama) || nama.toLowerCase().replace(/\s+/g, '_');
    if (!MARKET_ITEMS.items[kunci] || jumlah < 1) {
      return m.reply(`❌ Item *${nama}* tidak ditemukan.\nContoh: \`.pakai voucher 1\`, \`.pakai ramuan xp\`, \`.pakai xp booster kecil\``);
    }
    const res = useItem(sender, kunci, jumlah, angka > 0 ? { animalId: args[angka + 1] } : { animalId: undefined });
    if (!res.ok) {
      if (res.reason === 'not_enough_items') return m.reply(`❌ ${getIndonesianItemName(kunci)} tidak cukup. Kamu punya ${res.have}, butuh ${res.need}.`);
      return m.reply(res.message || `❌ Gagal menggunakan item: ${res.reason}`);
    }
    updateQuestProgress(sender, 'use_item', jumlah);
    return m.reply(res.message);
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