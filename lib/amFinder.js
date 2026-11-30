const POLA_PRESET =
  /https?:\/\/(?:www\.)?(?:alightcreative\.com\/am\/share\/|alight\.link\/)[^\s<>"'`)\]}]+/gi;
const POLA_SALURAN_WA = /https?:\/\/(?:www\.)?whatsapp\.com\/channel\/[A-Za-z0-9_-]+/gi;
const POLA_YOUTUBE =
  /https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:@|channel\/|c\/|user\/)[^\s<>"'`)\]}]+|youtu\.be\/[^\s<>"'`)\]}]+)/gi;

const tunda = (ms) => new Promise((r) => setTimeout(r, ms));

function bersihkanLink(link) {
  return link.replace(/[.,;:!?]+$/, '');
}

function ambilSemua(pola, teks) {
  const hasil = String(teks || '').match(pola) || [];
  return hasil.map(bersihkanLink);
}

function kumpulkanTeks(nilai, keluar = [], kedalaman = 0) {
  if (kedalaman > 6 || nilai == null) return keluar;
  if (typeof nilai === 'string') keluar.push(nilai);
  else if (Array.isArray(nilai)) nilai.forEach((x) => kumpulkanTeks(x, keluar, kedalaman + 1));
  else if (typeof nilai === 'object')
    Object.values(nilai).forEach((x) => kumpulkanTeks(x, keluar, kedalaman + 1));
  return keluar;
}

export function ekstrakPreset(teks) {
  return ambilSemua(POLA_PRESET, teks);
}

export function ekstrakSaluranWa(teks) {
  return ambilSemua(POLA_SALURAN_WA, teks);
}

const POLA_VIDEO_YOUTUBE =
  /(?:youtu\.be\/|(?:[\w-]+\.)?youtube\.com\/(?:watch\?(?:[^\s]*&)?v=|shorts\/|live\/|embed\/|v\/))([A-Za-z0-9_-]{11})/i;

export function ekstrakIdVideoYoutube(teks) {
  return POLA_VIDEO_YOUTUBE.exec(String(teks || ''))?.[1] || null;
}

export function ekstrakYoutube(teks) {
  return ambilSemua(POLA_YOUTUBE, teks);
}

function kunciLink(link) {
  return link.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
}

export function normalisasiNama(teks) {
  return String(teks || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function potong(teks, maks) {
  const bersih = String(teks || '')
    .replace(/\s+/g, ' ')
    .trim();
  return bersih.length > maks ? `${bersih.slice(0, maks - 1)}…` : bersih;
}

export class Penampung {
  constructor() {
    this.sumber = [];
    this.sudah = new Set();
    this.saluran = new Set();
    this.youtube = new Set();
  }

  tambah(namaSumber, teks, keterangan = '') {
    for (const l of ekstrakSaluranWa(teks)) this.saluran.add(l);
    for (const l of ekstrakYoutube(teks)) this.youtube.add(l);
    const baru = [];
    for (const link of ekstrakPreset(teks)) {
      const kunci = kunciLink(link);
      if (this.sudah.has(kunci)) continue;
      this.sudah.add(kunci);
      baru.push({ link, keterangan });
    }
    if (!baru.length) return 0;
    let grup = this.sumber.find((s) => s.nama === namaSumber);
    if (!grup) {
      grup = { nama: namaSumber, item: [] };
      this.sumber.push(grup);
    }
    grup.item.push(...baru);
    return baru.length;
  }

  get total() {
    return this.sudah.size;
  }
}

export function formatHasil(info, penampung, catatan = [], batasPerSumber = 12) {
  const kepala = [
    '🔎 *HASIL CARI PRESET*',
    '',
    `• Video${info.platform === 'youtube' ? ' YouTube' : ''}: ${info.platform === 'youtube' ? '' : '@'}${info.pembuat || '-'}${info.judul ? ` — ${potong(info.judul, 70)}` : ''}`,
  ];

  const badan = [];
  if (penampung.total === 0) {
    badan.push('', '⚠️ _Tidak ada link preset Alight Motion yang ketemu._');
  } else {
    badan.push('', `📎 *${penampung.total} link preset ditemukan*`);
    const urutan = ['Deskripsi video', 'Komentar pembuat', 'Balasan komentar', 'Komentar', 'Bio akun pembuat', 'YouTube pembuat'];
    const terurut = [...penampung.sumber].sort((a, b) => urutan.indexOf(a.nama) - urutan.indexOf(b.nama));
    let no = 1;
    for (const grup of terurut) {
      badan.push('', `*${grup.nama}*`);
      for (const { link, keterangan } of grup.item.slice(0, batasPerSumber)) {
        badan.push(`${no}. ${link}${keterangan ? `\n   _${potong(keterangan, 80)}_` : ''}`);
        no++;
      }
      if (grup.item.length > batasPerSumber) {
        badan.push(`_…dan ${grup.item.length - batasPerSumber} link lain._`);
      }
    }
  }

  const tambahan = [];
  if (penampung.saluran.size) {
    tambahan.push('', '📢 *Saluran WhatsApp pembuat* (cek manual):', ...[...penampung.saluran].slice(0, 3));
  }
  if (penampung.youtube.size) {
    tambahan.push('', '▶️ *YouTube pembuat* (cek manual):', ...[...penampung.youtube].slice(0, 3));
  }
  if (catatan.length) tambahan.push('', ...catatan.map((c) => `_${c}_`));

  return [...kepala, ...badan, ...tambahan].join('\n');
}

function keterangan(k) {
  const sisa = k.teks.replace(POLA_PRESET, '').replace(/\s+/g, ' ').trim();
  return `@${k.user || '?'}${sisa ? `: ${sisa}` : ''}`;
}

function normalisasiKomentar(k) {
  const teks = kumpulkanTeks(k?.text ?? k?.comment ?? '').join(' ');
  return {
    id: k?.id ?? k?.cid ?? '',
    teks,
    user: k?.user?.unique_id || k?.user?.uniqueId || '',
    totalBalasan: Number(k?.reply_total ?? k?.reply_comment_total ?? 0) || 0,
  };
}

export async function cariPreset({ url, http, yt, oembed, langsung, batas = {}, log = () => {} }) {
  const maksHalamanKomentar = batas.halamanKomentar ?? 2;
  const maksBalasan = batas.balasan ?? 8;
  const maksVideoYt = batas.videoYt ?? 3;
  const jeda = batas.jeda ?? 1100;

  const penampung = new Penampung();
  const catatan = [];

  let alasanGagal = '';
  let tikwmDiblokir = false;
  const panggilTikwm = async (jalur, params, metode = 'get') => {
    if (tikwmDiblokir) return null;
    for (let percobaan = 0; percobaan < 2; percobaan++) {
      const res = await http({ jalur, params, metode });
      const pesan = String(res?.msg || '');
      if (res && res.data && typeof res.data === 'object') return res.data;
      if (/limit/i.test(pesan) && percobaan === 0) {
        await tunda(jeda + 700);
        continue;
      }
      alasanGagal = pesan || 'tidak ada respons';
      if (jalur === '/api/' && /HTTP (403|401|451)/.test(pesan)) tikwmDiblokir = true;
      log(`tikwm ${jalur} gagal: ${pesan || 'tanpa respons'}`);
      return null;
    }
    return null;
  };

  const dariUrl = /tiktok\.com\/@([^/?#]+)\/(?:video|photo)\/(\d+)/i.exec(url);
  const info = { judul: '', pembuat: dariUrl?.[1] || '', nama: '', id: dariUrl?.[2] || '' };
  if (!info.pembuat) throw new Error('Link TikTok tidak valid (tidak ada nama akun pembuat).');

  let kuki = '';
  let bio = '';
  const data = await panggilTikwm('/api/', { url, hd: 0 }, 'post');
  if (data) {
    info.judul = data.title || '';
    info.nama = data.author?.nickname || '';
    info.pembuat = data.author?.unique_id || info.pembuat;
    info.id = data.id || data.aweme_id || info.id;
  } else {
    if (langsung?.halaman) {
      try {
        const h = await langsung.halaman(url);
        if (h) {
          kuki = h.kuki || '';
          info.judul = h.judul || info.judul;
          info.nama = h.nama || info.nama;
          info.pembuat = h.pembuat || info.pembuat;
          info.id = h.id || info.id;
          bio = h.bio || '';
        }
      } catch (e) {
        log(`halaman TikTok gagal: ${e.message}`);
      }
    }
    if (!info.judul && oembed) {
      try {
        const o = await oembed(url);
        info.judul = o?.title || '';
        info.nama = info.nama || o?.author_name || '';
        if (o?.author_unique_id) info.pembuat = o.author_unique_id;
      } catch (e) {
        log(`oembed gagal: ${e.message}`);
      }
    }
  }
  const pembuat = info.pembuat;

  penampung.tambah('Deskripsi video', info.judul);
  if (bio) penampung.tambah('Bio akun pembuat', bio);

  const tugasYoutube = async () => {
    if (!yt || !pembuat) return;
    const kunciPembuat = normalisasiNama(pembuat);
    const kunciNama = normalisasiNama(info.nama);
    const cocokPembuat = (v) => {
      const n = normalisasiNama(v?.author?.name);
      const u = normalisasiNama(v?.author?.url);
      return (
        (kunciPembuat && (n.includes(kunciPembuat) || u.includes(kunciPembuat))) ||
        (kunciNama.length >= 4 && n.includes(kunciNama))
      );
    };
    const kueri = [`${pembuat} alight motion preset`, `${info.nama || pembuat} preset am`];
    const video = new Map();
    for (const q of kueri) {
      try {
        const hasil = await yt.cari(q);
        for (const v of hasil || []) {
          if (cocokPembuat(v) && !video.has(v.videoId)) video.set(v.videoId, v);
        }
      } catch (e) {
        log(`YouTube cari gagal: ${e.message}`);
      }
    }
    let n = 0;
    for (const v of video.values()) {
      if (n++ >= maksVideoYt) break;
      let deskripsi = v.description || '';
      try {
        const detail = await yt.detail(v.videoId);
        if (detail?.description) deskripsi = `${deskripsi}\n${detail.description}`;
      } catch (e) {
        log(`YouTube detail gagal: ${e.message}`);
      }
      penampung.tambah('YouTube pembuat', deskripsi, v.title);
    }
  };

  const ambilKomentar = async (kursor) => {
    await tunda(jeda);
    const dk = await panggilTikwm('/api/comment/list/', { url, count: 50, cursor: kursor });
    if (dk) {
      return {
        komentar: (dk.comments || []).map(normalisasiKomentar),
        hasMore: !!dk.hasMore,
        kursor: dk.cursor ?? kursor + 50,
      };
    }
    if (langsung?.komentar && info.id) {
      try {
        const d = await langsung.komentar({ id: info.id, kursor, kuki, url });
        if (d) {
          return {
            komentar: (d.comments || []).map(normalisasiKomentar),
            hasMore: !!(d.hasMore ?? d.has_more),
            kursor: d.cursor ?? kursor + 50,
          };
        }
      } catch (e) {
        log(`komentar TikTok langsung gagal: ${e.message}`);
        alasanGagal = alasanGagal || e.message;
      }
    }
    return null;
  };

  const ambilBalasan = async (idKomentar) => {
    const dr = await panggilTikwm('/api/comment/reply/', {
      url,
      video_id: info.id,
      comment_id: idKomentar,
      count: 50,
      cursor: 0,
    });
    if (dr) return (dr.comments || []).map(normalisasiKomentar);
    if (langsung?.balasan && info.id) {
      try {
        const d = await langsung.balasan({ id: info.id, idKomentar, kuki, url });
        if (d) return (d.comments || []).map(normalisasiKomentar);
      } catch (e) {
        log(`balasan TikTok langsung gagal: ${e.message}`);
      }
    }
    return null;
  };

  const tugasTiktok = async () => {
    if (!bio) {
      await tunda(jeda);
      const user = await panggilTikwm('/api/user/info', { unique_id: pembuat });
      if (user) {
        penampung.tambah('Bio akun pembuat', kumpulkanTeks(user).join('\n'));
      } else if (langsung?.halaman && !kuki) {
        try {
          const h = await langsung.halaman(url);
          kuki = h?.kuki || kuki;
          if (h?.bio) penampung.tambah('Bio akun pembuat', h.bio);
        } catch (e) {
          log(`halaman TikTok (bio) gagal: ${e.message}`);
        }
      }
    }

    const untukBalasan = [];
    let kursor = 0;
    let adaKomentar = false;
    for (let h = 0; h < maksHalamanKomentar; h++) {
      const dk = await ambilKomentar(kursor);
      if (!dk) break;
      adaKomentar = true;
      for (const k of dk.komentar) {
        const dariPembuat = k.user === pembuat;
        penampung.tambah(dariPembuat ? 'Komentar pembuat' : 'Komentar', k.teks, keterangan(k));
        if (k.totalBalasan > 0 && k.id) {
          untukBalasan.push({ id: k.id, total: k.totalBalasan, dariPembuat });
        }
      }
      if (!dk.hasMore) break;
      kursor = dk.kursor;
    }
    if (!adaKomentar) {
      catatan.push(`Komentar TikTok tidak bisa dibaca (${alasanGagal || 'dibatasi atau ditutup'}).`);
      return;
    }

    untukBalasan.sort((a, b) => Number(b.dariPembuat) - Number(a.dariPembuat) || b.total - a.total);
    let gagalBerturut = 0;
    for (const k of untukBalasan.slice(0, maksBalasan)) {
      if (gagalBerturut >= 2) break;
      await tunda(jeda);
      const balasan = await ambilBalasan(k.id);
      if (!balasan) {
        gagalBerturut++;
        continue;
      }
      gagalBerturut = 0;
      for (const r of balasan) {
        penampung.tambah('Balasan komentar', r.teks, keterangan(r));
      }
    }
  };

  const hasil = await Promise.allSettled([tugasTiktok(), tugasYoutube()]);
  hasil.forEach((h, i) => {
    if (h.status === 'rejected') {
      log(`${i === 0 ? 'TikTok' : 'YouTube'} gagal: ${h.reason?.message || h.reason}`);
      if (i === 1) catatan.push('Pencarian YouTube gagal.');
    }
  });

  if (penampung.saluran.size) {
    catatan.push(
      'Isi saluran WhatsApp belum bisa dibaca otomatis, buka linknya untuk cek postingan preset.',
    );
  }

  return { info, penampung, catatan, teks: formatHasil(info, penampung, catatan) };
}

export async function cariPresetYoutube({ videoId, yt, log = () => {} }) {
  const detail = await yt.detail(videoId);
  if (!detail) throw new Error('Video YouTube tidak ditemukan.');

  const info = {
    platform: 'youtube',
    pembuat: detail.author?.name || '',
    judul: detail.title || '',
  };

  const penampung = new Penampung();
  penampung.tambah('Deskripsi video', detail.description || '');
  log(`YouTube ${videoId}: ${penampung.total} link preset di deskripsi`);

  const catatan = [
    'Untuk link YouTube, yang dibaca hanya deskripsi video. Komentar belum bisa dibaca, cek manual komentar yang disematkan.',
  ];

  return { info, penampung, catatan, teks: formatHasil(info, penampung, catatan) };
}
