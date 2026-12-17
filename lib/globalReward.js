import { getDb, runTransaction, safeJsonParse, toJson, initDatabase } from './database.js';
import { findUser, updateUser } from './users.js';
import { addItemToInventory, getUserEconomyData, updateUserEconomyData } from './resbot_econ.js';

initDatabase();

const LEVEL_JOKES = [
  'Kenapa programmer suka tidur tengkurap? Karena biar gak ada bug di punggung!',
  'Kenapa kopi pahit? Karena kalau manis namanya madu, bukan kopi codingan.',
  'Uang bukan segalanya, tapi kalau gak punya uang, bot gak bisa jalan bos!',
  'Petani yang baik adalah petani yang tidak lupa menyiram tanamannya, bukan menyiram mantan.',
  'Sapi perah menghasilkan susu, kalau kamu menghasilkan apa hari ini?',
  'Jangan takut gagal, kegagalan adalah bukti bahwa kamu sedang mencoba (atau salah nulis syntax).',
];

const LEVEL_TIPS = [
  'Tips Level 1+: Gunakan .market untuk membeli bibit wortel atau jagung pertama Anda.',
  'Tips Level 2+: Sapi dan Kambing memberikan hasil susu yang bernilai jual tinggi.',
  'Tips Level 3+: Jangan lupa beri makan hewan ternak secara rutin agar tidak sakit.',
  'Tips Level 4+: Gunakan cangkul (tool_hoe) untuk membuka lahan pertanian lebih banyak.',
  'Tips Level 5+: Crafting bahan mentah menjadi produk olahan memberikan keuntungan lebih besar!',
  'Tips Level 6+: Selesaikan quest harian dan mingguan untuk mendapatkan bonus Diamond.',
];

function initUserGameData(userId) {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_game_progress (
      user_id TEXT PRIMARY KEY,
      xp INTEGER DEFAULT 0,
      level INTEGER DEFAULT 1,
      win_streak INTEGER DEFAULT 0,
      total_wins INTEGER DEFAULT 0,
      total_plays INTEGER DEFAULT 0,
      last_play_date TEXT DEFAULT '',
      daily_streak INTEGER DEFAULT 0,
      last_streak_date TEXT DEFAULT '',
      quests TEXT DEFAULT '{}',
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  const stmt = db.prepare('SELECT user_id FROM user_game_progress WHERE user_id = ?');
  if (!stmt.get(userId)) {
    db.prepare(`
      INSERT OR IGNORE INTO user_game_progress (user_id, xp, level, win_streak, total_wins, total_plays, last_play_date, daily_streak, last_streak_date, quests)
      VALUES (?, 0, 1, 0, 0, 0, '', 0, '', '{}')
    `).run(userId);
  }
}

function getUserGameData(userId) {
  initUserGameData(userId);
  const db = getDb();
  const row = db.prepare('SELECT * FROM user_game_progress WHERE user_id = ?').get(userId);
  return {
    xp: row.xp || 0,
    level: row.level || 1,
    winStreak: row.win_streak || 0,
    totalWins: row.total_wins || 0,
    totalPlays: row.total_plays || 0,
    lastPlayDate: row.last_play_date || '',
    dailyStreak: row.daily_streak || 0,
    lastStreakDate: row.last_streak_date || '',
    quests: safeJsonParse(row.quests, {}),
  };
}

function updateUserGameData(userId, data) {
  initUserGameData(userId);
  const db = getDb();
  db.prepare(`
    UPDATE user_game_progress SET
      xp = ?, level = ?, win_streak = ?, total_wins = ?, total_plays = ?,
      last_play_date = ?, daily_streak = ?, last_streak_date = ?, quests = ?
    WHERE user_id = ?
  `).run(
    data.xp,
    data.level,
    data.winStreak,
    data.totalWins,
    data.totalPlays,
    data.lastPlayDate,
    data.dailyStreak,
    data.lastStreakDate,
    toJson(data.quests),
    userId,
  );
}

function calculateXpForNextLevel(level) {
  return level * 500;
}

function processGameReward(userId, isWin = true, gameName = 'game') {
  const user = findUser(userId);
  if (!user) return { ok: false, reason: 'user_not_found' };

  const [docId, userData] = user;
  const gameData = getUserGameData(docId);

  gameData.totalPlays += 1;
  const now = new Date();
  const todayWibStr = now.toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' });

  // Daily Streak (WIB)
  if (gameData.lastStreakDate !== todayWibStr) {
    const lastDate = gameData.lastStreakDate ? new Date(gameData.lastStreakDate.split('/').reverse().join('-')) : null;
    const currentDate = new Date(todayWibStr.split('/').reverse().join('-'));
    const diffDays = lastDate ? Math.floor((currentDate - lastDate) / (1000 * 60 * 60 * 24)) : 999;

    if (diffDays === 1) {
      gameData.dailyStreak += 1;
    } else if (diffDays > 1) {
      gameData.dailyStreak = 1;
    } else if (!gameData.lastStreakDate) {
      gameData.dailyStreak = 1;
    }
    gameData.lastStreakDate = todayWibStr;
  }

  let rewardMoney = 0;
  let rewardXp = 0;
  let comboBonus = 0;
  let bonusItem = null;
  let leveledUp = false;
  let oldLevel = gameData.level;

  if (isWin) {
    gameData.totalWins += 1;
    gameData.winStreak += 1;

    rewardMoney = 1000 + (gameData.winStreak > 1 ? (gameData.winStreak - 1) * 250 : 0);
    rewardXp = 150 + (gameData.winStreak * 25);
    comboBonus = gameData.winStreak;

    // Random small item reward
    const possibleItems = ['potion_health', 'animal_feed_chicken', 'fertilizer', 'seed_carrot'];
    if (Math.random() < 0.4) {
      bonusItem = possibleItems[Math.floor(Math.random() * possibleItems.length)];
      addItemToInventory(docId, bonusItem, 1);
    }
  } else {
    gameData.winStreak = 0;
    rewardMoney = 0;
    rewardXp = 25;
  }

  gameData.xp += rewardXp;
  const nextLevelXp = calculateXpForNextLevel(gameData.level);

  if (gameData.xp >= nextLevelXp) {
    gameData.level += 1;
    leveledUp = true;
    rewardMoney += gameData.level * 1000; // Level up bonus money
    addItemToInventory(docId, 'potion_xp', 1);
  }

  // Update User Money in DB
  const newMoney = (userData.money || 0) + rewardMoney;
  updateUser(docId, { money: newMoney });

  // Update Mini Quests progress
  updateGameQuests(gameData, isWin, gameName);

  updateUserGameData(docId, gameData);

  const jokeOrTip = leveledUp ? LEVEL_JOKES[Math.floor(Math.random() * LEVEL_JOKES.length)] : LEVEL_TIPS[(gameData.level - 1) % LEVEL_TIPS.length];

  return {
    ok: true,
    isWin,
    rewardMoney,
    rewardXp,
    winStreak: gameData.winStreak,
    dailyStreak: gameData.dailyStreak,
    leveledUp,
    newLevel: gameData.level,
    oldLevel,
    bonusItem,
    jokeOrTip,
    newMoney,
    totalXp: gameData.xp,
    nextLevelXp,
  };
}

function updateGameQuests(gameData, isWin, gameName) {
  const dayStart = new Date().setHours(0, 0, 0, 0);
  if (!gameData.quests.date || gameData.quests.date !== dayStart) {
    gameData.quests = {
      date: dayStart,
      win3: { progress: 0, target: 3, claimed: false, name: 'Menangkan 3 Permainan' },
      play5: { progress: 0, target: 5, claimed: false, name: 'Bermain 5 Kali' },
      streak3: { progress: 0, target: 3, claimed: false, name: 'Menang 3 Kali Beruntun' },
    };
  }

  gameData.quests.play5.progress = Math.min(5, gameData.quests.play5.progress + 1);
  if (isWin) {
    gameData.quests.win3.progress = Math.min(3, gameData.quests.win3.progress + 1);
    gameData.quests.streak3.progress = Math.max(gameData.quests.streak3.progress, gameData.winStreak);
  }
}

export {
  getUserGameData,
  updateUserGameData,
  processGameReward,
  calculateXpForNextLevel,
  LEVEL_JOKES,
  LEVEL_TIPS,
};
