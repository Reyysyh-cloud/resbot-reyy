import { sisaPercobaan } from '../../lib/percobaan.js';
import { isOwner, resolveUser } from '../../lib/users.js';

// true  = hanya owner yang boleh melihat jatah user lain
// false = siapa saja boleh melihat jatah user lain
const HANYA_OWNER = false;

const angka = (id) => String(id).split('@')[0].split(':')[0];

/**
 * Cari kunci jatah milik target.
 * - Dari tag / reply: sudah berupa jid lengkap (LID), pakai langsung.
 * - Dari nomor / username yang diketik: cari akunnya, lalu coba semua alias-nya
 *   (jatah disimpan per LID, jadi nomor HP biasa tidak cocok langsung).
 * @returns {{ ids: string[], mention: string|null, label: string } | null}
 */
function tentukanTarget(teks, mentionedJid, isQuoted) {
  const jid = mentionedJid?.[0] || isQuoted?.sender;
  if (jid) return { ids: [jid], mention: jid, label: `@${angka(jid)}` };

  const t = String(teks || '').trim();
  if (!t) return null;

  const digit = t.replace(/[^0-9]/g, '');
  const kunci = digit.length >= 8 ? digit : t.split(/\s+/)[0];
  const user = resolveUser(kunci);
  if (!user?.[1]) return { ids: [], mention: null, label: kunci, tidakDitemukan: true };

  const aliases = Array.isArray(user[1].aliases) ? user[1].aliases : [];
  const lid = aliases.find((a) => String(a).endsWith('@lid'));
  return {
    ids: aliases,
    mention: lid || null,
    label: user[1].username || kunci,
  };
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, senderLid, content, mentionedJid, isQuoted } = messageInfo;

  const target = tentukanTarget(content, mentionedJid, isQuoted);

  // Tanpa target = jatah diri sendiri
  if (!target) {
    return sock.sendMessage(
      remoteJid,
      { text: `🎟️ Sisa percobaan kamu: ${sisaPercobaan(senderLid)}` },
      { quoted: message },
    );
  }

  if (HANYA_OWNER && !isOwner(senderLid)) {
    return sock.sendMessage(
      remoteJid,
      { text: '❌ Hanya owner yang bisa melihat jatah user lain.' },
      { quoted: message },
    );
  }

  if (target.tidakDitemukan) {
    return sock.sendMessage(
      remoteJid,
      {
        text:
          `❌ User *${target.label}* tidak ditemukan.\n\n` +
          '_Coba pakai @tag atau reply pesan user tersebut._',
      },
      { quoted: message },
    );
  }

  // Bila ada beberapa alias, ambil yang paling banyak terpakai (sisa terkecil)
  const sisa = target.ids.length ? Math.min(...target.ids.map((id) => sisaPercobaan(id))) : 0;

  await sock.sendMessage(
    remoteJid,
    {
      text: `🎟️ Sisa percobaan ${target.label}: ${sisa}`,
      mentions: target.mention ? [target.mention] : [],
    },
    { quoted: message },
  );
}

export default { handle, Commands: ['jatah'] };
