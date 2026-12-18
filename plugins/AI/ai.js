import { askAI, clearHistory } from '../../lib/aiChat.js';

const sedangProses = new Set();

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, senderLid, sender, prefix, command } = messageInfo;
  const userId = senderLid || sender || remoteJid;

  try {
    const teks = String(content || '').trim();

    if (!teks) {
      return await sock.sendMessage(remoteJid, {
        text: `Gunakan: ${prefix || '.'}${command || 'ai'} pertanyaan\nContoh: ${prefix || '.'}ai siapa kamu?\n\nKetik .aireset untuk menghapus riwayat percakapan AI.`,
      }, { quoted: message });
    }

    const processId = `${remoteJid}:${userId}`;
    if (sedangProses.has(processId)) {
      return await sock.sendMessage(remoteJid, { text: '⏳ Pertanyaan sebelumnya masih diproses.' }, { quoted: message });
    }

    sedangProses.add(processId);
    await sock.sendMessage(remoteJid, { react: { text: '⏳', key: message.key } });

    const { text, provider } = await askAI(userId, teks);
    await sock.sendMessage(remoteJid, { text: `${text}\n\n_${provider}_` }, { quoted: message });
    await sock.sendMessage(remoteJid, { react: { text: '✅', key: message.key } });
  } catch (error) {
    console.error('[AI COMMAND]', error?.message || error);
    await sock.sendMessage(remoteJid, {
      text: '⚠️ AI sedang mengalami gangguan. Periksa API key Groq, Gemini, atau Autoresbot, lalu coba lagi.',
    }, { quoted: message });
  } finally {
    sedangProses.delete(`${remoteJid}:${userId}`);
  }
}

async function resetHandle(sock, messageInfo) {
  const { remoteJid, message, senderLid, sender } = messageInfo;
  clearHistory(senderLid || sender || remoteJid);
  return await sock.sendMessage(remoteJid, { text: '✅ Riwayat percakapan AI berhasil direset.' }, { quoted: message });
}

export default {
  handle,
  Commands: ['ai'],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
