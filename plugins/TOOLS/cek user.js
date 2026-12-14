import { kirimKartuProfil } from '../GROUP/me.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command, mentionedJid, isQuoted } = messageInfo;

  // Target: mention, atau pesan yang di-reply, atau nomor yang diketik
  const nomor = String(content || '').replace(/[^0-9]/g, '');
  const target = mentionedJid?.[0] || isQuoted?.sender || nomor;

  if (!target) {
    return sock.sendMessage(
      remoteJid,
      { text: `_⚠️ Format: *${prefix + command} @tag*_ atau balas pesan user lalu ketik *${prefix + command}*` },
      { quoted: message },
    );
  }

  try {
    await kirimKartuProfil(sock, messageInfo, target);
  } catch (error) {
    console.error('Error cekuser:', error.message);
    await sock.sendMessage(remoteJid, { text: '❌ Gagal menampilkan profil.' }, { quoted: message });
  }
}

export default {
  handle,
  Commands: ['cekuser'],
  OnlyPremium: false,
  OnlyOwner: true,
};
