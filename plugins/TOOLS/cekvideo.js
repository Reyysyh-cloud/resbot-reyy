import { downloadQuotedMedia, downloadMedia, downloadToBuffer } from '../../lib/utils.js';
import { resolveTiktokUrl } from '../../lib/scrape/tiktok.js';
import { bacaInfoVideo, formatHasilCek } from '../../lib/videoInfo.js';
import ApiAutoresbotModule from 'api-autoresbot';
import config from '../../config.js';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;

const TMP_DIR = path.join(process.cwd(), 'tmp');

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Timeout: ${label} tidak merespons dalam ${ms / 1000}s`)),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function unduhVideoTiktok(link) {
  const validLink = await withTimeout(resolveTiktokUrl(link), 15000, 'resolve URL TikTok');

  const api = new ApiAutoresbot(config.APIKEY);
  const response = await withTimeout(
    api.get('/api/downloader/tiktok', { url: validLink }),
    30000,
    'API TikTok',
  );

  if (!response || response.code !== 200 || !response.data?.url) {
    throw new Error('Server TikTok tidak mengembalikan data valid');
  }

  const buffer = await withTimeout(
    downloadToBuffer(response.data.url, 'mp4', { timeout: 60000, retries: 2 }),
    130000,
    'download video TikTok',
  );

  const lokasi = path.join(TMP_DIR, `${uuidv4()}.mp4`);
  fs.mkdirSync(TMP_DIR, { recursive: true });
  fs.writeFileSync(lokasi, buffer);
  return lokasi;
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, type, isQuoted, content, prefix, command } = messageInfo;

  const kirim = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });
  let berkas = null;
  let hapusBerkas = false;

  try {
    const linkTiktok = /https?:\/\/\S*tiktok\.com\S*/i.exec(content || '')?.[0];
    const jenis = isQuoted ? isQuoted.type : type;

    if (linkTiktok) {
      await sock.sendMessage(remoteJid, { react: { text: '⏰', key: message.key } });
      berkas = await unduhVideoTiktok(linkTiktok);
      hapusBerkas = true;
    } else if (jenis === 'video') {
      await sock.sendMessage(remoteJid, { react: { text: '⏰', key: message.key } });
      const nama = isQuoted ? await downloadQuotedMedia(message) : await downloadMedia(message);
      berkas = nama ? path.join(TMP_DIR, nama) : null;
      hapusBerkas = true;
    } else {
      return await kirim(
        `⚠️ _Format Penggunaan:_\n\n` +
          `• Kirim/balas video dengan caption *${prefix + command}*\n` +
          `• Atau kirim link TikTok:\n💬 _Contoh:_ _*${prefix + command} https://vt.tiktok.com/xxxx*_`,
      );
    }

    if (!berkas || !fs.existsSync(berkas)) {
      throw new Error('File video tidak ditemukan setelah diunduh.');
    }

    const info = await bacaInfoVideo(berkas);
    if (!info.adaVideo) {
      return await kirim('⚠️ _File tersebut bukan video atau tidak bisa dibaca._');
    }

    await kirim(formatHasilCek(info));
  } catch (error) {
    console.error('Kesalahan pada cek kualitas video:', error);
    await kirim(`Maaf, gagal mengecek video.\n\n*Detail Kesalahan:* ${error.message || error}`);
  } finally {
    if (hapusBerkas && berkas) {
      try {
        fs.unlinkSync(berkas);
      } catch {
      }
    }
  }
}

export default {
  handle,
  Commands: ['cek', 'cekvideo', 'cekkualitas', 'cekkualitasvideo'],
  MenuCommands: ['cek'],
  OnlyPremium: false,
  OnlyOwner: false,
};
