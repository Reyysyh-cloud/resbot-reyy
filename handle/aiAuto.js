
import { askAI } from '../lib/aiChat.js';

const sedangProses = new Set();

function norm(jid) {
  return String(jid || '')
    .replace(/:\d+(?=@)/, '')
    .toLowerCase()
    .trim();
}

function sameJid(a, b) {
  return !!a && !!b && norm(a) === norm(b);
}

function unwrapMessage(message) {
  let result = message;

  for (let i = 0; i < 5 && result; i++) {
    const wrapper =
      result.ephemeralMessage ||
      result.viewOnceMessage ||
      result.viewOnceMessageV2 ||
      result.viewOnceMessageV2Extension ||
      result.documentWithCaptionMessage ||
      result.editedMessage;

    if (!wrapper?.message) break;
    result = wrapper.message;
  }

  return result;
}

function getContextInfo(message) {
  const content = unwrapMessage(message?.message || {});
  if (!content) return null;

  for (const value of Object.values(content)) {
    if (value?.contextInfo) return value.contextInfo;
  }

  return content.contextInfo || null;
}

async function getBotIds(sock) {
  const ids = new Set();

  const add = (jid) => {
    if (typeof jid === 'string' && jid.includes('@')) {
      ids.add(norm(jid));
    }
  };

  const botId = sock?.user?.id;
  add(botId);

  const nomor = String(global.phone_number_bot || '').replace(/\D/g, '');
  if (nomor) add(`${nomor}@s.whatsapp.net`);

  const mapping = sock?.signalRepository?.lidMapping;

  try {
    if (botId?.endsWith('@s.whatsapp.net')) {
      const lid = await mapping?.getLIDForPN?.(norm(botId));
      add(lid);
    }

    if (botId?.endsWith('@lid')) {
      const pn = await mapping?.getPNForLID?.(norm(botId));
      add(pn);
    }
  } catch (error) {
    console.log('[AI AUTO] Gagal membaca mapping LID:', error.message);
  }

  return ids;
}


function extractQuotedText(value) {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  const root = value.message || value;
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
  return [...new Set(parts)].join('\n').slice(0, 3000);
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
    quotedMessage,
    mentionedJid,
  } = info;

  try {
    if (!remoteJid || !message?.key) return true;
    if (fromMe || message.key.fromMe || isBot) return true;

    // Perintah ber-prefix tetap ditangani plugin masing-masing.
    if (prefix) return true;

    const teks = String(content || fullText || '').trim();
    if (!teks) return true;

    const botIds = await getBotIds(sock);
    const context = getContextInfo(message);

    // Deteksi tag nomor bot.
    const mentions = [
      ...(Array.isArray(mentionedJid) ? mentionedJid : []),
      ...(Array.isArray(context?.mentionedJid)
        ? context.mentionedJid
        : []),
    ];

    const ditag = mentions.some(jid =>
      [...botIds].some(bot => sameJid(jid, bot))
    );

    // Gunakan data quotedMessage dari serializer RESBOT.
    const quotedSender =
      quotedMessage?.sender ||
      context?.participant ||
      context?.remoteJid ||
      '';

    const dibalas = [...botIds].some(bot =>
      sameJid(quotedSender, bot)
    );

    if (!ditag && !dibalas) return true;

    const senderId = senderLid || sender || remoteJid;
    const userId = `${remoteJid}:${senderId}`;
    const processId = userId;

    if (sedangProses.has(processId)) return true;
    sedangProses.add(processId);

    try {
      await sock.sendMessage(remoteJid, {
        react: {
          text: '⏳',
          key: message.key,
        },
      });

      const pertanyaan = teks
        .replace(/@\d{5,}/g, '')
        .trim() || 'Halo, ada yang bisa kamu bantu?';

      const konteks = extractQuotedText(quotedMessage) || extractQuotedText(context?.quotedMessage);

      const { text } = await askAI(
        userId,
        pertanyaan,
        konteks
      );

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
    console.error(
      '[AI AUTO REPLY]',
      error?.stack || error
    );
  }

  return true;
}

export default {
  name: 'AI Auto Reply',
  priority: 100,
  process,
};
