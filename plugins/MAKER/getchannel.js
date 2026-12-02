// Plugin untuk mengambil ID/JID WhatsApp Channel dari link undangan.
// Memakai sock.zapo.newsletter (sama seperti .idch), bukan newsletterMetadata().

function ambilKodeUndangan(teks) {
  const input = String(teks || '').trim();

  // Jika pengguna mengirim JID secara langsung, tidak perlu lookup.
  const jid = input.match(/\b\d{8,}@newsletter\b/i);
  if (jid) return { jid: jid[0], inviteCode: null };

  // Mendukung link https://whatsapp.com/channel/KODE
  const link = input.match(
    /(?:https?:\/\/)?(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/i
  );

  // Mendukung kode undangan saja.
  const kode = link?.[1] || input.match(/\b([A-Za-z0-9_-]{15,})\b/)?.[1];

  if (!kode) return null;
  return { jid: null, inviteCode: kode };
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, isQuoted, prefix, command } = messageInfo;
  const teks = String(content || isQuoted?.text || '').trim();

  if (!teks) {
    return sock.sendMessage(
      remoteJid,
      {
        text:
          `📢 *CEK ID SALURAN WHATSAPP*\n\n` +
          `Kirim link undangan Saluran setelah perintah:\n` +
          `*${prefix}${command} https://whatsapp.com/channel/KODE*\n\n` +
          `Contoh:\n${prefix}${command} https://whatsapp.com/channel/0029xxxxxxxx`,
      },
      { quoted: message }
    );
  }

  const target = ambilKodeUndangan(teks);
  if (!target) {
    return sock.sendMessage(
      remoteJid,
      { text: '❌ Link Saluran tidak terbaca. Kirim link undangan WhatsApp Channel yang lengkap.' },
      { quoted: message }
    );
  }

  // JID sudah diberikan langsung oleh pengguna.
  if (target.jid) {
    return sock.sendMessage(
      remoteJid,
      {
        text:
          `📢 *ID SALURAN WHATSAPP*\n\n` +
          `🆔 ID: \`${target.jid}\`\n\n` +
          `_ID diterima langsung. Nama Saluran tidak diambil karena kamu tidak mengirim link undangan._`,
      },
      { quoted: message }
    );
  }

  try {
    const newsletter = sock.zapo?.newsletter;
    if (!newsletter || typeof newsletter.fetchByInvite !== 'function') {
      throw new Error('Koneksi bot belum mendukung pembacaan info Saluran (zapo newsletter tidak tersedia).');
    }

    await sock.sendMessage(remoteJid, { react: { text: '⏳', key: message.key } });

    const metadata = await newsletter.fetchByInvite(target.inviteCode, { viewRole: 'GUEST' });
    const channelId = metadata?.jid;

    if (!channelId || !String(channelId).endsWith('@newsletter')) {
      throw new Error('Info berhasil diambil, tetapi ID Saluran tidak ditemukan pada respons.');
    }

    const nama = metadata?.name || 'Tidak tersedia';
    const pengikut = Number.isFinite(Number(metadata?.subscribersCount))
      ? Number(metadata.subscribersCount).toLocaleString('id-ID')
      : 'Tidak tersedia';

    await sock.sendMessage(
      remoteJid,
      {
        text:
          `📢 *INFO SALURAN WHATSAPP*\n\n` +
          `📛 Nama: ${nama}\n` +
          `🆔 ID: \`${channelId}\`\n` +
          `👥 Pengikut: ${pengikut}\n\n` +
          `_Salin ID di atas untuk digunakan pada perintah .sachannel._`,
      },
      { quoted: message }
    );

    try {
      await sock.sendMessage(remoteJid, { react: { text: '✅', key: message.key } });
    } catch {}
  } catch (error) {
    try {
      await sock.sendMessage(remoteJid, { react: { text: '❌', key: message.key } });
    } catch {}

    await sock.sendMessage(
      remoteJid,
      {
        text:
          `❌ *Gagal mengambil ID Saluran.*\n\n` +
          `${error?.message || error}\n\n` +
          `Pastikan link undangan masih aktif dan koneksi bot mendukung pembacaan info Channel.`,
      },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ['getchannel', 'cekchannel', 'idchannel'],
  MenuCommands: ['getchannel', 'cekchannel', 'idchannel'],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 0,
};