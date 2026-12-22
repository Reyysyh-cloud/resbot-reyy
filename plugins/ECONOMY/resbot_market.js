
import {
  getAllMarketItems, getMarketItemsByCategory, buyItem, sellItem,
  getInventory, getUserProfile, addAnimal, getAnimals, feedAnimal,
  collectAnimalProduct, addFarm, getLandInfo, buyLand, getFarms, waterFarm, fertilizeFarm,
  harvestFarm, harvestAll, rawatBanyak, sellAllCrops, countFarms, clearFarms, startCrafting, getCraftingQueue, collectCrafting,
  getUserQuests, claimQuestReward, updateQuestProgress, MARKET_ITEMS,
  indonesianToKey, getIndonesianItemName, cropInfo, useItem
} from '../../lib/resbot_econ.js';
import { findUser, updateUser } from '../../lib/users.js';
import { cariTarget, bacaProfil, daftarInventory } from '../../lib/econ_view.js';

// "bibit padi 5 diamond" -> { nama: 'bibit padi', jumlah: 5, diamond: true }. Nama boleh lebih dari satu kata.
function parseNamaJumlah(args) {
  const t = [...args];
  const diamond = /^(diamond|💎)$/i.test(t[t.length - 1] || '');
  if (diamond) t.pop();
  const jumlah = /^\d+$/.test(t[t.length - 1] || '') ? parseInt(t.pop(), 10) : 1;
  return { nama: t.join(' '), jumlah, diamond };
}

// Nama tampil: kunci item Market -> nama Indonesia; hasil panen (rice) -> Padi; selain itu apa adanya.
const namaTampil = (key) => (MARKET_ITEMS.items[key] || MARKET_ITEMS.currency[key] ? getIndonesianItemName(key) : cropInfo(key)?.name || key);

// "padi" / "bibit padi" / "stroberi" / "seed_rice" -> kunci bibit, atau undefined. Kata "bibit" saja tidak cocok.
function cariKunciBibit(teks) {
  const nama = String(teks || '').toLowerCase().trim();
  const polos = nama.replace(/^(bibit|seed)[\s_]*/, '').replace(/\s+/g, '_');
  if (!polos) return undefined;
  return [`seed_${polos}`, indonesianToKey(nama), indonesianToKey(`bibit ${polos.replace(/_/g, ' ')}`), polos]
    .find((k) => k && MARKET_ITEMS.items[k]?.category === 'seed');
}

// Target perintah ladang: nama tanaman ("padi"), "all", atau (masih didukung) ID lahan "farm_...".
function targetLadang(args) {
  const teks = args.join(' ').trim().toLowerCase();
  if (!teks) return null;
  if (/^farm_/.test(teks)) return { id: args[0] };
  if (teks === 'all' || teks === 'semua') return { semua: true };
  const seedKey = cariKunciBibit(teks);
  return seedKey ? { seedKey, nama: teks } : { error: teks };
}

const plugin = {
  command: ['market', 'shop', 'buy', 'sell', 'price', 'diamond', 'topdiamond', 'inventory', 'inv', 'use', 'item', 'farm', 'ternak', 'belihewan', 'kandang', 'kasihmakan', 'rawat', 'panenhewan', 'jualhewan', 'ladang', 'tanam', 'siram', 'pupuk', 'panen', 'panenall', 'jualpanenall', 'hapusladang', 'lahanku', 'belilahan', 'craft', 'resep', 'produksi', 'quest', 'dailyquest', 'event'],
  help: ['market', 'buy', 'sell', 'inventory', 'diamond', 'farm', 'ladang', 'craft', 'quest'],
  tags: ['economy'],
  run: async (m, { conn, command, args, text, usedPrefix }) => {
    const sender = m.sender;
    const userProfile = getUserProfile(sender);
    if (!userProfile) {
      return m.reply('❌ Profil pengguna tidak ditemukan. Ketik sesuatu untuk mendaftar.');
    }

    const cmd = command.toLowerCase();

    if (cmd === 'diamond' || cmd === 'topdiamond') {
      return m.reply(`💎 **SALDO DIAMOND ANDA**\n\n👤 Nama: ${userProfile.username}\n💎 Diamond: ${userProfile.diamond}\n💰 Money: ${userProfile.money.toLocaleString()}`);
    }

    if (cmd === 'market' || cmd === 'shop' || cmd === 'price') {
      const category = args[0]?.toLowerCase();
      const MINING_CATS = ['mining_material', 'pickaxe', 'pickaxe_repair'];
      // Kelompok tampilan: barang tambang dipisah dari 'items' supaya bisa difilter (.market mining)
      const grup = (i) => (i.category === 'items' && MINING_CATS.includes(MARKET_ITEMS.items[i.key]?.category) ? 'mining' : i.category);
      const semuaItem = getAllMarketItems().map((i) => ({ ...i, category: grup(i) }));
      const urutan = ['currency', 'items', 'mining', 'animals'];
      const filter = { mining: 'mining', tambang: 'mining', currency: 'currency', items: 'items', animals: 'animals' }[category];
      const items = urutan
        .filter((g) => !filter || g === filter)
        .flatMap((g) => semuaItem.filter((i) => i.category === g));

      let teks = `🏪 **RESBOT MARKET & TOKO**\n\n💰 Money: ${userProfile.money.toLocaleString()}\n💎 Diamond: ${userProfile.diamond}\n\n`;

      let currentCategory = '';
      let itemNumber = 0;

      items.forEach((item) => {
        // Add category header when category changes
        if (item.category !== currentCategory) {
          currentCategory = item.category;
          const categoryNames = {
            currency: '📦 **KATEGORI CURRENCY (Mata Uang)**',
            items: '🛒 **KATEGORI ITEMS (Barang)**',
            mining: '⛏️ **KATEGORI MINING (Beliung, Kit Perbaikan, Bahan Tambang)**',
            animals: '🐄 **KATEGORI HEWAN TERNAK**',
          };
          teks += `\n${categoryNames[currentCategory] || `**${currentCategory.toUpperCase()}**`}\n`;
        }

        let priceStr = '';
        // Show both money and diamond prices if both exist
        const priceParts = [];
        if (item.price_money) {
          priceParts.push(`${(item.price_money || 0).toLocaleString()} 💰`);
        }
        if (item.price_diamond) {
          priceParts.push(`${item.price_diamond} 💎`);
        }
        if (item.key === 'diamond' && item.sell_price_money) {
          priceParts.push(`Jual: ${(item.sell_price_money || 50).toLocaleString()} 💰`);
        } else if (MARKET_ITEMS.items[item.key]?.category === 'mining_material') {
          priceParts.push(`Jual: ${(item.sell_price || 0).toLocaleString()} 💰`);
        } else if (item.sell_price_money) {
          priceParts.push(`Jual: ${(item.sell_price_money || 0).toLocaleString()} 💰`);
        }
        priceStr = priceParts.join(' | ');

        if (priceStr) {
          itemNumber++;
          // Use Indonesian display name for command examples
          const indonesianName = getIndonesianItemName(item.key).toLowerCase().replace(/\s+/g, ' ');
          teks += `${itemNumber}. ${item.emoji} *${getIndonesianItemName(item.key)}*\n   Harga: ${priceStr}\n   Ketik: \`${usedPrefix}buy ${indonesianName} [jumlah]\` atau \`${usedPrefix}buy ${indonesianName} [jumlah] diamond\`\n\n`;
        }
      });
      teks += `\nGunakan \`${usedPrefix}buy <nama_item_indonesia> [jumlah]\` untuk membeli dengan Money.\nGunakan \`${usedPrefix}buy <nama_item_indonesia> [jumlah] diamond\` untuk membeli dengan Diamond.\nGunakan \`${usedPrefix}sell <nama_item_indonesia> [jumlah]\` untuk menjual item.\nGunakan \`${usedPrefix}market items\`, \`${usedPrefix}market mining\`, \`${usedPrefix}market animals\`, atau \`${usedPrefix}market currency\` untuk filter kategori.`;
      return m.reply(teks);
    }

    if (cmd === 'buy') {
      const { nama, jumlah: amount, diamond: useDiamond } = parseNamaJumlah(args);
      const resolvedKey = indonesianToKey(nama) || nama.replace(/\s+/g, '_');

      if (!nama || amount < 1) return m.reply(`❌ Format salah!\nContoh: \`${usedPrefix}buy bibit padi 5\` atau \`${usedPrefix}market\` untuk melihat daftar item.`);

      const result = buyItem(sender, resolvedKey, amount, useDiamond);
      if (!result.ok) {
        if (result.reason === 'item_not_found') return m.reply('❌ Item atau barang tersebut tidak ditemukan di market.');
        if (result.reason === 'insufficient_balance') return m.reply(`❌ Saldo tidak mencukupi! Anda butuh ${result.needed.toLocaleString()}, saldo Anda ${result.balance.toLocaleString()}.`);
        if (result.reason === 'level_too_low') return m.reply(`❌ Level kamu belum cukup. ${namaTampil(resolvedKey)} butuh level ${result.requiredLevel}.`);
        if (result.reason === 'already_owned') return m.reply(`❌ Kamu sudah punya *${namaTampil(result.owned)}*. Beliung hanya satu per pemain, gunakan \`${usedPrefix}upgradebeliung\` untuk naik tingkat.`);
        if (result.reason === 'only_one') return m.reply('❌ Beliung hanya bisa dibeli 1 per pembelian.');
        if (result.reason === 'not_purchasable') return m.reply('❌ Item ini tidak bisa dibeli dengan mata uang tersebut.');
        return m.reply(`❌ Pembelian gagal: ${result.reason}`);
      }

      updateQuestProgress(sender, 'buy', 1);
      updateQuestProgress(sender, 'money', result.totalPrice);
      if (resolvedKey === 'diamond') {
        return m.reply(`✅ Berhasil membeli ${amount}x *Diamond* 💎 seharga ${result.totalPrice.toLocaleString()} 💰!\nDiamond Anda sekarang: ${result.newBalance} 💎`);
      }
      return m.reply(`✅ Berhasil membeli ${amount}x *${namaTampil(result.item)}* seharga ${result.totalPrice.toLocaleString()} ${result.currency === 'diamond' ? '💎' : '💰'}!\nBarang telah dimasukkan ke inventory.`);
    }

    if (cmd === 'inventory' || cmd === 'inv') {
      if (m.mentionedJid?.[0] || m.quotedSender || args[0]) {
        const target = cariTarget({ mentionedJid: m.mentionedJid, isQuoted: { sender: m.quotedSender } }, args[0]);
        if (!target) return m.reply('❌ User tidak ditemukan. Gunakan @tag atau reply pesan user.');
        const p = bacaProfil(target[0]);
        const list = daftarInventory(p.inventory);
        let t = `🎒 **INVENTORY ${p.nama.toUpperCase()}**

💰 Money: ${p.money.toLocaleString()} | 💎 Diamond: ${p.diamond}

Daftar Item:
`;
        t += list.length ? list.map((i, n) => `${n + 1}. ${i.emoji} *${i.nama}* (x${i.amount})`).join('\n') : '_Inventory kosong._';
        return m.reply(t);
      }
      const inv = getInventory(sender);
      let teks = `🎒 **INVENTORY SAYA**\n\n👤 Nama: ${userProfile.username}\n💰 Money: ${userProfile.money.toLocaleString()} | 💎 Diamond: ${userProfile.diamond}\n\nDaftar Item:\n`;

      if (inv.length === 0) {
        teks += `_Inventory kosong. Belanja dulu di .market_\n`;
      } else {
        inv.forEach((item, index) => {
          const indonesianName = item.displayName || getIndonesianItemName(item.key);
          teks += `${index + 1}. ${item.emoji} *${indonesianName}* (x${item.amount})\n`;
        });
      }
      teks += `\nGunakan \`${usedPrefix}sell <item> [jumlah]\` untuk menjual item.`;
      return m.reply(teks);
    }

    if (cmd === 'sell') {
      const { nama, jumlah: amount } = parseNamaJumlah(args);
      const resolvedKey = indonesianToKey(nama) || nama.replace(/\s+/g, '_');

      if (!nama || amount < 1) return m.reply(`❌ Format salah!\nContoh: \`${usedPrefix}sell bibit padi 5\` atau \`${usedPrefix}sell wortel 10\``);

      const result = sellItem(sender, nama, amount);
      if (!result.ok) {
        if (result.reason === 'item_not_found') return m.reply('❌ Item tidak ditemukan.');
        if (result.reason === 'not_enough_items') return m.reply('❌ Jumlah item di inventory tidak mencukupi.');
        if (result.reason === 'cannot_sell') return m.reply('❌ Item ini tidak dapat dijual.');
        return m.reply(`❌ Penjualan gagal: ${result.reason}`);
      }

      updateQuestProgress(sender, 'sell_harvest', amount);
      if (resolvedKey === 'diamond') {
        return m.reply(`✅ Berhasil menjual ${amount}x *Diamond* 💎 seharga ${result.totalPrice.toLocaleString()} 💰!\nSaldo Money baru: ${result.newMoney.toLocaleString()}`);
      }
      return m.reply(`✅ Berhasil menjual ${amount}x *${namaTampil(result.item)}* seharga ${result.totalPrice.toLocaleString()} 💰!\nSaldo Money baru: ${result.newMoney.toLocaleString()}`);
    }

    if (cmd === 'use' || cmd === 'pakai' || cmd === 'item') {
      // Parse item name and amount: last arg is amount if it's a number, rest is item name
      // e.g., ".pakai xp booster kecil 1" -> itemName="xp booster kecil", amount=1
      // e.g., ".pakai ramuan xp" -> itemName="ramuan xp", amount=1
      let itemName = '';
      let amount = 1;
      let animalId = null;

      if (args.length === 0) {
        return m.reply(`❌ Masukkan nama item yang ingin digunakan!\nContoh: \`${usedPrefix}pakai potion kesehatan\`\n   Untuk hewan: \`${usedPrefix}pakai potion kesehatan 1 <id_hewan>\``);
      }

      // Check if last arg is a number (amount)
      const lastArg = args[args.length - 1];
      if (/^\d+$/.test(lastArg)) {
        amount = parseInt(lastArg, 10);
        itemName = args.slice(0, -1).join(' ');
      } else {
        itemName = args.join(' ');
      }

      // For items that need animal ID (like potion_health), check if there's a second-to-last arg that's an animal ID
      // Only if we have more than 1 arg and the second-to-last is not the amount
      if (args.length >= 3 && /^\d+$/.test(args[args.length - 2]) && !/^\d+$/.test(args[args.length - 1])) {
        // This case: .pakai potion kesehatan 1 <animalId>
        animalId = args[args.length - 1];
        itemName = args.slice(0, -2).join(' ');
        amount = parseInt(args[args.length - 2], 10);
      }

      if (!itemName.trim()) {
        return m.reply(`❌ Masukkan nama item yang ingin digunakan!\nContoh: \`${usedPrefix}pakai potion kesehatan\`\n   Untuk hewan: \`${usedPrefix}pakai potion kesehatan 1 <id_hewan>\``);
      }

      // Resolve item key from Indonesian name
      const resolvedKey = indonesianToKey(itemName.trim()) || itemName.trim().toLowerCase().replace(/\s+/g, '_');

      // Check if item exists in market
      const item = getMarketItem(resolvedKey);
      if (!item) {
        return m.reply(`❌ Item *${itemName.trim()}* tidak ditemukan di inventory atau market.`);
      }

      // Check inventory
      const inv = getInventory(sender);
      const invItem = inv.find(i => i.key === resolvedKey);
      if (!invItem || invItem.amount < 1) {
        return m.reply(`❌ Anda tidak memiliki *${getIndonesianItemName(resolvedKey)}* di inventory.\nBeli di \`${usedPrefix}market\` terlebih dahulu.`);
      }

      if (amount < 1 || amount > invItem.amount) {
        amount = Math.min(1, invItem.amount);
      }

      // Use the item
      const options = animalId ? { animalId } : {};
      const result = useItem(sender, resolvedKey, amount, options);

      if (!result.ok) {
        if (result.reason === 'not_enough_items') {
          return m.reply(`❌ Item tidak cukup. Anda punya ${result.have}, butuh ${result.need}.`);
        }
        if (result.reason === 'not_usable') {
          return m.reply(result.message);
        }
        if (result.reason === 'item_not_found') {
          return m.reply('❌ Item tidak ditemukan.');
        }
        return m.reply(result.message || `❌ Gagal menggunakan item: ${result.reason}`);
      }

      updateQuestProgress(sender, 'use_item', amount);
      return m.reply(result.message);
    }

    if (cmd === 'farm' || cmd === 'ternak' || cmd === 'kandang') {
      const animals = userProfile.animals;
      let teks = `🐄 **PETERNAKAN SAYA**\n\n👤 Pemilik: ${userProfile.username}\n🏠 Kapasitas Kandang: ${animals.length}/${userProfile.coopCapacity}\n\n`;

      if (animals.length === 0) {
        teks += `_Kandangmu masih kosong. Yuk beli hewan ternak di_ \`${usedPrefix}market\` _!\n\n`;
      } else {
        teks += `Daftar Hewan Ternak:\n`;
        animals.forEach((animal, index) => {
          const statusProd = animal.productionReady ? '✨ Siap panen hasil!' : '⏳ Sedang tumbuh';
          teks += `${index + 1}. ${animal.emoji} *${animal.name}*\n   Kesehatan: ${animal.health}% | Lapar: ${animal.hunger}%\n   Status: ${statusProd}\n   ID Hewan: \`${animal.id}\`\n\n`;
        });
      }
      teks += `💡 **Cara Merawat & Panen:**\n` +
              `- Beli hewan: \`${usedPrefix}belihewan <nama_hewan>\` (contoh: \`chicken\`, \`cow\`, \`rabbit\`)\n` +
              `- Beri makan: \`${usedPrefix}kasihmakan <id_hewan>\`\n` +
              `- Panen hasil: \`${usedPrefix}panenhewan <id_hewan>\``;
      return m.reply(teks);
    }

    if (cmd === 'belihewan') {
      const animalKey = args[0];
      if (!animalKey) return m.reply(`❌ Masukkan jenis hewan yang ingin dibeli!\nContoh: \`${usedPrefix}belihewan chicken\``);

      const animalType = MARKET_ITEMS.animals[animalKey];
      if (!animalType) return m.reply('❌ Jenis hewan tidak ditemukan di market.');

      if (userProfile.money < animalType.price_money) {
        return m.reply(`❌ Money tidak cukup! Harga ${animalType.name}: ${animalType.price_money.toLocaleString()} Money.`);
      }

      const res = addAnimal(sender, animalKey);
      if (!res.ok) {
        if (res.reason === 'coop_full') return m.reply(`❌ Kandang penuh! Kapasitas maksimal ${res.capacity} hewan. Beli kandang lebih besar di .market.`);
        return m.reply(`❌ Gagal membeli hewan: ${res.reason}`);
      }

      const db = findUser(sender);
      if (db) {
        updateUser(db[0], { money: userProfile.money - animalType.price_money });
      }

      return m.reply(`✅ Berhasil membeli *${animalType.name}* ${animalType.emoji} seharga ${animalType.price_money.toLocaleString()} Money! Hewan telah dimasukkan ke kandang.`);
    }

    if (cmd === 'kasihmakan') {
      const animalId = args[0];
      const rawFeedKey = args[1] || 'animal_feed_chicken';
      const resolvedFeedKey = indonesianToKey(rawFeedKey) || rawFeedKey;

      if (!animalId) return m.reply(`❌ Masukkan ID hewan!\nContoh: \`${usedPrefix}kasihmakan <id_hewan> animal_feed_chicken\``);

      const res = feedAnimal(sender, animalId, resolvedFeedKey);
      if (!res.ok) {
        if (res.reason === 'animal_not_found') return m.reply('❌ Hewan dengan ID tersebut tidak ditemukan.');
        if (res.reason === 'no_feed') return m.reply('❌ Pakan hewan di inventory habis! Beli pakan di .market.');
        return m.reply(`❌ Gagal memberi makan: ${res.reason}`);
      }

      updateQuestProgress(sender, 'feed', 1);
      return m.reply(`✅ Berhasil memberi makan *${res.animal.name}*! Kesehatan dan kebahagiaan hewan meningkat.`);
    }

    if (cmd === 'panenhewan') {
      const animalId = args[0];
      if (!animalId) return m.reply(`❌ Masukkan ID hewan yang ingin dipanen hasilnya!\nContoh: \`${usedPrefix}panenhewan <id_hewan>\``);

      const res = collectAnimalProduct(sender, animalId);
      if (!res.ok) {
        if (res.reason === 'animal_not_found') return m.reply('❌ Hewan tidak ditemukan.');
        if (res.reason === 'not_ready') return m.reply('⏳ Hasil ternak belum siap dipanen. Tunggu beberapa saat lagi.');
        return m.reply(`❌ Gagal memanen: ${res.reason}`);
      }

      updateQuestProgress(sender, 'collect', res.amount, { item: res.product });
      return m.reply(`✅ Berhasil mengumpulkan ${res.amount}x *${res.product}* dari *${res.animal.name}*!`);
    }

    if (cmd === 'ladang' || cmd === 'lahanku') {
      const farms = userProfile.farms;
      const land = getLandInfo(sender);
      const totalTanaman = farms.reduce((n, f) => n + f.quantity, 0);
      let teks = `🌱 **LADANG SAYA**\n\n👤 Pemilik: ${userProfile.username}\n🌾 Lahan Terpakai: ${farms.length}/${land.slots}\n🌿 Total Tanaman: ${totalTanaman.toLocaleString()}\n`;
      teks += `📐 Kapasitas: ${land.base} awal + ${land.bought} dibeli + ${land.hoeBonus} cangkul\n\n`;

      if (farms.length === 0) {
        teks += `_Belum ada tanaman di ladangmu. Beli bibit di_ \`${usedPrefix}market\` _lalu tanam menggunakan nama Indonesia!\n\nContoh: \`${usedPrefix}tanam bibit padi 1\` atau \`${usedPrefix}tanam bibit wortel 100\`_\n\n`;
      } else {
        teks += `Daftar Tanaman:\n`;
        farms.forEach((farm, index) => {
          const statusStr = farm.status === 'ready' ? '✨ Siap panen!' : `⏳ Progres: ${farm.progress}% (Air: ${farm.waterGiven}/${farm.waterNeeded}, Pupuk: ${farm.fertilizerGiven}/${farm.fertilizerNeeded})`;
          teks += `${index + 1}. ${farm.emoji} *${farm.name}* x${farm.quantity.toLocaleString()}\n   Status: ${statusStr}\n\n`;
        });
      }
      teks += `💡 **Cara Bercocok Tanam:**\n` +
              `- Tanam bibit: \`${usedPrefix}tanam <nama_bibit> [jumlah]\` (contoh: \`${usedPrefix}tanam bibit padi 100\`). Berapa pun jumlah bibit dalam satu perintah hanya memakai 1 lahan.\n` +
              `- Siram: \`${usedPrefix}siram padi\` atau \`${usedPrefix}siram all\` (1 penyiram per tanaman)\n` +
              `- Pupuk: \`${usedPrefix}pupuk padi\` atau \`${usedPrefix}pupuk all\` (1 pupuk per tanaman)\n` +
              `- Panen: \`${usedPrefix}panen padi\` atau \`${usedPrefix}panen all\`\n` +
              `- Panen semua yang siap: \`${usedPrefix}panenall\` | Jual semua hasil panen: \`${usedPrefix}jualpanenall\`\n` +
              `- Bersihkan ladang: \`${usedPrefix}hapusladang all\` atau \`${usedPrefix}hapusladang padi\`\n` +
              `- Tambah lahan: \`${usedPrefix}belilahan\` (atau beli cangkul, +2 lahan)`;
      return m.reply(teks);
    }

    if (cmd === 'belilahan') {
      const land = getLandInfo(sender);
      const fmt = (n) => n.toLocaleString();
      if (!args[0]) {
        return m.reply(
          `🏞️ **BELI LAHAN**\n\n` +
          `📐 Kapasitas saat ini: ${land.slots} lahan (terpakai ${land.used})\n` +
          `   • Awal: ${land.base}\n   • Dibeli: ${land.bought}\n   • Bonus cangkul: ${land.hoeBonus} (${land.hoes} cangkul)\n\n` +
          `💰 Harga lahan berikutnya: ${fmt(land.nextPrice)} Money\n` +
          `📈 Harga naik 1.000 Money untuk setiap lahan yang sudah dibeli.\n\n` +
          `💡 **Cara membeli:**\n- \`${usedPrefix}belilahan 1\` untuk membeli 1 lahan\n- \`${usedPrefix}belilahan 10\` untuk membeli 10 lahan sekaligus\n\n` +
          `ℹ️ Satu lahan bisa ditanami ribuan bibit sejenis dalam satu perintah \`${usedPrefix}tanam\`.`,
        );
      }
      if (!/^\d+$/.test(args[0]) || parseInt(args[0], 10) < 1) {
        return m.reply(`❌ Jumlah lahan harus berupa angka positif.\nContoh: \`${usedPrefix}belilahan 1\` atau \`${usedPrefix}belilahan 10\``);
      }
      const res = buyLand(sender, parseInt(args[0], 10));
      if (!res.ok) {
        if (res.reason === 'insufficient_balance') return m.reply(`❌ Money tidak cukup! Butuh ${fmt(res.needed)}, saldo Anda ${fmt(res.balance)}.`);
        if (res.reason === 'invalid_amount') return m.reply('❌ Jumlah lahan tidak valid (maksimal 100.000 per pembelian).');
        return m.reply(`❌ Gagal membeli lahan: ${res.reason}`);
      }
      return m.reply(
        `✅ Berhasil membeli ${fmt(res.count)} lahan seharga ${fmt(res.totalPrice)} 💰!\n` +
        `📐 Kapasitas sekarang: ${fmt(res.slots)} lahan (terpakai ${res.used})\n` +
        `💰 Saldo: ${fmt(res.newMoney)}\n` +
        `💰 Harga lahan berikutnya: ${fmt(res.nextPrice)}`,
      );
    }

    if (cmd === 'tanam') {
      const parts = [...args];
      const amount = /^\d+$/.test(parts[parts.length - 1] || '') ? parseInt(parts.pop(), 10) : 1;
      const nama = parts.join(' ').toLowerCase();
      if (!nama || amount < 1) return m.reply(`❌ Masukkan nama bibit yang ingin ditanam!\nContoh: \`${usedPrefix}tanam bibit padi 5\` atau \`${usedPrefix}tanam seed_rice\``);
      const resolvedKey = cariKunciBibit(nama);
      if (!resolvedKey) return m.reply(`❌ Bibit *${nama}* tidak ditemukan.\nContoh: \`${usedPrefix}tanam bibit padi 5\``);

      const res = addFarm(sender, resolvedKey, amount);
      if (!res.ok) {
        if (res.reason === 'no_seed') {
          const punya = getInventory(sender).find((i) => i.key === resolvedKey)?.amount || 0;
          return m.reply(`❌ Bibit tidak cukup. Anda punya ${punya.toLocaleString()}, ingin menanam ${amount.toLocaleString()}. Beli di ${usedPrefix}market.`);
        }
        if (res.reason === 'no_farm_slot') {
          return m.reply(
            `❌ Lahan penuh! Semua ${res.slots} lahan sudah terpakai.\n\n` +
            `Tambah lahan dengan \`${usedPrefix}belilahan\` atau beli cangkul (\`tool_hoe\`, +2 lahan).\n` +
            `💡 Berapa pun jumlah bibit dalam satu perintah \`${usedPrefix}tanam\` hanya memakai 1 lahan.`,
          );
        }
        return m.reply(`❌ Gagal menanam: ${res.reason}`);
      }

      updateQuestProgress(sender, 'plant', amount);
      return m.reply(
        `✅ Berhasil menanam ${res.quantity.toLocaleString()} *${res.farm.name}* ${res.farm.emoji} di 1 lahan!\n` +
        `Rawat dengan \`${usedPrefix}siram ${res.farm.name.replace(/^Bibit\s+/i, '').toLowerCase()}\` dan \`${usedPrefix}pupuk ${res.farm.name.replace(/^Bibit\s+/i, '').toLowerCase()}\` agar tumbuh subur.`,
      );
    }

    if (cmd === 'siram' || cmd === 'pupuk') {
      const siram = cmd === 'siram';
      const jenis = siram ? 'water' : 'fertilizer';
      const alatNama = siram ? 'penyiram' : 'pupuk';
      const t = targetLadang(args);
      const contoh = `Contoh: \`${usedPrefix}${cmd} padi\` atau \`${usedPrefix}${cmd} all\``;
      if (!t) return m.reply(`❌ Masukkan nama tanaman atau *all*!\n${contoh}`);
      if (t.error) return m.reply(`❌ Tanaman *${t.error}* tidak ditemukan.\n${contoh}`);

      if (t.id) {
        const res = siram ? waterFarm(sender, t.id) : fertilizeFarm(sender, t.id);
        if (!res.ok) {
          if (res.reason === 'farm_not_found') return m.reply('❌ Lahan tidak ditemukan.');
          if (res.reason === 'not_growing') return m.reply('❌ Tanaman sudah siap panen atau tidak sedang tumbuh.');
          if (res.reason === 'water_sufficient') return m.reply('💧 Tanaman sudah cukup air.');
          if (res.reason === 'fertilizer_sufficient') return m.reply('💩 Pupuk sudah cukup.');
          if (res.have !== undefined) return m.reply(`❌ ${alatNama[0].toUpperCase() + alatNama.slice(1)} tidak cukup. Butuh ${res.need.toLocaleString()} (1 per tanaman), Anda punya ${res.have.toLocaleString()}.`);
          return m.reply(`❌ Gagal: ${res.reason}`);
        }
        return m.reply(`${siram ? '💧' : '💩'} Berhasil ${siram ? 'menyiram' : 'memupuk'} ${res.quantity.toLocaleString()} tanaman. Memakai ${res.used.toLocaleString()} ${alatNama}.`);
      }

      const res = rawatBanyak(sender, jenis, t.seedKey || null);
      const label = t.semua ? 'tanaman' : `tanaman ${cropInfo(t.seedKey.replace('seed_', ''))?.name || t.nama}`;
      if (!res.ditemukan) return m.reply(`🌱 Tidak ada ${label} di ladang Anda.`);
      if (!res.petak) {
        if (res.kurang) return m.reply(`❌ ${alatNama[0].toUpperCase() + alatNama.slice(1)} tidak cukup. Butuh ${res.need.toLocaleString()} (1 per tanaman), Anda punya ${res.have.toLocaleString()}. Beli di ${usedPrefix}market.`);
        if (res.cukup) return m.reply(`${siram ? '💧 Semua tanaman sudah cukup air.' : '💩 Semua tanaman sudah cukup pupuk.'}`);
        return m.reply(`✨ ${label[0].toUpperCase() + label.slice(1)} sudah siap panen. Ketik \`${usedPrefix}panen ${t.semua ? 'all' : t.nama}\`.`);
      }
      let teks = `${siram ? '💧' : '💩'} Berhasil ${siram ? 'menyiram' : 'memupuk'} ${res.tanaman.toLocaleString()} tanaman di ${res.petak} lahan. Memakai ${res.used.toLocaleString()} ${alatNama}.`;
      if (res.kurang) teks += `\n⚠️ ${res.kurang} lahan dilewati karena ${alatNama} tidak cukup.`;
      if (res.cukup) teks += `\n✅ ${res.cukup} lahan sudah cukup ${siram ? 'air' : 'pupuk'}.`;
      return m.reply(teks);
    }

    if (cmd === 'panen' || cmd === 'panenall') {
      const t = cmd === 'panenall' ? { semua: true } : targetLadang(args);
      const contoh = `Contoh: \`${usedPrefix}panen padi\` atau \`${usedPrefix}panen all\``;
      if (!t) return m.reply(`❌ Masukkan nama tanaman atau *all*!\n${contoh}`);
      if (t.error) return m.reply(`❌ Tanaman *${t.error}* tidak ditemukan.\n${contoh}`);

      if (t.id) {
        const res = harvestFarm(sender, t.id);
        if (!res.ok) {
          if (res.reason === 'farm_not_found') return m.reply('❌ Lahan tidak ditemukan.');
          if (res.reason === 'not_ready') return m.reply('⏳ Tanaman belum siap dipanen. Tunggu hingga progres 100%.');
          return m.reply(`❌ Gagal memanen: ${res.reason}`);
        }
        updateQuestProgress(sender, 'harvest', res.amount, { item: res.product });
        return m.reply(`🌾 Berhasil memanen ${res.quantity.toLocaleString()} tanaman: ${res.amount.toLocaleString()}x *${namaTampil(res.product)}* (Kualitas: ${res.quality})! Hasil panen masuk ke inventory.`);
      }

      const res = harvestAll(sender, t.seedKey || null);
      if (!res.ok) {
        if (res.reason === 'no_farms') return m.reply(t.semua ? `🌱 Ladang Anda kosong. Tanam dulu dengan \`${usedPrefix}tanam bibit padi 10\`.` : `🌱 Tidak ada tanaman *${t.nama}* di ladang Anda.`);
        return m.reply(`⏳ Belum ada ${t.semua ? 'tanaman' : `*${t.nama}*`} yang siap panen (${res.total} lahan masih tumbuh). Cek progres di \`${usedPrefix}ladang\`.`);
      }
      let teks = `🌾 **PANEN BERHASIL**\n\n`;
      for (const r of res.hasil) teks += `• ${cropInfo(r.product)?.emoji || '📦'} ${namaTampil(r.product)}: ${r.amount.toLocaleString()} (${r.tanaman.toLocaleString()} tanaman, ${r.petak} lahan)\n`;
      teks += `\nTotal: ${res.totalAmount.toLocaleString()} hasil panen dari ${res.petak} lahan.`;
      if (res.belumSiap) teks += `\n⏳ ${res.belumSiap} lahan belum siap panen.`;
      teks += `\nJual semuanya dengan \`${usedPrefix}jualpanenall\`.`;
      return m.reply(teks);
    }

    if (cmd === 'jualpanenall') {
      const res = sellAllCrops(sender);
      if (!res.ok) return m.reply(`❌ Tidak ada hasil panen di inventory. Panen dulu dengan \`${usedPrefix}panenall\`.`);
      updateQuestProgress(sender, 'sell_harvest', res.totalAmount);
      let t = `💰 **JUAL PANEN MASSAL BERHASIL**\n\n`;
      for (const r of res.hasil) t += `• ${r.emoji} ${r.name} x${r.amount.toLocaleString()} = ${r.harga.toLocaleString()} 💰\n`;
      t += `\nTotal terjual: ${res.totalAmount.toLocaleString()} hasil panen\nPendapatan: ${res.totalPrice.toLocaleString()} 💰\nSaldo Money baru: ${res.newMoney.toLocaleString()}`;
      return m.reply(t);
    }

    if (cmd === 'hapusladang') {
      const t = [...args];
      const konfirmasi = /^(ya|konfirmasi|yes)$/i.test(t[t.length - 1] || '');
      if (konfirmasi) t.pop();
      const nama = t.join(' ').toLowerCase();
      const contoh = `Contoh: \`${usedPrefix}hapusladang all\`, \`${usedPrefix}hapusladang padi\`, \`${usedPrefix}hapusladang stroberi\``;
      if (!nama) return m.reply(`🗑️ **HAPUS LADANG**\n\nMenghapus tanaman tanpa perlu ID lahan.\n${contoh}\n\n⚠️ Bibit tidak dikembalikan. Sebelum dihapus, Anda akan diminta konfirmasi.`);

      const semua = nama === 'all' || nama === 'semua';
      const seedKey = semua ? null : cariKunciBibit(nama);
      if (!semua && !seedKey) return m.reply(`❌ Tanaman *${nama}* tidak ditemukan.\n${contoh}`);

      const info = countFarms(sender, seedKey);
      const label = semua ? 'SEMUA tanaman' : `semua tanaman ${(info.jenis[0]?.name || nama).replace(/^Bibit\s+/i, '')}`;
      if (!info.petak) return m.reply(semua ? '🌱 Ladang Anda sudah kosong.' : `🌱 Tidak ada tanaman *${nama}* di ladang Anda.`);

      if (!konfirmasi) {
        const rinci = info.jenis.map((r) => `• ${r.emoji} ${r.name.replace(/^Bibit\s+/i, '')}: ${r.tanaman.toLocaleString()} tanaman di ${r.petak} lahan`).join('\n');
        return m.reply(
          `⚠️ **KONFIRMASI HAPUS LADANG**\n\nAnda akan menghapus ${label}:\n${rinci}\n\n` +
          `Total: ${info.tanaman.toLocaleString()} tanaman di ${info.petak} lahan.\n` +
          `Bibit TIDAK dikembalikan dan tindakan ini tidak bisa dibatalkan.\n\n` +
          `Ketik \`${usedPrefix}hapusladang ${nama} ya\` untuk melanjutkan.`,
        );
      }
      const res = clearFarms(sender, seedKey);
      return m.reply(`🗑️ Berhasil menghapus ${res.tanaman.toLocaleString()} tanaman dari ${res.petak} lahan. Lahan kini kosong dan bisa ditanami lagi.`);
    }

    if (cmd === 'craft' || cmd === 'resep' || cmd === 'produksi') {
      const recipeKey = args[0];
      if (!recipeKey) {
        let teks = `🔨 **SISTEM PRODUKSI / KERAJINAN (CRAFTING)**\n\nDaftar Resep Pembuatan:\n`;
        Object.entries(CRAFTING_RECIPES).forEach(([k, r], i) => {
          teks += `${i + 1}. ${r.emoji} *${r.name}* (Kode: \`${k}\`)\n   Bahan yang dibutuhkan: ${Object.entries(r.ingredients).map(([ing, amt]) => `${amt} ${ing}`).join(', ')}\n\n`;
        });
        teks += `💡 Ketik \`${usedPrefix}craft <kode_resep>\` untuk mulai membuat barang.`;
        return m.reply(teks);
      }

      const res = startCrafting(sender, recipeKey);
      if (!res.ok) {
        if (res.reason === 'recipe_not_found') return m.reply('❌ Resep crafting tidak ditemukan.');
        if (res.reason === 'insufficient_ingredients') return m.reply(`❌ Bahan tidak cukup! Butuh ${res.needed}x *${res.ingredient}*, Anda punya ${res.have}.`);
        return m.reply(`❌ Gagal memulai crafting: ${res.reason}`);
      }

      updateQuestProgress(sender, 'craft', 1);
      return m.reply(`✅ Berhasil memulai produksi *${res.craft.name}* ${res.craft.emoji}! Tunggu proses selesai.`);
    }

    if (cmd === 'info') {
      let rawKey = args[0];
      const resolvedKey = indonesianToKey(rawKey) || rawKey;

      if (!resolvedKey) return m.reply(`❌ Masukkan nama item!\nContoh: \`${usedPrefix}info bibit padi\``);

      const item = MARKET_ITEMS.items[resolvedKey];
      if (!item) return m.reply('❌ Item tidak ditemukan di market.');

      let teks = `📦 **INFO ITEM**\n\n`;
      const displayName = getIndonesianItemName(resolvedKey) || item.name;
      teks += `Nama: *${displayName}*\n`;
      teks += `Emoji: ${item.emoji}\n`;
      teks += `Tipe: ${item.category}\n`;
      if (item.price_money) teks += `Harga Beli: ${(item.price_money || 0).toLocaleString()} 💰\n`;
      if (item.price_diamond) teks += `Harga Diamond: ${item.price_diamond} 💎\n`;
      if (item.sell_price_money) teks += `Harga Jual: ${(item.sell_price_money || 0).toLocaleString()} 💰\n`;
      if (item.description) teks += `Deskripsi: ${item.description}\n`;
      return m.reply(teks);
    }

    if (cmd === 'quest' || cmd === 'dailyquest' || cmd === 'event') {
      const quests = userProfile.quests;
      let teks = `📜 **QUEST & MISI RESBOT**\n\n**Misi Harian:**\n`;
      quests.daily.forEach((q, i) => {
        const statusStr = q.claimed ? '✅ Selesai & Diklaim' : q.progress >= q.target.count ? `✨ Siap Klaim (\`${usedPrefix}claimquest daily ${q.id}\`)` : `⏳ Progres: ${q.progress}/${q.target.count}`;
        teks += `${i + 1}. *${q.name}*: ${q.description}\n   Status: ${statusStr}\n`;
      });

      teks += `\n**Misi Mingguan:**\n`;
      quests.weekly.forEach((q, i) => {
        const statusStr = q.claimed ? '✅ Selesai & Diklaim' : q.progress >= q.target.count ? `✨ Siap Klaim (\`${usedPrefix}claimquest weekly ${q.id}\`)` : `⏳ Progres: ${q.progress}/${q.target.count}`;
        teks += `${i + 1}. *${q.name}*: ${q.description}\n   Status: ${statusStr}\n`;
      });

      return m.reply(teks);
    }
  }
};

// Adaptor: plugin ini ditulis gaya `command`/`run(m, ...)`, bot ini memanggil `Commands`/`handle(sock, messageInfo)`.
export default {
  Commands: plugin.command,
  OnlyPremium: false,
  OnlyOwner: false,
  async handle(sock, messageInfo) {
    const { remoteJid, message, senderLid, prefix, command, content, mentionedJid, isQuoted } = messageInfo;
    const text = String(content || '').trim();
    const m = {
      sender: senderLid,
      mentionedJid,
      quotedSender: isQuoted?.sender,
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
