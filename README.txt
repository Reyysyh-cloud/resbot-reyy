PERBAIKAN IMPORT AI RESBOT

Struktur tujuan di folder utama RESBOT:

plugins/AI/ai.js
lib/aiChat.js

Cara memasang:
1. Buka folder utama RESBOT di panel atau file manager.
2. Masuk ke plugins/AI/.
3. Ganti file ai.js dengan file dari folder ini.
4. Pastikan file lib/aiChat.js tetap ada di folder utama RESBOT.
5. Restart server.

Import yang sudah benar:
import { askAI } from '../../lib/aiChat.js';

Perilaku:
- AI membalas jika bot ditandai.
- AI membalas jika pengguna membalas pesan bot.
- Pesan biasa tanpa tag atau reply tidak memicu AI.
- Pesan ber-prefix seperti .ai dilewatkan ke plugin perintah.
