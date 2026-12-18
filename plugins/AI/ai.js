import { askAI } from '../lib/aiChat.js';

const sedangProses = new Set();

function normalisasiJid(jid) {
  if (!jid) return '';
  return String(jid).replace(/:\d+(?=@)/, '');
}

function cocokJid(a, b) {
  const jidA = normalisasiJid(a);
  const jidB = normalisasiJid(b);

  if (!jidA || !jidB) return false;
  if (jidA === jidB) return true;

  const nomorA = jidA.split('@')[0].replace(/\D/g, '');
  const nomorB = jidB.split('@')[0].replace(/\D/g, '');

  return nomorA.length >= 7 && nomorA === nomorB;
}

function getBotJids(sock) {
  return [
    sock?.user?.id,
    sock?.user?.lid,
    global.phone_number_bot
      ? `${String(global.phone_number_bot).replace(/\D/g, '')}@s.whatsapp.net`
      : null,
  ].filter(Boolean);
}

async function process(sock, messageInfo) {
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
    isGroup,
    fromMe,
    isBot,
    isTagSw,
    isTagSwGc,
  } = messageInfo;

  try {
    // Abaikan pesan dari bot sendiri dan pesan teknis.
    if (fromMe || isBot || isTagSw || isTagSwGc) return true;

    // Perintah .ai tetap ditangani plugin ai.js.
    if (prefix) return true;

    const teks = String(content || fullText || '').trim();
    if (!teks) return true;

    const botJids = getBotJids(sock);

    // Cek apakah pengguna menyebut atau menandai bot.
    const ditag = Array.isArray(mentionedJid) &&
      mentionedJid.some((jid) =>
        botJids.some((botJid) => cocokJid(jid, botJid))
      );

    // Cek apakah pengguna membalas pesan milik bot.
    const dibalas = quotedMessage?.sender &&
      botJids.some((botJid) =>
        cocokJid(quotedMessage.sender, botJid)
      );

    // AI hanya aktif jika bot ditag atau pesan bot dibalas.
    if (!ditag && !dibalas) return true;

    // Hapus identitas tag dari pertanyaan.
    let pertanyaan = teks
      .replace(/@\d{5,}/g, '')
      .trim();

    if (!pertanyaan) {
      pertanyaan = 'Halo, ada yang bisa kamu bantu?';
    }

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

      const konteks =
        typeof quotedMessage?.text === 'string'
          ? quotedMessage.text.trim().slice(0, 1500)
          : '';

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
      sedangProses.delete(processId);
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