import { daftarBlacklist, simpanPilihanBl } from '../../lib/jpmBlacklist.js';
import { getGroupMetadata } from '../../lib/cache.js';

const MAKS_TAMPIL = 50;

// Daftar grup yang diblacklist dari JPM. Nomornya bisa dipakai untuk .delbl <nomor>.
async function handle(sock, messageInfo) {
  const { remoteJid, message, senderLid, prefix } = messageInfo;

  const daftar = daftarBlacklist();
  if (daftar.length === 0) {
    await sock.sendMessage(
      remoteJid,
      {
        text: `_📭 Blacklist JPM masih kosong._\n\n_Tambah dengan mengetik *${prefix}addbl* di dalam grup yang mau dilewati._`,
      },
      { quoted: message },
    );
    return;
  }

  simpanPilihanBl(senderLid, daftar);

  const tampil = daftar.slice(0, MAKS_TAMPIL);
  const baris = [];
  for (let i = 0; i < tampil.length; i += 1) {
    const metadata = await getGroupMetadata(sock, tampil[i]).catch(() => null);
    baris.push(`${i + 1}. ${metadata?.subject || tampil[i]}`);
  }
  const lebih =
    daftar.length > MAKS_TAMPIL ? `\n\n_...dan ${daftar.length - MAKS_TAMPIL} grup lainnya._` : '';

  await sock.sendMessage(
    remoteJid,
    {
      text:
        `*🚫 Blacklist JPM (${daftar.length} grup)*\n\n${baris.join('\n')}${lebih}\n\n` +
        `_Keluarkan dengan *${prefix}delbl <nomor>*, contoh: *${prefix}delbl 1*_`,
    },
    { quoted: message },
  );
}

export default {
  handle,
  Commands: ['listbl'],
  OnlyPremium: false,
  OnlyOwner: true,
};
