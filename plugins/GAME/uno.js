import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

import config from '../../config.js';
import mess from '../../strings.js';
import * as uno from '../../lib/games/uno.js';
import * as store from '../../lib/games/unoStore.js';
import { getGroupMetadata, pesertaAdalahAdmin, jidPesertaGrup, sessions } from '../../lib/cache.js';
import { sendTextWithMentions, sendImageWithMentions } from '../../lib/utils.js';
import { sendImageAsSticker } from '../../lib/exif.js';
import { isAccGroup } from '../../lib/accGroups.js';
import { logError } from '../../lib/errorLogger.js';

const { ATURAN, NAMA_WARNA, EMOJI_WARNA, namaKartu, perintahKartu } = uno;

const STIKER_GILIRAN = true; // false = tidak kirim stiker giliran_kamu (chat lebih sepi)
const JEDA_PEMERIKSAAN_MS = 10_000;

// ───────────────────────── Aset gambar ─────────────────────────

const DIR_ASET = path.join(process.cwd(), 'media', 'uno');
const DIR_ANGKA = 'KARTU_ANGKA';
const DIR_AKSI = 'UNO AKSI';
const VARIAN = {
  wild: ['wild.png', 'wild_1.png', 'wild_2.png'],
  wild4: [1, 2, 3, 4, 5].map((n) => `wild_draw4_${n}.png`),
};
const STIKER = [
  'uno_logo.png', 'kartu_tangan.png', 'giliran_kamu.png', 'uno_call.png', 'wild_aktif.png',
  'pemenang.png', 'game_selesai.png', 'game_dimulai.png', 'draw_2.png', 'draw_4_1.png', 'draw_4_2.png',
];

// Cari aset berdasarkan nama dasar. PNG menjadi prioritas, tetapi JPG/JPEG/WebP
// juga diterima agar file yang dikirim atau diekstrak dengan ekstensi berbeda
// tidak membuat kartu dianggap hilang.
const EKSTENSI_ASET = ['.png', '.jpg', '.jpeg', '.webp'];

const aset = (folder, nama) => {
  const file = path.join(DIR_ASET, folder, nama);
  if (fs.existsSync(file)) return file;

  const namaDasar = path.basename(nama, path.extname(nama));
  for (const ekstensi of EKSTENSI_ASET) {
    const kandidat = path.join(DIR_ASET, folder, `${namaDasar}${ekstensi}`);
    if (fs.existsSync(kandidat)) return kandidat;
  }

  return null;
};

/** Path gambar kartu, atau null bila asetnya tidak ada. */
function gambarKartu(kartu) {
  if (VARIAN[kartu.v]) {
    const ada = VARIAN[kartu.v].map((n) => aset(DIR_AKSI, n)).filter(Boolean);
    return ada.length ? ada[kartu.id % ada.length] : null;
  }
  const angka = /^[0-9]$/.test(kartu.v);
  return aset(angka ? DIR_ANGKA : DIR_AKSI, `${kartu.c}_${kartu.v}.png`);
}

function asetHilang() {
  const wajib = [];
  for (const c of uno.WARNA) {
    for (let n = 0; n <= 9; n++) wajib.push([DIR_ANGKA, `${c}_${n}.png`]);
    for (const v of ['draw2', 'reverse', 'skip']) wajib.push([DIR_AKSI, `${c}_${v}.png`]);
  }
  for (const n of [...VARIAN.wild, ...VARIAN.wild4, ...STIKER]) wajib.push([DIR_AKSI, n]);
  return wajib.filter(([f, n]) => !aset(f, n)).map(([f, n]) => `media/uno/${f}/${n}`);
}

// ───────────────────────── Pengiriman ─────────────────────────

const tag = (id) => `@${id.split('@')[0]}`;

async function aman(label, fn) {
  try {
    await fn();
    return true;
  } catch (error) {
    console.warn(`[UNO] ${label} gagal:`, error?.message || error);
    return false;
  }
}

const kirimTeks = (ctx, teks, mentions = []) =>
  aman('kirim teks', () => sendTextWithMentions(ctx.sock, ctx.groupId, teks, mentions, ctx.quoted));

/** Kirim gambar + caption; bila gambar tidak ada / gagal, caption tetap terkirim sebagai teks. */
async function kirimGambar(ctx, file, caption, mentions = []) {
  if (file) {
    const ok = await aman('kirim gambar', () =>
      sendImageWithMentions(ctx.sock, ctx.groupId, fs.readFileSync(file), caption, mentions, ctx.quoted),
    );
    if (ok) return;
  }
  const catatan = file ? '' : '\n\n⚠️ _Gambar kartu ini belum tersedia di media/uno._';
  await kirimTeks(ctx, caption + catatan, mentions);
}

async function kirimStiker(ctx, nama, jid = ctx.groupId) {
  const file = aset(DIR_AKSI, nama);
  if (!file) return console.warn(`[UNO] Aset hilang: ${nama}`);
  await aman(`stiker ${nama}`, () =>
    sendImageAsSticker(ctx.sock, jid, fs.readFileSync(file), {
      packname: config.sticker_packname,
      author: config.sticker_author,
    }),
  );
}

/** Gabungkan PNG asli kartu di tangan menjadi satu gambar. */
async function gambarTangan(files) {
  const L = 150, T = 210, JARAK = 10, PER_BARIS = 6;
  const kolom = Math.min(PER_BARIS, files.length);
  const baris = Math.ceil(files.length / PER_BARIS);
  const lapisan = await Promise.all(
    files.map(async (file, i) => ({
      input: await sharp(file)
        .resize(L, T, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer(),
      left: JARAK + (i % PER_BARIS) * (L + JARAK),
      top: JARAK + Math.floor(i / PER_BARIS) * (T + JARAK),
    })),
  );
  return sharp({
    create: {
      width: JARAK + kolom * (L + JARAK),
      height: JARAK + baris * (T + JARAK),
      channels: 3,
      background: '#14532d',
    },
  })
    .composite(lapisan)
    .jpeg({ quality: 90 })
    .toBuffer();
}

const urutan = (k) => `${k.c ? uno.WARNA.indexOf(k.c) : 9}-${k.v.padStart(6, '0')}`;

/** Kirim kartu tangan ke chat pribadi pemain. Isi tangan TIDAK pernah dikirim ke grup. */
async function kirimTangan(ctx, room, p, catatan = '') {
  const kartu = [...p.hand].sort((a, b) => urutan(a).localeCompare(urutan(b)));
  const prefix = ctx.prefix;
  const caption =
    `🃏 *KARTU UNO KAMU* (${kartu.length})\n${catatan ? `${catatan}\n` : ''}` +
    `Warna aktif: ${EMOJI_WARNA[room.color]} ${NAMA_WARNA[room.color]}\n` +
    `Kartu teratas: ${namaKartu(uno.kartuAktif(room))}\n\n` +
    kartu.map((k) => `• ${namaKartu(k)} → ${prefix}uno play ${perintahKartu(k)}`).join('\n') +
    `\n\n_Ketik perintah di GRUP, bukan di chat ini._`;

  const files = kartu.map(gambarKartu).filter(Boolean);
  let gambar = null;
  if (files.length) {
    await aman('susun gambar tangan', async () => {
      gambar = await gambarTangan(files);
    });
  }

  // Nomor HP lebih dulu, LID sebagai cadangan. Grup tidak pernah jadi tujuan.
  const tujuan = [p.pn, p.id].filter((j) => /@(s\.whatsapp\.net|lid)$/.test(j || ''));
  for (const jid of new Set(tujuan)) {
    const ok = await aman('kirim kartu lewat DM', async () => {
      if (gambar) return ctx.sock.sendMessage(jid, { image: gambar, caption });
      if (!files.length) return ctx.sock.sendMessage(jid, { text: caption });
      // Penggabungan gagal: kirim PNG asli satu per satu.
      await ctx.sock.sendMessage(jid, { text: caption });
      for (const file of files) await ctx.sock.sendMessage(jid, { image: fs.readFileSync(file) });
    });
    if (ok) {
      await kirimStiker(ctx, 'kartu_tangan.png', jid);
      return true;
    }
  }
  await kirimTeks(
    ctx,
    `⚠️ ${tag(p.id)}, kartu gagal dikirim ke chat pribadi. Cek chat pribadi dengan bot ` +
      `(pastikan bot tidak diblokir), lalu ketik *${prefix}uno hand* lagi.`,
    [p.id],
  );
  return false;
}

// ───────────────────────── Tampilan ─────────────────────────

const daftarPemain = (room) =>
  room.players
    .map((p, i) => {
      const giliran = room.status === 'main' && i === room.turn ? ' ◀️ giliran' : '';
      const kartu = room.status === 'main' ? ` — ${p.hand.length} kartu` : '';
      const teriak = p.uno && p.hand.length === 1 ? ' 📢 UNO' : '';
      const pembuat = room.status === 'lobby' && p.id === room.creator ? ' 👑' : '';
      return `${i + 1}. ${tag(p.id)}${pembuat}${kartu}${teriak}${giliran}`;
    })
    .join('\n');

const ids = (room) => room.players.map((p) => p.id);

function teksGiliran(room, prefix) {
  const p = uno.pemainGiliran(room);
  return (
    `➡️ Giliran: ${tag(p.id)} (${p.hand.length} kartu)\n` +
    `${prefix}uno hand • ${prefix}uno play <warna> <kartu> • ${prefix}uno draw`
  );
}

const teksAktif = (room) =>
  `🎴 Kartu aktif: *${namaKartu(uno.kartuAktif(room))}*\n` +
  `🎨 Warna aktif: ${EMOJI_WARNA[room.color]} *${NAMA_WARNA[room.color]}*`;

async function tampilLobi(ctx, room, judul) {
  const pembuat = room.players.find((p) => p.id === room.creator);
  await kirimGambar(
    ctx,
    aset(DIR_AKSI, 'uno_logo.png'),
    `${judul}\n\n👑 Pembuat room: ${pembuat?.name || tag(room.creator)}\n` +
      `👥 Pemain (${room.players.length}/${ATURAN.MAKS_PEMAIN}):\n${daftarPemain(room)}\n\n` +
      `⏳ Status: menunggu pemain\n` +
      `Gabung: *${ctx.prefix}uno join*\n` +
      `Mulai (pembuat/admin, min. ${ATURAN.MIN_PEMAIN}): *${ctx.prefix}uno start*`,
    ids(room),
  );
}

/** Ubah daftar event dari mesin aturan menjadi teks + stiker susulan. */
function bacaEvent(events) {
  const baris = [];
  const stiker = [];
  const mentions = [];
  const sebut = (id) => {
    mentions.push(id);
    return tag(id);
  };
  for (const e of events) {
    if (e.t === 'penalti') {
      baris.push(`🚨 ${sebut(e.id)} lupa bilang UNO! Penalti ambil ${e.n} kartu.`);
    } else if (e.t === 'satu') {
      stiker.push('uno_call.png');
      baris.push(
        e.sudah
          ? `📢 ${sebut(e.id)}: *UNO!* Tinggal 1 kartu.`
          : `⚠️ ${sebut(e.id)} tinggal *1 kartu*! Ketik *uno uno* (pakai prefix) dalam ` +
              `${ATURAN.BATAS_UNO_MS / 1000} detik, atau kena +${ATURAN.PENALTI_UNO}.`,
      );
    } else if (e.t === 'lewat') {
      baris.push(`⛔ Giliran ${sebut(e.id)} dilewati.`);
    } else if (e.t === 'balik') {
      baris.push('🔄 Arah permainan dibalik.');
    } else if (e.t === 'tarik') {
      baris.push(`📥 ${sebut(e.id)} mengambil ${e.n} kartu dan kehilangan giliran.`);
      stiker.push(e.jenis === 'draw2' ? 'draw_2.png' : `draw_4_${1 + (Date.now() % 2)}.png`);
    } else if (e.t === 'kocok') {
      baris.push('♻️ Deck habis, kartu buangan dikocok ulang.');
    } else if (e.t === 'afk') {
      baris.push(
        `⏰ Waktu ${sebut(e.id)} habis` +
          (e.sudahAmbil ? ', giliran dilewati.' : ', ambil 1 kartu otomatis dan giliran dilewati.'),
      );
    } else if (e.t === 'keluar') {
      baris.push(`🚪 ${e.name || sebut(e.id)} dikeluarkan dari room.`);
    } else if (e.t === 'batal') {
      baris.push(`🛑 ${e.alasan} Permainan dibatalkan tanpa hadiah.`);
    }
  }
  return { teks: baris.join('\n'), stiker, mentions };
}

/** Umumkan perubahan otomatis (timeout, penalti, pemain keluar). */
async function umumkanOtomatis(ctx, room, events) {
  if (!events.length) return;
  const { teks, stiker, mentions } = bacaEvent(events);
  let lanjut = '';
  if (room.status === 'main' && events.some((e) => e.t === 'afk' || e.t === 'keluar')) {
    lanjut = `\n\n${teksAktif(room)}\n${teksGiliran(room, ctx.prefix)}`;
    mentions.push(uno.pemainGiliran(room).id);
  }
  if (teks) await kirimTeks(ctx, teks + lanjut, mentions);
  for (const s of stiker) await kirimStiker(ctx, s);
}

async function stikerGiliran(ctx) {
  if (STIKER_GILIRAN) await kirimStiker(ctx, 'giliran_kamu.png');
}

async function akhiriDenganPemenang(ctx, room, kartu, pemenang, events) {
  // Hasil dan hadiah disimpan lebih dulu; room sudah terhapus sebelum pesan dikirim.
  const hadiah = store.selesaikanPermainan(room, pemenang.id);
  const lain = bacaEvent(events.filter((e) => e.t !== 'menang'));

  await kirimGambar(
    ctx,
    gambarKartu(kartu),
    `${pemenang.name || tag(pemenang.id)} memainkan kartu terakhir: *${namaKartu(kartu)}*` +
      (lain.teks ? `\n${lain.teks}` : ''),
    lain.mentions,
  );
  await kirimStiker(ctx, 'pemenang.png');

  const teksHadiah = hadiah.ok
    ? `🎁 Hadiah: *${hadiah.money.toLocaleString('id-ID')} Money* + *${hadiah.xp} XP*` +
      (hadiah.leveledUp ? `\n⭐ Naik ke level ${hadiah.level}!` : '') +
      (hadiah.loserCount ? `\n🎮 Pemain lainnya mendapat *${hadiah.loserXp} XP* sebagai hadiah partisipasi.` : '')
    : '⚠️ Hadiah tidak dapat diberikan (lihat log bot).';
  const sisa = room.players
    .map((p) => `• ${tag(p.id)}: ${p.hand.length} kartu`)
    .join('\n');
  await kirimTeks(
    ctx,
    `🏆 *PEMENANG: ${tag(pemenang.id)}* 🎉\n\n${teksHadiah}\n\n📋 Hasil akhir:\n${sisa}`,
    ids(room),
  );
  await kirimStiker(ctx, 'game_selesai.png');
}

const PANDUAN = (p) => `🎮 *PANDUAN UNO*

*Perintah (semua di grup)*
${p}uno join — gabung / buat room
${p}uno start — mulai (pembuat room / admin)
${p}uno hand — kartumu dikirim ke chat pribadi
${p}uno play merah 5 — mainkan kartu
${p}uno play hijau skip / kuning reverse / merah +2
${p}uno play wild merah / wild4 biru
${p}uno draw — ambil 1 kartu
${p}uno pass — tidak memainkan kartu yang baru diambil
${p}uno uno — teriak UNO
${p}uno status — kondisi permainan
${p}uno leave — keluar sebelum mulai
${p}uno stop — batalkan permainan (pembuat / admin)

Warna: merah/red, biru/blue, hijau/green, kuning/yellow

*Aturan*
• ${ATURAN.MIN_PEMAIN}-${ATURAN.MAKS_PEMAIN} pemain, 7 kartu per orang
• Cocokkan warna, angka, atau simbol
• Skip melewati pemain berikutnya; Reverse membalik arah (2 pemain = Skip)
• +2 / +4: korban ambil kartu dan kehilangan giliran, tidak bisa ditumpuk
• +4 hanya boleh jika kamu tidak punya warna aktif
• Setelah draw, hanya kartu yang baru diambil yang boleh dimainkan
• UNO: ketik ${p}uno uno dalam ${ATURAN.BATAS_UNO_MS / 1000} detik setelah kartumu tinggal 1, dan sebelum gerakanmu berikutnya. Bisa juga ${p}uno play merah 5 uno. Lupa = +${ATURAN.PENALTI_UNO}
• Giliran ${ATURAN.BATAS_GILIRAN_MS / 60000} menit; ${ATURAN.MAKS_AFK}x terlewat = dikeluarkan
• Room batal jika tidak dimulai dalam ${ATURAN.BATAS_LOBI_MS / 60000} menit
• Bot memberi jeda ${(config.rate_limit || 0) / 1000} detik antar perintah di grup; kalau tidak dibalas, ulangi

🏆 Pemenang: ${store.HADIAH_MONEY.toLocaleString('id-ID')} Money + ${store.HADIAH_XP} XP\n🎮 Pemain lain: ${store.HADIAH_XP_KALAH} XP`;

// ───────────────────────── Antrean & pemeriksaan ─────────────────────────

// Disimpan di globalThis supaya tetap satu walau plugin di-reload.
const antrean = (globalThis.__unoAntrean ??= new Map());

/** Semua aksi pada satu grup diproses berurutan (command bersamaan tidak bisa saling menyalip). */
function antre(groupId, tugas) {
  const hasil = (antrean.get(groupId) ?? Promise.resolve()).then(tugas);
  const ekor = hasil.catch(() => {});
  antrean.set(groupId, ekor);
  ekor.then(() => {
    if (antrean.get(groupId) === ekor) antrean.delete(groupId);
  });
  return hasil;
}

/** Keluarkan pemain yang sudah tidak ada di grup. */
async function bersihkanYangKeluar(sock, room, now) {
  const peserta = (await getGroupMetadata(sock, room.groupId))?.participants;
  if (!peserta?.length) return []; // metadata tidak tersedia: jangan menebak
  const events = [];
  for (const p of [...room.players]) {
    if (room.status === 'batal') break;
    if (!jidPesertaGrup(peserta, p.id) && !(p.pn && jidPesertaGrup(peserta, p.pn))) {
      events.push(...uno.keluarkan(room, p.id, now));
    }
  }
  return events;
}

/** Jalankan semua pemeriksaan berbasis waktu/keanggotaan, simpan, lalu umumkan. */
async function periksaRoom(ctx, room) {
  const now = Date.now();
  const events = await bersihkanYangKeluar(ctx.sock, room, now);
  if (room.status !== 'batal') events.push(...uno.cekPenaltiUno(room, now));
  if (room.status !== 'batal') events.push(...uno.waktuHabis(room, now));
  if (!events.length) return room;
  store.simpanRoom(room);
  await umumkanOtomatis(ctx, room, events);
  return room.status === 'batal' ? null : room;
}

// ───────────────────────── Perintah ─────────────────────────

async function proses(sock, info) {
  const { remoteJid: groupId, message, sender, senderLid, pushName, content } = info;
  const prefix = info.prefix || '.';
  const ctx = { sock, groupId, quoted: message, prefix };
  const uid = senderLid || sender;
  const pemain = {
    id: uid,
    pn: sender?.endsWith('@s.whatsapp.net') ? sender : null,
    name: String(pushName || '').slice(0, 30),
  };
  const [sub = '', ...sisa] = String(content || '').trim().toLowerCase().split(/\s+/);
  const botId = String(sock.user?.id || '').split(/[:@]/)[0];
  const tolak = (teks, mentions) => kirimTeks(ctx, `⚠️ ${teks}`, mentions);

  let room = store.muatRoom(groupId);
  if (room) room = await periksaRoom(ctx, room);

  if (sub === 'help') return kirimTeks(ctx, PANDUAN(prefix));

  if (!sub) {
    const status = !room
      ? 'Belum ada room.'
      : room.status === 'lobby'
        ? `Room menunggu (${room.players.length} pemain).`
        : 'Permainan sedang berlangsung.';
    return kirimGambar(
      ctx,
      aset(DIR_AKSI, 'uno_logo.png'),
      `🎮 *UNO MULTIPLAYER*\nHabiskan kartumu lebih dulu untuk menang.\n\n${status}\n` +
        `*${prefix}uno join* — gabung\n*${prefix}uno start* — mulai\n*${prefix}uno help* — panduan lengkap`,
    );
  }

  if (sub === 'join') {
    if (!room) {
      room = uno.buatRoom(groupId, pemain, Date.now());
      room.botId = botId;
      store.simpanRoom(room);
      return tampilLobi(ctx, room, '🃏 *ROOM UNO DIBUAT*');
    }
    const h = uno.gabung(room, pemain, Date.now());
    if (!h.ok) return tolak(h.alasan);
    store.simpanRoom(room);
    return tampilLobi(ctx, room, `✅ ${tag(uid)} bergabung.`);
  }

  if (!['start', 'play', 'draw', 'pass', 'status', 'hand', 'uno', 'leave', 'stop'].includes(sub)) {
    return tolak(`Perintah tidak dikenal. Ketik *${prefix}uno help*.`);
  }
  if (!room) return tolak(`Belum ada room UNO di grup ini. Ketik *${prefix}uno join*.`);

  const saya = uno.cariPemain(room, uid);

  if (sub === 'status') {
    if (room.status === 'lobby') return tampilLobi(ctx, room, '📋 *STATUS UNO*');
    return kirimGambar(
      ctx,
      gambarKartu(uno.kartuAktif(room)),
      `📋 *STATUS UNO*\n${teksAktif(room)}\n` +
        `↕️ Arah: ${room.dir === 1 ? 'urutan daftar ⬇️' : 'terbalik ⬆️'}\n` +
        `📚 Sisa deck: ${room.deck.length}\n\n${daftarPemain(room)}`,
      ids(room),
    );
  }

  if (sub === 'start' || sub === 'stop') {
    if (sub === 'start' && room.status !== 'lobby') return tolak('Permainan sudah dimulai.');
    if (room.creator !== uid) {
      const peserta = (await getGroupMetadata(sock, groupId))?.participants;
      if (!pesertaAdalahAdmin(peserta, sender, senderLid)) {
        return tolak(`Hanya pembuat room atau admin yang boleh ${sub === 'start' ? 'memulai' : 'membatalkan'}.`);
      }
    }
    if (sub === 'stop') {
      store.hapusRoom(groupId);
      return kirimTeks(ctx, '🛑 Permainan UNO dibatalkan. Tidak ada hadiah.');
    }
    const h = uno.mulai(room, Date.now());
    if (!h.ok) return tolak(h.alasan);
    store.simpanRoom(room);
    await kirimStiker(ctx, 'game_dimulai.png');
    await kirimGambar(
      ctx,
      gambarKartu(uno.kartuAktif(room)),
      `🚀 *GAME UNO DIMULAI*\n\n${daftarPemain(room)}\n\n${teksAktif(room)}\n\n` +
        `${teksGiliran(room, prefix)}\nLihat kartumu dengan *${prefix}uno hand*.`,
      ids(room),
    );
    return stikerGiliran(ctx);
  }

  if (!saya) return tolak('Kamu bukan pemain di room ini.');
  if (pemain.pn && saya.pn !== pemain.pn) {
    saya.pn = pemain.pn;
    store.simpanRoom(room);
  }

  if (sub === 'leave') {
    if (room.status !== 'lobby') {
      return tolak('Permainan sudah dimulai. Leave hanya bisa sebelum mulai.');
    }
    uno.keluarkan(room, uid, Date.now());
    store.simpanRoom(room);
    if (room.status === 'batal') return kirimTeks(ctx, '🚪 Room kosong dan ditutup.');
    return tampilLobi(ctx, room, `🚪 ${tag(uid)} keluar dari room.`);
  }

  if (room.status !== 'main') return tolak('Permainan belum dimulai.');

  if (sub === 'hand') {
    if (await kirimTangan(ctx, room, saya)) {
      await kirimTeks(ctx, `📩 ${tag(uid)}, kartumu sudah dikirim ke chat pribadi.`, [uid]);
    }
    return;
  }

  if (sub === 'uno') {
    const h = uno.teriakUno(room, uid, Date.now());
    if (!h.ok) return tolak(h.alasan);
    store.simpanRoom(room);
    await kirimStiker(ctx, 'uno_call.png');
    return kirimTeks(ctx, `📢 ${tag(uid)} berteriak *UNO!*`, [uid]);
  }

  if (sub === 'draw') {
    const h = uno.ambil(room, uid, Date.now());
    if (!h.ok) return tolak(h.alasan);
    store.simpanRoom(room);
    const ev = bacaEvent(h.events);
    const lanjut = !h.kartu
      ? 'Tidak ada kartu tersisa untuk diambil.\n' + teksGiliran(room, prefix)
      : h.bisa
        ? `Mainkan kartu baru itu (lihat chat pribadi) atau ketik *${prefix}uno pass*.`
        : `Kartunya tidak bisa dimainkan.\n${teksGiliran(room, prefix)}`;
    await kirimTeks(
      ctx,
      `${ev.teks ? `${ev.teks}\n` : ''}📥 ${tag(uid)} mengambil ${h.kartu ? 1 : 0} kartu.\n${lanjut}`,
      [uid, uno.pemainGiliran(room).id, ...ev.mentions],
    );
    if (h.kartu) {
      // Jenis kartu yang diambil hanya muncul di chat pribadi.
      await kirimTangan(ctx, room, saya, `🆕 Kartu baru: *${namaKartu(h.kartu)}*`);
    }
    return;
  }

  if (sub === 'pass') {
    const h = uno.lewati(room, uid, Date.now());
    if (!h.ok) return tolak(h.alasan);
    store.simpanRoom(room);
    await kirimTeks(ctx, `⏭️ ${tag(uid)} pass.\n${teksGiliran(room, prefix)}`, [uid, uno.pemainGiliran(room).id]);
    return stikerGiliran(ctx);
  }

  // sub === 'play'
  const pilihan = uno.bacaKartu(sisa.join(' '));
  if (!pilihan) {
    return tolak(
      `Format salah. Satu kartu per perintah, contoh:\n${prefix}uno play merah 5\n` +
        `${prefix}uno play biru skip\n${prefix}uno play wild4 hijau`,
    );
  }
  const h = uno.mainkan(room, uid, pilihan, Date.now());
  if (!h.ok) return tolak(h.alasan);

  if (room.status === 'selesai') return akhiriDenganPemenang(ctx, room, h.kartu, saya, h.events);

  store.simpanRoom(room);
  const ev = bacaEvent(h.events);
  await kirimGambar(
    ctx,
    gambarKartu(h.kartu),
    `${tag(uid)} memainkan *${namaKartu(h.kartu)}*\n` +
      `🎨 Warna aktif: ${EMOJI_WARNA[room.color]} *${NAMA_WARNA[room.color]}*\n` +
      `${ev.teks ? `${ev.teks}\n` : ''}\n${teksGiliran(room, prefix)}`,
    [uid, uno.pemainGiliran(room).id, ...ev.mentions],
  );
  if (h.kartu.v === 'wild') await kirimStiker(ctx, 'wild_aktif.png');
  for (const s of ev.stiker) await kirimStiker(ctx, s);
  return stikerGiliran(ctx);
}

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message, fromMe } = messageInfo;
  if (!isGroup) {
    return sock.sendMessage(remoteJid, { text: mess.game.isGroup }, { quoted: message });
  }
  if (fromMe) return;
  try {
    await antre(remoteJid, () => proses(sock, messageInfo));
  } catch (error) {
    console.error('[UNO] Error:', error);
    logError(error, { plugin: 'plugins/GAME/uno.js', command: 'uno', remoteJid });
    await sock
      .sendMessage(remoteJid, { text: '⚠️ Terjadi kesalahan di game UNO. Coba lagi.' }, { quoted: message })
      .catch(() => {});
  }
}

// ───────────────────────── Timer ─────────────────────────

function socketUntuk(room) {
  const semua = [...sessions.values()];
  return (
    semua.find((s) => String(s?.user?.id || '').split(/[:@]/)[0] === room.botId) ??
    sessions.get('session')
  );
}

/** Satu putaran pemeriksaan timeout untuk semua room. */
async function periksaSemua() {
  for (const groupId of store.daftarGrup()) {
    await antre(groupId, async () => {
      const room = store.muatRoom(groupId);
      if (!room) return;
      if (!isAccGroup(groupId)) return store.hapusRoom(groupId);
      const sock = socketUntuk(room);
      if (!sock || (sock.sessionReady && !sock.sessionReady())) {
        // Bot sedang offline: pemain tidak boleh dihukum karena itu.
        store.tundaBatasWaktu(room, Date.now());
        return store.simpanRoom(room);
      }
      await periksaRoom({ sock, groupId, prefix: config.prefix?.[0] || '.' }, room);
    }).catch((error) => console.warn('[UNO] Pemeriksaan timeout gagal:', error?.message || error));
  }
}

// Sekali per proses: pulihkan room lama dan laporkan aset yang hilang.
if (!globalThis.__unoSiap) {
  globalThis.__unoSiap = true;
  store.pulihkanSetelahRestart();
  const hilang = asetHilang();
  if (hilang.length) console.warn(`[UNO] Aset hilang (${hilang.length}):\n- ${hilang.join('\n- ')}`);
}
clearInterval(globalThis.__unoTimer);
globalThis.__unoTimer = setInterval(periksaSemua, JEDA_PEMERIKSAAN_MS);
globalThis.__unoTimer.unref?.();

export default {
  handle,
  Commands: ['uno'],
  OnlyPremium: false,
  OnlyOwner: false,
  OnlyGroup: true,
  // dipakai pengujian
  periksaSemua,
  asetHilang,
};
