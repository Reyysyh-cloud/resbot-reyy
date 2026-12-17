import { askAI, clearHistory, statusProvider } from '../../lib/aiChat.js';
import { logCustom } from '../../lib/logger.js';

const sedangProses = new Set();

async function handle(sock, messageInfo) {
  const { remoteJid, message, prefix, command, content, senderLid, isQuoted } = messageInfo;
  const kirim = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  const teks = String(content || '').trim();
  const userId = senderLid || remoteJid;

  // .resetai  atau  .ai reset  -> hapus ingatan obrolan
  if (command === 'resetai' || teks.toLowerCase() === 'reset') {
    clearHistory(userId);
    return kirim('✅ _Riwayat obrolan AI kamu sudah dihapus._');
  }

  // .ai status -> cek provider yang aktif
  if (teks.toLowerCase() === 'status') {
    const s = statusProvider();
    const tanda = (ok) => (ok ? '✅' : '❌');
    return kirim(
      `*Status AI*\n\n` +
        `${tanda(s.groq)} Groq (${s.model.groq})\n` +
        `${tanda(s.gemini)} Gemini (${s.model.gemini})\n` +
        `${tanda(s.autoresbot)} Autoresbot\n\n` +
        `_Urutan dicoba: ${s.aktif.join(' → ') || 'belum ada provider aktif'}_`,
    );
  }

  if (!teks) {
    return kirim(
      `_⚠️ Format Penggunaan:_\n\n` +
        `_💬 Contoh:_ _*${prefix + command} siapa penemu lampu*_\n` +
        `_🔁 Lanjutkan obrolan: tanya lagi dengan .ai, bot ingat percakapan sebelumnya_\n` +
        `_🧹 Hapus ingatan: *${prefix}ai reset*_`,
    );
  }

  if (sedangProses.has(userId)) {
    return kirim('_⏳ Pertanyaan sebelumnya masih diproses, tunggu sebentar ya._');
  }
  sedangProses.add(userId);

  try {
    await sock.sendMessage(remoteJid, { react: { text: '⏰', key: message.key } });

    // Kalau user membalas pesan teks, pesan itu dijadikan konteks
    const dibalas = typeof isQuoted?.text === 'string' ? isQuoted.text.trim().slice(0, 1500) : '';

    const { text } = await askAI(userId, teks, dibalas);
    await kirim(text);
    await sock.sendMessage(remoteJid, { react: { text: '✅', key: message.key } });
  } catch (error) {
    logCustom('info', `${teks}\n${error.message}`, `ERROR-COMMAND-${command}.txt`);
    await kirim(
      error.message.includes('Belum ada API key')
        ? '_⚠️ Belum ada API key AI yang terisi. Cek API key kamu (.apikey)._'
        : '_⚠️ AI sedang error atau limit, coba lagi sebentar lagi. Kalau terus begini, cek API key (.apikey)._',
    );
  } finally {
    sedangProses.delete(userId);
  }
}

export default {
  handle,
  Commands: ['ai', 'resetai'],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
  OnlyAdmin: false,
  OnlyGroup: false,
  OnlyPrivate: false,
};
