import { resetPercobaan } from '../../lib/percobaan.js';

async function handle(sock, messageInfo) {
  const { remoteJid, content, message, mentionedJid, isQuoted } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  const isi = String(content || '').trim();

  if (isi.toLowerCase() === 'all') {
    resetPercobaan();
    return balas('✅ Semua jatah percobaan telah di-reset!');
  }

  // Target: mention, atau pesan yang di-reply, atau angka yang diketik
  const target = mentionedJid?.[0] || isQuoted?.sender || isi.replace(/[^0-9]/g, '');
  if (!target) {
    return balas('Gunakan `.resetpercobaan all`, `.resetpercobaan @user`, atau balas pesan user lalu `.resetpercobaan`');
  }

  const jumlah = resetPercobaan(target);
  return balas(
    jumlah > 0
      ? `✅ Jatah percobaan untuk ${String(target).split('@')[0]} telah di-reset!`
      : `⚠️ ${String(target).split('@')[0]} belum punya catatan pemakaian (jatahnya masih penuh).`,
  );
}

export default { handle, Commands: ['resetpercobaan'], OnlyOwner: true };
