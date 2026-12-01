import { findUser, updateUser } from '../../lib/users.js';
import { sendMessageWithMention } from '../../lib/utils.js';
import { getGroupMetadata } from '../../lib/cache.js';
import { getDb } from '../../lib/database.js';
import { idAnggotaGrup, anggotaGrup } from './list limit.js';

// Tambah limit ke semua member yang ada di grup ini saja: .addlimit allmember 5
async function tambahAllMember(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command, isGroup } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  if (!isGroup) return balas('⚠️ _Perintah ini hanya bisa dipakai di grup._');

  const jumlah = parseInt(String(content || '').trim().split(/\s+/)[1], 10);
  if (isNaN(jumlah) || jumlah <= 0) {
    return balas(
      `⚠️ _Jumlah limit harus berupa angka positif_\n\n_Format: *${prefix + command} allmember <jumlah>*_\n_Ganti <jumlah> dengan angka limit yang mau ditambah._`,
    );
  }

  try {
    const meta = await getGroupMetadata(sock, remoteJid);
    const { set } = idAnggotaGrup(meta);
    if (set.size === 0) return balas('⚠️ _Data anggota grup belum tersedia, coba lagi sebentar._');

    const db = getDb();
    const semua = db.prepare('SELECT id, username, aliases, limit_count FROM users').all();
    const target = semua.filter((u) => anggotaGrup(u, set));

    // Update langsung ke baris database (by id), supaya tidak nyasar lewat pencarian user
    const tulis = db.prepare('UPDATE users SET limit_count = ?, updated_at = ? WHERE id = ?');
    const sekarang = new Date().toISOString();
    const hasil = db.transaction(() => {
      let berhasil = 0;
      for (const u of target) {
        const info = tulis.run(Math.max(0, (Number(u.limit_count) || 0) + jumlah), sekarang, u.id);
        if (info.changes > 0) berhasil += 1;
      }
      return berhasil;
    })();

    return balas(`✅ _Limit ${jumlah} ditambahkan ke ${hasil} member grup ini._`);
  } catch (error) {
    console.error('Error addlimit allmember:', error);
    return balas('❌ _Gagal menambah limit member grup._');
  }
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command, senderLid, senderType } = messageInfo;

  if (String(content || '').trim().toLowerCase().split(/\s+/)[0] === 'allmember') {
    return await tambahAllMember(sock, messageInfo);
  }

  if (!content?.trim()) {
    const tex =
      `_⚠️ Format: *${prefix + command} tag 30*_\n\n` +
      `_💬 Contoh: *${prefix + command} @tag 50*_\n` +
      `_💬 Contoh: *${prefix + command} me 100*_\n` +
      `_💬 Format: *${prefix + command} allmember <jumlah>* (semua member grup ini)_\n\n` +
      `_me = menambahkan limit ke akun Anda sendiri_`;
    return sock.sendMessage(remoteJid, { text: tex }, { quoted: message });
  }

  const [rawNumber, rawLimit] = content.split(' ').map((s) => s.trim());

  if (!rawNumber || !rawLimit) {
    return sock.sendMessage(
      remoteJid,
      {
        text: `_Masukkan format yang benar_\n\n_Contoh: *${prefix + command} @tag 50*_`,
      },
      { quoted: message },
    );
  }

  const limitToAdd = parseInt(rawLimit, 10);
  if (isNaN(limitToAdd) || limitToAdd <= 0) {
    return sock.sendMessage(
      remoteJid,
      {
        text: `⚠️ _Jumlah limit harus berupa angka positif_\n\n_Contoh: *${
          prefix + command
        } username/id 5*_`,
      },
      { quoted: message },
    );
  }

  const targetId = rawNumber.toLowerCase() === 'me' ? senderLid : rawNumber;
  if (!targetId) {
    return sock.sendMessage(
      remoteJid,
      { text: `⚠️ _Target tidak valid, tidak bisa mengenali akun Anda._` },
      { quoted: message },
    );
  }

  const dataUsers = await findUser(targetId);
  const userData = Array.isArray(dataUsers) ? dataUsers[1] : {};

  const updated = await updateUser(targetId, {
    limit: (userData.limit || 0) + limitToAdd,
  });

  if (!updated) {
    return sock.sendMessage(
      remoteJid,
      { text: `⚠️ _Pengguna dengan id ${rawNumber} tidak ditemukan._` },
      { quoted: message },
    );
  }

  await sendMessageWithMention(
    sock,
    remoteJid,
    `✅ _Limit berhasil ditambahkan ${limitToAdd}_`,
    message,
    senderType,
  );
}

export default {
  handle,
  Commands: ['addlimit'],
  OnlyPremium: false,
  OnlyOwner: true,
};
