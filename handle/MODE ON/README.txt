RESBOT AI FIX

Patch ini ditujukan untuk repository:
Reyysyh-cloud/autoresbot-publis-beta-tes-reyy
Branch: main

File target:
handle/MODE ON/handler.js

Perubahan:
1. Memperketat deteksi permintaan bantuan. Kata "limit" saja tidak lagi memicu Help & Support.
2. Menghapus AI auto-reply untuk semua pesan yang di-reply.
3. Mengubah pemicu "ai" agar hanya aktif jika pesan diawali kata AI.
4. AutoAI hanya merespons pemicu AI atau balasan pada pesan bot.

Cara pakai:
- Buka file target di repository.
- Terapkan perubahan dari handler.js.patch, atau edit manual sesuai patch.
- Commit dan push.
- Restart bot di Pterodactyl.

Catatan:
Paket ini hanya berisi perbaikan AI. Sistem reward semua game belum dimasukkan karena struktur seluruh handler game dan skema penyimpanan pemain belum diverifikasi. Saya tidak akan mengarang file reward yang berisiko merusak data atau game.
