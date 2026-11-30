import fs from 'fs';
import { spawn } from 'child_process';
import { path as ffmpegPath } from '@ffmpeg-installer/ffmpeg';

function jalankanFfmpeg(args, batasMs = 120000) {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath, ['-nostdin', ...args], {
      windowsHide: true,
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    let stderr = '';
    let habisWaktu = false;
    const timer = setTimeout(() => {
      habisWaktu = true;
      proc.kill('SIGKILL');
    }, batasMs);
    proc.stderr.on('data', (d) => {
      stderr += d.toString();
    });
    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        code: habisWaktu ? -1 : code,
        stderr: habisWaktu ? `${stderr}\nffmpeg melewati batas waktu ${batasMs / 1000}s` : stderr,
      });
    });
  });
}

function durasiKeDetik(teks) {
  const m = /(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(teks || '');
  if (!m) return 0;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

export function parseInfoFfmpeg(stderr, ukuranByte = 0) {
  const teks = String(stderr || '');

  const input = /Input #0,\s*([^,\n]+(?:,[^,\n]+)*?),\s*from\s/.exec(teks);
  const format = input ? input[1].trim() : '-';

  const dur = /Duration:\s*(\d+:\d{2}:\d{2}(?:\.\d+)?)/.exec(teks);
  const durasiDetik = dur ? durasiKeDetik(dur[1]) : 0;

  const bitrateTotal = /bitrate:\s*(\d+(?:\.\d+)?)\s*kb\/s/.exec(teks);

  const barisVideo = teks.split('\n').find((l) => /Stream #\d+:\d+.*: Video:/.test(l));
  if (!barisVideo) {
    return { adaVideo: false, adaAudio: /: Audio:/.test(teks), format, durasiDetik };
  }

  const codec = /Video:\s*([\w-]+)/.exec(barisVideo)?.[1] ?? '-';
  const ukuran = /[ ,](\d{2,5})x(\d{2,5})(?=[ ,[])/.exec(barisVideo);
  let lebar = ukuran ? Number(ukuran[1]) : 0;
  let tinggi = ukuran ? Number(ukuran[2]) : 0;

  const rotasi =
    /rotation of (-?\d+(?:\.\d+)?) degrees/.exec(teks)?.[1] ??
    /\brotate\s*:\s*(-?\d+)/.exec(teks)?.[1];
  if (rotasi !== undefined && Math.abs(Math.round(Number(rotasi))) % 180 === 90) {
    [lebar, tinggi] = [tinggi, lebar];
  }

  const fps = /(\d+(?:\.\d+)?)\s*fps/.exec(barisVideo)?.[1];
  const brVideo = /(\d+(?:\.\d+)?)\s*kb\/s/.exec(barisVideo)?.[1];

  let kbps = brVideo ? Number(brVideo) : bitrateTotal ? Number(bitrateTotal[1]) : 0;
  if (!kbps && durasiDetik > 0 && ukuranByte > 0) {
    kbps = (ukuranByte * 8) / durasiDetik / 1000;
  }

  return {
    adaVideo: true,
    adaAudio: /Stream #\d+:\d+.*: Audio:/.test(teks),
    lebar,
    tinggi,
    fps: fps ? Number(fps) : 0,
    kbps,
    format,
    codec,
    durasiDetik,
    ukuranByte,
  };
}

export async function bacaInfoVideo(filePath) {
  const ukuran = fs.statSync(filePath).size;
  const { stderr } = await jalankanFfmpeg(['-hide_banner', '-i', filePath]);
  return parseInfoFfmpeg(stderr, ukuran);
}

export function labelKualitas(lebar, tinggi) {
  const sisi = Math.min(lebar, tinggi);
  if (sisi >= 2060) return '4K (2160p)';
  if (sisi >= 1380) return 'QHD (1440p)';
  if (sisi >= 1040) return 'Full HD (1080p)';
  if (sisi >= 690) return 'HD (720p)';
  if (sisi >= 460) return 'SD (480p)';
  if (sisi >= 345) return 'SD (360p)';
  if (sisi >= 230) return 'Rendah (240p)';
  return 'Sangat rendah (144p)';
}

function formatDurasi(detik) {
  const total = Math.round(detik);
  const j = String(Math.floor(total / 3600)).padStart(2, '0');
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${j}:${m}:${s}`;
}

function formatUkuran(byte) {
  const kb = byte / 1024;
  return kb >= 1024 ? `${(kb / 1024).toFixed(2)} MB` : `${kb.toFixed(2)} KB`;
}

function formatBitrate(kbps) {
  if (!kbps) return '-';
  return kbps >= 1000 ? `${(kbps / 1000).toFixed(2)} Mbps` : `${Math.round(kbps)} Kbps`;
}

export function formatHasilCek(info) {
  return `📊 *HASIL CEK KUALITAS VIDEO*

• Resolusi: ${info.lebar} × ${info.tinggi}
• Kualitas: ${labelKualitas(info.lebar, info.tinggi)}
• FPS: ${info.fps ? info.fps.toFixed(2) : '-'}
• Bitrate: ${formatBitrate(info.kbps)}
• Format: ${info.format}
• Codec: ${info.codec}
• Durasi: ${formatDurasi(info.durasiDetik)}
• Ukuran: ${formatUkuran(info.ukuranByte)}`;
}
