/**
 * Tulisan di atas stiker, untuk `.s teks <tulisan>` dan `.sa teks <tulisan>`.
 *
 * Tulisan dirender sharp menjadi lapisan PNG 512x512 transparan, lalu ditempel
 * ke gambar (sharp) atau video (filter overlay FFmpeg). Teks dari user TIDAK
 * pernah masuk ke perintah/filter FFmpeg, jadi tanda kutip, titik dua, %,
 * backslash, dll. aman.
 *
 * Font disertakan di media/fonts supaya tetap jalan di panel tanpa font sistem.
 */
import path from 'path';
import { fileURLToPath } from 'url';
import webpmux from 'node-webpmux';

const webp = webpmux.default || webpmux;

const FONT_FILE = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../media/fonts/DejaVuSans-Bold.ttf',
);

const UKURAN = 512;
const MAKS_KARAKTER = 200;
const LEBAR_TEKS = 456;
const TINGGI_TEKS_MAKS = 220;
const PAD_X = 14;
const PAD_Y = 10;
const JARAK_BAWAH = 12;
const UKURAN_FONT = [40, 34, 28, 24, 20, 16];

/** Error yang pesannya boleh ditampilkan langsung ke user. */
function galatUser(pesan) {
  return Object.assign(new Error(pesan), { untukUser: true });
}

/**
 * Baca argumen command.
 * @returns {string|null} null bila bukan bentuk `teks ...`; '' bila tulisannya kosong.
 */
function ambilTulisan(content) {
  const cocok = String(content || '').trim().match(/^teks(?:\s+([\s\S]*))?$/i);
  return cocok ? (cocok[1] || '').trim() : null;
}

/** Buang emoji (font bawaan tidak punya glifnya) dan karakter kontrol. */
function bersihkan(tulisan) {
  return String(tulisan || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200D\uFE0F\u20E3]/gu, '')
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/** sharp membaca teks sebagai markup Pango, jadi karakter markup wajib di-escape. */
const escapeMarkup = (teks) =>
  teks.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Lapisan 512x512: tulisan putih tebal, rata tengah, di kotak hitam
 * transparan pada bagian bawah. Baris panjang dibungkus otomatis, dan huruf
 * dikecilkan bila tulisannya banyak.
 * @returns {Promise<Buffer>} PNG
 */
async function buatOverlayTeks(tulisan) {
  const teks = bersihkan(tulisan);
  if (!teks) throw galatUser('Tulisannya kosong (emoji belum didukung pada tulisan stiker).');
  if ([...teks].length > MAKS_KARAKTER) {
    throw galatUser(`Tulisan terlalu panjang, maksimal ${MAKS_KARAKTER} karakter.`);
  }

  const sharp = (await import('sharp')).default;
  let lapisan;
  for (const ukuran of UKURAN_FONT) {
    lapisan = await sharp({
      text: {
        text: `<span foreground="white">${escapeMarkup(teks)}</span>`,
        font: `DejaVu Sans Bold ${ukuran}`,
        fontfile: FONT_FILE,
        width: LEBAR_TEKS,
        align: 'centre',
        wrap: 'word-char',
        dpi: 72,
        rgba: true,
      },
    })
      .png()
      .toBuffer({ resolveWithObject: true });
    if (lapisan.info.height <= TINGGI_TEKS_MAKS && lapisan.info.width <= UKURAN - 2 * PAD_X) break;
  }

  const { width, height } = lapisan.info;
  if (height > TINGGI_TEKS_MAKS || width > UKURAN - 2 * PAD_X) {
    throw galatUser('Tulisan tidak muat di stiker. Kurangi panjang atau jumlah barisnya.');
  }

  const lebarKotak = width + 2 * PAD_X;
  const tinggiKotak = height + 2 * PAD_Y;
  const kiri = Math.round((UKURAN - lebarKotak) / 2);
  const atas = UKURAN - JARAK_BAWAH - tinggiKotak;
  const kotak = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${UKURAN}" height="${UKURAN}">` +
      `<rect x="${kiri}" y="${atas}" width="${lebarKotak}" height="${tinggiKotak}" rx="14" fill="#000" fill-opacity="0.55"/>` +
      `</svg>`,
  );

  return sharp(kotak)
    .composite([{ input: lapisan.data, left: kiri + PAD_X, top: atas + PAD_Y }])
    .png()
    .toBuffer();
}

/** node-webpmux menghilangkan bit alpha VP8X pada webp animasi; pasang lagi. */
function pasangBitAlpha(buffer) {
  if (buffer.toString('ascii', 12, 16) === 'VP8X') buffer[20] |= 0x10;
  return buffer;
}

/**
 * Gambar / stiker / GIF -> webp 512x512 bertulisan. Sumber animasi tetap
 * animasi (tulisan ditempel di setiap frame).
 * @param {Buffer} media
 * @param {string} tulisan
 * @param {number} batas ukuran maksimal hasil (byte)
 * @returns {Promise<Buffer>}
 */
async function tempelTeksStiker(media, tulisan, batas = 999 * 1024) {
  const sharp = (await import('sharp')).default;
  const overlay = await buatOverlayTeks(tulisan);
  const meta = await sharp(media, { animated: true }).metadata();
  const jumlah = meta.pages || 1;

  const olah = (page) =>
    sharp(media, { page })
      .resize(UKURAN, UKURAN, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .ensureAlpha()
      .composite([{ input: overlay }])
      .png()
      .toBuffer();

  let hasil;
  if (jumlah === 1) {
    const gambar = await olah(0);
    for (const quality of [80, 60, 40, 20]) {
      hasil = await sharp(gambar).webp({ quality }).toBuffer();
      if (hasil.length <= batas) return hasil;
    }
    return hasil;
  }

  // Bila kebesaran: turunkan kualitas, lalu ambil frame berselang.
  for (const { lompat, quality } of [
    { lompat: 1, quality: 70 },
    { lompat: 1, quality: 40 },
    { lompat: 2, quality: 40 },
    { lompat: 3, quality: 25 },
    { lompat: 5, quality: 20 },
  ]) {
    const frames = [];
    for (let i = 0; i < jumlah; i += lompat) {
      const buffer = await sharp(await olah(i)).webp({ quality }).toBuffer();
      const delay = (meta.delay || [])
        .slice(i, i + lompat)
        .reduce((total, d) => total + (d || 100), 0);
      frames.push(
        await webp.Image.generateFrame({ buffer, delay: delay || 100, blend: false, dispose: false }),
      );
    }
    hasil = pasangBitAlpha(
      await webp.Image.save(null, {
        width: UKURAN,
        height: UKURAN,
        frames,
        loops: 0,
        bgColor: [0, 0, 0, 0],
      }),
    );
    if (hasil.length <= batas) break;
  }
  return hasil;
}

export { ambilTulisan, buatOverlayTeks, tempelTeksStiker };
