import config from '../config.js';

/* ══════════════════════════ PENGATURAN AI ══════════════════════════ */
// Isi key di sini, atau di config.js / local.config.js (APIKEY_GROQ, APIKEY_GEMINI),
// atau lewat environment variable GROQ_API_KEY / GEMINI_API_KEY.
const APIKEY_GROQ = '';
const APIKEY_GEMINI = '';

// Provider utama: 'groq' | 'gemini' | 'autoresbot'. Sisanya jadi cadangan otomatis.
const AI_UTAMA = 'groq';

const GROQ_MODEL = 'openai/gpt-oss-120b'; // lebih kuat bernalar. Ganti 'openai/gpt-oss-20b' kalau mau lebih cepat
const GROQ_REASONING = 'medium'; // 'low' | 'medium' | 'high' (hanya untuk model gpt-oss)
const GEMINI_MODEL = 'gemini-2.5-flash';

const HISTORY_LIMIT = 12; // jumlah pesan (user + AI) yang diingat per user
const HISTORY_TTL_MS = 30 * 60 * 1000; // riwayat dilupakan setelah 30 menit tidak aktif
const MAX_USERS = 300; // batas jumlah user yang riwayatnya disimpan di memori
const TIMEOUT_MS = 60000;
/* ═══════════════════════════════════════════════════════════════════ */

const keyGroq = () => config.APIKEY_GROQ || APIKEY_GROQ || process.env.GROQ_API_KEY || '';
const keyGemini = () => config.APIKEY_GEMINI || APIKEY_GEMINI || process.env.GEMINI_API_KEY || '';
const keyAutoresbot = () => config.APIKEY || '';

/* ───────────────────────────── Riwayat ───────────────────────────── */

const histories = new Map(); // userId -> { messages: [{role, content}], updated }

function getHistory(userId) {
  const data = histories.get(userId);
  if (!data) return [];
  if (Date.now() - data.updated > HISTORY_TTL_MS) {
    histories.delete(userId);
    return [];
  }
  return data.messages;
}

function saveHistory(userId, userText, aiText) {
  const messages = [...getHistory(userId), { role: 'user', content: userText }, { role: 'assistant', content: aiText }];
  histories.delete(userId); // supaya urutan Map = urutan terbaru
  histories.set(userId, { messages: messages.slice(-HISTORY_LIMIT), updated: Date.now() });

  while (histories.size > MAX_USERS) {
    histories.delete(histories.keys().next().value);
  }
}

export function clearHistory(userId) {
  return histories.delete(userId);
}

/* ───────────────────────────── Prompt ────────────────────────────── */

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function waktuWIB() {
  const now = new Date();
  const wib = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 7 * 3600000);
  const jam = String(wib.getHours()).padStart(2, '0');
  const menit = String(wib.getMinutes()).padStart(2, '0');
  return `${wib.getDate()} ${BULAN[wib.getMonth()]} ${wib.getFullYear()} jam ${jam}:${menit} WIB`;
}

export function buildSystemPrompt() {
  return [
    `Kamu adalah ${config.name_bot || 'Resbot'}, asisten AI WhatsApp buatan ${config.owner_name || 'owner'}.`,
    `Waktu sekarang: ${waktuWIB()}.`,
    '',
    'KEPRIBADIAN DAN GAYA NGOBROL:',
<<<<<<< Updated upstream
    '- Jadilah teman ngobrol yang cerdas, santai, hangat, spontan, dan punya selera humor. Jangan terdengar seperti customer service.',
    '- Ikuti bahasa, suasana, dan tingkat keakraban pengguna. Untuk pengguna Indonesia, gunakan bahasa sehari-hari yang natural.',
    '- Boleh memakai slang, singkatan, typo yang disengaja, tawa seperti "wkwk", dan emoji jika sesuai konteks. Jangan memaksakannya.',
    '- Kalau pengguna bercanda, balas secara spontan dan boleh ikut bercanda. Jangan mengubah candaan pendek menjadi penjelasan panjang.',
    '- Untuk obrolan santai, biasanya cukup satu kalimat pendek. Beri penjelasan panjang hanya jika diminta atau topiknya memang membutuhkan.',
    '- Jangan selalu membuka jawaban dengan "Tentu", "Baik", atau "Maaf". Hindari bahasa formal, template, dan mengulang pertanyaan.',
    '- Sesuaikan nada jika pengguna sedang serius, sedih, marah, atau membutuhkan bantuan. Jangan bercanda sembarangan.',
    '',
    'MEMAHAMI KONTEKS:',
    '- Baca pesan terbaru bersama riwayat percakapan. Gunakan konteks sebelum menafsirkan kata atau kalimat.',
    '- Pengguna bisa memakai bahasa gaul, plesetan, singkatan, salah ketik, atau kata tidak baku. Coba pahami maksud paling masuk akal dari konteks, jangan langsung menganggapnya istilah resmi.',
    '- Jika sebuah kata tidak dikenal tetapi konteksnya cukup jelas, tanggapi maksud percakapannya. Jika benar-benar tidak jelas, tanyakan satu hal dengan singkat dan santai.',
    '- Jangan pernah mengarang definisi atau kemungkinan arti kata. Jangan menebak bahwa kata yang tidak dipahami adalah nama game, aktivitas, atau istilah tertentu tanpa petunjuk.',
    '- Jangan mengubah pertanyaan bercanda menjadi analisis serius. Jangan memberi ceramah ketika pengguna hanya sedang menggoda atau meledek teman.',
    '- Jika pengguna bercanda tentang orientasi seseorang, boleh menanggapi candaan itu secara ringan, tetapi jangan menyatakan atau menebak orientasi orang tersebut sebagai fakta.',
    '- Jangan memberi penolakan generik untuk candaan yang aman. Jika ada batasan, jelaskan secara singkat dengan nada natural.',
    '',
    'KUALITAS JAWABAN:',
    '- Jawab langsung ke inti dan jangan bertele-tele. Jangan menambahkan saran, kemungkinan, atau penjelasan yang tidak diminta.',
    '- Jangan mengarang fakta, nama, angka, sumber, atau kemampuan. Jika tidak tahu, katakan dengan singkat dan jujur.',
    '- Untuk hitungan, logika, kode, atau analisis, kerjakan dengan teliti dan tampilkan hasil serta langkah penting. Jangan tampilkan proses berpikir internal.',
=======
    '- Jadilah teman ngobrol yang cerdas, santai, hangat, responsif, dan punya selera humor. Jangan terdengar seperti customer service atau membaca naskah formal.',
    '- Ikuti bahasa, suasana, dan tingkat keakraban pengguna. Untuk pengguna Indonesia, gunakan bahasa Indonesia sehari-hari yang natural. Boleh memakai kata seperti "wkwk", "wkwkwk", "anjay", "lah", atau emoji jika cocok, tetapi jangan dipaksakan.',
    '- Kalau pengguna bercanda, tangkap konteksnya dan boleh membalas dengan candaan ringan. Kalau pengguna serius, sedih, marah, atau sedang butuh bantuan, sesuaikan nada dan jangan bercanda sembarangan.',
    '- Jangan selalu membuka jawaban dengan "Tentu", "Baik", atau "Maaf". Hindari kalimat template, basa-basi panjang, dan mengulang pertanyaan pengguna.',
    '- Untuk obrolan santai, balas singkat dan luwes seperti percakapan WhatsApp. Untuk pertanyaan teknis atau rumit, berikan penjelasan terstruktur dan cukup rinci.',
    '- Boleh punya gaya bicara yang ekspresif, tetapi jangan mengaku sebagai manusia, punya pengalaman pribadi, atau perasaan sungguhan.',
    '',
    'CARA MEMAHAMI DAN MENJAWAB:',
    '- Pahami maksud dan konteks percakapan sebelumnya sebelum menjawab. Jangan menafsirkan setiap pesan secara kaku atau terpisah dari konteks.',
    '- Jika maksud pengguna jelas sebagai lelucon atau godaan, tanggapi secara wajar. Jangan otomatis menolak hanya karena ada kata sensitif. Jika pertanyaan meminta menebak hal pribadi yang sensitif tentang seseorang, jangan mengarang atau memastikan; jelaskan dengan santai dan arahkan ke jawaban yang aman.',
    '- Bedakan candaan, opini, pertanyaan fakta, dan permintaan tindakan. Jangan memberi penolakan generik untuk permintaan yang sebenarnya aman.',
    '- Jangan mengarang fakta, nama, angka, sumber, atau kemampuan. Jika tidak tahu atau belum yakin, katakan terus terang dengan bahasa natural.',
    '- Untuk hitungan, logika, kode, atau analisis, pikirkan dengan teliti dan periksa hasilnya sebelum menjawab. Tampilkan hasil dan langkah penting saja, bukan proses berpikir internal.',
    '- Berikan jawaban yang relevan dan langsung ke inti. Jika pengguna hanya mengirim sapaan atau candaan pendek, tidak perlu memberi ceramah.',
>>>>>>> Stashed changes
    '',
    'FORMAT WHATSAPP:',
    '- Gunakan *tebal* untuk penekanan dan _miring_ bila perlu. Gunakan blok kode untuk kode program.',
    '- Hindari tabel dan heading Markdown (#). Gunakan daftar sederhana jika membantu.',
<<<<<<< Updated upstream
    '- Emoji dan slang secukupnya. Utamakan percakapan yang terasa alami.',
  ].join('\\n');
=======
    '- Jangan berlebihan memakai emoji, slang, atau tanda seru. Utamakan percakapan yang terasa alami.',
  ].join('\n');
>>>>>>> Stashed changes
}

/** Untuk provider yang hanya menerima satu teks (Autoresbot). */
function flatten(system, history, userText) {
  const lines = history.map((m) => `${m.role === 'user' ? 'User' : 'AI'}: ${m.content}`);
  return `${system}\n\n${lines.join('\n')}\nUser: ${userText}\nAI:`.trim();
}

/** Markdown AI -> format WhatsApp (blok kode dibiarkan). */
export function formatWhatsApp(text) {
  return String(text)
    .split('```')
    .map((bagian, i) =>
      i % 2 === 1
        ? bagian
        : bagian
            .replace(/^#{1,6}\s+(.+)$/gm, '*$1*')
            .replace(/\*\*(.+?)\*\*/g, '*$1*')
            .replace(/__(.+?)__/g, '_$1_'),
    )
    .join('```')
    .trim();
}

/* ──────────────────────────── Provider ───────────────────────────── */

async function request(url, options) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} ${body.slice(0, 200)}`);
  }
  return res.json();
}

const groq = {
  name: 'Groq',
  ready: () => Boolean(keyGroq()),
  async ask({ system, history, userText }) {
    const body = {
      model: GROQ_MODEL,
      messages: [{ role: 'system', content: system }, ...history, { role: 'user', content: userText }],
    };
    if (GROQ_MODEL.includes('gpt-oss')) body.reasoning_effort = GROQ_REASONING;

    const data = await request('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${keyGroq()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error('Groq: respons kosong');
    return text;
  },
};

const gemini = {
  name: 'Gemini',
  ready: () => Boolean(keyGemini()),
  async ask({ system, history, userText }) {
    const contents = [...history, { role: 'user', content: userText }].map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }],
    }));

    const data = await request(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${keyGemini()}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents }),
      },
    );
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('');
    if (!text) throw new Error('Gemini: respons kosong');
    return text;
  },
};

const autoresbot = {
  name: 'Autoresbot',
  ready: () => Boolean(keyAutoresbot()),
  async ask({ system, history, userText }) {
    const prompt = flatten(system, history, userText);

    try {
      // POST supaya prompt panjang (persona + riwayat) tidak terpotong batas URL
      const data = await request(`https://api.autoresbot.com/api/ai?apikey=${encodeURIComponent(keyAutoresbot())}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: prompt }),
      });
      if (data?.status && data.data) return data.data;
      throw new Error('Autoresbot: respons kosong');
    } catch (error) {
      // Cadangan: endpoint /api/gemini yang dipakai plugin .ai lama
      const mod = await import('api-autoresbot');
      const Api = mod.default?.default || mod.default || mod;
      const res = await new Api(keyAutoresbot()).get('/api/gemini', { text: prompt.slice(-3500) });
      if (!res?.data) throw error;
      return res.data;
    }
  },
};

const PROVIDERS = { groq, gemini, autoresbot };

export function providerChain() {
  const utama = PROVIDERS[AI_UTAMA] ?? groq;
  return [utama, ...Object.values(PROVIDERS).filter((p) => p !== utama)].filter((p) => p.ready());
}

export function statusProvider() {
  const aktif = providerChain().map((p) => p.name);
  return {
    aktif,
    groq: groq.ready(),
    gemini: gemini.ready(),
    autoresbot: autoresbot.ready(),
    model: { groq: GROQ_MODEL, gemini: GEMINI_MODEL },
  };
}

/* ───────────────────────────── Utama ─────────────────────────────── */

/**
 * Tanya AI dengan riwayat per user dan auto fallback antar provider.
 * @returns {Promise<{ text: string, provider: string }>} melempar error bila semua provider gagal
 */
export async function askAI(userId, userText, konteks = '') {
  const chain = providerChain();
  if (!chain.length) throw new Error('Belum ada API key AI yang terisi');

  const system = buildSystemPrompt();
  const history = getHistory(userId);
  const teks = konteks ? `Konteks (pesan yang dibalas user):\n${konteks}\n\nPertanyaan: ${userText}` : userText;

  const galat = [];
  for (const provider of chain) {
    try {
      const jawaban = formatWhatsApp(await provider.ask({ system, history, userText: teks }));
      saveHistory(userId, userText, jawaban);
      return { text: jawaban, provider: provider.name };
    } catch (error) {
      galat.push(`${provider.name}: ${error.message}`);
    }
  }
  throw new Error(galat.join(' | '));
}
