import { askAI, clearHistory } from '../../lib/aiChat.js';

const sedangProses = new Set();

async function handle(sock, messageInfo) {
  const {
    remoteJid,
    message,
    content,
    fullText,
    quotedMessage,
    senderLid,
    sender,
    prefix,
    command,
  } = messageInfo;

  const userId = senderLid || sender || remoteJid;
  const processId = `${remoteJid}:${userId}`;

  try {
    if (command === 'aireset') {
      clearHistory(userId);

      return await sock.sendMessage(remoteJid, {
        text: '✅ Riwayat percakapan AI berhasil direset.',
      }, { quoted: message });
    }

    const teks = String(content || fullText || '').trim();

    if (!teks) {
      return await sock.sendMessage(remoteJid, {
        text:
          `Gunakan: ${prefix || '.'}ai pertanyaan\n\n` +
          `Contoh:\n` +
          `• .ai siapa kamu?\n` +
          `• .ai command untuk mencari sound apa?\n` +
          `• .ai bagaimana cara bermain UNO di bot?\n\n` +
          `Kamu juga bisa tag bot atau balas pesan bot.\n` +
          `Gunakan .aireset untuk menghapus riwayat AI.`,
      }, { quoted: message });
    }

    if (sedangProses.has(processId)) {
      return await sock.sendMessage(remoteJid, {
        text: '⏳ Pertanyaan sebelumnya masih diproses.',
      }, { quoted: message });
    }

    sedangProses.add(processId);

    await sock.sendMessage(remoteJid, {
      react: { text: '⏳', key: message.key },
    });

    const konteks = String(
      quotedMessage?.text ||
      quotedMessage?.body ||
      ''
    ).slice(0, 2000);

    const { text, provider } = await askAI(userId, teks, konteks);

    await sock.sendMessage(remoteJid, {
      text: `${text}\n\n_${provider}_`,
    }, { quoted: message });

    await sock.sendMessage(remoteJid, {
      react: { text: '✅', key: message.key },
    });

  } catch (error) {
    console.error('[AI COMMAND]', error?.stack || error);

    await sock.sendMessage(remoteJid, {
      text: '⚠️ AI sedang mengalami gangguan. Coba lagi beberapa saat.',
    }, { quoted: message });

  } finally {
    sedangProses.delete(processId);
  }
}

export default {
  handle,
  Commands: ['ai', 'aireset'],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
