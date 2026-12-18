import { askAI } from '../lib/aiChat.js';

const sedangProses = new Set();

function norm(jid) {
  return jid ? String(jid).replace(/:\d+(?=@)/, '') : '';
}

function cocok(a, b) {
  const x = norm(a);
  const y = norm(b);

  if (!x || !y) return false;
  if (x === y) return true;

  const nx = x.split('@')[0].replace(/\D/g, '');
  const ny = y.split('@')[0].replace(/\D/g, '');

  return nx.length >= 7 && nx === ny;
}

function botJids(sock) {
  return [
    sock?.user?.id,
    sock?.user?.lid,
    global.phone_number_bot
      ? `${String(global.phone_number_bot).replace(/\D/g, '')}@s.whatsapp.net`
      : null,
  ].filter(Boolean);
}

async function process(sock, info) {
  const {
    remoteJid,
    message,
    senderLid,
    sender,
    content,
    fullText,
    prefix,
    mentionedJid,
    quotedMessage,
    fromMe,
    isBot,
    isTagSw,
    isTagSwGc,
  } = info;

  try {
    if (
      !remoteJid ||
      !message?.key ||
      fromMe ||
      isBot ||
      isTagSw ||
      isTagSwGc
    ) return true;

    // Command ber-prefix ditangani plugin masing-masing.
    if (prefix) return true;

    const teks = String(content || fullText || '').trim();
    if (!teks) return true;

    const ids = botJids(sock);

    // Pemicu 1: bot ditag.
    const ditag =
      Array.isArray(mentionedJid) &&
      mentionedJid.some(jid =>
        ids.some(bot => cocok(jid, bot))
      );

    // Pemicu 2: pesan bot di-reply.
    const pengirimKutipan =
      quotedMessage?.sender ||
      quotedMessage?.participant ||
      quotedMessage?.key?.participant ||
      quotedMessage?.key?.remoteJid;

    const dibalas = ids.some(bot =>
      cocok(pengirimKutipan, bot)
    );

    if (!ditag && !dibalas) return true;

    const pertanyaan =
      teks.replace(/@\d{5,}/g, '').trim() ||
      'Halo, ada yang bisa kamu bantu?';

    const userId = senderLid || sender || remoteJid;
    const key = `${remoteJid}:${userId}`;

    if (sedangProses.has(key)) return true;
    sedangProses.add(key);

    try {
      await sock.sendMessage(remoteJid, {
        react: { text: '⏳', key: message.key },
      });

      const konteks =
        typeof quotedMessage?.text === 'string'
          ? quotedMessage.text.slice(0, 1500)
          : '';

      const { text } = await askAI(userId, pertanyaan, konteks);

      await sock.sendMessage(
        remoteJid,
        { text },
        { quoted: message }
      );

      await sock.sendMessage(remoteJid, {
        react: { text: '✅', key: message.key },
      });
    } catch (error) {
      console.error('[AI AUTO]', error?.message || error);

      await sock.sendMessage(
        remoteJid,
        {
          text: '⚠️ AI sedang mengalami gangguan. Coba lagi sebentar ya.',
        },
        { quoted: message }
      );
    } finally {
      sedangProses.delete(key);
    }
  } catch (error) {
    console.error('[AI AUTO HANDLER]', error?.message || error);
  }

  return true;
}

export default {
  name: 'AI Auto Reply',
  priority: 100,
  process,
};