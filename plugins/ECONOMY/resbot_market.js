import {
  getAllMarketItems, getMarketItemsByCategory, buyItem, sellItem,
  getInventory, getUserProfile, addAnimal, getAnimals, feedAnimal,
  collectAnimalProduct, addFarm, getFarms, waterFarm, fertilizeFarm,
  harvestFarm, startCrafting, getCraftingQueue, collectCrafting,
  getUserQuests, claimQuestReward, updateQuestProgress, MARKET_ITEMS,
  indonesianToKey, getIndonesianItemName
} from '../../lib/resbot_econ.js';
import { findUser, updateUser } from '../../lib/users.js';
import { cariTarget, bacaProfil, daftarInventory } from '../../lib/econ_view.js';

const plugin = {
  command: ['market', 'shop', 'buy', 'sell', 'price', 'diamond', 'topdiamond', 'inventory', 'inv', 'use', 'item', 'farm', 'ternak', 'belihewan', 'kandang', 'kasihmakan', 'rawat', 'panenhewan', 'jualhewan', 'ladang', 'tanam', 'siram', 'pupuk', 'panen', 'lahanku', 'belilahan', 'craft', 'resep', 'produksi', 'quest', 'dailyquest', 'event'],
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
      let items = getAllMarketItems();
      if (category && ['currency', 'items', 'animals'].includes(category)) {
        items = MARKET_ITEMS[category] ? Object.entries(MARKET_ITEMS[category]).map(([k, i]) => ({ ...i, key: k })) : items;
      }

      let teks = `🏪 **RESBOT MARKET & TOKO**\n\n💰 Money: ${userProfile.money.toLocaleString()}\n💎 Diamond: ${userProfile.diamond}\n\n`;
      teks += `📦 **KATEGORI CURRENCY (Mata Uang)**\n`;
      items.slice(0, 20).forEach((item, index) => {
        let priceStr = '';
        if (item.key === 'diamond') {
          priceStr = `Beli: ${(item.price_money || 100).toLocaleString()} 💰 | Jual: ${(item.sell_price_money || 50).toLocaleString()} 💰`;
        } else if (item.price_diamond) {
          priceStr = `${item.price_diamond} 💎`;
        } else if (item.price_money) {
          priceStr = `${(item.price_money || 0).toLocaleString()} 💰`;
        }
        if (priceStr) {
          teks += `${index + 1}. ${item.emoji} *${item.name}*\n   Harga: ${priceStr}\n   Ketik: \`${usedPrefix}buy ${item.key} [jumlah]\` atau \`${usedPrefix}buy ${item.key} [jumlah] diamond\`\n\n`;
        }
      });
      teks += `\nGunakan \`${usedPrefix}buy <nama_item> [jumlah]\` untuk membeli dengan Money.\nGunakan \`${usedPrefix}buy <nama_item> [jumlah] diamond\` untuk membeli dengan Diamond.\nGunakan \`${usedPrefix}sell <nama_item> [jumlah]\` untuk menjual item.`;
      return m.reply(teks);
    }

    if (cmd === 'buy') {
      // Handle format: .beli <nama_bibit> <jumlah> [diamond] or .buy <key> <amount> [diamond]
      // Extract raw key from first arg, resolve Indonesian name
      let rawKey = args[0];
      const amount = parseInt(args[1]) || 1;
      // Check for 'diamond' or '💎' as currency specifier in args after amount
      const useDiamond = (args[2] && (args[2].toLowerCase() === 'diamond' || args[2] === '💎')) ||
                         (args[3] && (args[3].toLowerCase() === 'diamond' || args[3] === '💎'));

      // Resolve Indonesian name to internal key
      const resolvedKey = indonesianToKey(rawKey) || rawKey;

      if (!resolvedKey) return m.reply(`❌ Format salah!\nContoh: \`${usedPrefix}buy bibit padi 5\` atau \`${usedPrefix}market\` untuk melihat daftar item.`);

      const result = buyItem(sender, resolvedKey, amount, useDiamond);
      if (!result.ok) {
        if (result.reason === 'item_not_found') return m.reply('❌ Item atau barang tersebut tidak ditemukan di market.');
        if (result.reason === 'insufficient_balance') return m.reply(`❌ Saldo tidak mencukupi! Anda butuh ${result.needed.toLocaleString()}, saldo Anda ${result.balance.toLocaleString()}.`);
        return m.reply(`❌ Pembelian gagal: ${result.reason}`);
      }

      // Update quest progress for buying (beli_item quest) and money collection
      updateQuestProgress(sender, 'buy', 1);
      updateQuestProgress(sender, 'money', result.totalPrice);
      if (resolvedKey === 'diamond') {
        return m.reply(`✅ Berhasil membeli ${amount}x *Diamond* 💎 seharga ${result.totalPrice.toLocaleString()} 💰!\nDiamond Anda sekarang: ${result.newBalance} 💎`);
      }
      return m.reply(`✅ Berhasil membeli ${amount}x *${result.item}* seharga ${result.totalPrice.toLocaleString()} ${result.currency === 'diamond' ? '💎' : '💰'}!\nBarang telah dimasukkan ke inventory.`);
    }

    if (cmd === 'inventory' || cmd === 'inv') {
      // .inv @user / reply / username: lihat inventory member lain (read-only)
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
          // Use Indonesian display name if available, otherwise use original name
          const indonesianName = getIndonesianItemName(item.key);
          teks += `${index + 1}. ${item.emoji} *${indonesianName}* (x${item.amount})\n`;
        });
      }
      teks += `\nGunakan \`${usedPrefix}sell <item> [jumlah]\` untuk menjual item.`;
      return m.reply(teks);
    }

    if (cmd === 'sell') {
      // Handle format: .jual <nama_item> <jumlah> or .sell <key> <amount>
      let rawKey = args[0];
      const amount = parseInt(args[1]) || 1;

      // Resolve Indonesian name to internal key
      const resolvedKey = indonesianToKey(rawKey) || rawKey;

      if (!resolvedKey) return m.reply(`❌ Format salah!\nContoh: \`${usedPrefix}sell bibit_padi 5\``);

      const result = sellItem(sender, resolvedKey, amount);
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
      return m.reply(`✅ Berhasil menjual ${amount}x *${result.item}* seharga ${result.totalPrice.toLocaleString()} 💰!\nSaldo Money baru: ${result.newMoney.toLocaleString()}`);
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
      // Resolve Indonesian feed name to internal key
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
      let teks = `🌱 **LADANG SAYA**\n\n👤 Pemilik: ${userProfile.username}\n🌾 Lahan Terpakai: ${farms.length}/${userProfile.farmSlots}\n\n`;

      if (farms.length === 0) {
        teks += `_Belum ada tanaman di ladangmu. Beli bibit di_ \`${usedPrefix}market\` _lalu tanam menggunakan nama Indonesia!\n\nContoh: \`${usedPrefix}tanam bibit padi 1\` atau \`${usedPrefix}tanam bibit wortel 3\`_\n\n`;
      } else {
        teks += `Daftar Tanaman:\n`;
        farms.forEach((farm, index) => {
          const statusStr = farm.status === 'ready' ? '✨ Siap panen!' : `⏳ Progres: ${farm.progress}% (Air: ${farm.waterGiven}/${farm.waterNeeded}, Pupuk: ${farm.fertilizerGiven}/${farm.fertilizerNeeded})`;
          teks += `${index + 1}. ${farm.emoji} *${farm.name}*\n   Status: ${statusStr}\n   ID Lahan: \`${farm.id}\`\n\n`;
        });
      }
      teks += `💡 **Cara Bercocok Tanam:**\n` +
              `- Tanam bibit: \`${usedPrefix}tanam <nama_bibit> [jumlah]\` (contoh: \`${usedPrefix}tanam bibit padi 1\`, \`${usedPrefix}tanam bibit wortel 3\`)\n` +
              `- Siram tanaman: \`${usedPrefix}siram <id_lahan>\`\n` +
              `- Beri pupuk: \`${usedPrefix}pupuk <id_lahan>\`\n` +
              `- Panen hasil: \`${usedPrefix}panen <id_lahan>\``;
      return m.reply(teks);
    }

    if (cmd === 'tanam') {
      // Handle format: .tanam bibit padi 10 or .tanam bibit wortel 5
      // Or direct: .tanam seed_rice 3
      let rawKey = args[0];
      let amount = parseInt(args[1]) || 1;

      // Resolve Indonesian name to internal key
      const resolvedKey = indonesianToKey(rawKey) || rawKey;

      // If first arg is "bibit", extract the actual seed name from subsequent args
      if (!resolvedKey && rawKey && rawKey.toLowerCase() === 'bibit') {
        // Combine args[1] and args[2] as the bibit name, e.g. "bibit padi 5"
        const nameParts = (args[1] || '').trim().split(/\s+/);
        if (nameParts.length >= 1) {
          // Last part could be amount, so check if last part is a number
          const lastIsNum = !isNaN(parseInt(nameParts[nameParts.length - 1]));
          if (lastIsNum && nameParts.length >= 2) {
            amount = parseInt(nameParts.pop());
            rawKey = nameParts.join(' ');
          } else {
            rawKey = nameParts.join(' ');
          }
          const key = indonesianToKey(rawKey) || rawKey;
          if (key) {
            resolvedKey = key;
          }
        }
      }

      // Fallback: try to resolve rawKey as Indonesian if it wasn't resolved
      if (!resolvedKey && rawKey) {
        resolvedKey = indonesianToKey(rawKey) || rawKey;
      }

      if (!resolvedKey) return m.reply(`❌ Masukkan key bibit yang ingin ditanam!\nContoh: \`${usedPrefix}tanam bibit padi 5\` atau \`${usedPrefix}tanam seed_rice\``);

      const res = addFarm(sender, resolvedKey, amount);
      if (!res.ok) {
        if (res.reason === 'no_seed') return m.reply('❌ Bibit tersebut tidak ada di inventory Anda. Beli di .market.');
        if (res.reason === 'no_farm_slot') return m.reply(`❌ Lahan penuh! Kapasitas maksimal ${res.slots} lahan. Beli cangkul (\`tool_hoe\`) untuk menambah lahan.`);
        return m.reply(`❌ Gagal menanam: ${res.reason}`);
      }

      updateQuestProgress(sender, 'plant', 1);
      return m.reply(`✅ Berhasil menanam *${res.farm.name}* ${res.farm.emoji}! Rawat tanaman dengan air dan pupuk agar tumbuh subur.`);
    }

    if (cmd === 'siram') {
      const farmId = args[0];
      if (!farmId) return m.reply(`❌ Masukkan ID lahan!\nContoh: \`${usedPrefix}siram <id_lahan>\``);

      const res = waterFarm(sender, farmId);
      if (!res.ok) {
        if (res.reason === 'farm_not_found') return m.reply('❌ Lahan tidak ditemukan.');
        if (res.reason === 'not_ready') return m.reply('❌ Tanaman sudah dipanen atau tidak sedang tumbuh.');
        if (res.reason === 'water_sufficient') return m.reply('💧 Tanaman sudah cukup air.');
        if (res.reason === 'no_water_tool') return m.reply('❌ Alat penyiram tidak ditemukan di inventory.');
        return m.reply(`❌ Gagal menyiram: ${res.reason}`);
      }

      // Update quest progress for watering
      updateQuestProgress(sender, 'water', 1);
      return m.reply(`💧 Berhasil menyiram tanaman! Kualitas tanaman meningkat.`);
    }

    if (cmd === 'pupuk') {
      const farmId = args[0];
      if (!farmId) return m.reply(`❌ Masukkan ID lahan!\nContoh: \`${usedPrefix}pupuk <id_lahan>\``);

      const res = fertilizeFarm(sender, farmId);
      if (!res.ok) {
        if (res.reason === 'farm_not_found') return m.reply('❌ Lahan tidak ditemukan.');
        if (res.reason === 'not_ready') return m.reply('❌ Tanaman sudah dipanen atau tidak sedang tumbuh.');
        if (res.reason === 'fertilizer_sufficient') return m.reply('💩 Pupuk sudah cukup.');
        if (res.reason === 'no_fertilizer') return m.reply('❌ Pupuk habis di inventory! Beli di .market.');
        return m.reply(`❌ Gagal memupuk: ${res.reason}`);
      }

      // Update quest progress for fertilizing
      updateQuestProgress(sender, 'fertilize', 1);
      return m.reply(`💩 Berhasil memberi pupuk! Pertumbuhan tanaman dipercepat.`);
    }

    if (cmd === 'panen') {
      const farmId = args[0];
      if (!farmId) return m.reply(`❌ Masukkan ID lahan yang ingin dipanen!\nContoh: \`${usedPrefix}panen <id_lahan>\``);

      const res = harvestFarm(sender, farmId);
      if (!res.ok) {
        if (res.reason === 'farm_not_found') return m.reply('❌ Lahan tidak ditemukan.');
        if (res.reason === 'not_ready') return m.reply('⏳ Tanaman belum siap dipanen. Tunggu hingga progres 100%.');
        return m.reply(`❌ Gagal memanen: ${res.reason}`);
      }

      updateQuestProgress(sender, 'harvest', res.amount, { item: res.product });
      return m.reply(`🌾 Berhasil memanen ${res.amount}x *${res.product}* (Kualitas: ${res.quality})! Hasil panen masuk ke inventory.`);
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
      // Handle format: .info <nama_item_indonesia> or .info <key>
      let rawKey = args[0];
      // Resolve Indonesian name to internal key
      const resolvedKey = indonesianToKey(rawKey) || rawKey;

      if (!resolvedKey) return m.reply(`❌ Masukkan nama item!\nContoh: \`${usedPrefix}info bibit padi\``);

      const item = MARKET_ITEMS.items[resolvedKey];
      if (!item) return m.reply('❌ Item tidak ditemukan di market.');

      let teks = `📦 **INFO ITEM**\n\n`;
      // Use Indonesian display name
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
