
import { askAI } from '../lib/aiChat.js';

const sedangProses = new Set();

function norm(jid) {
  return String(jid || '').split(':')[0].toLowerCase();
}

function samaJid(a, b) {
  if (!a || !b) return false;
  return norm(a) === norm(b);
}

function getContext(message) {
  const msg = message?.message || {};

  return (
    msg.extendedTextMessage?.contextInfo ||
    msg.imageMessage?.contextInfo ||
    msg.videoMessage?.contextInfo ||
    msg.documentMessage?.contextInfo ||
    msg.audioMessage?.contextInfo ||
    msg.stickerMessage?.contextInfo ||
    null
  );
}

async function process(sock, info) {
  const {
    remoteJid,
    message,
    sender,
    senderLid,
    content,
    fullText,
    prefix,
    fromMe,
    isBot,
  } = info;

  try {
    if (!remoteJid || !message?.key) return true;
    if (fromMe || message.key.fromMe || isBot) return true;

    // Command .ai ditangani plugin AI, bukan handler ini.
    if (prefix) return true;

    const teks = String(content || fullText || '').trim();
    if (!teks) return true;

    const context = getContext(message);

    const botIds = [
      sock?.user?.id,
      sock?.user?.lid,
    ].filter(Boolean);

    // Deteksi tag dari data WhatsApp asli.
    const mentions = context?.mentionedJid || [];

    const ditag = mentions.some(jid =>
      botIds.some(bot => samaJid(jid, bot))
    );

    // Deteksi reply dari participant pada contextInfo.
    const quotedParticipant = context?.participant;

    const replyBot = botIds.some(bot =>
      samaJid(quotedParticipant, bot)
    );

    if (!ditag && !replyBot) return true;

    const userId = senderLid || sender || remoteJid;
    const processId = `${remoteJid}:${userId}`;

    if (sedangProses.has(processId)) return true;
    sedangProses.add(processId);

    try {
      await sock.sendMessage(remoteJid, {
        react: {
          text: '⏳',
          key: message.key,
        },
      });

      const pertanyaan = teks.replace(/@\d{5,}/g, '').trim();

      const { text } = await askAI(userId, pertanyaan);

      await sock.sendMessage(
        remoteJid,
        { text },
        { quoted: message }
      );

      await sock.sendMessage(remoteJid, {
        react: {
          text: '✅',
          key: message.key,
        },
      });
    } finally {
      sedangProses.delete(processId);
    }
  } catch (error) {
    console.error('[AI AUTO REPLY]', error?.stack || error);
  }

  return true;
}

export default {
  name: 'AI Auto Reply',
  priority: 100,
  process,
};
