/**
 * Mode bot: cara bot menangani limit pemakaian.
 *
 *   'bebas'     : limit seperti rilis resmi autoresbot 5.5.1. Fitur berlimit
 *                 (limitDeduction) memotong limit user; kalau habis, user bebas
 *                 mengambil lagi lewat .claim sesuai jedanya.
 *
 *   'percobaan' : bot uji coba. Tiap user (selain owner, premium, dan grup
 *                 premium) hanya boleh memakai bot MAKS_PERCOBAAN kali, untuk
 *                 fitur berlimit maupun tidak. Setelah habis, user diminta
 *                 berlangganan. .claim / .buylimit / .sendlimit dikunci.
 *                 Owner dan user premium (.addprem) tidak dibatasi.
 *
 * Ganti nilai MODE_BOT di bawah lalu restart bot.
 */
export const MODE_BOT = 'percobaan'; // 'bebas' | 'percobaan'

/** Jumlah pemakaian per user di mode 'percobaan'. */
export const MAKS_PERCOBAAN = 10;

/** Perintah yang dikunci untuk user biasa di mode 'percobaan' (menambah limit/percobaan). */
export const PERINTAH_TERKUNCI = ['claim', 'buylimit', 'sendlimit'];

export const modePercobaan = () => MODE_BOT === 'percobaan';
