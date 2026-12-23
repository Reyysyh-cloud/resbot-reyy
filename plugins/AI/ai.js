import { askAI, clearHistory } from '../../lib/aiChat.js';

const sedangProses = new Set();

function unwrapMessage(value) {
  let current = value;
  for (let i = 0; i < 6 && current; i++) {
    const wrapper = current.ephemeralMessage || current.viewOnceMessage ||
      current.viewOnceMessageV2 || current.viewOnceMessageV2Extension ||
      current.documentWithCaptionMessage || current.editedMessage;
    if (!wrapper?.message) break;
    current = wrapper.message;
  }
  return current;
}

function extractText(value) {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value !== 'object') return '';
  const root = unwrapMessage(value.message || value);
  const queue = [root];
  const seen = new Set();
  const parts = [];
  const keys = ['conversation', 'text', 'caption', 'body', 'displayText', 'selectedDisplayText', 'title'];
  while (queue.length) {
    const item = queue.shift();
    if (!item || typeof item !== 'object' || seen.has(item)) continue;
    seen.add(item);
    for (const key of keys) {
      if (typeof item[key] === 'string' && item[key].trim()) parts.push(item[key].trim());
    }
    for (const [key, child] of Object.entries(item)) {
      if (key === 'contextInfo' || key === 'messageContextInfo') continue;
      if (child && typeof child === 'object') queue.push(child);
    }
  }
  return [...new Set(parts)].join('\n').slice(0, 3500);
}

async function handle(sock, info) {
  const { remoteJid, message, content, fullText, quotedMessage, senderLid, sender, prefix, command } = info;
  const senderId = senderLid || sender || remoteJid;
  const memoryId = `${remoteJid}:${senderId}`;
  const processId = memoryId;

  try {
    if (command === 'aireset') {
      clearHistory(memoryId);
      return await sock.sendMessage(remoteJid, {
        text: '✅ Riwayat percakapan AI di chat ini berhasil direset.'
      }, { quoted: message });
    }

    const question = String(content || fullText || '').trim();
    if (!question) {
      return await sock.sendMessage(remoteJid, {
        text: `Gunakan: ${prefix || '.'}ai pertanyaan\nContoh: ${prefix || '.'}ai siapa kamu?\n\nKamu juga bisa tag bot atau balas pesan bot.\nGunakan ${prefix || '.'}aireset untuk menghapus riwayat AI di chat ini.`,
      }, { quoted: message });
    }

    if (sedangProses.has(processId)) {
      return await sock.sendMessage(remoteJid, { text: '⏳ Pertanyaan sebelumnya masih diproses.' }, { quoted: message });
    }
    sedangProses.add(processId);

    await sock.sendMessage(remoteJid, { react: { text: '⏳', key: message.key } });

    const quotedText = extractText(quotedMessage) || extractText(message);
    const konteks = quotedText && quotedText !== question
      ? `Pesan yang sedang dibalas:\n${quotedText}`
      : '';

    const { text, provider } = await askAI(memoryId, question, konteks);
    await sock.sendMessage(remoteJid, { text: `${text}\n\n_${provider}_` }, { quoted: message });
    await sock.sendMessage(remoteJid, { react: { text: '✅', key: message.key } });
  } catch (error) {
    console.error('[AI COMMAND]', error?.stack || error);
    await sock.sendMessage(remoteJid, {
      text: '⚠️ AI sedang mengalami gangguan. Periksa API key dan koneksi provider, lalu coba lagi.',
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
