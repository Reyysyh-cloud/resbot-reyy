const TAMBAH_ULANG = true;
const KECUALIKAN_OWNER_BOT = false;
const JENDELA_REKAP_MS = 3000;
const JEDA_SETELAH_TAMBAH_MS = 1500;
const tunda = (ms) => new Promise((r) => setTimeout(r, ms));
const JEDA_PERINGATAN_MS = 10 * 60 * 1000;

const rekap = new Map();
const peringatanTerakhir = new Map();

function bagian(jid) {
  return String(jid || '')
    .split('@')[0]
    .split(':')[0];
}

function jidDari(x) {
  if (!x) return '';
  return typeof x === 'string' ? x : x.id || x.phoneNumber || '';
}

function nomorPeserta(p) {
  return [p?.id, p?.phoneNumber, p?.lid].filter(Boolean).map(bagian);
}

function cari(peserta, jid) {
  const n = bagian(jidDari(jid));
  if (!n) return undefined;
  return peserta.find((p) => nomorPeserta(p).includes(n));
}

export function ambilFoto(grup) {
  return {
    peserta: (grup?.participants || []).map((p) => ({ ...p })),
    owner: grup?.owner || grup?.ownerPn || '',
  };
}

function pembuatGrup(foto, aktor) {
  if (aktor?.admin === 'superadmin') return true;
  const o = bagian(foto.owner);
  return !!o && nomorPeserta(aktor).includes(o);
}

export function susunPesan(entri, tambahUlang = TAMBAH_ULANG) {
  const sebut = (daftar) => (daftar.length ? daftar.map((j) => `@${bagian(j)}`).join(', ') : '-');
  const baris = ['🛡️ *ANTIKUDETA*'];

  if (entri.gagalDemote) {
    baris.push(
      `@${bagian(entri.aktor)} mencopot atau mengeluarkan admin lain, tapi bot gagal mendemote-nya. ⚠️`,
    );
  } else {
    baris.push(`@${bagian(entri.aktor)} di-demote karena mencopot atau mengeluarkan admin lain. ⚠️`);
  }

  baris.push('');
  const adaLain = entri.ditambahUlang.length || entri.dikeluarkan.length;
  if (!tambahUlang || entri.dipromote.length || !adaLain) {
    baris.push(`- Dipromote kembali: ${sebut(entri.dipromote)}`);
  }
  if (tambahUlang) {
    if (entri.ditambahUlang.length) {
      baris.push(`- Ditambahkan lagi & dijadikan admin: ${sebut(entri.ditambahUlang)}`);
    }
    if (entri.dikeluarkan.length) {
      baris.push(`- Gagal ditambahkan lagi (tambahkan manual): ${sebut(entri.dikeluarkan)}`);
    }
    if (!entri.ditambahUlang.length && !entri.dikeluarkan.length) {
      baris.push('- Dikeluarkan: -');
    }
  } else {
    baris.push(`- Dikeluarkan (tambahkan lagi manual): ${sebut(entri.dikeluarkan)}`);
  }
  if (entri.gagalPromote.length) {
    baris.push(`- Gagal dipromote (promote manual): ${sebut(entri.gagalPromote)}`);
  }
  return baris.join('\n');
}

function semuaJid(entri) {
  return [
    ...new Set([
      entri.aktor,
      ...entri.dipromote,
      ...entri.ditambahUlang,
      ...entri.dikeluarkan,
      ...entri.gagalPromote,
    ]),
  ];
}

export async function jagaKudeta({
  sock,
  id,
  action,
  participants,
  author,
  foto,
  botNomor,
  isOwnerBot = () => false,
  jendela = JENDELA_REKAP_MS,
  tambahUlang = TAMBAH_ULANG,
  jedaTambah = JEDA_SETELAH_TAMBAH_MS,
  log = () => {},
}) {
  if (!foto || !['demote', 'remove'].includes(action)) return false;
  if (!author || !Array.isArray(participants) || !participants.length) {
    log(`antikudeta: dilewati, event tanpa pelaku (author=${author})`);
    return false;
  }

  const peserta = foto.peserta;
  if (!peserta.length) {
    log('antikudeta: dilewati, data peserta grup kosong');
    return false;
  }
  const bot = botNomor ? { id: botNomor } : null;
  const botP = bot ? cari(peserta, bot) : undefined;
  const nomorBot = bagian(botNomor);

  const aktorP = cari(peserta, author);
  const aktorJid = aktorP?.id || jidDari(author);
  const nomorAktor = new Set([...(aktorP ? nomorPeserta(aktorP) : []), bagian(author)]);

  if (nomorBot && nomorAktor.has(nomorBot)) return false;
  if (aktorP && pembuatGrup(foto, aktorP)) {
    log('antikudeta: dilewati, pelaku adalah pembuat grup');
    return false;
  }
  if (
    KECUALIKAN_OWNER_BOT &&
    (isOwnerBot(jidDari(author)) || (aktorP && nomorPeserta(aktorP).some((n) => isOwnerBot(n))))
  ) {
    log('antikudeta: dilewati, pelaku adalah owner bot');
    return false;
  }

  const korban = [];
  for (const raw of participants) {
    const jid = jidDari(raw);
    const p = cari(peserta, jid);
    const nomor = p ? nomorPeserta(p) : [bagian(jid)];
    if (nomor.some((n) => nomorAktor.has(n))) continue;
    if (nomorBot && nomor.includes(nomorBot)) return false;

    if (action === 'demote') {
      korban.push({ jid: p?.id || jid, dikeluarkan: false });
    } else if (p?.admin) {
      korban.push({
        jid: p.id || jid,
        kandidat: [...new Set([p.id, p.phoneNumber, jid].filter(Boolean))],
        jidTambah: p.phoneNumber || p.id || jid,
        dikeluarkan: true,
      });
    }
  }
  if (!korban.length) {
    log('antikudeta: dilewati, tidak ada admin yang jadi korban');
    return false;
  }

  if (!botP?.admin) {
    log('antikudeta: bot bukan admin');
    const terakhir = peringatanTerakhir.get(id) || 0;
    if (Date.now() - terakhir > JEDA_PERINGATAN_MS) {
      peringatanTerakhir.set(id, Date.now());
      await sock
        .sendMessage(id, {
          text: '🛡️ *ANTIKUDETA* aktif, tapi bot bukan admin grup sehingga tidak bisa membatalkan kudeta. Jadikan bot admin dulu. ⚠️',
        })
        .catch(() => {});
    }
    return false;
  }

  const kunci = `${id}|${bagian(aktorJid)}`;
  let entri = rekap.get(kunci);
  if (!entri) {
    entri = {
      aktor: aktorJid,
      dipromote: [],
      ditambahUlang: [],
      dikeluarkan: [],
      gagalPromote: [],
      gagalDemote: false,
      sudahDemote: false,
      timer: null,
    };
    rekap.set(kunci, entri);
  }

  if (!entri.sudahDemote) {
    entri.sudahDemote = true;
    try {
      await sock.groupParticipantsUpdate(id, [aktorJid], 'demote');
    } catch (e) {
      entri.gagalDemote = true;
      log(`antikudeta: gagal demote ${aktorJid}: ${e?.message || e}`);
    }
  }

  const tambahkanLagi = async (k) => {
    let respons;
    try {
      respons = await sock.groupParticipantsUpdate(id, [k.jidTambah], 'add');
    } catch (e) {
      log(`antikudeta: gagal menambah ${k.jidTambah}: ${e?.message || e}`);
      return false;
    }
    const status = Number(Array.isArray(respons) ? respons[0]?.status : respons?.status);
    if (status && status !== 200 && status !== 409) {
      log(`antikudeta: menambah ${k.jidTambah} ditolak (status ${status})`);
      return false;
    }
    await tunda(jedaTambah);
    for (const jidPromote of k.kandidat) {
      try {
        await sock.groupParticipantsUpdate(id, [jidPromote], 'promote');
        return 'ok';
      } catch (e) {
        log(`antikudeta: gagal promote ${jidPromote} setelah ditambah: ${e?.message || e}`);
      }
    }
    return 'tanpa-admin';
  };

  for (const k of korban) {
    if (k.dikeluarkan) {
      entri.dipromote = entri.dipromote.filter((j) => j !== k.jid);
      if (!tambahUlang) {
        if (!entri.dikeluarkan.includes(k.jid)) entri.dikeluarkan.push(k.jid);
        continue;
      }
      const hasil = await tambahkanLagi(k);
      if (hasil === 'ok') {
        if (!entri.ditambahUlang.includes(k.jid)) entri.ditambahUlang.push(k.jid);
        entri.dikeluarkan = entri.dikeluarkan.filter((j) => j !== k.jid);
      } else if (hasil === 'tanpa-admin') {
        if (!entri.gagalPromote.includes(k.jid)) entri.gagalPromote.push(k.jid);
      } else if (!entri.dikeluarkan.includes(k.jid)) {
        entri.dikeluarkan.push(k.jid);
      }
      continue;
    }
    try {
      await sock.groupParticipantsUpdate(id, [k.jid], 'promote');
      if (!entri.dipromote.includes(k.jid)) entri.dipromote.push(k.jid);
    } catch (e) {
      if (!entri.gagalPromote.includes(k.jid)) entri.gagalPromote.push(k.jid);
      log(`antikudeta: gagal promote ${k.jid}: ${e?.message || e}`);
    }
  }

  clearTimeout(entri.timer);
  entri.timer = setTimeout(async () => {
    rekap.delete(kunci);
    try {
      await sock.sendMessage(id, {
        text: susunPesan(entri, tambahUlang),
        contextInfo: { mentionedJid: semuaJid(entri) },
      });
    } catch (e) {
      log(`antikudeta: gagal kirim notifikasi: ${e?.message || e}`);
    }
  }, jendela);
  entri.timer.unref?.();

  return true;
}
