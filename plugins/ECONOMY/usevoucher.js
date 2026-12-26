import {
  useVoucher,
  useItem,
  updateQuestProgress,
  indonesianToKey,
  getIndonesianItemName,
  MARKET_ITEMS,
} from '../../lib/resbot_econ.js';

const plugin = {
  command: ['pakai', 'use'],
  help: [
    'pakai mysterybox [jumlah]',
    'pakai voucher [jumlah] (alias lama)',
    'pakai ramuan xp',
    'pakai xp booster kecil',
  ],
  tags: ['economy'],

  run: async (m, { args }) => {
    const sender = m.sender;
    const cmd = String(args[0] || '').toLowerCase().trim();

    if (!cmd) {
      return m.reply(
        `❌ Format salah!\nContoh: \`.pakai mysterybox 1\` atau \`.pakai mysterybox 5\`\n\n` +
        `Gunakan \`.tas\` untuk melihat Mysterybox yang Anda miliki.`,
      );
    }

    // Mysterybox memakai key internal "voucher" agar stok lama tetap aman.
    const itemKey = indonesianToKey(cmd) || cmd;
    if (itemKey === 'voucher') {
      const rawCount = args[1];
      const count = rawCount === undefined ? 1 : Number.parseInt(rawCount, 10);

      if (!Number.isSafeInteger(count) || count < 1) {
        return m.reply('❌ Jumlah Mysterybox harus berupa angka minimal 1.');
      }

      const res = useVoucher(sender, count);

      if (!res.ok) {
        if (res.reason === 'insufficient_vouchers') {
          return m.reply(
            `❌ Mysterybox tidak cukup!\nAnda punya: ${Number(res.have || 0).toLocaleString('id-ID')} Mysterybox\n` +
            `Butuh: ${Number(res.need || count).toLocaleString('id-ID')} Mysterybox`,
          );
        }
        return m.reply(`❌ Gagal membuka Mysterybox: ${res.reason}`);
      }

      let teks = `🎁 *MYSTERYBOX BERHASIL DIBUKA!*\n\n`;
      teks += `📦 Jumlah Mysterybox dibuka: ${Number(res.count || count).toLocaleString('id-ID')}\n\n`;

      if (res.money > 0) teks += `💰 Money: +${Number(res.money).toLocaleString('id-ID')}\n`;
      if (res.diamond > 0) teks += `💎 Diamond: +${Number(res.diamond).toLocaleString('id-ID')}\n`;

      if (res.items && Object.keys(res.items).length > 0) {
        teks += `\n🎒 *Item Diterima:*\n`;
        for (const [key, amount] of Object.entries(res.items)) {
          const item = MARKET_ITEMS.items[key];
          const name = getIndonesianItemName(key) || item?.name || key;
          teks += `${item?.emoji || '📦'} ${name} x${Number(amount).toLocaleString('id-ID')}\n`;
        }
      }

      if (Array.isArray(res.rewards) && res.rewards.length) {
        teks += `\n📋 *Detail Hadiah:*\n`;
        const recap = new Map();
        for (const reward of res.rewards) {
          const name = reward.name || 'Hadiah';
          const current = recap.get(name) || { emoji: reward.emoji || '🎁', amount: 0 };
          current.amount += 1;
          recap.set(name, current);
        }
        for (const [name, value] of recap) {
          teks += `${value.emoji} ${name} x${value.amount.toLocaleString('id-ID')}\n`;
        }
      }

      teks += `\n✅ Hadiah Mysterybox otomatis masuk ke saldo/inventory Anda!`;
      return m.reply(teks);
    }

    // Item lain tetap mendukung nama beberapa kata dan jumlah di bagian akhir.
    const amountIndex = args.findIndex((value, index) => index > 0 && /^\d+$/.test(value));
    const name = (amountIndex > 0 ? args.slice(0, amountIndex) : args).join(' ').trim();
    const amount = amountIndex > 0 ? Number.parseInt(args[amountIndex], 10) : 1;
    const key = indonesianToKey(name) || name.toLowerCase().replace(/\s+/g, '_');

    if (!MARKET_ITEMS.items[key] || !Number.isSafeInteger(amount) || amount < 1) {
      return m.reply(
        `❌ Item *${name}* tidak ditemukan.\n` +
        `Contoh: \`.pakai mysterybox 1\`, \`.pakai ramuan xp\`, \`.pakai xp booster kecil\``,
      );
    }

    const res = useItem(sender, key, amount, amountIndex > 0
      ? { animalId: args[amountIndex + 1] }
      : { animalId: undefined });

    if (!res.ok) {
      if (res.reason === 'not_enough_items') {
        return m.reply(
          `❌ ${getIndonesianItemName(key)} tidak cukup. ` +
          `Kamu punya ${Number(res.have || 0).toLocaleString('id-ID')}, ` +
          `butuh ${Number(res.need || amount).toLocaleString('id-ID')}.`,
        );
      }
      return m.reply(res.message || `❌ Gagal menggunakan item: ${res.reason}`);
    }

    updateQuestProgress(sender, 'use_item', amount);
    return m.reply(res.message);
  },
};

export default {
  Commands: plugin.command,
  OnlyPremium: false,
  OnlyOwner: false,

  async handle(sock, messageInfo) {
    const { remoteJid, message, senderLid, prefix, command, content } = messageInfo;
    const text = String(content || '').trim();
    const m = {
      sender: senderLid,
      reply: (replyText) => sock.sendMessage(
        remoteJid,
        { text: replyText },
        { quoted: message },
      ),
    };

    return plugin.run(m, {
      command,
      args: text ? text.split(/\s+/) : [],
      text,
      usedPrefix: prefix,
    });
  },
};
