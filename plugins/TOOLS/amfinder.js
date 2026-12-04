import axios from 'axios';
import { YouTubeSearch } from '../../lib/ytSearch.js';
import { resolveTiktokUrl } from '../../lib/scrape/tiktok.js';
import { cariPreset, cariPresetYoutube, ekstrakIdVideoYoutube } from '../../lib/amFinder.js';

const UA_DESKTOP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const HOST_TIKWM = ['https://www.tikwm.com', 'https://tikwm.com'];

async function http({ jalur, params, metode }) {
  const headers = {
    'User-Agent': UA_DESKTOP,
    Accept: 'application/json, text/javascript, */*; q=0.01',
    'Accept-Language': 'en-US,en;q=0.9',
    Origin: 'https://www.tikwm.com',
    Referer: 'https://www.tikwm.com/',
    'X-Requested-With': 'XMLHttpRequest',
    Cookie: 'current_language=en',
  };
  let terakhir = { code: -1, msg: 'tidak ada respons' };
  for (const host of HOST_TIKWM) {
    try {
      const res =
        metode === 'post'
          ? await axios.post(`${host}${jalur}`, new URLSearchParams(params), {
              headers: { ...headers, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
              timeout: 20000,
            })
          : await axios.get(`${host}${jalur}`, { headers, params, timeout: 20000 });
      return res.data;
    } catch (e) {
      const status = e.response?.status;
      terakhir = { code: -1, msg: status ? `HTTP ${status}` : e.message };
    }
  }
  return terakhir;
}

async function oembed(url) {
  const res = await axios.get('https://www.tiktok.com/oembed', {
    params: { url },
    headers: { 'User-Agent': UA_DESKTOP },
    timeout: 15000,
  });
  return res.data;
}

const langsung = {
  async halaman(url) {
    const res = await axios.get(url, {
      headers: {
        'User-Agent': UA_DESKTOP,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      timeout: 20000,
    });
    const kuki = (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ');
    const cocok = /<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/.exec(
      String(res.data),
    );
    if (!cocok) return { kuki };
    const item = JSON.parse(cocok[1])?.__DEFAULT_SCOPE__?.['webapp.video-detail']?.itemInfo?.itemStruct;
    return {
      kuki,
      judul: item?.desc,
      pembuat: item?.author?.uniqueId,
      nama: item?.author?.nickname,
      id: item?.id,
      bio: item?.author?.signature,
    };
  },

  async komentar({ id, kursor, kuki, url }) {
    const res = await axios.get('https://www.tiktok.com/api/comment/list/', {
      params: { aid: 1988, aweme_id: id, count: 50, cursor: kursor },
      headers: { 'User-Agent': UA_DESKTOP, Referer: url, ...(kuki ? { Cookie: kuki } : {}) },
      timeout: 20000,
    });
    return Array.isArray(res.data?.comments) ? res.data : null;
  },

  async balasan({ id, idKomentar, kuki, url }) {
    const res = await axios.get('https://www.tiktok.com/api/comment/list/reply/', {
      params: { aid: 1988, item_id: id, comment_id: idKomentar, count: 50, cursor: 0 },
      headers: { 'User-Agent': UA_DESKTOP, Referer: url, ...(kuki ? { Cookie: kuki } : {}) },
      timeout: 20000,
    });
    return Array.isArray(res.data?.comments) ? res.data : null;
  },
};

// Pencarian lewat scraper bawaan (lib/ytSearch.js); paket yt-search sudah tidak dipakai.
// Bentuk hasilnya disamakan dengan yang dibaca lib/amFinder.js (videoId, title, author, description).
const pencariYt = new YouTubeSearch({ timeout: 15000 });

function ambilJsonDariHtml(html, penanda) {
  const awal = html.indexOf(penanda);
  if (awal === -1) return null;
  const mulai = html.indexOf('{', awal + penanda.length);
  if (mulai === -1) return null;
  let dalam = 0;
  let kutip = false;
  let lolos = false;
  for (let i = mulai; i < html.length; i++) {
    const c = html[i];
    if (kutip) {
      if (lolos) lolos = false;
      else if (c === '\\') lolos = true;
      else if (c === '"') kutip = false;
      continue;
    }
    if (c === '"') kutip = true;
    else if (c === '{') dalam++;
    else if (c === '}' && --dalam === 0) {
      try {
        return JSON.parse(html.slice(mulai, i + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}

const yt = {
  cari: async (q) =>
    (await pencariYt.search(q)).slice(0, 15).map((v) => ({
      videoId: v.id,
      title: v.title,
      description: v.description === '-' ? '' : v.description,
      author: { name: v.channel === '-' ? '' : v.channel },
    })),
  detail: async (videoId) => {
    const res = await axios.get(`https://www.youtube.com/watch?v=${videoId}&hl=en&gl=US`, {
      headers: { 'User-Agent': UA_DESKTOP, 'Accept-Language': 'en-US,en;q=0.9' },
      timeout: 20000,
      responseType: 'text',
    });
    const info = ambilJsonDariHtml(String(res.data), 'ytInitialPlayerResponse')?.videoDetails;
    if (!info) return null;
    return {
      title: info.title || '',
      description: info.shortDescription || '',
      author: { name: info.author || '' },
    };
  },
};

function dengan(promise, ms, label) {
  let timer;
  const habis = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} terlalu lama merespons`)), ms);
  });
  return Promise.race([promise, habis]).finally(() => clearTimeout(timer));
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, isQuoted, prefix, command } = messageInfo;
  const kirim = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  try {
    const sumberTeks = `${content || ''} ${isQuoted?.text || ''}`;
    const adaTiktok = /tiktok\.com/i.test(sumberTeks);
    const idYoutube = adaTiktok ? null : ekstrakIdVideoYoutube(sumberTeks);

    if (!adaTiktok && !idYoutube) {
      return await kirim(
        `⚠️ _Format Penggunaan:_\n\n` +
          `_💬 Link TikTok:_ _*${prefix + command} https://vt.tiktok.com/xxxx*_\n` +
          `_💬 Link YouTube:_ _*${prefix + command} https://youtu.be/xxxxxxxxxxx*_\n\n` +
          `_Atau balas pesan yang berisi link TikTok/YouTube dengan *${prefix + command}*._`,
      );
    }

    await sock.sendMessage(remoteJid, { react: { text: '⏰', key: message.key } });

    let teks;
    if (idYoutube) {
      await kirim('🔎 *Mencari preset...*\n⏳ _Membaca deskripsi video YouTube_');
      ({ teks } = await dengan(
        cariPresetYoutube({ videoId: idYoutube, yt, log: (p) => console.log('[amfinder]', p) }),
        45000,
        'Pencarian preset YouTube',
      ));
    } else {
      await kirim('🔎 *Mencari preset...*\n⏳ _Deskripsi, komentar, balasan, dan YouTube pembuat_');
      const url = await dengan(resolveTiktokUrl(sumberTeks), 15000, 'Resolve link TikTok');
      ({ teks } = await dengan(
        cariPreset({ url, http, yt, oembed, langsung, log: (p) => console.log('[amfinder]', p) }),
        90000,
        'Pencarian preset',
      ));
    }

    await kirim(teks);
  } catch (error) {
    console.error('Kesalahan pada amfinder:', error);
    await kirim(`Maaf, gagal mencari preset.\n\n*Detail Kesalahan:* ${error.message || error}`);
  }
}

export default {
  handle,
  Commands: ['amfinder', 'alightfinder', 'caripreset'],
  MenuCommands: ['amfinder'],
  OnlyPremium: false,
  OnlyOwner: false,
};
