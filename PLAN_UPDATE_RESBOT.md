# Rencana Implementasi MASTER UPDATE RESBOT 1.6

## Analisis Kode Saat Ini

### File Utama yang Perlu Diubah:
1. **lib/resbot_econ.js** - Core ekonomi (inventory, ladang, peternakan, crafting, quest)
2. **plugins/ECONOMY/resbot_market.js** - Command handlers
3. **lib/globalReward.js** - XP, level, game rewards
4. **lib/database.js** - Schema database (jika perlu migrasi)
5. **lib/users.js** - User management

### Fitur Sudah Ada (Perlu Audit & Perbaiki):
- ✅ Market, Shop, Money, Diamond, Inventory dasar
- ✅ Sistem Ladang: .ladang, .tanam, .siram, .pupuk, .panen
- ✅ Peternakan: .farm, .ternak, .belihewan, .kandang, .kasihmakan, .panenhewan
- ✅ Crafting: .craft, .resep, .produksi
- ✅ Quest: daily & weekly (tapi reward & target belum sesuai spec)
- ✅ XP & Level (di globalReward.js tapi belum terintegrasi penuh)

### Fitur Belum Ada (Perlu Dibuat):
- ❌ Inventory tanpa batas kapasitas
- ❌ Daily Login & Streak (terpisah dari game streak)
- ❌ Achievement system
- ❌ Event game system
- ❌ Quest target & reward sesuai spec

---

## Tahap 1: Database & Core Economy (resbot_econ.js)

### 1.1 Schema Database - Tambah kolom baru di user_economy
```sql
ALTER TABLE user_economy ADD COLUMN last_daily_login INTEGER DEFAULT 0;
ALTER TABLE user_economy ADD COLUMN daily_login_streak INTEGER DEFAULT 0;
ALTER TABLE user_economy ADD COLUMN achievements TEXT DEFAULT '{}';
ALTER TABLE user_economy ADD COLUMN xp INTEGER DEFAULT 0;
ALTER TABLE user_economy ADD COLUMN level INTEGER DEFAULT 1;
ALTER TABLE user_economy ADD COLUMN event_progress TEXT DEFAULT '{}';
ALTER TABLE user_economy ADD COLUMN last_event_claim INTEGER DEFAULT 0;
```

### 1.2 Hapus Sistem Kapasitas Inventory
- Hapus `getInventoryCapacity()`, `getInventoryUsed()`
- Hapus cek capacity di `buyItem()`
- Inventory menjadi unlimited

### 1.3 Daily Login & Streak System
- Fungsi `claimDailyLogin(userId)` - klaim hadiah harian
- Fungsi `getDailyLoginInfo(userId)` - info streak & hadiah
- Hadiah sesuai spec (Hari 1-7)

### 1.4 Update Quest Target & Reward
- Daily Quest: target & reward sesuai spec
- Weekly Quest: target & reward sesuai spec
- Tambah quest type: `collect_animal` (kumpulkan hasil ternak), `money` (dapat money dari game)

### 1.5 Achievement System
- Data achievement di database
- Fungsi `checkAchievement(userId, type, count)` - cek & unlock
- Fungsi `claimAchievement(userId, achievementId)` - klaim hadiah
- 6 achievement sesuai spec

### 1.6 Event System
- Table events (owner bisa atur)
- Fungsi `getActiveEvents()`, `updateEventProgress()`, `claimEventReward()`
- 5 jenis event sesuai spec

### 1.7 XP & Level System (Merge dengan globalReward)
- XP dari: game, quest, panen, hewan, event
- Level up reward sesuai spec
- Integrasikan ke user_economy (bukan user_game_progress)

---

## Tahap 2: Command Handler (resbot_market.js)

### 2.1 Command Baru:
- `.dailylogin` / `.login` - klaim hadiah harian
- `.achievement` / `.pencapaian` - lihat achievement
- `.event` - lihat event aktif
- `.claimquest` sudah ada, perbaiki
- `.profile` / `.profil` - lihat level, XP, streak

### 2.2 Perbaiki Command Existing:
- `.inventory` - hapus tampilan kapasitas, tambah pagination
- `.market` - perbaiki harga & display
- `.quest` - update tampilan quest baru
- `.farm`/`.ternak` - audit & perbaiki
- `.ladang` - audit & perbaiki
- `.craft` - audit & perbaiki

---

## Tahap 3: Pengujian & Balancing

### 3.1 Test Semua Fitur
- Daily login streak
- Daily/Weekly quest progress & claim
- Achievement unlock & claim
- Event progress & claim
- XP & Level up
- Inventory unlimited
- Peternakan lengkap
- Ladang lengkap
- Crafting lengkap
- Transaksi Money/Diamond

### 3.2 Balancing Ekonomi
- Cek harga beli/jual
- Pastikan tidak ada exploit
- 1 Diamond = 100 Money

---

## Prioritas Implementasi:
1. **Database Schema & Core Functions** (resbot_econ.js)
2. **Daily Login & Streak**
3. **Quest System Update** (target & reward sesuai spec)
4. **Achievement System**
5. **Event System**
6. **XP & Level System** (merge)
7. **Inventory Unlimited**
8. **Command Handlers Update**
9. **Testing & Bug Fixes**