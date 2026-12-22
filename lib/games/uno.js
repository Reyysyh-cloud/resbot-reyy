// Mesin aturan UNO murni: tidak mengirim pesan dan tidak menyentuh database.
// Semua fungsi mengubah objek `room` (bisa disimpan sebagai JSON) lalu mengembalikan hasilnya.
import { randomInt } from 'crypto';

export const ATURAN = {
  MIN_PEMAIN: 2,
  MAKS_PEMAIN: 10,
  KARTU_AWAL: 7,
  BATAS_UNO_MS: 20_000, // waktu untuk .uno uno setelah kartu tinggal 1
  PENALTI_UNO: 2,
  BATAS_GILIRAN_MS: 2 * 60_000,
  MAKS_AFK: 3, // giliran terlewat berturut-turut sebelum dikeluarkan
  BATAS_LOBI_MS: 10 * 60_000,
};

export const WARNA = ['red', 'blue', 'green', 'yellow'];
export const NAMA_WARNA = { red: 'Merah', blue: 'Biru', green: 'Hijau', yellow: 'Kuning' };
export const EMOJI_WARNA = { red: '🔴', blue: '🔵', green: '🟢', yellow: '🟡' };
const ALIAS_WARNA = {
  merah: 'red', red: 'red',
  biru: 'blue', blue: 'blue',
  hijau: 'green', ijo: 'green', green: 'green',
  kuning: 'yellow', yellow: 'yellow',
};
const NAMA_NILAI = { skip: 'Skip', reverse: 'Reverse', draw2: '+2', wild: 'Wild', wild4: 'Wild +4' };

export const namaKartu = (k) =>
  k.c ? `${NAMA_WARNA[k.c]} ${NAMA_NILAI[k.v] ?? k.v}` : NAMA_NILAI[k.v];

/** Perintah yang harus diketik untuk memainkan kartu ini. */
export const perintahKartu = (k) =>
  k.c
    ? `${NAMA_WARNA[k.c].toLowerCase()} ${k.v === 'draw2' ? '+2' : k.v}`
    : `${k.v} <warna>`;

export function buatDek() {
  const dek = [];
  const tambah = (c, v) => dek.push({ id: dek.length, c, v });
  for (const c of WARNA) {
    tambah(c, '0');
    for (let i = 0; i < 2; i++) {
      for (let n = 1; n <= 9; n++) tambah(c, String(n));
      tambah(c, 'skip');
      tambah(c, 'reverse');
      tambah(c, 'draw2');
    }
  }
  for (let i = 0; i < 4; i++) {
    tambah(null, 'wild');
    tambah(null, 'wild4');
  }
  return dek; // 108 kartu
}

export function kocok(kartu) {
  for (let i = kartu.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [kartu[i], kartu[j]] = [kartu[j], kartu[i]];
  }
  return kartu;
}

/** Teks setelah ".uno play" -> { v, c, uno } atau null bila tidak valid. */
export function bacaKartu(teks) {
  const t = String(teks || '')
    .toLowerCase()
    .replace(/wild\s*draw\s*(four|4)|wild\s*\+\s*4|draw\s*(four|4)|\+\s*4|\bw4\b/g, ' wild4 ')
    .replace(/draw\s*(two|2)|\+\s*2/g, ' draw2 ')
    .split(/\s+/)
    .filter(Boolean);

  let uno = false;
  if (t.length > 1 && t[t.length - 1] === 'uno') {
    t.pop();
    uno = true;
  }
  if (t.length !== 2) return null; // tepat satu kartu: tidak bisa mengeluarkan beberapa sekaligus

  if (t[0] === 'wild' || t[0] === 'wild4') {
    const c = ALIAS_WARNA[t[1]];
    return c ? { v: t[0], c, uno } : null;
  }
  const iWarna = ALIAS_WARNA[t[0]] ? 0 : 1;
  const c = ALIAS_WARNA[t[iWarna]];
  const mentah = t[1 - iWarna];
  const v = { lewati: 'skip', balik: 'reverse' }[mentah] ?? mentah;
  return c && /^([0-9]|skip|reverse|draw2)$/.test(v) ? { v, c, uno } : null;
}

const atas = (room) => room.discard[room.discard.length - 1];
export const kartuAktif = atas;
export const pemainGiliran = (room) => room.players[room.turn];
export const cariPemain = (room, id) => room.players.find((p) => p.id === id);

/** null = boleh dimainkan, selain itu alasan penolakan. */
export function alasanTolak(room, kartu, tangan) {
  if (kartu.v === 'wild') return null;
  if (kartu.v === 'wild4') {
    return tangan.some((k) => k.c === room.color)
      ? `Wild +4 hanya boleh dipakai kalau kamu tidak punya kartu warna ${NAMA_WARNA[room.color]}.`
      : null;
  }
  const top = atas(room);
  if (kartu.c === room.color) return null;
  if (top.c && kartu.v === top.v) return null;
  return (
    `${namaKartu(kartu)} tidak cocok. Warna aktif ${NAMA_WARNA[room.color]}` +
    (top.c ? ` dan kartu teratas ${namaKartu(top)}.` : '.')
  );
}

export function buatRoom(groupId, pemain, now) {
  const room = {
    id: `${groupId}:${now}:${randomInt(1_000_000)}`,
    groupId,
    botId: '',
    creator: pemain.id,
    status: 'lobby',
    players: [],
    deck: [],
    discard: [],
    color: null,
    turn: 0,
    dir: 1,
    drawn: null,
    deadline: now + ATURAN.BATAS_LOBI_MS,
    createdAt: now,
  };
  gabung(room, pemain, now);
  return room;
}

const gagal = (alasan) => ({ ok: false, alasan });
const sukses = (events = []) => ({ ok: true, events });

export function gabung(room, { id, pn = null, name }, now) {
  if (room.status !== 'lobby') return gagal('Permainan sudah dimulai, tidak bisa bergabung.');
  if (cariPemain(room, id)) return gagal('Kamu sudah bergabung.');
  if (room.players.length >= ATURAN.MAKS_PEMAIN) {
    return gagal(`Room penuh (maksimal ${ATURAN.MAKS_PEMAIN} pemain).`);
  }
  room.players.push({ id, pn, name, hand: [], uno: false, unoDeadline: 0, afk: 0 });
  room.deadline = now + ATURAN.BATAS_LOBI_MS;
  return sukses();
}

export function mulai(room, now) {
  if (room.status !== 'lobby') return gagal('Permainan sudah dimulai.');
  if (room.players.length < ATURAN.MIN_PEMAIN) {
    return gagal(`Minimal ${ATURAN.MIN_PEMAIN} pemain untuk memulai.`);
  }
  if (room.players.length > ATURAN.MAKS_PEMAIN) return gagal('Pemain melebihi batas.');

  room.deck = kocok(buatDek());
  for (const p of room.players) {
    p.hand = room.deck.splice(-ATURAN.KARTU_AWAL);
    p.uno = false;
    p.unoDeadline = 0;
    p.afk = 0;
  }
  // Kartu pembuka selalu kartu angka, supaya tidak ada efek/warna yang menggantung.
  const i = room.deck.findLastIndex((k) => /^[0-9]$/.test(k.v));
  const [pembuka] = room.deck.splice(i, 1);
  room.discard = [pembuka];
  room.color = pembuka.c;
  room.status = 'main';
  room.turn = 0;
  room.dir = 1;
  room.drawn = null;
  room.deadline = now + ATURAN.BATAS_GILIRAN_MS;
  return sukses();
}

/** Ambil n kartu; bila deck habis, discard (kecuali kartu teratas) dikocok jadi deck baru. */
export function ambilDariDek(room, p, n, events) {
  let dapat = 0;
  const kartu = [];
  for (let i = 0; i < n; i++) {
    if (!room.deck.length) {
      if (room.discard.length <= 1) break; // semua kartu ada di tangan pemain
      const teratas = room.discard.pop();
      room.deck = kocok(room.discard);
      room.discard = [teratas];
      events.push({ t: 'kocok' });
    }
    kartu.push(room.deck.pop());
    dapat++;
  }
  p.hand.push(...kartu);
  if (dapat) {
    p.uno = false;
    p.unoDeadline = 0;
  }
  return kartu;
}

function penaltiUno(room, p, events) {
  p.unoDeadline = 0;
  const kartu = ambilDariDek(room, p, ATURAN.PENALTI_UNO, events);
  events.push({ t: 'penalti', id: p.id, n: kartu.length });
}

/** Penalti untuk semua pemain yang batas waktu UNO-nya sudah lewat. */
export function cekPenaltiUno(room, now) {
  const events = [];
  if (room.status !== 'main') return events;
  for (const p of room.players) {
    if (p.unoDeadline && now >= p.unoDeadline) penaltiUno(room, p, events);
  }
  return events;
}

function indeksBerikut(room, langkah = 1) {
  const n = room.players.length;
  return (((room.turn + room.dir * langkah) % n) + n) % n;
}
export const pemainBerikut = (room) => room.players[indeksBerikut(room)];

function pindahGiliran(room, langkah, now) {
  room.turn = indeksBerikut(room, langkah);
  room.drawn = null;
  room.deadline = now + ATURAN.BATAS_GILIRAN_MS;
}

function cekGiliran(room, id) {
  if (room.status !== 'main') return 'Permainan belum dimulai.';
  if (!cariPemain(room, id)) return 'Kamu bukan pemain di room ini.';
  if (pemainGiliran(room).id !== id) return 'Bukan giliranmu.';
  return null;
}

export function mainkan(room, id, pilihan, now) {
  const salah = cekGiliran(room, id);
  if (salah) return gagal(salah);
  if (!pilihan) return gagal('Format kartu tidak dikenali.');

  const p = pemainGiliran(room);
  const wild = pilihan.v === 'wild' || pilihan.v === 'wild4';
  // Kartu dicari di tangan pemain menurut server; kartu yang baru diambil didahulukan.
  const cocok = p.hand.filter((k) => k.v === pilihan.v && (wild || k.c === pilihan.c));
  const kartu = cocok.find((k) => k.id === room.drawn) ?? cocok[0];
  if (!kartu) return gagal('Kamu tidak punya kartu itu.');
  if (room.drawn !== null && kartu.id !== room.drawn) {
    return gagal('Setelah mengambil kartu, hanya kartu yang baru diambil yang boleh dimainkan.');
  }
  const tolak = alasanTolak(room, kartu, p.hand);
  if (tolak) return gagal(tolak);

  const events = [];
  // Bergerak lagi padahal belum meneriakkan UNO = lupa UNO.
  if (p.unoDeadline && !pilihan.uno) penaltiUno(room, p, events);
  if (pilihan.uno && p.hand.length <= 2) p.uno = true;

  p.hand.splice(p.hand.indexOf(kartu), 1);
  p.afk = 0;
  p.unoDeadline = 0;
  room.discard.push(kartu);
  room.color = wild ? pilihan.c : kartu.c;
  room.drawn = null;

  if (!p.hand.length) {
    room.status = 'selesai';
    events.push({ t: 'menang', id: p.id });
    return { ok: true, events, kartu };
  }

  if (p.hand.length === 1) {
    if (!p.uno) p.unoDeadline = now + ATURAN.BATAS_UNO_MS;
    events.push({ t: 'satu', id: p.id, sudah: p.uno });
  } else {
    p.uno = false;
  }

  let langkah = 1;
  if (kartu.v === 'skip' || (kartu.v === 'reverse' && room.players.length === 2)) {
    // UNO resmi: dengan 2 pemain, Reverse bekerja seperti Skip.
    if (kartu.v === 'reverse') room.dir *= -1;
    events.push({ t: 'lewat', id: pemainBerikut(room).id });
    langkah = 2;
  } else if (kartu.v === 'reverse') {
    room.dir *= -1;
    events.push({ t: 'balik' });
  } else if (kartu.v === 'draw2' || kartu.v === 'wild4') {
    const korban = pemainBerikut(room);
    const n = ambilDariDek(room, korban, kartu.v === 'draw2' ? 2 : 4, events).length;
    events.push({ t: 'tarik', id: korban.id, n, jenis: kartu.v });
    langkah = 2;
  }
  pindahGiliran(room, langkah, now);
  return { ok: true, events, kartu };
}

export function ambil(room, id, now) {
  const salah = cekGiliran(room, id);
  if (salah) return gagal(salah);
  if (room.drawn !== null) {
    return gagal('Kamu sudah mengambil kartu. Mainkan kartu itu atau ketik .uno pass.');
  }
  const p = pemainGiliran(room);
  const events = [];
  if (p.unoDeadline) penaltiUno(room, p, events);
  p.afk = 0;
  p.uno = false;

  const [kartu] = ambilDariDek(room, p, 1, events);
  const bisa = Boolean(kartu) && !alasanTolak(room, kartu, p.hand);
  if (bisa) {
    room.drawn = kartu.id;
    room.deadline = now + ATURAN.BATAS_GILIRAN_MS;
  } else {
    pindahGiliran(room, 1, now);
  }
  return { ok: true, events, kartu, bisa };
}

export function lewati(room, id, now) {
  const salah = cekGiliran(room, id);
  if (salah) return gagal(salah);
  if (room.drawn === null) return gagal('Ambil kartu dulu dengan .uno draw sebelum pass.');
  pemainGiliran(room).afk = 0;
  pindahGiliran(room, 1, now);
  return sukses();
}

export function teriakUno(room, id, now) {
  if (room.status !== 'main') return gagal('Permainan belum dimulai.');
  const p = cariPemain(room, id);
  if (!p) return gagal('Kamu bukan pemain di room ini.');
  if (p.uno) return gagal('UNO kamu sudah tercatat.');
  const satuKartu = p.hand.length === 1;
  const siapMain = p.hand.length === 2 && pemainGiliran(room).id === id;
  if (!satuKartu && !siapMain) {
    return gagal('UNO hanya bisa diumumkan saat kartumu tinggal 1 (atau 2 di giliranmu).');
  }
  if (satuKartu && p.unoDeadline && now >= p.unoDeadline) return gagal('Terlambat.');
  p.uno = true;
  p.unoDeadline = 0;
  return sukses();
}

/** Keluarkan pemain (keluar grup / AFK / leave). Kartunya kembali ke dasar deck. */
export function keluarkan(room, id, now) {
  const i = room.players.findIndex((p) => p.id === id);
  if (i < 0) return [];
  const events = [{ t: 'keluar', id, name: room.players[i].name }];
  const giliranDia = room.status === 'main' && i === room.turn;
  const penerus = room.status === 'main'
    ? (giliranDia ? pemainBerikut(room) : pemainGiliran(room))
    : null;

  const [p] = room.players.splice(i, 1);
  if (room.creator === id) room.creator = room.players[0]?.id ?? null;

  if (room.status === 'lobby') {
    if (!room.players.length) room.status = 'batal';
    return events;
  }
  room.deck.unshift(...kocok(p.hand));
  if (room.players.length < ATURAN.MIN_PEMAIN) {
    room.status = 'batal';
    events.push({ t: 'batal', alasan: 'Pemain tidak cukup.' });
    return events;
  }
  room.turn = room.players.indexOf(penerus);
  if (giliranDia) {
    room.drawn = null;
    room.deadline = now + ATURAN.BATAS_GILIRAN_MS;
  }
  return events;
}

/** Batas waktu lobi / giliran lewat. */
export function waktuHabis(room, now) {
  if (now < room.deadline) return [];
  if (room.status === 'lobby') {
    room.status = 'batal';
    return [{ t: 'batal', alasan: 'Room dibatalkan karena terlalu lama menunggu.' }];
  }
  if (room.status !== 'main') return [];

  const p = pemainGiliran(room);
  p.afk += 1;
  if (p.afk >= ATURAN.MAKS_AFK) return keluarkan(room, p.id, now);

  const events = [];
  const sudahAmbil = room.drawn !== null;
  if (!sudahAmbil) ambilDariDek(room, p, 1, events);
  events.push({ t: 'afk', id: p.id, sudahAmbil });
  pindahGiliran(room, 1, now);
  return events;
}

/** Pemeriksaan data yang dimuat dari penyimpanan. */
export function roomSehat(room) {
  if (!room?.groupId || !Array.isArray(room.players) || !room.players.length) return false;
  if (room.status === 'lobby') return true;
  if (room.status !== 'main' || !room.players[room.turn] || !WARNA.includes(room.color)) return false;
  const semua = [...room.deck, ...room.discard, ...room.players.flatMap((p) => p.hand)];
  return semua.length === 108 && new Set(semua.map((k) => k.id)).size === 108 && room.discard.length > 0;
}
