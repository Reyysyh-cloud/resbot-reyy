import { logWithTime } from './utils.js';

const PERCOBAAN_DEFAULT = 8;
const JEDA_DEFAULT = 4000;
const JEDA_MAKS = 15000;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function ambilUrlMedia(response) {
  const kandidat = [
    response?.data?.url,
    response?.data?.result?.url,
    response?.data?.data?.url,
    response?.data?.download?.url,
    response?.data?.link,
    response?.result?.url,
    response?.url,
  ];

  return kandidat.find((url) => typeof url === 'string' && url.startsWith('http')) || null;
}

function alasanApi(response) {
  const pesan =
    response?.message || response?.msg || response?.error || response?.data?.message;
  return typeof pesan === 'string' && pesan.trim() ? pesan.trim() : null;
}

const POLA_PERCUMA_DIULANG = [
  /^Unauthorized/i,
  /^Forbidden/i,
  /^Not Found/i,
  /^Bad Request/i,
  /api ?key/i,
];

function percumaDiulang(error) {
  const pesan = String(error?.message || error || '');
  return POLA_PERCUMA_DIULANG.some((pola) => pola.test(pesan));
}

function alasanUntukUser(error) {
  const pesan = String(error?.message || error || '');

  if (/reading 'url'|tidak memuat link/i.test(pesan)) {
    return 'server downloader tidak mengembalikan link unduhan';
  }
  if (/^Unauthorized|^Forbidden|api ?key/i.test(pesan)) {
    return 'APIKEY tidak valid, kedaluwarsa, atau kuotanya habis';
  }
  if (/Too Many Requests/i.test(pesan)) {
    return 'permintaan ke server downloader sedang terlalu banyak';
  }
  if (/Internal Server Error/i.test(pesan)) {
    return 'server downloader sedang bermasalah';
  }
  if (/No response received|ETIMEDOUT|ECONNRESET|ENOTFOUND|timeout/i.test(pesan)) {
    return 'server downloader tidak merespons';
  }
  if (/^Not Found/i.test(pesan)) {
    return 'endpoint downloader tidak ditemukan';
  }
  if (/^Bad Request/i.test(pesan)) {
    return 'link yang dikirim ditolak server downloader';
  }
  if (/API menolak: /i.test(pesan)) {
    return pesan.replace(/^API menolak: /i, '');
  }

  return pesan || 'penyebab tidak diketahui';
}

async function ambilMediaDenganRetry(api, endpoint, params, opsi = {}) {
  const {
    percobaan = PERCOBAAN_DEFAULT,
    jeda = JEDA_DEFAULT,
    jedaMaks = JEDA_MAKS,
    label = endpoint,
  } = opsi;

  let errorTerakhir;

  for (let ke = 1; ke <= percobaan; ke++) {
    try {
      const response = await api.get(endpoint, params);
      const url = ambilUrlMedia(response);

      if (url) return { url, response, percobaanKe: ke };

      const alasan = alasanApi(response);
      throw new Error(
        alasan ? `API menolak: ${alasan}` : 'Response API tidak memuat link unduhan',
      );
    } catch (error) {
      errorTerakhir = error;

      if (percumaDiulang(error)) {
        error.percobaan = ke;
        error.percuma = true;
        throw error;
      }

      if (ke < percobaan) {
        const tunggu = Math.min(jeda * ke, jedaMaks);
        logWithTime(
          'DOWNLOADER',
          `${label} gagal (percobaan ${ke}/${percobaan}): ${error?.message || error} - ulang dalam ${tunggu / 1000}s`,
        );
        await delay(tunggu);
      }
    }
  }

  const akhir = errorTerakhir instanceof Error ? errorTerakhir : new Error(String(errorTerakhir));
  akhir.percobaan = percobaan;
  throw akhir;
}

function pesanGagal(jenis, error, ulangiDengan = '') {
  const alasan = alasanUntukUser(error);
  const percobaan = error?.percobaan;

  const usaha = error?.percuma
    ? '_Permintaan langsung ditolak server, jadi tidak diulang._'
    : percobaan > 1
      ? `_Sudah dicoba otomatis ${percobaan} kali, tapi tetap gagal._`
      : '_Permintaan gagal diproses._';

  const saran = error?.percuma
    ? '_Laporkan ke owner bot ya._'
    : ulangiDengan
      ? `_Coba lagi beberapa menit lagi dengan *${ulangiDengan}*_`
      : '_Silakan coba lagi beberapa menit lagi._';

  return `⚠️ _Gagal mengambil ${jenis} dari YouTube._\n\n${usaha}\n\n◧ _Penyebab: ${alasan}_\n\n${saran}`;
}

export { ambilMediaDenganRetry, ambilUrlMedia, alasanApi, alasanUntukUser, pesanGagal, delay };
