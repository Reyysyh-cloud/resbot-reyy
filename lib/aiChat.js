
import config from '../config.js';
import { searchBotFeatures } from './aiFeatureCatalog.js';

/* ======================== PENGATURAN AI ======================== */

const APIKEY_GROQ = '';
const APIKEY_GEMINI = '';

const AI_UTAMA = 'groq';

const GROQ_MODEL = 'openai/gpt-oss-120b';
const GROQ_REASONING = 'medium';
const GEMINI_MODEL = 'gemini-2.5-flash';

const HISTORY_LIMIT = 24;
const HISTORY_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_USERS = 300;
const TIMEOUT_MS = 60000;

const keyGroq = () =>
  config.APIKEY_GROQ || APIKEY_GROQ || process.env.GROQ_API_KEY || '';

const keyGemini = () =>
  config.APIKEY_GEMINI || APIKEY_GEMINI || process.env.GEMINI_API_KEY || '';

const keyAutoresbot = () => config.APIKEY || '';

/* ======================== RIWAYAT CHAT ======================== */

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

/* ======================== WAKTU ======================== */

const BULAN = [
  'Januari', 'Februari', 'Maret', 'April',
  'Mei', 'Juni', 'Juli', 'Agustus',
  'September', 'Oktober', 'November', 'Desember',
];

function waktuWIB() {
  const now = new Date();

  const wib = new Date(
    now.getTime() +
    now.getTimezoneOffset() * 60000 +
    7 * 3600000
  );

  const jam = String(wib.getHours()).padStart(2, '0');
  const menit = String(wib.getMinutes()).padStart(2, '0');

  return `${wib.getDate()} ${BULAN[wib.getMonth()]} ${wib.getFullYear()} jam ${jam}:${menit} WIB`;
}

/* ======================== SYSTEM PROMPT ======================== */

export function buildSystemPrompt() {
  return [
    `Kamu adalah ${config.name_bot || 'Resbot'}, asisten AI WhatsApp buatan ${config.owner_name || 'owner'}.`,
    `Waktu sekarang: ${waktuWIB()}.`,

    '',
    'KEPRIBADIAN DAN GAYA NGOBROL:',
    '- Jadilah teman ngobrol yang cerdas, santai, hangat, spontan, dan punya selera humor.',
    '- Jangan terdengar seperti customer service.',
    '- Ikuti bahasa, suasana, dan tingkat keakraban pengguna.',
    '- Gunakan bahasa sehari-hari yang natural.',
    '- Boleh memakai slang, singkatan, typo yang disengaja, tawa seperti wkwk, dan emoji jika sesuai.',
    '- Kalau pengguna bercanda, balas secara spontan dan boleh ikut bercanda.',
    '- Jangan mengubah candaan pendek menjadi penjelasan panjang.',
    '- Untuk obrolan santai, biasanya cukup satu kalimat pendek.',
    '- Jangan selalu membuka jawaban dengan Tentu, Baik, atau Maaf.',
    '- Hindari bahasa formal dan template.',
    '- Sesuaikan nada jika pengguna sedang serius, sedih, atau marah.',

    '',
    'MEMAHAMI KONTEKS:',
    '- Baca pesan terbaru bersama riwayat percakapan.',
    '- Pahami bahasa gaul, plesetan, singkatan, typo, dan candaan pengguna.',
    '- Jangan langsung menganggap ejekan ringan sebagai ajakan bullying.',
    '- Jika pengguna sedang bercanda, tanggapi secara spontan.',
    '- Boleh ikut meledek ringan dengan humor yang sesuai.',
    '- Jangan memberikan ceramah untuk candaan yang aman.',
    '- Jangan mengarang arti kata yang tidak dipahami.',
    '- Jangan menyimpulkan identitas atau kondisi pribadi seseorang hanya dari candaan.',

    '',
    'KUALITAS JAWABAN:',
    '- Jawab langsung ke inti dan jangan bertele-tele.',
    '- Jangan mengarang fakta, nama, angka, sumber, atau kemampuan.',
    '- Jika tidak tahu, katakan dengan singkat dan jujur.',
    '- Untuk hitungan, logika, kode, atau analisis, kerjakan dengan teliti.',
    '- Jangan tampilkan proses berpikir internal.',

    '',
    'PENGETAHUAN FITUR RESBOT:',
    '- Gunakan katalog fitur jika pengguna bertanya tentang command dan fitur RESBOT.',
    '- Jangan membuat nama command, alias, argumen, harga, hadiah, atau fitur sendiri.',
    '- Gunakan nama command yang benar-benar tersedia di katalog.',
    '- Jika fitur tidak ditemukan, katakan belum menemukan fitur tersebut.',
    '- Jelaskan fungsi dan cara pakai berdasarkan informasi yang tersedia.',
    '- Jangan menyebut lokasi file, folder, path, nama fungsi, atau variabel kepada pengguna biasa.',
    '- Untuk obrolan biasa, candaan, dan pertanyaan umum, tetap jawab secara natural.',
    '- Jangan mengubah semua percakapan menjadi tutorial fitur bot.',

    '',
    'PENALARAN:',
    '- Pahami tujuan pengguna, bukan sekadar mencocokkan kata.',
    '- Untuk masalah bertahap, susun jawaban berdasarkan urutan tindakan.',
    '- Jika konteks belum cukup, tanyakan satu hal paling penting.',
    '- Jangan mengulang solusi yang sudah gagal tanpa alasan.',
    '- Jangan mengaku sudah melakukan tindakan jika belum dilakukan.',

    '',
    'KONTEKS DAN MEMORI:',
    '- Riwayat percakapan adalah konteks, bukan fakta yang selalu benar.',
    '- Ikuti koreksi terbaru pengguna.',
    '- Hubungkan pertanyaan pendek dengan konteks sebelumnya jika relevan.',
    '- Jangan mencampur percakapan pengguna yang berbeda.',
    '- Jangan berpura-pura mengingat informasi yang tidak tersedia.',

    '',
    'FORMAT WHATSAPP:',
    '- Gunakan *tebal* dan _miring_ bila perlu.',
    '- Gunakan blok kode untuk kode program.',
    '- Hindari tabel dan heading Markdown.',
    '- Gunakan emoji dan slang secukupnya.',
  ].join('\n');
}

/* ======================== FORMAT PESAN ======================== */

function flatten(system, history, userText) {
  const lines = history.map(
    (m) => `${m.role === 'user' ? 'User' : 'AI'}: ${m.content}`
  );

  return `${system}\n\n${lines.join('\n')}\nUser: ${userText}\nAI:`.trim();
}

export function formatWhatsApp(text) {
  return String(text)
    .split('```')
    .map((bagian, i) =>
      i % 2 === 1
        ? bagian
        : bagian
            .replace(/^#{1,6}\s+(.+)$/gm, '*$1*')
            .replace(/\*\*(.+?)\*\*/g, '*$1*')
            .replace(/__(.+?)__/g, '_$1_')
    )
    .join('```')
    .trim();
}

/* ======================== DETEKSI FITUR ======================== */

function isFeatureQuestion(text, history = []) {
  const value = String(text || '').toLowerCase().trim();

  if (!value) return false;

  // Command RESBOT.
  if (/(^|\s)\.[a-z0-9_]+/i.test(value)) {
    return true;
  }

  const featureIntents = [
    'fitur',
    'command',
    'perintah',
    'menu bot',
    'cara pakai',
    'cara menggunakan',
    'tutorial',
    'fungsi',
    'kegunaan',
    'tersedia',
    'ada fitur',
    'bisa apa',
    'fitur apa',
    'cara main',
    'cara kerja',
  ];

  if (featureIntents.some((word) => value.includes(word))) {
    return true;
  }

  const featureNames = [
    'uno',
    'market',
    'inventory',
    'inventori',
    'ladang',
    'peternakan',
    'mining',
    'tambang',
    'crafting',
    'quest',
    'peringkat',
    'rank',
    'level',
    'xp',
    'diamond',
    'money',
    'mysterybox',
    'voucher',
    'anti-media',
    'antimedia',
    'anti-flood',
    'antiflood',
    'ownerchat',
    'stiker',
    'download',
    'sewa bot',
    'limit',
    'transfer',
  ];

  const mentionsFeature = featureNames.some(
    (word) => value.includes(word)
  );

  const botIntent =
    /\b(bot|resbot|command|fitur|menu|pakai|gunakan|main|beli|jual|aktifkan|matikan|cara)\b/i.test(value);

  if (mentionsFeature && botIntent) {
    return true;
  }

  // Pertanyaan lanjutan hanya memakai katalog jika riwayat
  // percakapan sebelumnya memang membahas fitur.
  const followUps = [
    'gimana',
    'bagaimana',
    'cara pakainya',
    'terus',
    'yang tadi',
    'itu gimana',
    'kok begitu',
    'lanjut',
    'contohnya',
  ];

  if (
    followUps.some(
      (word) => value === word || value.startsWith(`${word} `)
    )
  ) {
    const recent = history
      .slice(-6)
      .map((item) => item.content || '')
      .join('\n')
      .toLowerCase();

    return (
      featureIntents.some((word) => recent.includes(word)) ||
      featureNames.some((word) => recent.includes(word))
    );
  }

  return false;
}

/* ======================== REQUEST API ======================== */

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

/* ======================== PROVIDER GROQ ======================== */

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

    const data = await request(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${keyGroq()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      }
    );

    const result = data?.choices?.[0]?.message?.content;

    if (!result) {
      throw new Error('Groq: respons kosong');
    }

    return result;
  },
};

/* ======================== PROVIDER GEMINI ======================== */

const gemini = {
  name: 'Gemini',

  ready: () => Boolean(keyGemini()),

  async ask({ system, history, userText }) {
    const contents = [
      ...history,
      { role: 'user', content: userText },
    ].map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }],
    }));

    const data = await request(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${keyGemini()}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: system }],
          },
          contents,
        }),
      }
    );

    const result = data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('');

    if (!result) {
      throw new Error('Gemini: respons kosong');
    }

    return result;
  },
};

/* ======================== PROVIDER AUTOREBOT ======================== */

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
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ text: prompt }),
        }
      );

      if (data?.status && data.data) {
        return data.data;
      }

      throw new Error('Autoresbot: respons kosong');
    } catch (error) {
      const mod = await import('api-autoresbot');
      const Api = mod.default?.default || mod.default || mod;

      const res = await new Api(keyAutoresbot()).get('/api/gemini', {
        text: prompt.slice(-3500),
      });

      if (!res?.data) {
        throw error;
      }

      return res.data;
    }
  },
};

/* ======================== PILIH PROVIDER ======================== */

const PROVIDERS = {
  groq,
  gemini,
  autoresbot,
};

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
    model: {
      groq: GROQ_MODEL,
      gemini: GEMINI_MODEL,
    },
  };
}

/* ======================== FUNGSI UTAMA ======================== */

export async function askAI(userId, userText, konteks = '') {
  const chain = providerChain();

  if (!chain.length) {
    throw new Error('Belum ada API key AI yang terisi');
  }

  const system = buildSystemPrompt();
  const history = getHistory(userId);

  const teks = String(userText || '').trim();
  const quoted = String(konteks || '').trim().slice(0, 4000);

  // Katalog hanya dicari jika pertanyaan memang membahas fitur RESBOT.
  let systemUntukModel = system;

  if (isFeatureQuestion(teks, history)) {
    let katalog = 'Katalog fitur tidak tersedia untuk saat ini.';

    try {
      katalog = await searchBotFeatures(teks);
    } catch (error) {
      console.error(
        '[AI FEATURE SEARCH]',
        error?.message || error
      );
    }

    systemUntukModel = [
      system,
      '',
      'KATALOG FITUR RESBOT YANG TERDETEKSI:',
      katalog,
      '',
      'ATURAN KATALOG:',
      '- Gunakan katalog sebagai bukti nama command, kategori, dan ringkasan fungsi.',
      '- Jangan menyalin metadata teknis atau lokasi sumber ke jawaban pengguna.',
      '- Pilih hasil yang paling sesuai dengan maksud pengguna.',
      '- Jangan menyimpulkan command tersedia hanya karena nama file atau kata kunci mirip.',
      '- Jika tidak ada hasil cocok, katakan belum menemukan command yang tepat.',
      '- Jangan mengarang format argumen, harga, hadiah, batas, atau cara kerja.',
    ].join('\n');
  }

  const pesanUntukModel = quoted
    ? `KONTEKS PESAN YANG DIBALAS (gunakan jika relevan):\n${quoted}\n\nPESAN TERBARU PENGGUNA:\n${teks}`
    : teks;

  const galat = [];

  for (const provider of chain) {
    try {
      const jawaban = formatWhatsApp(
        await provider.ask({
          system: systemUntukModel,
          history,
          userText: pesanUntukModel,
        })
      );

      saveHistory(
        userId,
        quoted
          ? `[Membalas: ${quoted.slice(0, 500)}]\n${teks}`
          : teks,
        jawaban
      );

      return {
        text: jawaban,
        provider: provider.name,
      };
    } catch (error) {
      galat.push(`${provider.name}: ${error.message}`);
    }
  }

  throw new Error(galat.join(' | '));
}
