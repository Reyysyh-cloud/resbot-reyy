import { modePercobaan } from './lib/modeBot.js';

// Pesan limit habis: mode percobaan -> ajak berlangganan; mode bebas -> pesan resmi (ketik .claim).
const PESAN_LIMIT_PERCOBAAN =
  '⚠️ _Limit percobaan bot kamu sudah habis._ Silakan berlangganan bot kami melalui situs web resmi kami *autoresbot.com*';
const PESAN_LIMIT_BEBAS =
  '⚠️ _Limit kamu sudah habis_ \n\n_Ketik *.claim* untuk mendapatkan limit_ _Atau 💎 Berlangganan Member Premium agar limitmu tanpa batas_';

const mess = {
  game: {
    isPlaying: '⚠️ _Permainan sedang berlangsung._ Ketik *nyerah* untuk mengakhiri permainan.',
    isGroup: '⚠️ _Game ini hanya bisa dimainkan di grup._ Silakan masuk ke grup lalu ketik perintahnya di sana.',
    isStop: '⚠️ _Fitur game dimatikan di grub ini_',
  },
  general: {
    isOwner: '⚠️ _Perintah ini Hanya Untuk Owner Bot._',
    isPremium: '⚠️ _Perintah ini Hanya Untuk pengguna premium._',
    isAdmin: '⚠️ _Perintah ini Hanya Untuk Admin_',
    isGroup: '⚠️ _Perintah ini Hanya digunakan di grup_',
    limit: modePercobaan() ? PESAN_LIMIT_PERCOBAAN : PESAN_LIMIT_BEBAS,
    fiturTerkunci:
      '⚠️ _Fitur ini dinonaktifkan di bot percobaan._ Silakan berlangganan bot kami melalui situs web resmi kami *autoresbot.com*',
    ajakGrup: (link) =>
      link
        ? `👋 Halo! Bot ini hanya bisa dipakai di *grup*.\n\nSilakan bergabung ke grup kami lalu gunakan bot di sana:\n${link}`
        : `👋 Halo! Bot ini hanya bisa dipakai di *grup*. Tambahkan bot ke grup lalu gunakan di sana.`,
    success: '✅ _Success Kak_',
    isBlocked: '⚠️ _Kamu sedang di block dari penggunaan bot ini_', // kalau block seluruhnya
    isBaned: '⚠️ _Kamu sedang di ban pada grub ini_', // kalau ban hanya grub itu saja
    fiturBlocked: '⚠️ _Fitur sedang di ban di grub ini_',
  },
  action: {
    grub_open: '✅ Grup berhasil dibuka',
    grub_close: '✅ Grup berhasil ditutup',
    user_kick: '✅ _Berhasil mengeluarkan peserta dari grup._',
    mute: '_Grup telah berhasil di-mute. Semua perintah akan dinonaktifkan kecuali untuk menghidupkan kembali dengan mengetik_ *.unmute*.',
    unmute: '_Grup telah berhasil di-unmute. Semua perintah kembali aktif._',
    resetgc: '_Link Grub sudah di reset_',
  },
  handler: {
    // kosongkan jika tidak menggunakan notif = ''
    badword_warning:
      '⚠️ _*BADWORD TERDETEKSI*_ (@detectword)\n\n@sender _telah diperingati_ (@warning/@totalwarning)',
    badword_block:
      '⛔ @sender _Telah diblokir karena mengirim *BADWORD* secara berulang. (@detectword) Hubungi owner jika ada pertanyaan._',
    antiedit: '⚠️ _*ANTI EDIT DETECTED*_\n\n_Pesan Sebelumnya_ : @oldMessage',
    antidelete: '⚠️ _*ANTI DELETE DETECTED*_\n\n_Pengirim_ : @sender \n_Pesan Sebelumnya_ : @text',
    antispamchat: '⚠️ @sender _Jangan spam, ini peringatan ke-@warning dari @totalwarning._',
    antispamchat2:
      '⛔ @sender _Telah diblokir karena melakukan spam secara berulang. Hubungi owner jika ada pertanyaan._',
    antivirtex: '⚠️ @sender _Terdeteksi Mengirim Virtex._',
    antitagsw: '⚠️ @sender _Terdeteksi Tag Sw di grub ini_',
    antibot: '⚠️ @sender _Terdeteksi Adalah Bot_',
    afk: '🚫 *Jangan tag dia!*\n\n❏ _@sender sedang AFK sejak *@durasi*_@alasan',
    afk_message: '🕊️ @sender telah kembali dari AFK sejak _*@durasi*_.@alasan',
    sewa_notif: '⚠️ _*Peringatan!*_\n\n_Masa Sewabot :_ @date',
    sewa_out: `❌ _*Masa SewaBOT Telah Habis*_\n_Bot akan keluar otomatis_\n\nTerima kasih sudah menggunakan layanan sewa autoresbot.\n\n*Nomor Owner*\nwa.me/@ownernumber`,
    notifultah: '_Selamat ulang tahun! 🎉🎂_ @sender',
  },
  game_handler: {
    menyerah: 'Yahh Menyerah\nJawaban: @answer\n\nIngin bermain? Ketik *@command*',
    waktu_habis: '⏳ Waktu habis! Jawabannya : @answer',
    tebak_angka: '🎉 Selamat! Tebakan Anda benar. Anda mendapatkan @hadiah Money.',
    tebak_bendera: '🎉 Selamat! Tebakan Anda benar. Anda mendapatkan @hadiah Money.',
    tebak_gambar: '🎉 Selamat! Tebakan Anda benar. Anda mendapatkan @hadiah Money.',
    tebak_hewan: '🎉 Selamat! Tebakan Anda benar. Anda mendapatkan @hadiah Money.',
    tebak_kalimat: '🎉 Selamat! Tebakan Anda benar. Anda mendapatkan @hadiah Money.',
    tebak_kata: '🎉 Selamat! Tebakan Anda benar. Anda mendapatkan @hadiah Money.',
    tebak_lagu: '🎉 Selamat! Tebakan Anda benar. Anda mendapatkan @hadiah Money.',
    tebak_lirik: '🎉 Selamat! Tebakan Anda benar. Anda mendapatkan @hadiah Money.',
  },
};

// Variable
global.group = {};
global.group.variable = `
☍ @name
☍ @date
☍ @day
☍ @desc
☍ @group
☍ @greeting
☍ @size
☍ @time`;

export default mess;
