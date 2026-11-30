import { downloadQuotedMedia, downloadMedia, reply } from '../../lib/utils.js';
import fs from 'fs';
import path from 'path';
import mess from '../../strings.js';
import axios from 'axios';
import config from '../../config.js';
import { uploadImageFile, logShort } from '../../lib/uploader.js';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const API_BASE_URL = 'https://api.autoresbot.com';
const CREATE_ENDPOINT = `${API_BASE_URL}/api/ai-image`;
const POLLING_ENDPOINT = CREATE_ENDPOINT;

const http = axios.create({
  timeout: 240000,
  validateStatus: () => true,
});

async function handle(sock, messageInfo) {
  const { m, remoteJid, message, prefix, command, type, isQuoted, content } = messageInfo;

  try {
    const mediaType = isQuoted ? isQuoted.type : type;
    if (mediaType !== 'image') {
      return await reply(m, `⚠️ _Kirim/Balas gambar dengan caption *${prefix + command}*_`);
    }

    if (!content) {
      return await reply(
        m,
        `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _${
          prefix + command
        } https://chat.whatsapp.com/xxxxxxxxxxxxxxxx_`,
      );
    }

    await sock.sendMessage(remoteJid, {
      react: { text: '⏰', key: message.key },
    });

    let media;

    try {
      media = isQuoted ? await downloadQuotedMedia(message) : await downloadMedia(message);
    } catch (err) {
      if (err.code === 'ECONNRESET' || err.message?.includes('terminated')) {
        return await reply(
          m,
          '❌ Gagal mengunduh gambar dari WhatsApp.\n\nSilakan kirim ulang gambar dan coba lagi.',
        );
      }

      throw err;
    }

    const mediaPath = path.join('tmp', media);

    if (!fs.existsSync(mediaPath)) {
      return await reply(m, '❌ File gambar tidak ditemukan.\nSilakan kirim ulang gambar.');
    }

    let imageUrl;
    try {
      imageUrl = await uploadImageFile(mediaPath, { convert: true, label: 'AIIMG' });
    } catch (err) {
      logShort('AIIMG', `Upload gagal: ${err.serverMessage || err.message}`, err);
      return await reply(m, '❌ Gagal mengupload gambar.\nSilakan coba beberapa saat lagi.');
    }

    const createRes = await http.get(CREATE_ENDPOINT, {
      params: { url: imageUrl, prompt: content },
      headers: {
        Authorization: `Bearer ${config.APIKEY}`,
      },
    });

    if (!createRes.data?.job_id) {
      return await reply(m, '❌ Gagal memproses gambar.\nSilakan coba lagi.');
    }

    let finalImageUrl = createRes.data.status === 'done' ? createRes.data.result : null;

    const maxRetry = 48;
    const delayMs = 5000;
    let attempt = 0;

    while (!finalImageUrl && attempt < maxRetry) {
      attempt++;

      await delay(delayMs);

      try {
        const pollRes = await http.get(POLLING_ENDPOINT, {
          params: { url: imageUrl, prompt: content },
          headers: {
            Authorization: `Bearer ${config.APIKEY}`,
          },
        });

        const data = pollRes.data || {};

        if (data.status === 'done') {
          finalImageUrl = data.result;
          break;
        }

        if (data.status === 'failed' || data.status === 'expired') {
          return await reply(m, '❌ Proses gambar gagal.\nSilakan coba lagi.');
        }

        if (data.status === 'error') {
          logShort('AIIMG', `Polling ditolak: ${data.error || JSON.stringify(data)}`);
          return await reply(m, '❌ Gagal memproses gambar.\nSilakan coba lagi.');
        }
      } catch (pollError) {
        if (pollError.code !== 'ECONNRESET' && pollError.code !== 'ETIMEDOUT') {
          throw pollError;
        }
      }
    }

    if (!finalImageUrl) {
      return await reply(m, '❌ Waktu proses terlalu lama.\nSilakan coba lagi nanti.');
    }

    const imageRes = await http.get(finalImageUrl, {
      responseType: 'arraybuffer',
      timeout: 120000,
    });

    if (imageRes.status !== 200) {
      return await reply(m, '❌ Gagal mengambil hasil gambar.\nSilakan coba lagi.');
    }

    const MediaBuffer = Buffer.from(imageRes.data);

    await sock.sendMessage(
      remoteJid,
      {
        image: MediaBuffer,
        caption: mess.general.success,
      },
      { quoted: message },
    );
  } catch (error) {
    logShort('AIIMG', `Error: ${error?.serverMessage || error?.message || error}`, error);
    await reply(m, '❌ Terjadi kesalahan saat memproses gambar.\nSilakan coba lagi nanti.');
  }
}

export default {
  handle,
  Commands: ['aiimg'],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
