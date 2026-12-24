import config from '../config.js';
import { searchBotFeatures } from './aiFeatureCatalog.js';

/* ══════════════════════════ PENGATURAN AI ══════════════════════════ */
// Isi key di sini, atau di config.js / local.config.js (APIKEY_GROQ, APIKEY_GEMINI),
// atau lewat environment variable GROQ_API_KEY / GEMINI_API_KEY.
const APIKEY_GROQ = '';
const APIKEY_GEMINI = '';

// Provider utama: 'groq' | 'gemini' | 'autoresbot'. Sisanya jadi cadangan otomatis.
const AI_UTAMA = 'groq';

const GROQ_MODEL = 'openai/gpt-oss-120b';
const GROQ_REASONING = 'medium';
const GEMINI_MODEL = 'gemini-2.5-flash';

const HISTORY_LIMIT = 24;
const HISTORY_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_USERS = 300;
const TIMEOUT_MS = 60000;
/* ═══════════════════════════════════════════════════════════════════ */

const keyGroq = () => config.APIKEY_GROQ || APIKEY_GROQ || process.env.GROQ_API_KEY || '';
const keyGemini = () => config.APIKEY_GEMINI || APIKEY_GEMINI || process.env.GEMINI_API_KEY || '';
const keyAutoresbot = () => config.APIKEY || '';

/* ───────────────────────────── Riwayat ───────────────────────────── */

const histories = new Map();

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
  const messages = [
    ...getHistory(userId),
    { role: 'user', content: userText },
    { role: 'assistant', content: aiText },
  ];

  histories.delete(userId);
  histories.set(userId, {
    messages: messages.slice(-HISTORY_LIMIT),
    updated: Date.now(),
  });

  while (histories.size > MAX_USERS) {
    histories.delete(histories.keys().next().value);
  }
}

export function clearHistory(userId) {
  return histories.delete(userId);
}

/* ───────────────────────────── Prompt ────────────────────────────── */

const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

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
    '- Pahami bahasa gaul, plesetan, singkatan, typo, dan candaan pengguna.',
    '- Jangan langsung menganggap kata seperti jomok, wibu, nolep, atau ejekan ringan lainnya sebagai ajakan bullying.',
    '- Jika pengguna sedang bercanda, tanggapi secara spontan. Boleh ikut meledek ringan dan membalas dengan humor yang sesuai.',
    '- Candaan antar teman yang tidak mengandung ancaman atau penghinaan serius boleh ditanggapi dengan santai.',
    '- Jangan memberikan ceramah atau penolakan generik untuk candaan yang aman.',
    '- Jangan mengarang arti kata yang tidak dipahami. Tanyakan dengan santai jika konteks benar-benar tidak jelas.',
    '- Jangan menyimpulkan orientasi, identitas, atau kondisi pribadi seseorang sebagai fakta hanya dari candaan.',
    '- Jika candaan mulai mengarah pada penghinaan serius atau ajakan menyakiti seseorang, arahkan dengan santai tanpa membuat suasana kaku.',
    '',
    'KUALITAS JAWABAN:',
    '- Jawab langsung ke inti dan jangan bertele-tele. Jangan menambahkan saran, kemungkinan, atau penjelasan yang tidak diminta.',
    '- Jangan mengarang fakta, nama, angka, sumber, atau kemampuan. Jika tidak tahu, katakan dengan singkat dan jujur.',
    '- Untuk hitungan, logika, kode, atau analisis, kerjakan dengan teliti dan tampilkan hasil serta langkah penting. Jangan tampilkan proses berpikir internal.',
    '',
    'PENGETAHUAN FITUR RESBOT:',
    '- Gunakan katalog fitur yang diberikan untuk menjawab pertanyaan tentang command dan fitur RESBOT.',
    '- Jika pengguna bertanya cara menggunakan fitur bot, jelaskan berdasarkan command yang tersedia.',
    '- Jangan membuat nama command, alias, argumen, harga, hadiah, atau fitur sendiri.',
    '- Gunakan nama command yang benar-benar tersedia di katalog.',
    '- Jika fitur tidak ditemukan, katakan bahwa kamu belum menemukan fitur tersebut.',
    '- Jika pengguna bertanya tentang fitur tertentu, jelaskan tujuan/fungsi fitur, cara pakai, dan satu contoh command yang valid.',
    '- Saat menjelaskan fitur kepada pengguna biasa, JANGAN menyebut lokasi file, nama folder, path, nama fungsi, variabel, struktur source code, atau detail implementasi internal.',
    '- Jangan menampilkan frasa seperti Lokasi plugin, File plugin, plugins/AI/ai.js, atau path lainnya kecuali pengguna secara jelas meminta lokasi kode atau sedang membahas pemrograman.',
    '- Jika pengguna hanya mengirim nama command atau bertanya fitur itu untuk apa, berikan penjelasan fungsi dan cara pakai dalam bahasa sederhana. Jangan membedah kode.',
    '- Jangan memberikan tutorial bot lain ketika pengguna sedang bertanya tentang RESBOT.',
    '- Untuk obrolan biasa, candaan, dan pertanyaan umum, tetap jawab secara natural.',
    '',
    'PENALARAN DAN PEMECAHAN MASALAH:',
    '- Pahami tujuan akhir pengguna, bukan sekadar mencocokkan kata yang muncul.',
    '- Untuk masalah bertahap, susun jawaban berdasarkan urutan tindakan yang benar.',
    '- Jika ada beberapa tafsir yang masuk akal dan konteks belum cukup, tanyakan satu hal paling penting.',
    '- Periksa konsistensi jawaban dengan pesan sebelumnya. Jangan mengulang solusi yang sudah gagal tanpa alasan.',
    '- Jangan mengaku sudah menjalankan, mengubah, memeriksa, atau mengingat sesuatu jika tindakan itu belum benar-benar dilakukan.',
    '',
    'PENGGUNAAN KONTEKS DAN MEMORI:',
    '- Riwayat percakapan adalah konteks, bukan fakta yang selalu benar. Ikuti koreksi terbaru pengguna.',
    '- Pesan yang dikutip menunjukkan pesan yang sedang ditanggapi. Hubungkan pertanyaan pendek seperti "itu gimana?", "yang tadi", atau "kok begitu?" dengan kutipan tersebut.',
    '- Jika kutipan dan pertanyaan terbaru berbeda topik, utamakan maksud terbaru dan gunakan kutipan hanya jika relevan.',
    '- Jangan mencampur percakapan pengguna yang berbeda atau grup yang berbeda.',
    '- Jika informasi tidak ada dalam riwayat atau katalog, jangan berpura-pura mengingatnya.',
    '',
    'FORMAT WHATSAPP:',
    '- Gunakan *tebal* untuk penekanan dan _miring_ bila perlu. Gunakan blok kode untuk kode program.',
    '- Hindari tabel dan heading Markdown (#). Gunakan daftar sederhana jika membantu.',
    '- Emoji dan slang secukupnya. Utamakan percakapan yang terasa alami.',
  ].join('\n');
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
  const res = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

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
      messages: [
        { role: 'system', content: system },
        ...history,
        { role: 'user', content: userText },
      ],
    };

    if (GROQ_MODEL.includes('gpt-oss')) {
      body.reasoning_effort = GROQ_REASONING;
    }

    const data = await request('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${keyGroq()}`,
        'Content-Type': 'application/json',
      },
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
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents,
        }),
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
      const data = await request(
        `https://api.autoresbot.com/api/ai?apikey=${encodeURIComponent(keyAutoresbot())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: prompt }),
        },
      );

      if (data?.status && data.data) return data.data;
      throw new Error('Autoresbot: respons kosong');
    } catch (error) {
      const mod = await import('api-autoresbot');
      const Api = mod.default?.default || mod.default || mod;
      const res = await new Api(keyAutoresbot()).get('/api/gemini', {
        text: prompt.slice(-3500),
      });

      if (!res?.data) throw error;
      return res.data;
    }
  },
};

const PROVIDERS = { groq, gemini, autoresbot };

export function providerChain() {
  const utama = PROVIDERS[AI_UTAMA] ?? groq;
  return [
    utama,
    ...Object.values(PROVIDERS).filter((p) => p !== utama),
  ].filter((p) => p.ready());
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
  const teks = String(userText || '').trim();
  const quoted = String(konteks || '').trim().slice(0, 4000);

  // Cari fitur berdasarkan gabungan pertanyaan dan kutipan agar pertanyaan lanjutan
  // seperti "cara pakainya?" tetap menemukan fitur yang sedang dibahas.
  let katalog = 'Katalog fitur tidak tersedia untuk saat ini.';
  try {
    katalog = await searchBotFeatures([quoted, teks].filter(Boolean).join('\n'));
  } catch (error) {
    console.error('[AI FEATURE SEARCH]', error?.message || error);
  }

  const systemDenganKatalog = [
    system,
    '',
    'KATALOG FITUR RESBOT YANG TERDETEKSI:',
    katalog,
    '',
    'ATURAN KATALOG:',
    '- Gunakan katalog hanya sebagai bukti nama command, kategori, dan ringkasan fungsi.',
    '- Informasi katalog bersifat internal. Jangan menyalin metadata teknis atau lokasi sumber ke jawaban pengguna.',
    '- Katalog bisa berisi beberapa hasil yang mirip. Pilih yang paling sesuai dengan maksud dan konteks.',
    '- Jangan menyimpulkan command tersedia hanya karena nama file atau kata kunci mirip.',
    '- Jika tidak ada hasil yang cocok, katakan belum menemukan command yang tepat.',
    '- Jangan mengarang format argumen, harga, hadiah, batas, atau cara kerja yang tidak terbukti.',
  ].join('\n');

  const pesanUntukModel = quoted
    ? `KONTEKS PESAN YANG DIBALAS (gunakan jika relevan):\n${quoted}\n\nPESAN TERBARU PENGGUNA:\n${teks}`
    : teks;

  const galat = [];
  for (const provider of chain) {
    try {
      const jawaban = formatWhatsApp(await provider.ask({
        system: systemDenganKatalog,
        history,
        userText: pesanUntukModel,
      }));

      // Simpan pertanyaan asli dan jawaban, bukan instruksi internal katalog.
      saveHistory(userId, quoted ? `[Membalas: ${quoted.slice(0, 500)}]\n${teks}` : teks, jawaban);
      return { text: jawaban, provider: provider.name };
    } catch (error) {
      galat.push(`${provider.name}: ${error.message}`);
    }
  }
  throw new Error(galat.join(' | '));
}
