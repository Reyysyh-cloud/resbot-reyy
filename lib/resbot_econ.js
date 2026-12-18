import { getDb, runTransaction, safeJsonParse, toJson, initDatabase } from './database.js';
import { updateUser, findUser, resolveUserAny, getDisplayName } from './users.js';

initDatabase();

// user_economy.user_id mengacu ke users.id (docId), sedangkan pemanggil memberi LID/nomor.
// Id yang sudah docId tidak ditemukan resolveUserAny, jadi dipakai apa adanya.
const idEkonomi = (id) => resolveUserAny(id)?.[0] ?? id;

const MARKET_ITEMS = {
  currency: {
    money: { name: 'Money', emoji: '💰', type: 'currency' },
    diamond: { name: 'Diamond', emoji: '💎', type: 'currency', price_money: 100, sell_price_money: 50 },
    special_ticket: { name: 'Tiket Khusus', emoji: '🎫', type: 'currency', price_money: 50000, price_diamond: 10 },
    voucher: { name: 'Voucher', emoji: '🎁', type: 'currency', price_money: 100000, price_diamond: 20 },
  },
  items: {
    potion_health: { name: 'Potion Kesehatan', emoji: '🧪', type: 'item', category: 'potion', price_money: 500, price_diamond: 2, effect: 'heal_animal', description: 'Memulihkan kesehatan hewan 50%' },
    potion_xp: { name: 'Potion XP', emoji: '✨', type: 'item', category: 'potion', price_money: 2000, price_diamond: 5, effect: 'boost_xp', description: 'Meningkatkan XP peternakan/pertanian 2x selama 1 jam' },
    animal_feed_chicken: { name: 'Pakan Ayam', emoji: '🌽', type: 'item', category: 'animal_feed', price_money: 100, price_diamond: 1, effect: 'feed_chicken', description: 'Pakan untuk ayam dan bebek' },
    animal_feed_cow: { name: 'Pakan Sapi', emoji: '🌾', type: 'item', category: 'animal_feed', price_money: 300, price_diamond: 2, effect: 'feed_cow', description: 'Pakan untuk sapi, kambing, domba' },
    animal_feed_rabbit: { name: 'Pakan Kelinci', emoji: '🥕', type: 'item', category: 'animal_feed', price_money: 150, price_diamond: 1, effect: 'feed_rabbit', description: 'Pakan untuk kelinci' },
    seed_carrot: { name: 'Bibit Wortel', emoji: '🥕', type: 'item', category: 'seed', price_money: 500, price_diamond: 1, growth_time: 3600000, water_needed: 2, fertilizer_needed: 1, harvest_amount: 5, sell_price: 1500, description: 'Tanam wortel, panen dalam 1 jam' },
    seed_corn: { name: 'Bibit Jagung', emoji: '🌽', type: 'item', category: 'seed', price_money: 800, price_diamond: 2, growth_time: 7200000, water_needed: 3, fertilizer_needed: 2, harvest_amount: 8, sell_price: 3000, description: 'Tanam jagung, panen dalam 2 jam' },
    seed_wheat: { name: 'Bibit Gandum', emoji: '🌾', type: 'item', category: 'seed', price_money: 1200, price_diamond: 3, growth_time: 10800000, water_needed: 3, fertilizer_needed: 2, harvest_amount: 10, sell_price: 4500, description: 'Tanam gandum, panen dalam 3 jam' },
    seed_rice: { name: 'Bibit Padi', emoji: '🌾', type: 'item', category: 'seed', price_money: 1500, price_diamond: 4, growth_time: 14400000, water_needed: 4, fertilizer_needed: 3, harvest_amount: 15, sell_price: 6000, description: 'Tanam padi, panen dalam 4 jam' },
    seed_tomato: { name: 'Bibit Tomat', emoji: '🍅', type: 'item', category: 'seed', price_money: 2000, price_diamond: 5, growth_time: 18000000, water_needed: 4, fertilizer_needed: 3, harvest_amount: 12, sell_price: 7000, description: 'Tanam tomat, panen dalam 5 jam' },
    seed_chili: { name: 'Bibit Cabai', emoji: '🌶️', type: 'item', category: 'seed', price_money: 2500, price_diamond: 6, growth_time: 21600000, water_needed: 5, fertilizer_needed: 4, harvest_amount: 10, sell_price: 8500, description: 'Tanam cabai, panen dalam 6 jam' },
    seed_strawberry: { name: 'Bibit Stroberi', emoji: '🍓', type: 'item', category: 'seed', price_money: 5000, price_diamond: 10, growth_time: 28800000, water_needed: 5, fertilizer_needed: 4, harvest_amount: 8, sell_price: 15000, description: 'Tanam stroberi, panen dalam 8 jam' },
    seed_watermelon: { name: 'Bibit Semangka', emoji: '🍉', type: 'item', category: 'seed', price_money: 8000, price_diamond: 15, growth_time: 43200000, water_needed: 6, fertilizer_needed: 5, harvest_amount: 3, sell_price: 30000, description: 'Tanam semangka, panen dalam 12 jam' },
    seed_rare: { name: 'Bibit Langka', emoji: '🌈', type: 'item', category: 'seed', price_money: 50000, price_diamond: 50, growth_time: 86400000, water_needed: 8, fertilizer_needed: 6, harvest_amount: 1, sell_price: 100000, description: 'Bibit tanaman langka, panen dalam 24 jam' },
    fertilizer: { name: 'Pupuk', emoji: '💩', type: 'item', category: 'fertilizer', price_money: 200, price_diamond: 1, effect: 'fertilize', description: 'Mempercepat pertumbuhan tanaman' },
    tool_hoe: { name: 'Cangkul', emoji: '🛠️', type: 'item', category: 'tool_farming', price_money: 5000, price_diamond: 10, durability: 50, description: 'Alat untuk membuka lahan baru' },
    tool_axe: { name: 'Kapak', emoji: '🪓', type: 'item', category: 'tool_farming', price_money: 3000, price_diamond: 5, durability: 30, description: 'Alat untuk menebang/membersihkan lahan' },
    tool_watering: { name: 'Penyiram', emoji: '💧', type: 'item', category: 'tool_farming', price_money: 2000, price_diamond: 3, durability: 100, description: 'Menyiram tanaman otomatis' },
    tool_fishing: { name: 'Pancing', emoji: '🎣', type: 'item', category: 'tool_farming', price_money: 4000, price_diamond: 8, durability: 40, description: 'Memancing ikan' },
    tool_basket: { name: 'Keranjang', emoji: '🧺', type: 'item', category: 'tool_farming', price_money: 1500, price_diamond: 3, durability: 60, description: 'Mengumpulkan hasil panen' },
    coop_basic: { name: 'Kandang Dasar', emoji: '🏠', type: 'item', category: 'coop', price_money: 5000, price_diamond: 10, capacity: 5, description: 'Kandang untuk 5 hewan kecil' },
    coop_advanced: { name: 'Kandang Lanjutan', emoji: '🏡', type: 'item', category: 'coop', price_money: 15000, price_diamond: 30, capacity: 15, description: 'Kandang untuk 15 hewan' },
    coop_premium: { name: 'Kandang Premium', emoji: '🏰', type: 'item', category: 'coop', price_money: 50000, price_diamond: 100, capacity: 50, description: 'Kandang premium untuk 50 hewan' },
    xp_booster_small: { name: 'XP Booster Kecil', emoji: '📈', type: 'item', category: 'xp_booster', price_money: 5000, price_diamond: 10, effect: 'xp_boost_2x_1h', description: '2x XP selama 1 jam' },
    xp_booster_medium: { name: 'XP Booster Sedang', emoji: '📊', type: 'item', category: 'xp_booster', price_money: 15000, price_diamond: 25, effect: 'xp_boost_3x_3h', description: '3x XP selama 3 jam' },
    xp_booster_large: { name: 'XP Booster Besar', emoji: '🚀', type: 'item', category: 'xp_booster', price_money: 50000, price_diamond: 80, effect: 'xp_boost_5x_6h', description: '5x XP selama 6 jam' },
    rare_item_golden_egg: { name: 'Telur Emas', emoji: '🥚', type: 'item', category: 'rare', price_money: 100000, price_diamond: 200, effect: 'special', description: 'Item sangat langka, bisa dibuka untuk hadiah istimewa' },
    rare_item_golden_feather: { name: 'Bulu Emas', emoji: '🪶', type: 'item', category: 'rare', price_money: 150000, price_diamond: 300, effect: 'special', description: 'Bulu dari hewan legendaris' },
    harvest_booster: { name: 'Peningkat Panen', emoji: '🌿', type: 'item', category: 'harvest_booster', price_money: 10000, price_diamond: 20, effect: 'harvest_quality_up', description: 'Meningkatkan kualitas hasil panen 1 level' },
  },
  animals: {
    chicken: { name: 'Ayam', emoji: '🐔', type: 'animal', price_money: 3000, price_diamond: 5, health: 100, hunger_rate: 10, happiness_rate: 5, production_time: 3600000, product: 'egg', product_amount: 1, sell_price: 1500, xp_reward: 10, description: 'Menghasilkan telur setiap 1 jam' },
    duck: { name: 'Bebek', emoji: '🦆', type: 'animal', price_money: 5000, price_diamond: 8, health: 100, hunger_rate: 12, happiness_rate: 5, production_time: 5400000, product: 'duck_egg', product_amount: 1, sell_price: 2500, xp_reward: 15, description: 'Menghasilkan telur bebek setiap 1.5 jam' },
    cow: { name: 'Sapi', emoji: '🐄', type: 'animal', price_money: 15000, price_diamond: 30, health: 100, hunger_rate: 15, happiness_rate: 8, production_time: 10800000, product: 'milk', product_amount: 2, sell_price: 5000, xp_reward: 30, description: 'Menghasilkan susu setiap 3 jam' },
    goat: { name: 'Kambing', emoji: '🐐', type: 'animal', price_money: 12000, price_diamond: 25, health: 100, hunger_rate: 12, happiness_rate: 7, production_time: 7200000, product: 'goat_milk', product_amount: 1, sell_price: 4000, xp_reward: 25, description: 'Menghasilkan susu kambing setiap 2 jam' },
    sheep: { name: 'Domba', emoji: '🐑', type: 'animal', price_money: 10000, price_diamond: 20, health: 100, hunger_rate: 10, happiness_rate: 6, production_time: 14400000, product: 'wool', product_amount: 1, sell_price: 3500, xp_reward: 20, description: 'Menghasilkan wol setiap 4 jam' },
    rabbit: { name: 'Kelinci', emoji: '🐰', type: 'animal', price_money: 4000, price_diamond: 8, health: 100, hunger_rate: 8, happiness_rate: 5, production_time: 7200000, product: 'rabbit_meat', product_amount: 1, sell_price: 2000, xp_reward: 15, description: 'Menghasilkan daging kelinci setiap 2 jam' },
    golden_chicken: { name: 'Ayam Emas', emoji: '🐔✨', type: 'animal', price_money: 100000, price_diamond: 200, health: 100, hunger_rate: 5, happiness_rate: 10, production_time: 7200000, product: 'golden_egg', product_amount: 1, sell_price: 50000, xp_reward: 100, description: 'Hewan premium, menghasilkan telur emas setiap 2 jam' },
    diamond_cow: { name: 'Sapi Berlian', emoji: '🐄💎', type: 'animal', price_money: 500000, price_diamond: 500, health: 100, hunger_rate: 3, happiness_rate: 15, production_time: 14400000, product: 'diamond_milk', product_amount: 1, sell_price: 200000, xp_reward: 300, description: 'Hewan legendaris, menghasilkan susu berlian setiap 4 jam' },
  },
};

const CRAFTING_RECIPES = {
  cheese: { name: 'Keju', emoji: '🧀', ingredients: { milk: 3 }, time: 1800000, result_amount: 1, sell_price: 8000, xp_reward: 20 },
  flour: { name: 'Tepung', emoji: '🌾', ingredients: { wheat: 5 }, time: 1200000, result_amount: 2, sell_price: 5000, xp_reward: 15 },
  corn_feed: { name: 'Pakan Jagung', emoji: '🌽', ingredients: { corn: 3 }, time: 600000, result_amount: 5, sell_price: 1500, xp_reward: 10 },
  processed_egg: { name: 'Telur Olahan', emoji: '🥚', ingredients: { egg: 5 }, time: 900000, result_amount: 3, sell_price: 4000, xp_reward: 15 },
  baked_goods: { name: 'Makanan Panggang', emoji: '🍞', ingredients: { flour: 2, egg: 2, milk: 1 }, time: 3600000, result_amount: 2, sell_price: 15000, xp_reward: 40 },
  wool_fabric: { name: 'Kain Wol', emoji: '🧶', ingredients: { wool: 3 }, time: 7200000, result_amount: 1, sell_price: 12000, xp_reward: 30 },
};

const QUESTS = {
  daily: [
    { id: 'harvest_10_carrot', name: 'Petani Wortel', description: 'Panen 10 wortel', target: { type: 'harvest', item: 'carrot', count: 10 }, reward: { money: 5000, xp: 100, diamond: 2 } },
    { id: 'collect_5_egg', name: 'Peternak Telur', description: 'Kumpulkan 5 telur', target: { type: 'collect', item: 'egg', count: 5 }, reward: { money: 3000, xp: 80, diamond: 1 } },
    { id: 'feed_3_animals', name: 'Pemberi Makan', description: 'Beri makan 3 hewan', target: { type: 'feed', count: 3 }, reward: { money: 2000, xp: 50, diamond: 1 } },
    { id: 'sell_10_harvest', name: 'Pedagang Hasil Panen', description: 'Jual 10 hasil panen', target: { type: 'sell_harvest', count: 10 }, reward: { money: 4000, xp: 70, diamond: 1 } },
    { id: 'plant_5_seeds', name: 'Penanam Bibit', description: 'Tanam 5 bibit', target: { type: 'plant', count: 5 }, reward: { money: 2500, xp: 60, diamond: 1 } },
    { id: 'collect_money_10000', name: 'Penabung', description: 'Kumpulkan 10.000 Money', target: { type: 'money', count: 10000 }, reward: { money: 5000, xp: 100, diamond: 3 } },
    { id: 'craft_3_items', name: 'Pengrajin', description: 'Buat 3 produk crafting', target: { type: 'craft', count: 3 }, reward: { money: 6000, xp: 120, diamond: 2 } },
    { id: 'collect_animal_10', name: 'Peternak Aktif', description: 'Kumpulkan 10 hasil ternak (telur, susu, wol, daging)', target: { type: 'collect_animal', count: 10 }, reward: { money: 4000, xp: 80, diamond: 2 } },
    { id: 'water_5_plants', name: 'Penyiram Rajin', description: 'Siram 5 tanaman', target: { type: 'water', count: 5 }, reward: { money: 3000, xp: 60, diamond: 1 } },
    { id: 'fertilize_3_plants', name: 'Pemupuk', description: 'Beri pupuk 3 tanaman', target: { type: 'fertilize', count: 3 }, reward: { money: 3000, xp: 60, diamond: 1 } },
  ],
  weekly: [
    { id: 'harvest_50_crops', name: 'Petani Handal', description: 'Panen 50 tanaman', target: { type: 'harvest', count: 50 }, reward: { money: 25000, xp: 500, diamond: 10 } },
    { id: 'collect_30_animal_products', name: 'Peternak Sukses', description: 'Kumpulkan 30 hasil ternak', target: { type: 'collect_animal', count: 30 }, reward: { money: 20000, xp: 400, diamond: 8 } },
    { id: 'level_up_farming', name: 'Naik Level', description: 'Naikkan level pertanian 1 level', target: { type: 'level_farming', count: 1 }, reward: { money: 15000, xp: 300, diamond: 5 } },
    { id: 'level_up_animal', name: 'Naik Level Peternakan', description: 'Naikkan level peternakan 1 level', target: { type: 'level_animal', count: 1 }, reward: { money: 15000, xp: 300, diamond: 5 } },
    { id: 'earn_100000_money', name: 'Mengumpulkan Harta', description: 'Dapatkan 100.000 Money dalam seminggu', target: { type: 'money', count: 100000 }, reward: { money: 50000, xp: 1000, diamond: 20 } },
    { id: 'craft_20_items', name: 'Master Kerajinan', description: 'Buat 20 produk crafting', target: { type: 'craft', count: 20 }, reward: { money: 30000, xp: 600, diamond: 15 } },
    { id: 'feed_50_animals', name: 'Pemberi Makan Setia', description: 'Beri makan hewan 50 kali', target: { type: 'feed', count: 50 }, reward: { money: 20000, xp: 400, diamond: 10 } },
  ],
};

function getMarketItem(key) {
  for (const category of Object.values(MARKET_ITEMS)) {
    if (category[key]) return { ...category[key], key };
  }
  return null;
}

function getAllMarketItems() {
  const items = [];
  for (const [categoryKey, category] of Object.entries(MARKET_ITEMS)) {
    for (const [key, item] of Object.entries(category)) {
      items.push({ ...item, key, category: categoryKey });
    }
  }
  return items;
}

function getMarketItemsByCategory(category) {
  return MARKET_ITEMS[category] ? Object.entries(MARKET_ITEMS[category]).map(([key, item]) => ({ ...item, key, category })) : [];
}

function addUserEconomyData(userId) {
  userId = idEkonomi(userId);
  const db = getDb();
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO user_economy (user_id, inventory, animals, farms, crafting_queue, quests, last_daily_quest, last_weekly_quest, last_daily_login, daily_login_streak, achievements, xp, level, event_progress, last_event_claim)
    VALUES (?, '{}', '{}', '{}', '[]', '{}', 0, 0, 0, 0, '{}', 0, 1, '{}', 0)
  `);
  stmt.run(userId);
}

function getUserEconomyData(userId) {
  userId = idEkonomi(userId);
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM user_economy WHERE user_id = ?');
  let row = stmt.get(userId);
  if (!row) {
    addUserEconomyData(userId);
    row = stmt.get(userId);
  }
  return {
    inventory: safeJsonParse(row.inventory, {}),
    animals: safeJsonParse(row.animals, {}),
    farms: safeJsonParse(row.farms, {}),
    craftingQueue: safeJsonParse(row.crafting_queue, []),
    quests: safeJsonParse(row.quests, {}),
    lastDailyQuest: row.last_daily_quest,
    lastWeeklyQuest: row.last_weekly_quest,
    lastDailyLogin: row.last_daily_login || 0,
    dailyLoginStreak: row.daily_login_streak || 0,
    achievements: safeJsonParse(row.achievements, {}),
    xp: row.xp || 0,
    level: row.level || 1,
    eventProgress: safeJsonParse(row.event_progress, {}),
    lastEventClaim: row.last_event_claim || 0,
  };
}

function getFullUserEconomyData(userId) {
  userId = idEkonomi(userId);
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM user_economy WHERE user_id = ?');
  let row = stmt.get(userId);
  if (!row) {
    addUserEconomyData(userId);
    row = stmt.get(userId);
  }
  return row || {
    last_daily_login: 0,
    daily_login_streak: 0,
    achievements: '{}',
    xp: 0,
    level: 1,
    event_progress: '{}',
    last_event_claim: 0,
  };
}

function updateUserEconomyData(userId, data) {
  userId = idEkonomi(userId);
  const db = getDb();
  const stmt = db.prepare(`
    UPDATE user_economy SET
      inventory = ?, animals = ?, farms = ?, crafting_queue = ?, quests = ?,
      last_daily_quest = ?, last_weekly_quest = ?,
      last_daily_login = ?, daily_login_streak = ?,
      achievements = ?, xp = ?, level = ?,
      event_progress = ?, last_event_claim = ?
    WHERE user_id = ?
  `);
  stmt.run(
    toJson(data.inventory || {}),
    toJson(data.animals || {}),
    toJson(data.farms || {}),
    toJson(data.craftingQueue || []),
    toJson(data.quests || {}),
    data.lastDailyQuest || 0,
    data.lastWeeklyQuest || 0,
    data.lastDailyLogin || 0,
    data.dailyLoginStreak || 0,
    toJson(data.achievements || {}),
    data.xp || 0,
    data.level || 1,
    toJson(data.eventProgress || {}),
    data.lastEventClaim || 0,
    userId,
  );
}

function addItemToInventory(userId, itemKey, amount = 1) {
  const data = getUserEconomyData(userId);
  data.inventory[itemKey] = (data.inventory[itemKey] || 0) + amount;
  updateUserEconomyData(userId, data);
  return true;
}

function removeItemFromInventory(userId, itemKey, amount = 1) {
  const data = getUserEconomyData(userId);
  if (!data.inventory[itemKey] || data.inventory[itemKey] < amount) return false;
  data.inventory[itemKey] -= amount;
  if (data.inventory[itemKey] <= 0) delete data.inventory[itemKey];
  updateUserEconomyData(userId, data);
  return true;
}

function getInventory(userId) {
  const data = getUserEconomyData(userId);
  const items = [];
  for (const [key, amount] of Object.entries(data.inventory)) {
    const marketItem = getMarketItem(key);
    if (marketItem) {
      items.push({ ...marketItem, amount });
    } else {
      items.push({ key, name: key, emoji: '📦', amount });
    }
  }
  return items;
}

function buyItem(userId, itemKey, amount = 1, useDiamond = false) {
  const item = getMarketItem(itemKey);
  if (!item) return { ok: false, reason: 'item_not_found' };

  const price = useDiamond ? (item.price_diamond || 0) : (item.price_money || 0);
  const currency = useDiamond ? 'diamond' : 'money';

  if (!price || price <= 0) return { ok: false, reason: 'not_purchasable' };

  const totalPrice = price * amount;
  const user = findUser(userId);
  if (!user) return { ok: false, reason: 'user_not_found' };

  const [docId, userData] = user;
  const currentBalance = userData[currency] || 0;

  if (currentBalance < totalPrice) return { ok: false, reason: 'insufficient_balance', balance: currentBalance, needed: totalPrice };

  // Special handling for buying diamond - add directly to user's diamond balance
  if (itemKey === 'diamond') {
    const newDiamond = (userData.diamond || 0) + amount;
    const newMoney = userData.money - totalPrice;

    const result = runTransaction(() => {
      const db = getDb();
      db.prepare('UPDATE users SET money = ?, diamond = ?, updated_at = ? WHERE id = ?')
        .run(newMoney, newDiamond, new Date().toISOString(), docId);
      return { ok: true, newBalance: newDiamond, item: itemKey, amount, totalPrice, currency: 'diamond' };
    });

    return result;
  }

  // Inventory is now unlimited - no capacity check needed
  const result = runTransaction(() => {
    const db = getDb();
    const column = currency === 'diamond' ? 'diamond' : 'money';
    const newBalance = currentBalance - totalPrice;
    db.prepare(`UPDATE users SET ${column} = ?, updated_at = ? WHERE id = ?`).run(newBalance, new Date().toISOString(), docId);
    addItemToInventory(userId, itemKey, amount);
    return { ok: true, newBalance, item: itemKey, amount, totalPrice, currency };
  });

  return result;
}

function sellItem(userId, itemKey, amount = 1) {
  const item = getMarketItem(itemKey);
  if (!item) return { ok: false, reason: 'item_not_found' };

  // Handle diamond selling with sell_price_money (50 money per diamond)
  let sellPrice = 0;
  if (itemKey === 'diamond' && item.sell_price_money) {
    sellPrice = item.sell_price_money;
  } else {
    sellPrice = Math.floor((item.price_money || 0) * 0.5);
  }

  if (sellPrice <= 0) return { ok: false, reason: 'cannot_sell' };

  // For currency items (diamond), we need to check user's diamond balance instead of inventory
  if (itemKey === 'diamond') {
    const user = findUser(userId);
    if (!user) return { ok: false, reason: 'user_not_found' };

    const [docId, userData] = user;
    const currentDiamond = userData.diamond || 0;

    if (currentDiamond < amount) {
      return { ok: false, reason: 'not_enough_items' };
    }

    const totalPrice = sellPrice * amount;
    const newMoney = (userData.money || 0) + totalPrice;
    const newDiamond = currentDiamond - amount;

    runTransaction(() => {
      const db = getDb();
      db.prepare('UPDATE users SET money = ?, diamond = ?, updated_at = ? WHERE id = ?')
        .run(newMoney, newDiamond, new Date().toISOString(), docId);
    });

    return { ok: true, item: itemKey, amount, totalPrice, newMoney };
  }

  if (!removeItemFromInventory(userId, itemKey, amount)) {
    return { ok: false, reason: 'not_enough_items' };
  }

  const totalPrice = sellPrice * amount;
  const user = findUser(userId);
  if (!user) return { ok: false, reason: 'user_not_found' };

  const [docId, userData] = user;
  const newMoney = (userData.money || 0) + totalPrice;

  runTransaction(() => {
    const db = getDb();
    db.prepare('UPDATE users SET money = ?, updated_at = ? WHERE id = ?').run(newMoney, new Date().toISOString(), docId);
  });

  return { ok: true, item: itemKey, amount, totalPrice, newMoney };
}

function addAnimal(userId, animalKey, customData = {}) {
  const animal = MARKET_ITEMS.animals[animalKey];
  if (!animal) return { ok: false, reason: 'animal_not_found' };

  const data = getUserEconomyData(userId);
  const animalId = `${animalKey}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  const capacity = getCoopCapacity(data);
  const currentAnimals = Object.keys(data.animals).length;
  if (currentAnimals >= capacity) return { ok: false, reason: 'coop_full', capacity };

  data.animals[animalId] = {
    key: animalKey,
    name: animal.name,
    emoji: animal.emoji,
    health: animal.health,
    hunger: 100,
    happiness: 100,
    age: 0,
    lastFed: Date.now(),
    lastProduction: Date.now(),
    productionReady: false,
    ...customData,
  };

  updateUserEconomyData(userId, data);
  return { ok: true, animalId, animal: data.animals[animalId] };
}

function getCoopCapacity(economyData) {
  let capacity = 5;
  for (const [key, amount] of Object.entries(economyData.inventory)) {
    if (key.startsWith('coop_') && MARKET_ITEMS.items[key]) {
      capacity += MARKET_ITEMS.items[key].capacity * amount;
    }
  }
  return capacity;
}

function getAnimals(userId) {
  const data = getUserEconomyData(userId);
  const animals = [];
  for (const [id, animal] of Object.entries(data.animals)) {
    animals.push({ id, ...animal });
  }
  return animals;
}

function feedAnimal(userId, animalId, feedKey) {
  const data = getUserEconomyData(userId);
  const animal = data.animals[animalId];
  if (!animal) return { ok: false, reason: 'animal_not_found' };

  const feedItem = MARKET_ITEMS.items[feedKey];
  if (!feedItem || feedItem.category !== 'animal_feed') return { ok: false, reason: 'invalid_feed' };

  if (!removeItemFromInventory(userId, feedKey, 1)) return { ok: false, reason: 'no_feed' };

  const animalType = MARKET_ITEMS.animals[animal.key];
  const hungerRestore = feedItem.effect === 'feed_chicken' ? 30 : feedItem.effect === 'feed_cow' ? 40 : 25;

  animal.hunger = Math.min(100, animal.hunger + hungerRestore);
  animal.happiness = Math.min(100, animal.happiness + 10);
  animal.lastFed = Date.now();

  updateUserEconomyData(userId, data);
  return { ok: true, animal };
}

function collectAnimalProduct(userId, animalId) {
  const data = getUserEconomyData(userId);
  const animal = data.animals[animalId];
  if (!animal) return { ok: false, reason: 'animal_not_found' };

  const animalType = MARKET_ITEMS.animals[animal.key];
  if (!animal.productionReady) return { ok: false, reason: 'not_ready' };

  const productKey = animalType.product;
  const amount = animalType.product_amount;

  addItemToInventory(userId, productKey, amount);

  animal.lastProduction = Date.now();
  animal.productionReady = false;
  animal.happiness = Math.min(100, animal.happiness + 5);

  updateUserEconomyData(userId, data);
  return { ok: true, product: productKey, amount, animal };
}

function updateAnimalProduction() {
  const db = getDb();
  const users = db.prepare('SELECT user_id FROM user_economy').all();

  for (const { user_id } of users) {
    const data = getUserEconomyData(user_id);
    let updated = false;

    for (const [id, animal] of Object.entries(data.animals)) {
      const animalType = MARKET_ITEMS.animals[animal.key];
      if (!animalType) continue;

      const now = Date.now();
      const timeSinceLastProduction = now - animal.lastProduction;

      if (timeSinceLastProduction >= animalType.production_time && !animal.productionReady) {
        animal.productionReady = true;
        updated = true;
      }

      const timeSinceFed = now - animal.lastFed;
      if (timeSinceFed > 3600000) {
        animal.hunger = Math.max(0, animal.hunger - animalType.hunger_rate);
        animal.happiness = Math.max(0, animal.happiness - animalType.happiness_rate);
        if (animal.hunger <= 0) {
          animal.health = Math.max(0, animal.health - 10);
        }
        updated = true;
      }

      animal.age += timeSinceLastProduction;
    }

    if (updated) updateUserEconomyData(user_id, data);
  }
}

function addFarm(userId, seedKey, customData = {}) {
  const seed = MARKET_ITEMS.items[seedKey];
  if (!seed || seed.category !== 'seed') return { ok: false, reason: 'invalid_seed' };

  const data = getUserEconomyData(userId);
  const farmSlots = getFarmSlots(data);
  const currentFarms = Object.keys(data.farms).length;
  if (currentFarms >= farmSlots) return { ok: false, reason: 'no_farm_slot', slots: farmSlots };

  if (!removeItemFromInventory(userId, seedKey, 1)) return { ok: false, reason: 'no_seed' };

  const farmId = `farm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  data.farms[farmId] = {
    seedKey,
    name: seed.name,
    emoji: seed.emoji,
    plantedAt: Date.now(),
    growthTime: seed.growth_time,
    waterNeeded: seed.water_needed,
    fertilizerNeeded: seed.fertilizer_needed,
    waterGiven: 0,
    fertilizerGiven: 0,
    harvestAmount: seed.harvest_amount,
    sellPrice: seed.sell_price,
    quality: 'normal',
    status: 'growing',
    ...customData,
  };

  updateUserEconomyData(userId, data);
  return { ok: true, farmId, farm: data.farms[farmId] };
}

function getFarmSlots(economyData) {
  let slots = 3;
  for (const [key, amount] of Object.entries(economyData.inventory)) {
    if (key === 'tool_hoe') {
      slots += amount * 2;
    }
  }
  return slots;
}

function getFarms(userId) {
  const data = getUserEconomyData(userId);
  const farms = [];
  const now = Date.now();

  for (const [id, farm] of Object.entries(data.farms)) {
    const elapsed = now - farm.plantedAt;
    const progress = Math.min(100, Math.floor((elapsed / farm.growthTime) * 100));
    let status = farm.status;

    if (progress >= 100 && status === 'growing') {
      status = 'ready';
    }

    farms.push({ id, ...farm, progress, status });
  }
  return farms;
}

function waterFarm(userId, farmId) {
  const data = getUserEconomyData(userId);
  const farm = data.farms[farmId];
  if (!farm) return { ok: false, reason: 'farm_not_found' };
  if (farm.status !== 'growing') return { ok: false, reason: 'not_growing' };
  if (farm.waterGiven >= farm.waterNeeded) return { ok: false, reason: 'water_sufficient' };

  if (!removeItemFromInventory(userId, 'tool_watering', 1)) {
    if (!removeItemFromInventory(userId, 'water_bucket', 1)) {
      return { ok: false, reason: 'no_water_tool' };
    }
  }

  farm.waterGiven++;
  if (farm.waterGiven >= farm.waterNeeded && farm.fertilizerGiven >= farm.fertilizerNeeded) {
    farm.quality = 'good';
  }

  updateUserEconomyData(userId, data);
  return { ok: true, farm };
}

function fertilizeFarm(userId, farmId) {
  const data = getUserEconomyData(userId);
  const farm = data.farms[farmId];
  if (!farm) return { ok: false, reason: 'farm_not_found' };
  if (farm.status !== 'growing') return { ok: false, reason: 'not_growing' };
  if (farm.fertilizerGiven >= farm.fertilizerNeeded) return { ok: false, reason: 'fertilizer_sufficient' };

  if (!removeItemFromInventory(userId, 'fertilizer', 1)) return { ok: false, reason: 'no_fertilizer' };

  farm.fertilizerGiven++;
  if (farm.waterGiven >= farm.waterNeeded && farm.fertilizerGiven >= farm.fertilizerNeeded) {
    farm.quality = 'good';
  }

  updateUserEconomyData(userId, data);
  return { ok: true, farm };
}

function harvestFarm(userId, farmId) {
  const data = getUserEconomyData(userId);
  const farm = data.farms[farmId];
  if (!farm) return { ok: false, reason: 'farm_not_found' };
  if (farm.status !== 'ready') return { ok: false, reason: 'not_ready' };

  let qualityMultiplier = 1;
  let qualityName = 'Biasa';

  if (farm.quality === 'good') {
    qualityMultiplier = 1.5;
    qualityName = 'Bagus';
  }

  const harvestAmount = Math.floor(farm.harvestAmount * qualityMultiplier);
  const productKey = farm.seedKey.replace('seed_', '');
  const finalAmount = harvestAmount;

  addItemToInventory(userId, productKey, finalAmount);
  addItemToInventory(userId, `${productKey}_quality_${farm.quality}`, 1);

  delete data.farms[farmId];
  updateUserEconomyData(userId, data);

  return { ok: true, product: productKey, amount: finalAmount, quality: qualityName, farmId };
}

function startCrafting(userId, recipeKey) {
  const recipe = CRAFTING_RECIPES[recipeKey];
  if (!recipe) return { ok: false, reason: 'recipe_not_found' };

  const data = getUserEconomyData(userId);

  for (const [ingredient, amount] of Object.entries(recipe.ingredients)) {
    if (!data.inventory[ingredient] || data.inventory[ingredient] < amount) {
      return { ok: false, reason: 'insufficient_ingredients', ingredient, needed: amount, have: data.inventory[ingredient] || 0 };
    }
  }

  for (const [ingredient, amount] of Object.entries(recipe.ingredients)) {
    removeItemFromInventory(userId, ingredient, amount);
  }

  const craftId = `craft_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  data.craftingQueue.push({
    id: craftId,
    recipeKey,
    name: recipe.name,
    emoji: recipe.emoji,
    startedAt: Date.now(),
    duration: recipe.time,
    resultAmount: recipe.result_amount,
  });

  updateUserEconomyData(userId, data);
  return { ok: true, craftId, craft: data.craftingQueue[data.craftingQueue.length - 1] };
}

function getCraftingQueue(userId) {
  const data = getUserEconomyData(userId);
  const now = Date.now();
  const queue = [];

  for (const craft of data.craftingQueue) {
    const elapsed = now - craft.startedAt;
    const progress = Math.min(100, Math.floor((elapsed / craft.duration) * 100));
    const status = progress >= 100 ? 'ready' : 'crafting';
    queue.push({ ...craft, progress, status });
  }
  return queue;
}

function collectCrafting(userId, craftId) {
  const data = getUserEconomyData(userId);
  const index = data.craftingQueue.findIndex(c => c.id === craftId);
  if (index === -1) return { ok: false, reason: 'craft_not_found' };

  const craft = data.craftingQueue[index];
  const now = Date.now();
  const elapsed = now - craft.startedAt;

  if (elapsed < craft.duration) return { ok: false, reason: 'not_ready' };

  const recipe = CRAFTING_RECIPES[craft.recipeKey];
  addItemToInventory(userId, craft.recipeKey, craft.resultAmount);

  data.craftingQueue.splice(index, 1);
  updateUserEconomyData(userId, data);

  return { ok: true, product: craft.recipeKey, amount: craft.resultAmount, recipe: craft.name };
}

function getUserQuests(userId) {
  const data = getUserEconomyData(userId);
  const now = Date.now();
  const dayStart = new Date(now).setHours(0, 0, 0, 0);
  const weekStart = dayStart - (new Date(now).getDay() * 86400000);

  const dailyQuests = [];
  const weeklyQuests = [];

  for (const quest of QUESTS.daily) {
    const progress = data.quests[quest.id] || { progress: 0, claimed: false, date: dayStart };
    if (progress.date !== dayStart) {
      progress.progress = 0;
      progress.claimed = false;
      progress.date = dayStart;
    }
    dailyQuests.push({ ...quest, progress: progress.progress, claimed: progress.claimed });
  }

  for (const quest of QUESTS.weekly) {
    const progress = data.quests[quest.id] || { progress: 0, claimed: false, week: weekStart };
    if (progress.week !== weekStart) {
      progress.progress = 0;
      progress.claimed = false;
      progress.week = weekStart;
    }
    weeklyQuests.push({ ...quest, progress: progress.progress, claimed: progress.claimed });
  }

  return { daily: dailyQuests, weekly: weeklyQuests };
}

function matchesQuest(target, questType, extraData) {
  if (target.type !== questType) return false;
  if (target.item && target.item !== extraData.item) return false;
  return true;
}

function updateQuestProgress(userId, questType, amount = 1, extraData = {}) {
  const data = getUserEconomyData(userId);
  const now = Date.now();
  const dayStart = new Date(now).setHours(0, 0, 0, 0);
  const weekStart = dayStart - (new Date(now).getDay() * 86400000);
  let updated = false;

  for (const quest of QUESTS.daily) {
    if (matchesQuest(quest.target, questType, extraData)) {
      const progress = data.quests[quest.id] || { progress: 0, claimed: false, date: dayStart };
      if (progress.date !== dayStart) {
        progress.progress = 0;
        progress.claimed = false;
        progress.date = dayStart;
      }
      if (!progress.claimed) {
        progress.progress = Math.min(quest.target.count || 999, progress.progress + amount);
        data.quests[quest.id] = progress;
        updated = true;
      }
    }
  }

  for (const quest of QUESTS.weekly) {
    if (matchesQuest(quest.target, questType, extraData)) {
      const progress = data.quests[quest.id] || { progress: 0, claimed: false, week: weekStart };
      if (progress.week !== weekStart) {
        progress.progress = 0;
        progress.claimed = false;
        progress.week = weekStart;
      }
      if (!progress.claimed) {
        progress.progress = Math.min(quest.target.count || 999, progress.progress + amount);
        data.quests[quest.id] = progress;
        updated = true;
      }
    }
  }

  // Update achievements too when progress updates
  if (questType === 'harvest') checkAchievement(userId, 'harvest_total', amount);
  if (questType === 'craft') checkAchievement(userId, 'craft_total', amount);

  if (updated) updateUserEconomyData(userId, data);
}

function claimQuestReward(userId, questId, isWeekly = false) {
  const data = getUserEconomyData(userId);
  const questList = isWeekly ? QUESTS.weekly : QUESTS.daily;
  const quest = questList.find(q => q.id === questId);
  if (!quest) return { ok: false, reason: 'quest_not_found' };

  const now = Date.now();
  const dayStart = new Date(now).setHours(0, 0, 0, 0);
  const weekStart = dayStart - (new Date(now).getDay() * 86400000);
  const progressKey = isWeekly ? 'week' : 'date';
  const progressStart = isWeekly ? weekStart : dayStart;

  const progress = data.quests[questId] || { progress: 0, claimed: false, [progressKey]: progressStart };
  if (progress[progressKey] !== progressStart) return { ok: false, reason: 'quest_expired' };
  if (progress.progress < (quest.target.count || 1)) return { ok: false, reason: 'not_completed' };
  if (progress.claimed) return { ok: false, reason: 'already_claimed' };

  progress.claimed = true;
  data.quests[questId] = progress;
  updateUserEconomyData(userId, data);

  const user = findUser(userId);
  if (user) {
    const [docId, userData] = user;
    const newMoney = (userData.money || 0) + (quest.reward.money || 0);
    const newDiamond = (userData.diamond || 0) + (quest.reward.diamond || 0);
    updateUser(docId, { money: newMoney, diamond: newDiamond });
  }

  return { ok: true, reward: quest.reward };
}

// ==================== DAILY LOGIN & STREAK SYSTEM ====================

const DAILY_LOGIN_REWARDS = [
  { day: 1, money: 1000, diamond: 1, xp: 50, item: null, item_amount: 0 },
  { day: 2, money: 2000, diamond: 1, xp: 50, item: null, item_amount: 0 },
  { day: 3, money: 3000, diamond: 2, xp: 100, item: 'potion_health', item_amount: 1 },
  { day: 4, money: 4000, diamond: 2, xp: 100, item: null, item_amount: 0 },
  { day: 5, money: 5000, diamond: 3, xp: 150, item: 'animal_feed_chicken', item_amount: 5 },
  { day: 6, money: 7500, diamond: 3, xp: 200, item: 'fertilizer', item_amount: 3 },
  { day: 7, money: 10000, diamond: 5, xp: 300, item: 'special_ticket', item_amount: 1 },
];

function getDailyLoginInfo(userId) {
  const data = getFullUserEconomyData(userId);
  const now = Date.now();
  const dayStart = new Date(now).setHours(0, 0, 0, 0);
  const wibOffset = 7 * 60 * 60 * 1000; // WIB = UTC+7
  const wibDayStart = dayStart - wibOffset;

  const lastLogin = data.last_daily_login || 0;
  const streak = data.daily_login_streak || 0;

  // Check if already claimed today (WIB timezone)
  const alreadyClaimed = lastLogin >= wibDayStart;

  // Calculate current streak day (1-7, then repeats)
  const nextDay = alreadyClaimed ? streak : ((streak % 7) + 1);
  const reward = DAILY_LOGIN_REWARDS[nextDay - 1];

  return {
    streak,
    alreadyClaimed,
    nextReward: reward,
    nextDay: nextDay,
    canClaim: !alreadyClaimed,
  };
}

function claimDailyLogin(userId) {
  const info = getDailyLoginInfo(userId);
  if (info.alreadyClaimed) {
    return { ok: false, reason: 'already_claimed', info };
  }

  const reward = info.nextReward;
  const data = getUserEconomyData(userId);
  const now = Date.now();
  const dayStart = new Date(now).setHours(0, 0, 0, 0);
  const wibOffset = 7 * 60 * 60 * 1000;
  const wibDayStart = dayStart - wibOffset;

  // Update streak: if last login was yesterday (WIB), increment; else reset to 1
  const lastLogin = data.last_daily_login || 0;
  const yesterdayWibStart = wibDayStart - 86400000;

  let newStreak = 1;
  if (lastLogin >= yesterdayWibStart && lastLogin < wibDayStart) {
    newStreak = (data.daily_login_streak || 0) + 1;
    if (newStreak > 7) newStreak = 1; // Reset after day 7
  }

  // Apply rewards
  const user = findUser(userId);
  if (!user) return { ok: false, reason: 'user_not_found' };
  const [docId, userData] = user;

  const newMoney = (userData.money || 0) + (reward.money || 0);
  const newDiamond = (userData.diamond || 0) + (reward.diamond || 0);
  const newXp = (data.xp || 0) + (reward.xp || 0);
  const newLevel = calculateLevelFromXp(newXp);

  const result = runTransaction(() => {
    const db = getDb();
    db.prepare('UPDATE users SET money = ?, diamond = ?, updated_at = ? WHERE id = ?')
      .run(newMoney, newDiamond, new Date().toISOString(), docId);

    if (reward.item && reward.item_amount > 0) {
      addItemToInventory(userId, reward.item, reward.item_amount);
    }
  });

  // Update economy data with new streak, login time, XP, level
  data.last_daily_login = wibDayStart;
  data.daily_login_streak = newStreak;
  data.xp = newXp;
  data.level = newLevel;
  updateUserEconomyData(userId, data);

  return { ok: true, reward, streak: newStreak, newLevel, leveledUp: newLevel > (data.level || 1) };
}

// ==================== ACHIEVEMENT SYSTEM ====================

const ACHIEVEMENTS = {
  first_harvest: {
    id: 'first_harvest',
    name: 'Petani Pemula',
    description: 'Panen pertama kali',
    icon: '🌱',
    target: { type: 'harvest_total', count: 1 },
    reward: { money: 5000, diamond: 2, xp: 100 },
  },
  master_farmer: {
    id: 'master_farmer',
    name: 'Petani Master',
    description: 'Panen total 100 kali',
    icon: '🌾',
    target: { type: 'harvest_total', count: 100 },
    reward: { money: 50000, diamond: 10, xp: 500 },
  },
  animal_lover: {
    id: 'animal_lover',
    name: 'Pecinta Hewan',
    description: 'Memiliki 10 hewan sekaligus',
    icon: '🐄',
    target: { type: 'own_animals', count: 10 },
    reward: { money: 30000, diamond: 5, xp: 300 },
  },
  rich_player: {
    id: 'rich_player',
    name: 'Kaya Raya',
    description: 'Mempunyai 1.000.000 Money',
    icon: '💰',
    target: { type: 'money_total', count: 1000000 },
    reward: { money: 100000, diamond: 20, xp: 1000 },
  },
  diamond_collector: {
    id: 'diamond_collector',
    name: 'Kolektor Berlian',
    description: 'Mempunyai 500 Diamond',
    icon: '💎',
    target: { type: 'diamond_total', count: 500 },
    reward: { money: 200000, diamond: 50, xp: 1000 },
  },
  crafting_master: {
    id: 'crafting_master',
    name: 'Ahli Kerajinan',
    description: 'Crafting 50 item',
    icon: '🔨',
    target: { type: 'craft_total', count: 50 },
    reward: { money: 50000, diamond: 10, xp: 500 },
  },
};

function checkAchievement(userId, type, count = 1) {
  const data = getUserEconomyData(userId);
  const achievements = data.achievements || {};
  let newlyUnlocked = [];

  for (const [achId, ach] of Object.entries(ACHIEVEMENTS)) {
    if (achievements[achId]) continue; // Already unlocked

    if (ach.target.type === type) {
      // Get current progress
      const currentProgress = achievements[achId]?.progress || 0;
      const newProgress = currentProgress + count;

      if (newProgress >= ach.target.count) {
        // Unlock achievement
        achievements[achId] = { unlocked: true, unlockedAt: Date.now(), progress: newProgress };
        newlyUnlocked.push(ach);
      } else {
        // Update progress
        achievements[achId] = { unlocked: false, progress: newProgress };
      }
    }
  }

  if (newlyUnlocked.length > 0) {
    data.achievements = achievements;
    updateUserEconomyData(userId, data);
  }

  return newlyUnlocked;
}

function getUserAchievements(userId) {
  const data = getUserEconomyData(userId);
  const userAchievements = data.achievements || {};
  const result = [];

  for (const [achId, ach] of Object.entries(ACHIEVEMENTS)) {
    const userAch = userAchievements[achId] || { unlocked: false, progress: 0 };
    result.push({
      ...ach,
      unlocked: userAch.unlocked || false,
      progress: userAch.progress || 0,
      unlockedAt: userAch.unlockedAt || null,
    });
  }

  return result;
}

function claimAchievement(userId, achievementId) {
  const data = getUserEconomyData(userId);
  const achievements = data.achievements || {};
  const userAch = achievements[achievementId];

  if (!userAch || !userAch.unlocked) {
    return { ok: false, reason: 'not_unlocked' };
  }
  if (userAch.claimed) {
    return { ok: false, reason: 'already_claimed' };
  }

  const ach = ACHIEVEMENTS[achievementId];
  if (!ach) return { ok: false, reason: 'not_found' };

  const user = findUser(userId);
  if (!user) return { ok: false, reason: 'user_not_found' };
  const [docId, userData] = user;

  const newMoney = (userData.money || 0) + (ach.reward.money || 0);
  const newDiamond = (userData.diamond || 0) + (ach.reward.diamond || 0);
  const newXp = (data.xp || 0) + (ach.reward.xp || 0);
  const newLevel = calculateLevelFromXp(newXp);

  runTransaction(() => {
    const db = getDb();
    db.prepare('UPDATE users SET money = ?, diamond = ?, updated_at = ? WHERE id = ?')
      .run(newMoney, newDiamond, new Date().toISOString(), docId);
  });

  userAch.claimed = true;
  data.achievements = achievements;
  data.xp = newXp;
  data.level = newLevel;
  updateUserEconomyData(userId, data);

  return { ok: true, reward: ach.reward, leveledUp: newLevel > (data.level || 1) };
}

// ==================== EVENT SYSTEM ====================

function getActiveEvents() {
  const db = getDb();
  const now = Date.now();
  const stmt = db.prepare('SELECT * FROM events WHERE is_active = 1 AND start_time <= ? AND end_time >= ?');
  return stmt.all(now, now);
}

function getUserEventProgress(userId) {
  const data = getUserEconomyData(userId);
  return data.eventProgress || {};
}

function updateEventProgress(userId, eventType, count = 1, extraData = {}) {
  const activeEvents = getActiveEvents();
  if (activeEvents.length === 0) return;

  const data = getUserEconomyData(userId);
  const eventProgress = data.eventProgress || {};
  let updated = false;

  for (const event of activeEvents) {
    if (event.target_type !== eventType) continue;
    if (event.target_item && event.target_item !== extraData.item) continue;

    const progress = eventProgress[event.id] || { progress: 0, claimed: false };
    if (progress.claimed) continue;

    progress.progress = Math.min(event.target_count || 999, progress.progress + count);
    eventProgress[event.id] = progress;
    updated = true;
  }

  if (updated) {
    data.eventProgress = eventProgress;
    updateUserEconomyData(userId, data);
  }
}

function claimEventReward(userId, eventId) {
  const data = getUserEconomyData(userId);
  const eventProgress = data.eventProgress || {};
  const progress = eventProgress[eventId];

  if (!progress) return { ok: false, reason: 'no_progress' };
  if (progress.claimed) return { ok: false, reason: 'already_claimed' };

  const activeEvents = getActiveEvents();
  const event = activeEvents.find(e => e.id === eventId);
  if (!event) return { ok: false, reason: 'event_not_found_or_ended' };
  if (progress.progress < (event.target_count || 1)) return { ok: false, reason: 'not_completed' };

  const user = findUser(userId);
  if (!user) return { ok: false, reason: 'user_not_found' };
  const [docId, userData] = user;

  const newMoney = (userData.money || 0) + (event.reward_money || 0);
  const newDiamond = (userData.diamond || 0) + (event.reward_diamond || 0);
  const newXp = (data.xp || 0) + (event.reward_xp || 0);
  const newLevel = calculateLevelFromXp(newXp);

  const rewardItems = safeJsonParse(event.reward_items, {});
  runTransaction(() => {
    const db = getDb();
    db.prepare('UPDATE users SET money = ?, diamond = ?, updated_at = ? WHERE id = ?')
      .run(newMoney, newDiamond, new Date().toISOString(), docId);

    for (const [itemKey, amount] of Object.entries(rewardItems)) {
      addItemToInventory(userId, itemKey, amount);
    }
  });

  progress.claimed = true;
  data.eventProgress = eventProgress;
  data.xp = newXp;
  data.level = newLevel;
  updateUserEconomyData(userId, data);

  return {
    ok: true,
    reward: { money: event.reward_money, diamond: event.reward_diamond, xp: event.reward_xp, items: rewardItems },
    leveledUp: newLevel > (data.level || 1)
  };
}

// Owner functions for event management
function createEvent(eventData) {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT INTO events (id, name, type, description, start_time, end_time, target_type, target_count, target_item, reward_money, reward_diamond, reward_xp, reward_items, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  stmt.run(
    eventData.id,
    eventData.name,
    eventData.type,
    eventData.description || '',
    eventData.start_time,
    eventData.end_time,
    eventData.target_type || null,
    eventData.target_count || 0,
    eventData.target_item || null,
    eventData.reward_money || 0,
    eventData.reward_diamond || 0,
    eventData.reward_xp || 0,
    JSON.stringify(eventData.reward_items || {}),
  );
  return { ok: true, id: eventData.id };
}

function deleteEvent(eventId) {
  const db = getDb();
  const stmt = db.prepare('DELETE FROM events WHERE id = ?');
  stmt.run(eventId);
  return { ok: true };
}

// ==================== XP & LEVEL SYSTEM ====================

function calculateXpForNextLevel(level) {
  // Formula: 100 * level^2 + 500 * level
  return Math.floor(100 * level * level + 500 * level);
}

function calculateLevelFromXp(xp) {
  let level = 1;
  while (true) {
    const xpNeeded = calculateXpForNextLevel(level);
    if (xp < xpNeeded) break;
    level++;
    if (level > 100) break; // Cap at level 100
  }
  return level;
}

function getLevelInfo(userId) {
  const data = getUserEconomyData(userId);
  const xp = data.xp || 0;
  const level = data.level || 1;
  const currentLevelXp = calculateXpForNextLevel(level - 1);
  const nextLevelXp = calculateXpForNextLevel(level);
  const progress = xp - currentLevelXp;
  const needed = nextLevelXp - currentLevelXp;

  return { xp, level, progress, needed, nextLevelXp };
}

function addXp(userId, amount, source = 'game') {
  const data = getUserEconomyData(userId);
  const oldLevel = data.level || 1;
  const newXp = (data.xp || 0) + amount;
  const newLevel = calculateLevelFromXp(newXp);
  const leveledUp = newLevel > oldLevel;

  data.xp = newXp;
  data.level = newLevel;
  updateUserEconomyData(userId, data);

  let levelUpRewards = null;
  if (leveledUp) {
    levelUpRewards = getLevelUpRewards(newLevel);
    // Apply level up rewards
    const user = findUser(userId);
    if (user) {
      const [docId, userData] = user;
      const newMoney = (userData.money || 0) + (levelUpRewards.money || 0);
      const newDiamond = (userData.diamond || 0) + (levelUpRewards.diamond || 0);
      runTransaction(() => {
        const db = getDb();
        db.prepare('UPDATE users SET money = ?, diamond = ?, updated_at = ? WHERE id = ?')
          .run(newMoney, newDiamond, new Date().toISOString(), docId);
        for (const [itemKey, amount] of Object.entries(levelUpRewards.items || {})) {
          addItemToInventory(userId, itemKey, amount);
        }
      });
    }
  }

  return { xp: newXp, level: newLevel, leveledUp, levelUpRewards };
}

function getLevelUpRewards(level) {
  const rewards = {
    2: { money: 5000, diamond: 1, xp: 0, items: { seed_carrot: 5 } },
    3: { money: 10000, diamond: 2, xp: 0, items: { animal_feed_chicken: 10 } },
    4: { money: 15000, diamond: 2, xp: 0, items: { fertilizer: 5 } },
    5: { money: 25000, diamond: 3, xp: 0, items: { potion_health: 2, tool_watering: 1 } },
    10: { money: 50000, diamond: 5, xp: 0, items: { coop_basic: 1, seed_corn: 10 } },
    15: { money: 100000, diamond: 10, xp: 0, items: { xp_booster_small: 1, seed_wheat: 10 } },
    20: { money: 200000, diamond: 20, xp: 0, items: { coop_advanced: 1, rare_item_golden_egg: 1 } },
    25: { money: 300000, diamond: 30, xp: 0, items: { xp_booster_medium: 1, seed_tomato: 10 } },
    30: { money: 500000, diamond: 50, xp: 0, items: { diamond_cow: 1, harvest_booster: 2 } },
    40: { money: 1000000, diamond: 100, xp: 0, items: { coop_premium: 1, xp_booster_large: 1 } },
    50: { money: 2000000, diamond: 200, xp: 0, items: { rare_item_golden_feather: 1, seed_rare: 5 } },
  };

  // Default reward for levels not specified
  if (!rewards[level]) {
    return {
      money: Math.floor(1000 * level),
      diamond: Math.floor(level / 5),
      xp: 0,
      items: {}
    };
  }
  return rewards[level];
}

function getUserProfile(userId) {
  const user = findUser(userId);
  if (!user) return null;
  const [docId, userData] = user;
  const economyData = getUserEconomyData(userId);
  const fullEconData = getFullUserEconomyData(userId);

  return {
    id: docId,
    username: getDisplayName(docId), // Gunakan fungsi terpusat untuk nama tampilan
    money: userData.money,
    diamond: userData.diamond,
    level: fullEconData.level || 1,
    xp: fullEconData.xp || 0,
    inventory: getInventory(userId),
    animals: getAnimals(userId),
    farms: getFarms(userId),
    craftingQueue: getCraftingQueue(userId),
    quests: getUserQuests(userId),
    coopCapacity: getCoopCapacity(economyData),
    farmSlots: getFarmSlots(economyData),
    dailyLoginStreak: fullEconData.daily_login_streak || 0,
    lastDailyLogin: fullEconData.last_daily_login || 0,
  };
}

function initializeEconomyTables() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_economy (
      user_id TEXT PRIMARY KEY,
      inventory TEXT DEFAULT '{}',
      animals TEXT DEFAULT '{}',
      farms TEXT DEFAULT '{}',
      crafting_queue TEXT DEFAULT '[]',
      quests TEXT DEFAULT '{}',
      last_daily_quest INTEGER DEFAULT 0,
      last_weekly_quest INTEGER DEFAULT 0,
      last_daily_login INTEGER DEFAULT 0,
      daily_login_streak INTEGER DEFAULT 0,
      achievements TEXT DEFAULT '{}',
      xp INTEGER DEFAULT 0,
      level INTEGER DEFAULT 1,
      event_progress TEXT DEFAULT '{}',
      last_event_claim INTEGER DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS market_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_id TEXT NOT NULL,
      seller_id TEXT NOT NULL,
      item_key TEXT NOT NULL,
      amount INTEGER NOT NULL,
      price INTEGER NOT NULL,
      currency TEXT NOT NULL,
      status TEXT DEFAULT 'completed',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS player_market (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id TEXT NOT NULL,
      item_key TEXT NOT NULL,
      amount INTEGER NOT NULL,
      price INTEGER NOT NULL,
      currency TEXT NOT NULL,
      status TEXT DEFAULT 'active',
      created_at TEXT DEFAULT (datetime('now')),
      expires_at INTEGER,
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      description TEXT,
      start_time INTEGER NOT NULL,
      end_time INTEGER NOT NULL,
      target_type TEXT,
      target_count INTEGER DEFAULT 0,
      target_item TEXT,
      reward_money INTEGER DEFAULT 0,
      reward_diamond INTEGER DEFAULT 0,
      reward_xp INTEGER DEFAULT 0,
      reward_items TEXT DEFAULT '{}',
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Migrasi kolom lama ke baru jika belum ada
  const columns = db.prepare('PRAGMA table_info(user_economy)').all().map(c => c.name);
  const newColumns = {
    last_daily_login: 'INTEGER DEFAULT 0',
    daily_login_streak: 'INTEGER DEFAULT 0',
    achievements: "TEXT DEFAULT '{}'",
    xp: 'INTEGER DEFAULT 0',
    level: 'INTEGER DEFAULT 1',
    event_progress: "TEXT DEFAULT '{}'",
    last_event_claim: 'INTEGER DEFAULT 0',
  };
  for (const [col, def] of Object.entries(newColumns)) {
    if (!columns.includes(col)) {
      db.exec(`ALTER TABLE user_economy ADD COLUMN ${col} ${def}`);
    }
  }
}

initializeEconomyTables();

setInterval(updateAnimalProduction, 60000);

export {
  MARKET_ITEMS,
  CRAFTING_RECIPES,
  QUESTS,
  DAILY_LOGIN_REWARDS,
  ACHIEVEMENTS,
  getMarketItem,
  getAllMarketItems,
  getMarketItemsByCategory,
  getUserEconomyData,
  getFullUserEconomyData,
  updateUserEconomyData,
  addItemToInventory,
  removeItemFromInventory,
  getInventory,
  buyItem,
  sellItem,
  addAnimal,
  getAnimals,
  feedAnimal,
  collectAnimalProduct,
  updateAnimalProduction,
  addFarm,
  getFarms,
  waterFarm,
  fertilizeFarm,
  harvestFarm,
  startCrafting,
  getCraftingQueue,
  collectCrafting,
  getUserQuests,
  updateQuestProgress,
  claimQuestReward,
  getUserProfile,
  initializeEconomyTables,
  // Daily Login
  getDailyLoginInfo,
  claimDailyLogin,
  // Achievements
  checkAchievement,
  getUserAchievements,
  claimAchievement,
  // Events
  getActiveEvents,
  getUserEventProgress,
  updateEventProgress,
  claimEventReward,
  createEvent,
  deleteEvent,
  // XP & Level
  calculateXpForNextLevel,
  calculateLevelFromXp,
  getLevelInfo,
  addXp,
  getLevelUpRewards,
};