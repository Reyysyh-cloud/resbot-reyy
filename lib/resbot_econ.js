import { getDb, runTransaction, safeJsonParse, toJson, initDatabase } from './database.js';
import { updateUser, findUser, resolveUserAny, getDisplayName } from './users.js';

initDatabase();

// user_economy.user_id mengacu ke users.id (docId), sedangkan pemanggil memberi LID/nomor.
// Id yang sudah docId tidak ditemukan resolveUserAny, jadi dipakai apa adanya.
const idEkonomi = (id) => resolveUserAny(id)?.[0] ?? id;

// ==================== INDONESIAN NAME TRANSLATION MAP ====================
// Maps Indonesian display names to internal item keys
// Internal IDs (keys) must be preserved for database compatibility
const INDONESIAN_NAME_MAP = {
  // Currency
  uang: 'money',
  uang_ki: 'money',
  dolar: 'diamond',
  diamond: 'diamond',
  voucher: 'voucher',
  'tiket khusus': 'special_ticket',
  'voucher diamond': 'voucher',

  // Seeds - TANI
  'bibit padi': 'seed_rice',
  'bibit wortel': 'seed_carrot',
  'bibit jagung': 'seed_corn',
  'bibit gandum': 'seed_wheat',
  'bibit tomat': 'seed_tomato',
  'bibit cabai': 'seed_chili',
  'bibit stroberi': 'seed_strawberry',
  'bibit semangka': 'seed_watermelon',
  'bibit langka': 'seed_rare',

  // Fertilizer
 pupuk: 'fertilizer',

  // Tools
  cangkul: 'tool_hoe',
  kapak: 'tool_axe',
  penyiram: 'tool_watering',
  pancing: 'tool_fishing',
  keranjang: 'tool_basket',

  // Coop items
  'kandang dasar': 'coop_basic',
  'kandang lanjutan': 'coop_advanced',
  'kandang premium': 'coop_premium',

  // Animal feeds
  'pakan ayam': 'animal_feed_chicken',
  'pakan sapi': 'animal_feed_cow',
  'pakan kelinci': 'animal_feed_rabbit',

  // Potions
  'potion kesehatan': 'potion_health',
  'ramuan xp': 'potion_xp',

  // XP Boosters
  'xp booster kecil': 'xp_booster_small',
  'xp booster sedang': 'xp_booster_medium',
  'xp booster besar': 'xp_booster_large',

  // Rare items
  'telur emas': 'rare_item_golden_egg',
  'bulu emas': 'rare_item_golden_feather',

  // Harvest booster
  'peningkat panen': 'harvest_booster',

  // Crafting ingredients (internal keys remain, but user can use Indonesian)
  susu: 'milk',
  telur: 'egg',
  tepung: 'wheat',
  jagung: 'corn',
  keju: 'cheese',
  'kain wol': 'wool_fabric',
  'makanan panggang': 'baked_goods',

  // Animal names (for commands)
  ayam: 'chicken',
  bebek: 'duck',
  sapi: 'cow',
  kambing: 'goat',
  domba: 'sheep',
  kelinci: 'rabbit',
  'ayam emas': 'golden_chicken',
  'sapi berlian': 'diamond_cow',

  // Mining materials
  'batu bara': 'material_coal',
  'batubara': 'material_coal',
  besi: 'material_iron',
  emas: 'material_gold',
  berlian: 'material_diamond',
  zamrud: 'material_emerald',
  netherite: 'material_netherite',
  redstone: 'material_redstone',
  lapis: 'material_lapis',
  'lapis lazuli': 'material_lapis',
  tembaga: 'material_copper',

  // Pickaxes (Beliung)
  'beliung kayu': 'pickaxe_wood',
  'beliung batu': 'pickaxe_stone',
  'beliung besi': 'pickaxe_iron',
  'beliung berlian': 'pickaxe_diamond',
  'beliung netherite': 'pickaxe_netherite',
  'pickaxe kayu': 'pickaxe_wood',
  'pickaxe batu': 'pickaxe_stone',
  'pickaxe besi': 'pickaxe_iron',
  'pickaxe berlian': 'pickaxe_diamond',
  'pickaxe netherite': 'pickaxe_netherite',

  // Pickaxe repair kits
  'kit perbaikan kayu': 'repair_kit_wood',
  'kit perbaikan batu': 'repair_kit_stone',
  'kit perbaikan besi': 'repair_kit_iron',
  'kit perbaikan berlian': 'repair_kit_diamond',
  'kit perbaikan netherite': 'repair_kit_netherite',
  'repair kit kayu': 'repair_kit_wood',
  'repair kit batu': 'repair_kit_stone',
  'repair kit besi': 'repair_kit_iron',
  'repair kit berlian': 'repair_kit_diamond',
  'repair kit netherite': 'repair_kit_netherite',
};

// Reverse map: internal keys to Indonesian display names
const INDONESIAN_DISPLAY_MAP = {
  money: 'Uang',
  diamond: 'Diamond',
  seed_rice: 'Bibit Padi',
  seed_carrot: 'Bibit Wortel',
  seed_corn: 'Bibit Jagung',
  seed_wheat: 'Bibit Gandum',
  seed_tomato: 'Bibit Tomat',
  seed_chili: 'Bibit Cabai',
  seed_strawberry: 'Bibit Stroberi',
  seed_watermelon: 'Bibit Semangka',
  seed_rare: 'Bibit Langka',
  fertilizer: 'Pupuk',
  tool_hoe: 'Cangkul',
  tool_axe: 'Kapak',
  tool_watering: 'Penyiram',
  tool_fishing: 'Pancing',
  tool_basket: 'Keranjang',
  coop_basic: 'Kandang Dasar',
  coop_advanced: 'Kandang Lanjutan',
  coop_premium: 'Kandang Premium',
  animal_feed_chicken: 'Pakan Ayam',
  animal_feed_cow: 'Pakan Sapi',
  animal_feed_rabbit: 'Pakan Kelinci',
  potion_health: 'Potion Kesehatan',
  potion_xp: 'Ramuan XP',
  xp_booster_small: 'XP Booster Kecil',
  xp_booster_medium: 'XP Booster Sedang',
  xp_booster_large: 'XP Booster Besar',
  rare_item_golden_egg: 'Telur Emas',
  rare_item_golden_feather: 'Bulu Emas',
  harvest_booster: 'Peningkat Panen',
  special_ticket: 'Tiket Khusus',
  cheese: 'Keju',
  flour: 'Tepung',
  corn_feed: 'Pakan Jagung',
  processed_egg: 'Telur Olahan',
  baked_goods: 'Makanan Panggang',
  wool_fabric: 'Kain Wol',
  xp: 'XP',
  money: 'Uang',
  diamond: 'Diamond',

  // Mining materials
  material_coal: 'Batu Bara',
  material_iron: 'Besi',
  material_gold: 'Emas',
  material_diamond: 'Berlian',
  material_emerald: 'Zamrud',
  material_netherite: 'Netherite',
  material_redstone: 'Redstone',
  material_lapis: 'Lapis Lazuli',
  material_copper: 'Tembaga',

  // Pickaxes (Beliung)
  pickaxe_wood: 'Beliung Kayu',
  pickaxe_stone: 'Beliung Batu',
  pickaxe_iron: 'Beliung Besi',
  pickaxe_diamond: 'Beliung Berlian',
  pickaxe_netherite: 'Beliung Netherite',

  // Pickaxe repair kits
  repair_kit_wood: 'Kit Perbaikan Kayu',
  repair_kit_stone: 'Kit Perbaikan Batu',
  repair_kit_iron: 'Kit Perbaikan Besi',
  repair_kit_diamond: 'Kit Perbaikan Berlian',
  repair_kit_netherite: 'Kit Perbaikan Netherite',
};

// Helper function: Convert Indonesian name to internal key
function indonesianToKey(indonesianName) {
  if (!indonesianName) return null;
  const lower = indonesianName.toLowerCase().trim();
  const normalized = lower.replace(/_/g, ' ');

  // 1. Exact match in map (highest priority)
  if (INDONESIAN_NAME_MAP[lower]) {
    return INDONESIAN_NAME_MAP[lower];
  }
  if (INDONESIAN_NAME_MAP[normalized]) {
    return INDONESIAN_NAME_MAP[normalized];
  }

  // 2. Try matching with word boundaries to avoid greedy partial matches
  // Only match if the input is a complete word in the map key
  // e.g., "xp booster kecil" should NOT match "ramuan xp" even though "xp" is in both
  for (const [key, value] of Object.entries(INDONESIAN_NAME_MAP)) {
    // Check if the full normalized input matches a key exactly or is a word-boundary substring
    const keyLower = key.toLowerCase();
    const keyNormalized = keyLower.replace(/_/g, ' ');

    // Check if input equals the key (word for word)
    if (normalized === keyNormalized || normalized === keyLower) {
      return value;
    }

    // Check if all words in input match words in key (exact word match, not substring)
    const inputWords = normalized.split(/\s+/);
    const keyWords = keyNormalized.split(/\s+/);
    if (inputWords.length <= keyWords.length) {
      const allMatch = inputWords.every(w => keyWords.includes(w));
      if (allMatch && inputWords.length > 1) { // Multi-word input needs all words to match
        return value;
      }
    }
  }

  // 3. Single-word partial match fallback (for simple names like "padi" -> "seed_rice")
  // Only if input is a single word
  const singleWords = normalized.split(/\s+/);
  if (singleWords.length === 1) {
    const word = singleWords[0];
    for (const [key, value] of Object.entries(INDONESIAN_NAME_MAP)) {
      const keyLower = key.toLowerCase();
      const keyNormalized = keyLower.replace(/_/g, ' ');
      if (keyNormalized.includes(word) || keyLower.includes(word)) {
        return value;
      }
    }
  }

  return null;
}

// Helper function: Convert internal key to Indonesian display name
function keyToIndonesianDisplay(key) {
  return INDONESIAN_DISPLAY_MAP[key] || key;
}

// Helper function: Get human-readable Indonesian name for display
function getIndonesianItemName(key) {
  const item = getMarketItem(key);
  if (!item) return key;
  // Use the item's own name if it has one, otherwise use the map
  if (item.name) {
    // Check if the item's name is already Indonesian or internal
    const lowerName = item.name.toLowerCase();
    // If the name looks like internal key format, use display map
    if (!/^[\w\s]+$/.test(lowerName) || INDONESIAN_DISPLAY_MAP[key]) {
      return item.name; // Keep original name
    }
  }
  return INDONESIAN_DISPLAY_MAP[key] || item.name || key;
}

// Helper: Try to resolve an item key from text that might be Indonesian
function resolveItemKeyFromText(text) {
  if (!text) return null;

  // Try direct Indonesian name mapping
  const key = indonesianToKey(text);
  if (key) return key;

  // Try to find the key in MARKET_ITEMS by checking all item names
  for (const category of Object.values(MARKET_ITEMS)) {
    for (const [mk, item] of Object.entries(category)) {
      if (item.name.toLowerCase() === text.toLowerCase()) {
        return mk; // Exact name match
      }
      if (item.name.toLowerCase().includes(text.toLowerCase())) {
        // Could be partial match, but prefer exact
        // Only return if we haven't found a better match
      }
    }
  }

  return null;
}

// ==================== QUESTS ====================

// Daily and weekly quest definitions
// Each quest has: id, name, description, target (type, count), reward (money, diamond, xp, items)
const QUESTS = {
  daily: [
    {
      id: 'panen_harian',
      name: 'Petani Harian',
      description: 'Panen tanaman 1 kali',
      target: { type: 'harvest', count: 1 },
      reward: { money: 500, diamond: 1, xp: 10 }
    },
    {
      id: 'tanam_bibit',
      name: 'Menanam Bibit',
      description: 'Tanam bibit 1 kali',
      target: { type: 'plant', count: 1 },
      reward: { money: 300, diamond: 1, xp: 10 }
    },
    {
      id: 'kumpulkan_uang',
      name: 'Penabung Rajin',
      description: 'Kumpulkan total 10.000 Money',
      target: { type: 'money', count: 10000 },
      reward: { money: 1000, diamond: 1, xp: 20 }
    },
    {
      id: 'beli_item',
      name: 'Pembeli Setia',
      description: 'Beli item dari market 1 kali',
      target: { type: 'buy', count: 1 },
      reward: { money: 500, diamond: 0.5, xp: 10 }
    },
    {
      id: 'siram_tanah',
      name: 'Penyiram Tanaman',
      description: 'Siram tanaman 3 kali',
      target: { type: 'water', count: 3 },
      reward: { money: 300, diamond: 0.5, xp: 15 }
    },
    {
      id: 'pupuk_tanah',
      name: 'Petani Pupuk',
      description: 'Beri pupuk 2 kali',
      target: { type: 'fertilize', count: 2 },
      reward: { money: 300, diamond: 0.5, xp: 15 }
    },
    {
      id: 'panen_hewan',
      name: 'Peternak Harian',
      description: 'Panen hasil hewan 1 kali',
      target: { type: 'collect', count: 1 },
      reward: { money: 400, diamond: 1, xp: 15 }
    },
    {
      id: 'kasihmakan_hewan',
      name: 'Pemberi Makan',
      description: 'Beri makan hewan 2 kali',
      target: { type: 'feed', count: 2 },
      reward: { money: 400, diamond: 0.5, xp: 15 }
    },
    {
      id: 'craft_item',
      name: 'Pengrajin Harian',
      description: 'Craft item 1 kali',
      target: { type: 'craft', count: 1 },
      reward: { money: 400, diamond: 0.5, xp: 20 }
    },
    {
      id: 'check_in',
      name: 'Check-in Harian',
      description: 'Login dan cek quest harian',
      target: { type: 'checkin', count: 1 },
      reward: { money: 200, diamond: 0.5, xp: 10 }
    },
  ],
  weekly: [
    {
      id: 'panen_besar',
      name: 'Panen Besar Mingguan',
      description: 'Panen total 5 kali',
      target: { type: 'harvest', count: 5 },
      reward: { money: 5000, diamond: 5, xp: 100 }
    },
    {
      id: 'tanam_banyak',
      name: 'Menanam Banyak',
      description: 'Tanam bibit total 3 kali',
      target: { type: 'plant', count: 3 },
      reward: { money: 3000, diamond: 3, xp: 80 }
    },
    {
      id: 'uang_besar',
      name: 'Kaya Raya Mingguan',
      description: 'Kumpulkan total 50.000 Money',
      target: { type: 'money', count: 50000 },
      reward: { money: 10000, diamond: 5, xp: 150 }
    },
    {
      id: 'craft_banyak',
      name: 'Pengrajin Ahli',
      description: 'Craft item total 5 kali',
      target: { type: 'craft', count: 5 },
      reward: { money: 2000, diamond: 3, xp: 100 }
    },
    {
      id: 'hewan_banyak',
      name: 'Peternak Rajin',
      description: 'Beri makan hewan total 3 kali',
      target: { type: 'feed', count: 3 },
      reward: { money: 3000, diamond: 3, xp: 80 }
    },
    {
      id: 'quest_streak',
      name: 'Streak Quest 7 Hari',
      description: 'Selesaikan daily quest 7 hari berturut-turut',
      target: { type: 'checkin', count: 7 },
      reward: { money: 5000, diamond: 5, xp: 200 }
    },
    {
      id: 'rare_item',
      name: 'Pemburu Item Langka',
      description: 'Dapatkan 1 item langka (dari craft/voucher/panen)',
      target: { type: 'rare_item', count: 1 },
      reward: { money: 5000, diamond: 5, xp: 150 }
    },
    {
      id: 'all_quests',
      name: 'Penyelesaian Quest',
      description: 'Selesaikan total 10 quest (daily + weekly)',
      target: { type: 'complete_quest', count: 10 },
      reward: { money: 3000, diamond: 3, xp: 100 }
    },
  ],
};

// ==================== END QUESTS ====================

const MARKET_ITEMS = {
  currency: {
    money: { name: 'Uang', emoji: '💰', type: 'currency' },
    diamond: { name: 'Diamond', emoji: '💎', type: 'currency', price_money: 100, sell_price_money: 50 },
    special_ticket: { name: 'Tiket Khusus', emoji: '🎫', type: 'currency', price_money: 50000, price_diamond: 10 },
    voucher: { name: 'Voucher', emoji: '🎁', type: 'currency', price_money: 100000, price_diamond: 20 },
  },
  items: {
    potion_health: { name: 'Potion Kesehatan', emoji: '🧪', type: 'item', category: 'potion', price_money: 500, price_diamond: 2, effect: 'heal_animal', description: 'Memulihkan kesehatan hewan 50%' },
    potion_xp: { name: 'Ramuan XP', emoji: '✨', type: 'item', category: 'potion', price_money: 2000, price_diamond: 5, effect: 'boost_xp', description: 'Meningkatkan XP peternakan/pertanian 2x selama 1 jam' },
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
    tool_hoe: { name: 'Cangkul', emoji: '🪏', type: 'item', category: 'tool_farming', price_money: 5000, price_diamond: 10, durability: 50, description: 'Alat untuk membuka lahan baru' },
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
    // ==================== MINING MATERIALS ====================
    material_coal: { name: 'Batu Bara', emoji: '⚫', type: 'item', category: 'mining_material', price_money: 100, price_diamond: 1, sell_price: 50, description: 'Bahan tambang umum, ditemukan di area Surface' },
    material_iron: { name: 'Besi', emoji: '⚪', type: 'item', category: 'mining_material', price_money: 500, price_diamond: 2, sell_price: 250, description: 'Bahan tambang, ditemukan di area Surface & Cave' },
    material_gold: { name: 'Emas', emoji: '🟡', type: 'item', category: 'mining_material', price_money: 2000, price_diamond: 5, sell_price: 1000, description: 'Bahan tambang langka, ditemukan di area Cave & Deep' },
    material_diamond: { name: 'Berlian', emoji: '💎', type: 'item', category: 'mining_material', price_money: 10000, price_diamond: 20, sell_price: 5000, description: 'Bahan tambang sangat langka, ditemukan di area Deep' },
    material_emerald: { name: 'Zamrud', emoji: '🟢', type: 'item', category: 'mining_material', price_money: 15000, price_diamond: 30, sell_price: 7500, description: 'Bahan tambang legendaris, ditemukan di area Deep & Nether' },
    material_netherite: { name: 'Netherite', emoji: '🔥', type: 'item', category: 'mining_material', price_money: 50000, price_diamond: 100, sell_price: 25000, description: 'Bahan tambang termahal, hanya ditemukan di area Nether' },
    material_redstone: { name: 'Redstone', emoji: '🔴', type: 'item', category: 'mining_material', price_money: 3000, price_diamond: 5, sell_price: 1500, description: 'Bahan tambang, ditemukan di area Cave & Deep' },
    material_lapis: { name: 'Lapis Lazuli', emoji: '🔵', type: 'item', category: 'mining_material', price_money: 4000, price_diamond: 8, sell_price: 2000, description: 'Bahan tambang langka, ditemukan di area Deep' },
    material_copper: { name: 'Tembaga', emoji: '🟤', type: 'item', category: 'mining_material', price_money: 800, price_diamond: 2, sell_price: 400, description: 'Bahan tambang, ditemukan di area Surface & Cave' },
    // ==================== PICKAXES ====================
    pickaxe_wood: { name: 'Beliung Kayu', emoji: '🪵', type: 'item', category: 'pickaxe', price_money: 1000, price_diamond: 2, durability: 60, mining_speed: 1.0, mineable: ['coal', 'copper', 'iron'], required_level: 1, description: 'Beliung dasar, bisa menambang Batu Bara, Tembaga, Besi' },
    pickaxe_stone: { name: 'Beliung Batu', emoji: '🪨', type: 'item', category: 'pickaxe', price_money: 5000, price_diamond: 10, durability: 132, mining_speed: 1.2, mineable: ['coal', 'copper', 'iron', 'gold', 'redstone'], required_level: 5, description: 'Beliung batu, bisa menambang Emas & Redstone' },
    pickaxe_iron: { name: 'Beliung Besi', emoji: '⚒️', type: 'item', category: 'pickaxe', price_money: 25000, price_diamond: 50, durability: 251, mining_speed: 1.5, mineable: ['coal', 'copper', 'iron', 'gold', 'redstone', 'diamond', 'lapis'], required_level: 15, description: 'Beliung besi, bisa menambang Berlian & Lapis' },
    pickaxe_diamond: { name: 'Beliung Berlian', emoji: '💎', type: 'item', category: 'pickaxe', price_money: 100000, price_diamond: 200, durability: 1562, mining_speed: 2.0, mineable: ['coal', 'copper', 'iron', 'gold', 'redstone', 'diamond', 'lapis', 'emerald'], required_level: 30, description: 'Beliung berlian, bisa menambang Zamrud' },
    pickaxe_netherite: { name: 'Beliung Netherite', emoji: '🔥', type: 'item', category: 'pickaxe', price_money: 500000, price_diamond: 500, durability: 2032, mining_speed: 2.5, mineable: ['coal', 'copper', 'iron', 'gold', 'redstone', 'diamond', 'lapis', 'emerald', 'netherite'], required_level: 50, description: 'Beliung terkuat, bisa menambang Netherite' },
    // Pickaxe repair items
    repair_kit_wood: { name: 'Kit Perbaikan Kayu', emoji: '🔧', type: 'item', category: 'pickaxe_repair', price_money: 500, price_diamond: 1, effect: 'repair_wood', description: 'Memulihkan 50 durability Beliung Kayu' },
    repair_kit_stone: { name: 'Kit Perbaikan Batu', emoji: '🔧', type: 'item', category: 'pickaxe_repair', price_money: 2000, price_diamond: 5, effect: 'repair_stone', description: 'Memulihkan 100 durability Beliung Batu' },
    repair_kit_iron: { name: 'Kit Perbaikan Besi', emoji: '🔧', type: 'item', category: 'pickaxe_repair', price_money: 10000, price_diamond: 20, effect: 'repair_iron', description: 'Memulihkan 200 durability Beliung Besi' },
    repair_kit_diamond: { name: 'Kit Perbaikan Berlian', emoji: '🔧', type: 'item', category: 'pickaxe_repair', price_money: 40000, price_diamond: 80, effect: 'repair_diamond', description: 'Memulihkan 500 durability Beliung Berlian' },
    repair_kit_netherite: { name: 'Kit Perbaikan Netherite', emoji: '🔧', type: 'item', category: 'pickaxe_repair', price_money: 200000, price_diamond: 300, effect: 'repair_netherite', description: 'Memulihkan 1000 durability Beliung Netherite' },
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

// ... rest of the file remains unchanged (QUESTS, functions, etc.)
// The key changes are above: the translation map and updated MARKET_ITEMS names

// Keep existing MARKET_ITEMS structure but ensure all display names are Indonesian-ready
// The names above are already in Indonesian format

// Setiap nama tampil item Market otomatis jadi nama yang bisa diketik di .buy/.sell/.pakai (tanpa menimpa alias manual).
for (const grup of Object.values(MARKET_ITEMS)) {
  for (const [key, item] of Object.entries(grup)) {
    const nama = String(item.name || '').toLowerCase().trim();
    if (nama && !INDONESIAN_NAME_MAP[nama]) INDONESIAN_NAME_MAP[nama] = key;
  }
}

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
    // Tidak ikut ditulis oleh updateUserEconomyData, jadi tidak bisa tertimpa data lama.
    landBonus: row.land_bonus || 0,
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
      items.push({ ...marketItem, amount, displayName: getIndonesianItemName(key) });
    } else {
      const crop = cropInfo(key);
      items.push({ key, name: crop?.name || key, emoji: crop?.emoji || '📦', amount, displayName: crop ? `${crop.name} (hasil panen)` : undefined });
    }
  }
  return items;
}

function buyItem(userId, itemKey, amount = 1, useDiamond = false) {
  // RESOLVE: If itemKey is Indonesian name, convert to internal key
  const resolvedKey = indonesianToKey(itemKey) || itemKey;

  const item = getMarketItem(resolvedKey);
  if (!item) return { ok: false, reason: 'item_not_found' };

  const price = useDiamond ? (item.price_diamond || 0) : (item.price_money || 0);
  const currency = useDiamond ? 'diamond' : 'money';

  if (!price || price <= 0) return { ok: false, reason: 'not_purchasable' };

  // Beliung: satu per pemain, sesuai level; naik tingkat lewat .upgradebeliung
  if (item.category === 'pickaxe') {
    if (amount !== 1) return { ok: false, reason: 'only_one' };
    const eco = getUserEconomyData(userId);
    if (eco.level < item.required_level) return { ok: false, reason: 'level_too_low', requiredLevel: item.required_level };
    const owned = Object.keys(PICKAXES).find((k) => eco.inventory[k] > 0);
    if (owned) return { ok: false, reason: 'already_owned', owned };
  }

  const totalPrice = price * amount;
  const user = findUser(userId);
  if (!user) return { ok: false, reason: 'user_not_found' };

  const [docId, userData] = user;
  const currentBalance = userData[currency] || 0;

  if (currentBalance < totalPrice) return { ok: false, reason: 'insufficient_balance', balance: currentBalance, needed: totalPrice };

  // Special handling for buying diamond - add directly to user's diamond balance
  if (resolvedKey === 'diamond') {
    const newDiamond = (userData.diamond || 0) + amount;
    const newMoney = userData.money - totalPrice;

    const result = runTransaction(() => {
      const db = getDb();
      db.prepare('UPDATE users SET money = ?, diamond = ?, updated_at = ? WHERE id = ?')
        .run(newMoney, newDiamond, new Date().toISOString(), docId);
      return { ok: true, newBalance: newDiamond, item: resolvedKey, amount, totalPrice, currency: 'diamond' };
    });

    return result;
  }

  // Inventory is now unlimited - no capacity check needed
  const result = runTransaction(() => {
    const db = getDb();
    const column = currency === 'diamond' ? 'diamond' : 'money';
    const newBalance = currentBalance - totalPrice;
    db.prepare(`UPDATE users SET ${column} = ?, updated_at = ? WHERE id = ?`).run(newBalance, new Date().toISOString(), docId);
    addItemToInventory(userId, resolvedKey, amount);
    if (item.category === 'pickaxe') {
      db.prepare('UPDATE user_economy SET mining_pickaxe = ?, mining_pickaxe_durability = ? WHERE user_id = ?')
        .run(resolvedKey, item.durability, idEkonomi(userId));
    }
    return { ok: true, newBalance, item: resolvedKey, amount, totalPrice, currency };
  });

  return result;
}

// Hasil panen (carrot, rice, ...) bukan item Market. Nilainya = harga jual satu panen penuh (sell_price) dibagi jumlah panen per bibit.
function cropInfo(key) {
  const seed = MARKET_ITEMS.items[`seed_${key}`];
  if (!seed || seed.category !== 'seed') return null;
  return { name: seed.name.replace(/^Bibit\s+/i, ''), emoji: seed.emoji, unitPrice: Math.floor(seed.sell_price / seed.harvest_amount) };
}

function sellCrop(userId, cropKey, amount) {
  const crop = cropInfo(cropKey);
  if (!Number.isInteger(amount) || amount < 1) return { ok: false, reason: 'not_enough_items' };
  const user = findUser(userId);
  if (!user) return { ok: false, reason: 'user_not_found' };
  const [docId, userData] = user;
  const totalPrice = crop.unitPrice * amount;
  const newMoney = (userData.money || 0) + totalPrice;
  const ok = runTransaction(() => {
    if (!removeItemFromInventory(userId, cropKey, amount)) return false;
    getDb().prepare('UPDATE users SET money = ?, updated_at = ? WHERE id = ?').run(newMoney, new Date().toISOString(), docId);
    return true;
  });
  if (!ok) return { ok: false, reason: 'not_enough_items' };
  return { ok: true, item: crop.name, amount, totalPrice, newMoney };
}

function sellItem(userId, itemKey, amount = 1) {
  // RESOLVE: If itemKey is Indonesian name, convert to internal key
  const resolvedKey = indonesianToKey(itemKey) || itemKey;

  // Hasil panen: nama kunci langsung ("carrot"), atau nama Indonesia ("wortel") bila user punya hasil panennya
  // dan tidak menulis "bibit"/"seed" (yang berarti menjual bibit).
  const mentahan = String(itemKey).toLowerCase();
  const cropKey = cropInfo(mentahan)
    ? mentahan
    : resolvedKey.startsWith('seed_') && !/^(bibit|seed)/.test(mentahan) && cropInfo(resolvedKey.slice(5)) &&
        getUserEconomyData(userId).inventory[resolvedKey.slice(5)] > 0
      ? resolvedKey.slice(5)
      : null;
  if (cropKey) return sellCrop(userId, cropKey, amount);

  const item = getMarketItem(resolvedKey);
  if (!item) return { ok: false, reason: 'item_not_found' };

  // Handle diamond selling with sell_price_money (50 money per diamond)
  let sellPrice = 0;
  if (resolvedKey === 'diamond' && item.sell_price_money) {
    sellPrice = item.sell_price_money;
  } else {
    sellPrice = Math.floor((item.price_money || 0) * 0.5);
  }

  if (sellPrice <= 0) return { ok: false, reason: 'cannot_sell' };

  // For currency items (diamond), we need to check user's diamond balance instead of inventory
  if (resolvedKey === 'diamond') {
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

    return { ok: true, item: resolvedKey, amount, totalPrice, newMoney };
  }

  if (!removeItemFromInventory(userId, resolvedKey, amount)) {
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

  return { ok: true, item: resolvedKey, amount, totalPrice, newMoney };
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

  // RESOLVE: If feedKey is Indonesian name, convert to internal key
  const resolvedFeedKey = indonesianToKey(feedKey) || feedKey;

  const feedItem = MARKET_ITEMS.items[resolvedFeedKey];
  if (!feedItem || feedItem.category !== 'animal_feed') return { ok: false, reason: 'invalid_feed' };

  if (!removeItemFromInventory(userId, resolvedFeedKey, 1)) return { ok: false, reason: 'no_feed' };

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
  // Award XP for collecting animal product
  const xpGain = animalType.xp_reward || 10;
  const xpResult = addXp(userId, xpGain, 'collect_animal');
  return { ok: true, product: productKey, amount, animal, xp: xpResult.gained, leveledUp: xpResult.leveledUp, levelUpRewards: xpResult.levelUpRewards };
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

// Satu petak (slot lahan) bisa berisi banyak tanaman: `quantity`. Data lama tanpa quantity dihitung 1.
const farmQty = (farm) => Math.max(1, Math.floor(farm.quantity || 1));
const farmIsReady = (farm, now = Date.now()) =>
  farm.status === 'ready' || (farm.status === 'growing' && now - farm.plantedAt >= farm.growthTime);

function spendFromInventory(data, key, amount) {
  data.inventory[key] -= amount;
  if (data.inventory[key] <= 0) delete data.inventory[key];
}

function addFarm(userId, seedKey, amount = 1, customData = {}) {
  // RESOLVE: If seedKey is Indonesian name, convert to internal key
  const resolvedSeedKey = indonesianToKey(seedKey) || seedKey;

  const seed = MARKET_ITEMS.items[resolvedSeedKey];
  if (!seed || seed.category !== 'seed') return { ok: false, reason: 'invalid_seed' };
  if (!Number.isInteger(amount) || amount < 1) return { ok: false, reason: 'invalid_amount' };

  const data = getUserEconomyData(userId);
  const farmSlots = getFarmSlots(data);
  const currentFarms = Object.keys(data.farms).length;
  if (currentFarms >= farmSlots) return { ok: false, reason: 'no_farm_slot', slots: farmSlots };

  // Cek stok dulu: jika kurang, tidak ada bibit yang terpotong.
  if ((data.inventory[resolvedSeedKey] || 0) < amount) return { ok: false, reason: 'no_seed', removed: 0 };
  // Ubah data yang sama yang disimpan di bawah; memanggil removeItemFromInventory di sini akan ditimpa data lama.
  spendFromInventory(data, resolvedSeedKey, amount);

  // Berapa pun jumlah bibit dalam satu perintah, hanya memakai 1 slot lahan.
  const farmId = `farm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  data.farms[farmId] = {
    seedKey: resolvedSeedKey,
    name: seed.name,
    emoji: seed.emoji,
    quantity: amount,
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
  return { ok: true, farmId, farmIds: [farmId], quantity: amount, farm: data.farms[farmId], farms: data.farms };
}

// Kapasitas = 3 awal + lahan yang dibeli + bonus cangkul (+2 per cangkul).
function getFarmSlots(economyData) {
  let slots = 3 + (economyData.landBonus || 0);
  for (const [key, amount] of Object.entries(economyData.inventory)) {
    if (key === 'tool_hoe') {
      slots += amount * 2;
    }
  }
  return slots;
}

// ---- Beli lahan: harga naik bertahap, Rp5.000 + Rp1.000 untuk setiap lahan yang sudah dibeli ----
const LAND_BASE_PRICE = 5000;
const LAND_PRICE_STEP = 1000;
const landPrice = (bought) => LAND_BASE_PRICE + LAND_PRICE_STEP * bought;
// Jumlah harga `count` lahan berturut-turut mulai dari lahan ke-(bought+1).
const landTotal = (bought, count) => count * LAND_BASE_PRICE + LAND_PRICE_STEP * (count * bought + (count * (count - 1)) / 2);

function getLandInfo(userId) {
  const data = getUserEconomyData(userId);
  const hoes = data.inventory.tool_hoe || 0;
  return {
    slots: getFarmSlots(data),
    used: Object.keys(data.farms).length,
    base: 3,
    bought: data.landBonus,
    hoes,
    hoeBonus: hoes * 2,
    nextPrice: landPrice(data.landBonus),
  };
}

function buyLand(userId, count = 1) {
  if (!Number.isInteger(count) || count < 1 || count > 100000) return { ok: false, reason: 'invalid_amount' };
  const user = findUser(userId);
  if (!user) return { ok: false, reason: 'user_not_found' };
  const [docId, userData] = user;
  const bought = getUserEconomyData(userId).landBonus;
  const totalPrice = landTotal(bought, count);
  if ((userData.money || 0) < totalPrice) {
    return { ok: false, reason: 'insufficient_balance', balance: userData.money || 0, needed: totalPrice };
  }

  const ok = runTransaction(() => {
    const db = getDb();
    // Syarat saldo dicek ulang di SQL supaya dua perintah bersamaan tidak membuat saldo minus.
    const r = db.prepare('UPDATE users SET money = money - ?, updated_at = ? WHERE id = ? AND money >= ?')
      .run(totalPrice, new Date().toISOString(), docId, totalPrice);
    if (!r.changes) return false;
    db.prepare('UPDATE user_economy SET land_bonus = COALESCE(land_bonus, 0) + ? WHERE user_id = ?')
      .run(count, idEkonomi(userId));
    return true;
  });
  if (!ok) return { ok: false, reason: 'insufficient_balance', balance: userData.money || 0, needed: totalPrice };

  const info = getLandInfo(userId);
  return { ok: true, count, totalPrice, newMoney: (userData.money || 0) - totalPrice, ...info };
}

function getFarms(userId) {
  const data = getUserEconomyData(userId);
  const farms = [];
  const now = Date.now();

  for (const [id, farm] of Object.entries(data.farms)) {
    const elapsed = now - farm.plantedAt;
    const progress = Math.min(100, Math.floor((elapsed / farm.growthTime) * 100));
    farms.push({ id, ...farm, quantity: farmQty(farm), progress, status: farmIsReady(farm, now) ? 'ready' : farm.status });
  }
  return farms;
}

// Siram/pupuk memakai 1 alat per tanaman, jadi biaya petak berisi N tanaman = N alat (sama seperti N petak sebelumnya).
// Merawat satu petak pada `data` (belum disimpan). jenis: 'water' | 'fertilizer'.
const RAWAT = {
  water: { given: 'waterGiven', needed: 'waterNeeded', sufficient: 'water_sufficient', none: 'no_water_tool', quest: 'water',
    alat: ['tool_watering', 'water_bucket'] },
  fertilizer: { given: 'fertilizerGiven', needed: 'fertilizerNeeded', sufficient: 'fertilizer_sufficient', none: 'no_fertilizer', quest: 'fertilize',
    alat: ['fertilizer'] },
};

function rawatPetak(data, farmId, jenis) {
  const r = RAWAT[jenis];
  const farm = data.farms[farmId];
  if (!farm) return { ok: false, reason: 'farm_not_found' };
  if (farmIsReady(farm) || farm.status !== 'growing') return { ok: false, reason: 'not_growing' };
  if (farm[r.given] >= farm[r.needed]) return { ok: false, reason: r.sufficient };

  const qty = farmQty(farm);
  const punya = r.alat.reduce((n, k) => n + (data.inventory[k] || 0), 0);
  if (punya < qty) return { ok: false, reason: r.none, have: punya, need: qty };
  let sisa = qty;
  for (const k of r.alat) {
    const pakai = Math.min(data.inventory[k] || 0, sisa);
    if (pakai) { spendFromInventory(data, k, pakai); sisa -= pakai; }
  }

  farm[r.given]++;
  if (farm.waterGiven >= farm.waterNeeded && farm.fertilizerGiven >= farm.fertilizerNeeded) farm.quality = 'good';
  return { ok: true, farm, quantity: qty, used: qty };
}

function rawatSatu(userId, farmId, jenis) {
  const data = getUserEconomyData(userId);
  const res = rawatPetak(data, farmId, jenis);
  if (!res.ok) return res;
  updateUserEconomyData(userId, data);
  updateQuestProgress(userId, RAWAT[jenis].quest, res.quantity);
  return res;
}

// Siram/pupuk banyak petak sekaligus tanpa ID: semua jenis (seedKey null) atau satu jenis tanaman.
function rawatBanyak(userId, jenis, seedKey = null) {
  const data = getUserEconomyData(userId);
  const hasil = { petak: 0, tanaman: 0, used: 0, kurang: 0, cukup: 0, siap: 0, ditemukan: 0, need: 0, have: 0 };
  for (const [id, f] of Object.entries(data.farms)) {
    if (seedKey && f.seedKey !== seedKey) continue;
    hasil.ditemukan++;
    const res = rawatPetak(data, id, jenis);
    if (res.ok) { hasil.petak++; hasil.tanaman += res.quantity; hasil.used += res.used; }
    else if (res.reason === 'not_growing') hasil.siap++;
    else if (res.reason === RAWAT[jenis].sufficient) hasil.cukup++;
    else if (res.reason === RAWAT[jenis].none) { hasil.kurang++; hasil.need = res.need; hasil.have = res.have; }
  }
  if (hasil.petak) {
    updateUserEconomyData(userId, data);
    updateQuestProgress(userId, RAWAT[jenis].quest, hasil.tanaman);
  }
  return { ok: true, ...hasil };
}

const waterFarm = (userId, farmId) => rawatSatu(userId, farmId, 'water');
const fertilizeFarm = (userId, farmId) => rawatSatu(userId, farmId, 'fertilizer');

// Panen satu petak pada `data` (belum disimpan). Mengembalikan hasilnya, atau null bila belum siap.
function panenPetak(data, farmId) {
  const farm = data.farms[farmId];
  // Status 'ready' tidak pernah disimpan ke database, jadi kesiapan dihitung dari waktu tanam.
  if (!farm || !farmIsReady(farm)) return null;

  const bagus = farm.quality === 'good';
  const qty = farmQty(farm);
  const amount = Math.floor(farm.harvestAmount * qty * (bagus ? 1.5 : 1));
  // Extract product name from seed key: seed_rice -> rice, seed_carrot -> carrot, etc.
  const product = farm.seedKey.replace('seed_', '');

  data.inventory[product] = (data.inventory[product] || 0) + amount;
  delete data.farms[farmId];
  return { product, amount, quantity: qty, quality: bagus ? 'Bagus' : 'Biasa', farmId };
}

function harvestFarm(userId, farmId) {
  const data = getUserEconomyData(userId);
  if (!data.farms[farmId]) return { ok: false, reason: 'farm_not_found' };
  const hasil = panenPetak(data, farmId);
  if (!hasil) return { ok: false, reason: 'not_ready' };
  updateUserEconomyData(userId, data);
  // Award XP for harvesting
  const xpGain = Math.floor(10 * (hasil.quantity || 1));
  const xpResult = addXp(userId, xpGain, 'harvest_farm');
  return { ok: true, ...hasil, xp: xpResult.gained, leveledUp: xpResult.leveledUp, levelUpRewards: xpResult.levelUpRewards };
}

// .panenall: semua petak yang sudah siap, satu kali baca dan satu kali simpan.
function harvestAll(userId, seedKey = null) {
  const data = getUserEconomyData(userId);
  const total = Object.values(data.farms).filter((f) => !seedKey || f.seedKey === seedKey).length;
  const rekap = {}; // product -> { amount, petak, tanaman }
  let petak = 0;
  let totalXp = 0;
  for (const id of Object.keys(data.farms)) {
    if (seedKey && data.farms[id].seedKey !== seedKey) continue;
    const h = panenPetak(data, id);
    if (!h) continue;
    const r = (rekap[h.product] ||= { product: h.product, amount: 0, petak: 0, tanaman: 0 });
    r.amount += h.amount; r.petak++; r.tanaman += h.quantity; petak++;
    totalXp += Math.floor(10 * (h.quantity || 1));
  }
  if (!petak) return { ok: false, reason: total ? 'none_ready' : 'no_farms', total };
  updateUserEconomyData(userId, data);
  const hasil = Object.values(rekap);
  for (const r of hasil) updateQuestProgress(userId, 'harvest', r.amount, { item: r.product });
  // Award XP for harvesting all
  const xpResult = addXp(userId, totalXp, 'harvest_all');
  return { ok: true, hasil, petak, belumSiap: total - petak, totalAmount: hasil.reduce((n, r) => n + r.amount, 0), xp: xpResult.gained, leveledUp: xpResult.leveledUp, levelUpRewards: xpResult.levelUpRewards };
}

// .jualpanenall: jual semua hasil panen (item inventory yang berasal dari bibit) sekaligus.
function sellAllCrops(userId) {
  const user = findUser(userId);
  if (!user) return { ok: false, reason: 'user_not_found' };
  const [docId, userData] = user;
  const data = getUserEconomyData(userId);
  const hasil = [];
  let totalPrice = 0;
  let totalAmount = 0;
  for (const [key, amount] of Object.entries(data.inventory)) {
    const crop = amount > 0 && cropInfo(key);
    if (!crop) continue;
    const harga = crop.unitPrice * amount;
    hasil.push({ key, name: crop.name, emoji: crop.emoji, amount, harga });
    totalPrice += harga; totalAmount += amount;
    delete data.inventory[key];
  }
  if (!hasil.length) return { ok: false, reason: 'no_crops' };
  const newMoney = (userData.money || 0) + totalPrice;
  runTransaction(() => {
    updateUserEconomyData(userId, data);
    getDb().prepare('UPDATE users SET money = ?, updated_at = ? WHERE id = ?').run(newMoney, new Date().toISOString(), docId);
  });
  return { ok: true, hasil, totalPrice, totalAmount, newMoney };
}

// Hitung / hapus tanaman di ladang. seedKey null = semua. Bibit tidak dikembalikan; inventory tidak disentuh.
function countFarms(userId, seedKey = null) {
  const data = getUserEconomyData(userId);
  const rekap = {};
  for (const f of Object.values(data.farms)) {
    if (seedKey && f.seedKey !== seedKey) continue;
    const r = (rekap[f.seedKey] ||= { seedKey: f.seedKey, name: f.name, emoji: f.emoji, petak: 0, tanaman: 0 });
    r.petak++; r.tanaman += farmQty(f);
  }
  const jenis = Object.values(rekap);
  return { jenis, petak: jenis.reduce((n, r) => n + r.petak, 0), tanaman: jenis.reduce((n, r) => n + r.tanaman, 0) };
}

function clearFarms(userId, seedKey = null) {
  const data = getUserEconomyData(userId);
  let petak = 0;
  let tanaman = 0;
  for (const [id, f] of Object.entries(data.farms)) {
    if (seedKey && f.seedKey !== seedKey) continue;
    petak++; tanaman += farmQty(f);
    delete data.farms[id];
  }
  if (petak) updateUserEconomyData(userId, data);
  return { petak, tanaman };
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
  // Award XP for crafting
  const xpGain = recipe.xp_reward || 20;
  const xpResult = addXp(userId, xpGain, 'crafting');
  return { ok: true, product: craft.recipeKey, amount: craft.resultAmount, recipe: craft.name, xp: xpResult.gained, leveledUp: xpResult.leveledUp, levelUpRewards: xpResult.levelUpRewards };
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

// Helper function to get quest type from quest id for checkin and other special quests
function getQuestTypeFromId(questId) {
  if (questId === 'check_in' || questId === 'quest_streak') return 'checkin';
  // Map quest IDs to types
  const idToType = {
    'panen_harian': 'harvest',
    'tanam_bibit': 'plant',
    'kumpulkan_uang': 'money',
    'beli_item': 'buy',
    'siram_tanah': 'water',
    'pupuk_tanah': 'fertilize',
    'panen_hewan': 'collect',
    'kasihmakan_hewan': 'feed',
    'craft_item': 'craft',
    'panen_besar': 'harvest',
    'tanam_banyak': 'plant',
    'uang_besar': 'money',
    'craft_banyak': 'craft',
    'hewan_banyak': 'feed',
    'rare_item': 'rare_item',
    'all_quests': 'complete_quest',
  };
  return idToType[questId] || null;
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

  // Also trigger checkin quest progress for daily login
  if (questType === 'checkin') {
    // This will be handled by matchesQuest above since we added target.type = 'checkin' to check_in and quest_streak
  }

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

  // Update checkin quest progress (daily check-in quest)
  updateQuestProgress(userId, 'checkin', 1);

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
  // Satu-satunya tempat pengali booster diterapkan; pemanggil cukup kirim XP dasar.
  const multiplier = getXpMultiplier(userId);
  const gained = Math.floor(amount * multiplier);
  const newXp = (data.xp || 0) + gained;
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

  return { xp: newXp, gained, multiplier, level: newLevel, leveledUp, levelUpRewards };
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

// ==================== XP BOOSTER SYSTEM ====================
// Status booster disimpan di kolom user_economy (active_booster_type, booster_expires_at); tidak lewat updateUserEconomyData agar tidak tertimpa.

const XP_BOOSTERS = {
  potion_xp: { multiplier: 2, duration: 3600000 }, // 1 jam
  xp_booster_small: { multiplier: 2, duration: 3600000 }, // 1 jam
  xp_booster_medium: { multiplier: 3, duration: 10800000 }, // 3 jam
  xp_booster_large: { multiplier: 5, duration: 21600000 }, // 6 jam
};

function formatSisaWaktu(ms) {
  const menit = Math.max(1, Math.ceil(ms / 60000));
  const j = Math.floor(menit / 60);
  const m = menit % 60;
  return j ? `${j} jam${m ? ` ${m} menit` : ''}` : `${m} menit`;
}

// Baris user_economy mentah (membuat barisnya bila belum ada).
function miningRow(userId) {
  getUserEconomyData(userId);
  return getDb().prepare('SELECT * FROM user_economy WHERE user_id = ?').get(idEkonomi(userId));
}

function activateXpBooster(userId, boosterType) {
  const config = XP_BOOSTERS[boosterType];
  if (!config) return { ok: false, reason: 'invalid_booster' };

  const row = miningRow(userId);
  const now = Date.now();
  const aktif = row.active_booster_type && row.booster_expires_at > now;
  if (aktif && row.active_booster_type !== boosterType) {
    return { ok: false, reason: 'booster_active', active: row.active_booster_type, expiresAt: row.booster_expires_at };
  }
  const expiresAt = (aktif ? row.booster_expires_at : now) + config.duration;
  getDb().prepare('UPDATE user_economy SET active_booster_type = ?, booster_expires_at = ? WHERE user_id = ?')
    .run(boosterType, expiresAt, idEkonomi(userId));
  return { ok: true, multiplier: config.multiplier, expiresAt };
}

function getActiveXpBooster(userId) {
  const row = miningRow(userId);
  const now = Date.now();
  const config = XP_BOOSTERS[row.active_booster_type];
  if (config && row.booster_expires_at > now) {
    return { type: row.active_booster_type, multiplier: config.multiplier, expiresAt: row.booster_expires_at, remainingMs: row.booster_expires_at - now };
  }
  if (row.active_booster_type) {
    getDb().prepare("UPDATE user_economy SET active_booster_type = '', booster_expires_at = 0 WHERE user_id = ?").run(idEkonomi(userId));
  }
  return null;
}

function getXpMultiplier(userId) {
  const booster = getActiveXpBooster(userId);
  return booster ? booster.multiplier : 1;
}

// ==================== MINING SYSTEM ====================

const MINING_AREAS = {
  surface: { name: 'Surface', emoji: '🌲', minLevel: 1, cooldown: 5000, materials: ['coal', 'copper', 'iron'], weights: [50, 30, 20], xpBase: 5 },
  cave: { name: 'Gua', emoji: '🕳️', minLevel: 10, cooldown: 8000, materials: ['coal', 'copper', 'iron', 'gold', 'redstone'], weights: [20, 15, 30, 20, 15], xpBase: 15 },
  deep: { name: 'Dalam Bumi', emoji: '🌑', minLevel: 25, cooldown: 12000, materials: ['iron', 'gold', 'redstone', 'diamond', 'lapis'], weights: [15, 20, 15, 30, 20], xpBase: 30 },
  nether: { name: 'Nether', emoji: '🔥', minLevel: 50, cooldown: 20000, materials: ['gold', 'diamond', 'emerald', 'netherite'], weights: [10, 20, 30, 40], xpBase: 60 },
};

const PICKAXES = {
  pickaxe_wood: { name: 'Beliung Kayu', emoji: '🪵', durability: 60, miningSpeed: 1.0, mineable: ['coal', 'copper', 'iron'], requiredLevel: 1 },
  pickaxe_stone: { name: 'Beliung Batu', emoji: '🪨', durability: 132, miningSpeed: 1.2, mineable: ['coal', 'copper', 'iron', 'gold', 'redstone'], requiredLevel: 5 },
  pickaxe_iron: { name: 'Beliung Besi', emoji: '⚒️', durability: 251, miningSpeed: 1.5, mineable: ['coal', 'copper', 'iron', 'gold', 'redstone', 'diamond', 'lapis'], requiredLevel: 15 },
  pickaxe_diamond: { name: 'Beliung Berlian', emoji: '💎', durability: 1562, miningSpeed: 2.0, mineable: ['coal', 'copper', 'iron', 'gold', 'redstone', 'diamond', 'lapis', 'emerald'], requiredLevel: 30 },
  pickaxe_netherite: { name: 'Beliung Netherite', emoji: '🔥', durability: 2032, miningSpeed: 2.5, mineable: ['coal', 'copper', 'iron', 'gold', 'redstone', 'diamond', 'lapis', 'emerald', 'netherite'], requiredLevel: 50 },
};

// Beliung = item inventory (satu per pemain, tingkat tertinggi yang dimiliki). Durability ada di
// kolom mining_pickaxe(+_durability) dan hanya dianggap sah bila mining_pickaxe sama dengan beliung yang dipegang.
const REPAIR_AMOUNTS = { wood: 50, stone: 100, iron: 200, diamond: 500, netherite: 1000 };

function pickaxeState(userId, inventory) {
  const key = Object.keys(PICKAXES).reverse().find((k) => inventory[k] > 0);
  if (!key) return null;
  const row = miningRow(userId);
  const max = PICKAXES[key].durability;
  const durability = row.mining_pickaxe === key ? Math.max(0, Math.min(row.mining_pickaxe_durability ?? max, max)) : max;
  return { key, def: PICKAXES[key], durability, max, row };
}

function mineBlock(userId, areaKey = 'surface') {
  const area = MINING_AREAS[areaKey];
  if (!area) return { ok: false, reason: 'invalid_area' };

  const data = getUserEconomyData(userId);
  if (data.level < area.minLevel) return { ok: false, reason: 'level_too_low', requiredLevel: area.minLevel, areaName: area.name };

  const px = pickaxeState(userId, data.inventory);
  if (!px) return { ok: false, reason: 'no_pickaxe' };
  if (px.durability <= 0) return { ok: false, reason: 'pickaxe_broken', pickaxe: px.key };

  const now = Date.now();
  const wait = (px.row.mining_last_at || 0) + area.cooldown - now;
  if (wait > 0) return { ok: false, reason: 'cooldown', remainingMs: wait };

  const pool = area.materials.map((m, i) => ({ m, w: area.weights[i] })).filter((x) => px.def.mineable.includes(x.m));
  if (!pool.length) return { ok: false, reason: 'pickaxe_cant_mine_area', areaName: area.name, pickaxe: px.key };

  let r = Math.random() * pool.reduce((n, x) => n + x.w, 0);
  let minedMaterial = pool[pool.length - 1].m;
  for (const x of pool) { r -= x.w; if (r <= 0) { minedMaterial = x.m; break; } }

  const amount = Math.max(1, Math.floor(Math.random() * 3 * px.def.miningSpeed) + 1);
  const materialKey = `material_${minedMaterial}`;
  const sisa = px.durability - 1;

  // Semua perubahan satu transaksi; inventory disimpan dari `data` yang baru dibaca (tidak ada penimpaan data lama).
  runTransaction(() => {
    data.inventory[materialKey] = (data.inventory[materialKey] || 0) + amount;
    updateUserEconomyData(userId, data);
    getDb().prepare(`UPDATE user_economy SET mining_pickaxe = ?, mining_pickaxe_durability = ?, mining_last_at = ?,
      mining_total_mined = mining_total_mined + 1, mining_${minedMaterial} = mining_${minedMaterial} + ? WHERE user_id = ?`)
      .run(px.key, sisa, now, amount, idEkonomi(userId));
  });

  updateQuestProgress(userId, 'mine', 1, { area: areaKey, material: minedMaterial });
  updateQuestProgress(userId, 'mining', amount, { item: materialKey });
  const xpResult = addXp(userId, Math.floor(area.xpBase * px.def.miningSpeed), `mining_${areaKey}`);

  const materialInfo = MARKET_ITEMS.items[materialKey];
  return {
    ok: true,
    area: areaKey,
    areaName: area.name,
    areaEmoji: area.emoji,
    material: minedMaterial,
    materialKey,
    materialName: materialInfo?.name || minedMaterial,
    materialEmoji: materialInfo?.emoji || '',
    amount,
    xp: xpResult.gained,
    multiplier: xpResult.multiplier,
    level: xpResult.level,
    leveledUp: xpResult.leveledUp,
    levelUpRewards: xpResult.levelUpRewards,
    pickaxe: px.key,
    pickaxeName: px.def.name,
    pickaxeDurability: sisa,
    pickaxeMaxDurability: px.max,
    cooldown: area.cooldown,
  };
}

function getMiningInfo(userId) {
  const data = getUserEconomyData(userId);
  const px = pickaxeState(userId, data.inventory);
  const row = miningRow(userId);
  const booster = getActiveXpBooster(userId);
  const materials = {};
  for (const m of ['coal', 'copper', 'iron', 'gold', 'redstone', 'diamond', 'lapis', 'emerald', 'netherite']) materials[m] = row[`mining_${m}`] || 0;
  const next = px ? Object.keys(PICKAXES)[Object.keys(PICKAXES).indexOf(px.key) + 1] : null;

  return {
    level: data.level,
    xp: data.xp,
    totalMined: row.mining_total_mined || 0,
    pickaxe: px?.key || null,
    pickaxeName: px?.def.name || null,
    pickaxeEmoji: px?.def.emoji || '',
    pickaxeDurability: px?.durability ?? 0,
    pickaxeMaxDurability: px?.max ?? 0,
    pickaxeSpeed: px?.def.miningSpeed ?? 0,
    mineable: px?.def.mineable || [],
    nextPickaxe: next || null,
    materials,
    activeBooster: booster,
    availableAreas: Object.entries(MINING_AREAS).filter(([, a]) => data.level >= a.minLevel).map(([key, a]) => ({ key, ...a })),
  };
}

// Naik ke tingkat berikutnya: bayar harga beliung berikutnya, beliung lama diganti (atomik).
function upgradePickaxe(userId, useDiamond = false) {
  const data = getUserEconomyData(userId);
  const keys = Object.keys(PICKAXES);
  const cur = keys.find((k) => data.inventory[k] > 0);
  if (!cur) return { ok: false, reason: 'no_pickaxe' };
  const next = keys[keys.indexOf(cur) + 1];
  if (!next) return { ok: false, reason: 'max_tier' };

  try {
    return runTransaction(() => {
      removeItemFromInventory(userId, cur, 1);
      const r = buyItem(userId, next, 1, useDiamond);
      if (!r.ok) throw Object.assign(new Error('upgrade_gagal'), { hasil: r });
      return { ...r, from: cur, pickaxe: next, pickaxeName: PICKAXES[next].name, pickaxeEmoji: PICKAXES[next].emoji, durability: PICKAXES[next].durability };
    });
  } catch (e) {
    if (e.hasil) return e.hasil; // transaksi di-rollback: beliung lama tetap ada
    throw e;
  }
}

// Perbaiki beliung yang dipegang dengan Kit Perbaikan tingkat yang sama dari inventory.
function repairPickaxe(userId) {
  const data = getUserEconomyData(userId);
  const px = pickaxeState(userId, data.inventory);
  if (!px) return { ok: false, reason: 'no_pickaxe' };
  if (px.durability >= px.max) return { ok: false, reason: 'already_full' };

  const tier = px.key.replace('pickaxe_', '');
  const kit = `repair_kit_${tier}`;
  if (!data.inventory[kit]) return { ok: false, reason: 'no_repair_kit', kit };

  const repaired = Math.min(REPAIR_AMOUNTS[tier], px.max - px.durability);
  const durability = px.durability + repaired;
  runTransaction(() => {
    data.inventory[kit] -= 1;
    if (data.inventory[kit] <= 0) delete data.inventory[kit];
    updateUserEconomyData(userId, data);
    getDb().prepare('UPDATE user_economy SET mining_pickaxe = ?, mining_pickaxe_durability = ? WHERE user_id = ?')
      .run(px.key, durability, idEkonomi(userId));
  });
  return { ok: true, pickaxe: px.key, pickaxeName: px.def.name, kit, durability, maxDurability: px.max, repaired };
}

function buyPickaxe(userId, pickaxeKey, useDiamond = false) {
  if (!PICKAXES[pickaxeKey]) return { ok: false, reason: 'invalid_pickaxe' };
  return buyItem(userId, pickaxeKey, 1, useDiamond);
}

function getPickaxeInfo(pickaxeKey) {
  const pickaxe = PICKAXES[pickaxeKey];
  if (!pickaxe) return null;

  const item = MARKET_ITEMS.items[pickaxeKey];
  return {
    key: pickaxeKey,
    name: pickaxe.name,
    emoji: pickaxe.emoji,
    durability: pickaxe.durability,
    miningSpeed: pickaxe.miningSpeed,
    mineable: pickaxe.mineable,
    requiredLevel: pickaxe.requiredLevel,
    priceMoney: item?.price_money || 0,
    priceDiamond: item?.price_diamond || 0,
    description: item?.description || '',
  };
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

// ==================== VOUCHER SYSTEM ====================

// Voucher reward pool with rarity weights
const VOUCHER_REWARDS = [
  // Common rewards (weight: 50%)
  { type: 'money', amount: 5000, weight: 20, name: 'Money 5.000', emoji: '💰' },
  { type: 'money', amount: 10000, weight: 15, name: 'Money 10.000', emoji: '💰' },
  { type: 'diamond', amount: 1, weight: 10, name: 'Diamond 1', emoji: '💎' },
  { type: 'diamond', amount: 2, weight: 5, name: 'Diamond 2', emoji: '💎' },
  { type: 'item', itemKey: 'potion_xp', amount: 1, weight: 10, name: 'Potion XP', emoji: '✨' },
  { type: 'item', itemKey: 'fertilizer', amount: 3, weight: 10, name: 'Pupuk x3', emoji: '💩' },
  { type: 'item', itemKey: 'animal_feed_chicken', amount: 5, weight: 10, name: 'Pakan Ayam x5', emoji: '🌽' },
  { type: 'item', itemKey: 'seed_carrot', amount: 2, weight: 8, name: 'Bibit Wortel x2', emoji: '🥕' },
  { type: 'item', itemKey: 'seed_corn', amount: 2, weight: 8, name: 'Bibit Jagung x2', emoji: '🌽' },
  { type: 'item', itemKey: 'seed_wheat', amount: 1, weight: 5, name: 'Bibit Gandum', emoji: '🌾' },

  // Uncommon rewards (weight: 30%)
  { type: 'money', amount: 25000, weight: 8, name: 'Money 25.000', emoji: '💰' },
  { type: 'diamond', amount: 3, weight: 5, name: 'Diamond 3', emoji: '💎' },
  { type: 'item', itemKey: 'potion_health', amount: 2, weight: 5, name: 'Potion Kesehatan x2', emoji: '🧪' },
  { type: 'item', itemKey: 'seed_tomato', amount: 1, weight: 4, name: 'Bibit Tomat', emoji: '🍅' },
  { type: 'item', itemKey: 'seed_chili', amount: 1, weight: 4, name: 'Bibit Cabai', emoji: '🌶️' },
  { type: 'item', itemKey: 'xp_booster_small', amount: 1, weight: 4, name: 'XP Booster Kecil', emoji: '📈' },
  { type: 'item', itemKey: 'harvest_booster', amount: 1, weight: 3, name: 'Peningkat Panen', emoji: '🌿' },
  { type: 'item', itemKey: 'seed_strawberry', amount: 1, weight: 3, name: 'Bibit Stroberi', emoji: '🍓' },

  // Rare rewards (weight: 15%)
  { type: 'money', amount: 50000, weight: 5, name: 'Money 50.000', emoji: '💰' },
  { type: 'diamond', amount: 5, weight: 3, name: 'Diamond 5', emoji: '💎' },
  { type: 'item', itemKey: 'seed_watermelon', amount: 1, weight: 2, name: 'Bibit Semangka', emoji: '🍉' },
  { type: 'item', itemKey: 'xp_booster_medium', amount: 1, weight: 2, name: 'XP Booster Sedang', emoji: '📊' },
  { type: 'item', itemKey: 'rare_item_golden_egg', amount: 1, weight: 1, name: 'Telur Emas', emoji: '🥚' },
  { type: 'item', itemKey: 'seed_rare', amount: 1, weight: 1, name: 'Bibit Langka', emoji: '🌈' },

  // Epic/Legendary rewards (weight: 5%)
  { type: 'money', amount: 100000, weight: 2, name: 'Money 100.000', emoji: '💰' },
  { type: 'diamond', amount: 10, weight: 1, name: 'Diamond 10', emoji: '💎' },
  { type: 'item', itemKey: 'rare_item_golden_feather', amount: 1, weight: 1, name: 'Bulu Emas', emoji: '🪶' },
  { type: 'item', itemKey: 'xp_booster_large', amount: 1, weight: 1, name: 'XP Booster Besar', emoji: '🚀' },
];

function getRandomVoucherReward() {
  const totalWeight = VOUCHER_REWARDS.reduce((sum, r) => sum + r.weight, 0);
  let random = Math.random() * totalWeight;

  for (const reward of VOUCHER_REWARDS) {
    random -= reward.weight;
    if (random <= 0) {
      return reward;
    }
  }

  // Fallback
  return VOUCHER_REWARDS[0];
}

function useVoucher(userId, count = 1) {
  // Inventory utama (objek terurai), bukan baris mentah DB yang isinya string JSON.
  const voucherCount = getUserEconomyData(userId).inventory.voucher || 0;

  if (voucherCount < count) {
    return { ok: false, reason: 'insufficient_vouchers', have: voucherCount, need: count };
  }

  return runTransaction(() => {
  // Remove vouchers from inventory (item dihapus otomatis jika habis)
  removeItemFromInventory(userId, 'voucher', count);

  const results = [];
  let totalMoney = 0;
  let totalDiamond = 0;
  const itemsReceived = {};

  for (let i = 0; i < count; i++) {
    const reward = getRandomVoucherReward();
    results.push(reward);

    if (reward.type === 'money') {
      totalMoney += reward.amount;
    } else if (reward.type === 'diamond') {
      totalDiamond += reward.amount;
    } else if (reward.type === 'item') {
      itemsReceived[reward.itemKey] = (itemsReceived[reward.itemKey] || 0) + reward.amount;
    }
  }
  // Tulis ke inventory sekali per jenis item, bukan sekali per voucher.
  for (const [itemKey, amount] of Object.entries(itemsReceived)) addItemToInventory(userId, itemKey, amount);

  // Add money and diamond to user balance
  const user = findUser(userId);
  if (user) {
    const [docId, userData] = user;
    const newMoney = (userData.money || 0) + totalMoney;
    const newDiamond = (userData.diamond || 0) + totalDiamond;
    updateUser(docId, { money: newMoney, diamond: newDiamond });
  }

  // Log transaction
  logTransaction(userId, 'voucher_use', {
    voucher_used: count,
    money_gained: totalMoney,
    diamond_gained: totalDiamond,
    items_gained: itemsReceived,
    rewards: results,
  });

  return {
    ok: true,
    count,
    money: totalMoney,
    diamond: totalDiamond,
    items: itemsReceived,
    rewards: results,
  };
  });
}

// ==================== ITEM USAGE SYSTEM ====================

/**
 * Use a consumable item from inventory
 * Handles effects for potions, boosters, special tickets, harvest boosters, etc.
 */
function useItem(userId, itemKey, amount = 1, options = {}) {
  const data = getUserEconomyData(userId);
  const inventory = data.inventory || {};

  // Check if user has the item
  if (!inventory[itemKey] || inventory[itemKey] < amount) {
    return { ok: false, reason: 'not_enough_items', have: inventory[itemKey] || 0, need: amount };
  }

  const item = getMarketItem(itemKey);
  if (!item) {
    return { ok: false, reason: 'item_not_found' };
  }

  // Check if item is usable (has an effect)
  if (!item.effect) {
    return { ok: false, reason: 'not_usable', message: `*${getIndonesianItemName(itemKey)}* tidak bisa digunakan langsung.` };
  }

  // Booster berbeda yang masih aktif: tolak sebelum item terpakai. Booster sama diperpanjang.
  if (XP_BOOSTERS[itemKey]) {
    const aktif = getActiveXpBooster(userId);
    if (aktif && aktif.type !== itemKey) {
      return { ok: false, reason: 'booster_active', message: `❌ ${getIndonesianItemName(aktif.type)} masih aktif (${formatSisaWaktu(aktif.remainingMs)} lagi). Tunggu habis sebelum memakai booster lain.` };
    }
  }

  return runTransaction(() => {
    // Remove items from inventory
    removeItemFromInventory(userId, itemKey, amount);

    const results = [];
    let totalMoney = 0;
    let totalDiamond = 0;
    let totalXp = 0;
    const itemsReceived = {};
    let message = '';

    for (let i = 0; i < amount; i++) {
      const result = applyItemEffect(userId, itemKey, item, options);
      results.push(result);

      if (result.money) totalMoney += result.money;
      if (result.diamond) totalDiamond += result.diamond;
      if (result.xp) totalXp += result.xp;
      if (result.items) {
        for (const [key, qty] of Object.entries(result.items)) {
          itemsReceived[key] = (itemsReceived[key] || 0) + qty;
        }
      }
      if (result.message) message += result.message + '\n';
    }

    // Add received items to inventory
    for (const [key, qty] of Object.entries(itemsReceived)) {
      addItemToInventory(userId, key, qty);
    }

    // Log transaction
    logTransaction(userId, 'item_use', {
      item_used: itemKey,
      amount,
      money_gained: totalMoney,
      diamond_gained: totalDiamond,
      xp_gained: totalXp,
      items_gained: itemsReceived,
      effects: results,
    });

    return {
      ok: true,
      item: itemKey,
      amount,
      money: totalMoney,
      diamond: totalDiamond,
      xp: totalXp,
      items: itemsReceived,
      message: message.trim() || `Berhasil menggunakan ${amount}x *${getIndonesianItemName(itemKey)}*!`,
      effects: results,
    };
  });
}

/**
 * Apply the effect of a specific item
 */
function applyItemEffect(userId, itemKey, item, options = {}) {
  const effect = item.effect;
  const itemName = getIndonesianItemName(itemKey);

  switch (effect) {
    case 'heal_animal': {
      // Potion Kesehatan - requires animal ID
      const animalId = options.animalId;
      if (!animalId) {
        return { ok: false, message: `❌ Gunakan: \`.pakai ${itemKey} <id_hewan>\` untuk memulihkan kesehatan hewan.` };
      }
      const animals = getAnimals(userId);
      const animal = animals.find(a => a.id === animalId);
      if (!animal) {
        return { ok: false, message: `❌ Hewan dengan ID \`${animalId}\` tidak ditemukan.` };
      }
      const oldHealth = animal.health;
      animal.health = Math.min(100, animal.health + 50);
      // Update animal in database
      const data = getUserEconomyData(userId);
      const animalIndex = data.animals.findIndex(a => a.id === animalId);
      if (animalIndex >= 0) {
        data.animals[animalIndex] = animal;
        updateUserEconomyData(userId, data);
      }
      return {
        ok: true,
        message: `🧪 *${animal.name}* dipulihkan! Kesehatan: ${oldHealth}% → ${animal.health}%`,
        xp: 5 // Small XP for caring
      };
    }

    case 'boost_xp': // Ramuan XP: pengali 2x selama 1 jam, bukan XP langsung
    case 'xp_boost_2x_1h':
    case 'xp_boost_3x_3h':
    case 'xp_boost_5x_6h': {
      // XP Boosters - activate time-based multiplier
      const boosterResult = activateXpBooster(userId, itemKey);
      if (!boosterResult.ok) return boosterResult;

      const boost = { multiplier: `${boosterResult.multiplier}x`, duration: formatSisaWaktu(XP_BOOSTERS[itemKey].duration) };
      return { ok: true, message: `📈 *${itemName}* aktif! XP ×${boost.multiplier.slice(0, -1)} selama ${boost.duration}. Berakhir dalam ${formatSisaWaktu(boosterResult.expiresAt - Date.now())}.`, multiplier: boosterResult.multiplier, expiresAt: boosterResult.expiresAt };
    }

    case 'special': {
      // Special items like Golden Egg, Golden Feather, Special Ticket
      if (itemKey === 'rare_item_golden_egg') {
        // Golden Egg - random reward
        const rewards = [
          { type: 'money', amount: 50000, weight: 40 },
          { type: 'diamond', amount: 10, weight: 25 },
          { type: 'item', itemKey: 'xp_booster_small', amount: 1, weight: 15 },
          { type: 'item', itemKey: 'potion_health', amount: 3, weight: 10 },
          { type: 'item', itemKey: 'harvest_booster', amount: 2, weight: 10 },
        ];
        const reward = getWeightedReward(rewards);
        if (reward.type === 'money') {
          const user = findUser(userId);
          if (user) {
            const [docId, userData] = user;
            updateUser(docId, { money: (userData.money || 0) + reward.amount });
          }
          return { ok: true, money: reward.amount, message: `🥚 *Telur Emas* pecah! Anda mendapatkan ${reward.amount.toLocaleString()} 💰!` };
        } else if (reward.type === 'diamond') {
          const user = findUser(userId);
          if (user) {
            const [docId, userData] = user;
            updateUser(docId, { diamond: (userData.diamond || 0) + reward.amount });
          }
          return { ok: true, diamond: reward.amount, message: `🥚 *Telur Emas* pecah! Anda mendapatkan ${reward.amount} 💎!` };
        } else if (reward.type === 'item') {
          addItemToInventory(userId, reward.itemKey, reward.amount);
          return { ok: true, items: { [reward.itemKey]: reward.amount }, message: `🥚 *Telur Emas* pecah! Anda mendapatkan ${reward.amount}x *${getIndonesianItemName(reward.itemKey)}*!` };
        }
      }

      if (itemKey === 'rare_item_golden_feather') {
        // Golden Feather - better rewards
        const rewards = [
          { type: 'money', amount: 200000, weight: 30 },
          { type: 'diamond', amount: 50, weight: 25 },
          { type: 'item', itemKey: 'xp_booster_medium', amount: 1, weight: 20 },
          { type: 'item', itemKey: 'xp_booster_large', amount: 1, weight: 10 },
          { type: 'item', itemKey: 'seed_rare', amount: 3, weight: 15 },
        ];
        const reward = getWeightedReward(rewards);
        if (reward.type === 'money') {
          const user = findUser(userId);
          if (user) {
            const [docId, userData] = user;
            updateUser(docId, { money: (userData.money || 0) + reward.amount });
          }
          return { ok: true, money: reward.amount, message: `🪶 *Bulu Emas* bersinar! Anda mendapatkan ${reward.amount.toLocaleString()} 💰!` };
        } else if (reward.type === 'diamond') {
          const user = findUser(userId);
          if (user) {
            const [docId, userData] = user;
            updateUser(docId, { diamond: (userData.diamond || 0) + reward.amount });
          }
          return { ok: true, diamond: reward.amount, message: `🪶 *Bulu Emas* bersinar! Anda mendapatkan ${reward.amount} 💎!` };
        } else if (reward.type === 'item') {
          addItemToInventory(userId, reward.itemKey, reward.amount);
          return { ok: true, items: { [reward.itemKey]: reward.amount }, message: `🪶 *Bulu Emas* bersinar! Anda mendapatkan ${reward.amount}x *${getIndonesianItemName(reward.itemKey)}*!` };
        }
      }

      if (itemKey === 'special_ticket') {
        // Special Ticket - premium rewards
        const rewards = [
          { type: 'money', amount: 100000, weight: 30 },
          { type: 'diamond', amount: 20, weight: 25 },
          { type: 'item', itemKey: 'coop_advanced', amount: 1, weight: 15 },
          { type: 'item', itemKey: 'xp_booster_medium', amount: 2, weight: 15 },
          { type: 'item', itemKey: 'seed_watermelon', amount: 5, weight: 15 },
        ];
        const reward = getWeightedReward(rewards);
        if (reward.type === 'money') {
          const user = findUser(userId);
          if (user) {
            const [docId, userData] = user;
            updateUser(docId, { money: (userData.money || 0) + reward.amount });
          }
          return { ok: true, money: reward.amount, message: `🎫 *Tiket Khusus*! Hadiah: ${reward.amount.toLocaleString()} 💰!` };
        } else if (reward.type === 'diamond') {
          const user = findUser(userId);
          if (user) {
            const [docId, userData] = user;
            updateUser(docId, { diamond: (userData.diamond || 0) + reward.amount });
          }
          return { ok: true, diamond: reward.amount, message: `🎫 *Tiket Khusus*! Hadiah: ${reward.amount} 💎!` };
        } else if (reward.type === 'item') {
          addItemToInventory(userId, reward.itemKey, reward.amount);
          return { ok: true, items: { [reward.itemKey]: reward.amount }, message: `🎫 *Tiket Khusus*! Hadiah: ${reward.amount}x *${getIndonesianItemName(reward.itemKey)}*!` };
        }
      }

      if (itemKey === 'voucher') {
        // Voucher - delegate to useVoucher
        return useVoucher(userId, 1);
      }

      return { ok: true, message: `✨ Menggunakan *${itemName}*...` };
    }

    case 'harvest_quality_up': {
      // Harvest Booster - improves next harvest quality
      // For now, give a bonus to next harvest or instant reward
      const moneyGain = 5000;
      const user = findUser(userId);
      if (user) {
        const [docId, userData] = user;
        updateUser(docId, { money: (userData.money || 0) + moneyGain });
      }
      return { ok: true, money: moneyGain, message: `🌿 *Peningkat Panen* digunakan! Kualitas panen berikutnya meningkat. Bonus: ${moneyGain.toLocaleString()} 💰` };
    }

    case 'fertilize': {
      // Fertilizer - can be used on farms
      return { ok: true, message: `💩 *Pupuk* siap digunakan. Gunakan \`.pupuk <tanaman>\` di ladang untuk memupuk tanaman.`, items: { fertilizer: 1 } };
    }

    case 'feed_chicken':
    case 'feed_cow':
    case 'feed_rabbit': {
      // Animal feeds - redirect to feed command
      const feedType = effect.replace('feed_', '');
      return { ok: true, message: `🌾 *${itemName}* siap digunakan. Gunakan \`.kasihmakan <id_hewan> ${itemKey}\` untuk memberi makan hewan.`, items: { [itemKey]: 1 } };
    }

    default:
      return { ok: true, message: `✅ Menggunakan *${itemName}*...` };
  }
}

/**
 * Get a weighted random reward
 */
function getWeightedReward(rewards) {
  const totalWeight = rewards.reduce((sum, r) => sum + r.weight, 0);
  let random = Math.random() * totalWeight;
  for (const reward of rewards) {
    random -= reward.weight;
    if (random <= 0) return reward;
  }
  return rewards[0];
}

function logTransaction(userId, type, details) {
  try {
    const db = getDb();
    db.prepare(`
      INSERT INTO market_transactions (buyer_id, seller_id, item_key, amount, price, currency, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `).run(userId, 'system', 'voucher', 1, 0, 'voucher', 'completed');
  } catch (e) {
    // Silently ignore logging errors
  }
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
    land_bonus: 'INTEGER DEFAULT 0', // lahan yang dibeli; data lama otomatis 0
    active_booster_type: "TEXT DEFAULT ''", // 'xp_booster_small', 'xp_booster_medium', 'xp_booster_large'
    booster_expires_at: 'INTEGER DEFAULT 0', // timestamp when booster expires
    mining_pickaxe: "TEXT DEFAULT 'pickaxe_wood'", // current pickaxe equipped
    mining_pickaxe_durability: 'INTEGER DEFAULT 100', // current durability
    mining_total_mined: 'INTEGER DEFAULT 0', // total blocks mined
    mining_gold: 'INTEGER DEFAULT 0',
    mining_iron: 'INTEGER DEFAULT 0',
    mining_diamond: 'INTEGER DEFAULT 0',
    mining_emerald: 'INTEGER DEFAULT 0',
    mining_netherite: 'INTEGER DEFAULT 0',
    mining_coal: 'INTEGER DEFAULT 0',
    mining_redstone: 'INTEGER DEFAULT 0',
    mining_lapis: 'INTEGER DEFAULT 0',
    mining_copper: 'INTEGER DEFAULT 0',
    mining_last_at: 'INTEGER DEFAULT 0', // cooldown .tambang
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
  getLandInfo,
  cropInfo,
  buyLand,
  getFarms,
  waterFarm,
  fertilizeFarm,
  harvestFarm,
  harvestAll,
  rawatBanyak,
  sellAllCrops,
  countFarms,
  clearFarms,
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
  // Voucher
  useVoucher,
  // Item Usage
  useItem,
  // XP Boosters
  activateXpBooster,
  getActiveXpBooster,
  getXpMultiplier,
  // Mining System
  mineBlock,
  getMiningInfo,
  upgradePickaxe,
  repairPickaxe,
  buyPickaxe,
  getPickaxeInfo,
  PICKAXES,
  MINING_AREAS,
  XP_BOOSTERS,
  formatSisaWaktu,
  // Translation helpers
  indonesianToKey,
  keyToIndonesianDisplay,
  getIndonesianItemName,
  resolveItemKeyFromText,
  INDONESIAN_NAME_MAP,
  INDONESIAN_DISPLAY_MAP,
};