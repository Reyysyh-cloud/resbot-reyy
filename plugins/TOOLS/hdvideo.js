import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { path as ffmpegPath } from '@ffmpeg-installer/ffmpeg';
import { downloadQuotedMedia, downloadMedia } from '../../lib/utils.js';
import { bacaInfoVideo } from '../../lib/videoInfo.js';

// Perjelas video lewat ffmpeg: kurangi noise, perbesar resolusi (lanczos), pertajam, lalu encode ulang
// dengan kualitas tinggi. Ini BUKAN AI upscaler: detail yang tidak ada di video asli tidak ikut muncul.
// Batas di bawah dipilih supaya aman di panel kecil (RAM 1-2 GB, CPU 80-120%).
const TMP_DIR = 'tmp';
const MAKS_DURASI_DETIK = 60;
const MAKS_INPUT_BYTE = 64 * 1024 * 1024;
const MAKS_HASIL_BYTE = 64 * 1024 * 1024;
const SISI_PENDEK_TARGET = 1080; // video diperbesar sampai sisi pendeknya sekitar ini
const PERBESAR_MAKS = 2; // paling banyak 2x dari ukuran asli
const SISI_PANJANG_MAKS = 1920;
const BATAS_KONVERSI_MS = 8 * 60 * 1000;

// Hanya satu video diproses sekali waktu, supaya panel kecil tidak kehabisan memori/CPU.
let sedangProses = false;

const namaTmp = (ext) =>
  path.join(TMP_DIR, `hdvideo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`);

// Ukuran hasil (genap). null = video sudah cukup besar, hanya dijernihkan tanpa diperbesar.
function hitungUkuran(lebar, tinggi) {
  if (!lebar || !tinggi) return null;
  const pendek = Math.min(lebar, tinggi);
  const panjang = Math.max(lebar, tinggi);
  const faktor = Math.min(PERBESAR_MAKS, SISI_PENDEK_TARGET / pendek, SISI_PANJANG_MAKS / panjang);
  if (faktor < 1.05) return null;
  const genap = (n) => Math.max(2, Math.round((n * faktor) / 2) * 2);
  return { lebar: genap(lebar), tinggi: genap(tinggi) };
}

function jalankanFfmpeg(args, batasMs) {
  return new Promise((resolve, reject) => {
    const proses = spawn(ffmpegPath, ['-hide_banner', '-nostdin', ...args], {
      windowsHide: true,
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let stderr = '';
    proses.stderr.on('data', (d) => {
      stderr += d;
      if (stderr.length > 200000) stderr = stderr.slice(-100000);
    });
    const timer = setTimeout(() => {
      proses.kill('SIGKILL');
      reject(new Error(`Proses terlalu lama (lebih dari ${Math.round(batasMs / 60000)} menit)`));
    }, batasMs);
    proses.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proses.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stderr });
    });
  });
}

const formatUkuran = (byte) => `${(byte / 1024 / 1024).toFixed(1)} MB`;

async function handle(sock, messageInfo) {
  const { remoteJid, message, type, isQuoted, content, prefix, command } = messageInfo;
  const kirim = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  const jenis = isQuoted ? isQuoted.type : type;
  if (jenis !== 'video') {
    return await kirim(
      `⚠️ _Kirim/Balas *video* dengan caption *${prefix + command}*_\n\n` +
        `💬 _Contoh:_ _*${prefix + command}*_ atau _*${prefix + command} doc*_ (hasil dikirim sebagai dokumen, kualitas tidak dikompres WhatsApp)\n\n` +
        `_Untuk gambar pakai *${prefix}hd*._`,
    );
  }

  if (sedangProses) {
    return await kirim('⏳ _Sedang memproses video lain, coba lagi sebentar._');
  }
  sedangProses = true;

  const sampah = [];
  try {
    fs.mkdirSync(TMP_DIR, { recursive: true });
    await sock.sendMessage(remoteJid, { react: { text: '⏰', key: message.key } });

    const nama = isQuoted ? await downloadQuotedMedia(message) : await downloadMedia(message);
    const masuk = nama ? path.join(TMP_DIR, nama) : null;
    if (!masuk || !fs.existsSync(masuk)) {
      return await kirim('❌ _Gagal mengunduh video dari WhatsApp. Kirim ulang videonya lalu coba lagi._');
    }
    sampah.push(masuk);

    if (fs.statSync(masuk).size > MAKS_INPUT_BYTE) {
      return await kirim(`⚠️ _Video terlalu besar. Maksimal ${formatUkuran(MAKS_INPUT_BYTE)}._`);
    }

    const info = await bacaInfoVideo(masuk);
    if (!info.adaVideo) {
      return await kirim('⚠️ _File tersebut bukan video atau tidak bisa dibaca._');
    }
    if (info.durasiDetik > MAKS_DURASI_DETIK) {
      return await kirim(
        `⚠️ _Video terlalu panjang (${Math.round(info.durasiDetik)} detik). Maksimal ${MAKS_DURASI_DETIK} detik._`,
      );
    }

    const ukuran = hitungUkuran(info.lebar, info.tinggi);
    const filter = [];
    if (info.fps > 30.5) filter.push('fps=30');
    filter.push('hqdn3d=1.5:1.5:6:6');
    if (ukuran) filter.push(`scale=${ukuran.lebar}:${ukuran.tinggi}:flags=lanczos`);
    filter.push('unsharp=5:5:0.8:3:3:0.4');

    const keluar = namaTmp('mp4');
    sampah.push(keluar);

    const { code, stderr } = await jalankanFfmpeg(
      [
        '-y',
        '-i',
        masuk,
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        '-vf',
        filter.join(','),
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '19',
        '-maxrate',
        '6M',
        '-bufsize',
        '12M',
        '-pix_fmt',
        'yuv420p',
        '-threads',
        '2',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-ac',
        '2',
        '-movflags',
        '+faststart',
        keluar,
      ],
      BATAS_KONVERSI_MS,
    );
    if (code !== 0 || !fs.existsSync(keluar) || fs.statSync(keluar).size === 0) {
      const alasan = stderr.trim().split('\n').slice(-2).join(' ').slice(0, 200);
      throw new Error(`ffmpeg gagal. ${alasan}`);
    }

    // Kalau video asli punya suara, hasilnya juga harus punya suara.
    if (info.adaAudio && !(await bacaInfoVideo(keluar)).adaAudio) {
      throw new Error('Suara video hilang saat diproses.');
    }

    const ukuranHasil = fs.statSync(keluar).size;
    if (ukuranHasil > MAKS_HASIL_BYTE) {
      return await kirim(
        `⚠️ _Hasilnya terlalu besar (${formatUkuran(ukuranHasil)}) untuk dikirim. Coba video yang lebih pendek._`,
      );
    }

    const lama = `${info.lebar}x${info.tinggi}`;
    const baru = ukuran ? `${ukuran.lebar}x${ukuran.tinggi}` : lama;
    const catatanSuara = info.adaAudio ? '' : '\n🔇 _Video aslinya memang tidak punya suara._';
    const caption = `✅ *Video diperjelas*\n${lama} → ${baru} (${formatUkuran(ukuranHasil)})${catatanSuara}`;
    const buffer = fs.readFileSync(keluar);

    if (/\bdoc(?:umen)?\b/i.test(content || '')) {
      await sock.sendMessage(
        remoteJid,
        { document: buffer, mimetype: 'video/mp4', fileName: 'video-hd.mp4', caption },
        { quoted: message },
      );
    } else {
      await sock.sendMessage(remoteJid, { video: buffer, mimetype: 'video/mp4', caption }, { quoted: message });
    }
    await sock.sendMessage(remoteJid, { react: { text: '✅', key: message.key } });
  } catch (error) {
    console.error('Kesalahan pada hdvideo:', error);
    await kirim(`❌ _Gagal memperjelas video._\n\n*Detail:* ${error.message || error}`);
  } finally {
    sedangProses = false;
    for (const berkas of sampah) {
      try {
        fs.unlinkSync(berkas);
      } catch {
        // sudah terhapus
      }
    }
  }
}

export default {
  handle,
  Commands: ['hdvideo', 'hdvid', 'hdv'],
  MenuCommands: ['hdvideo'],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 2,
};
