import config from '../../config.js';
import { sendMessageWithMention, extractNumber, convertToJid } from '../../lib/utils.js';

async function handle(sock, messageInfo) {
  const {
    remoteJid,
    message,
    fullText,
    sender,
    content,
    mentionedJid,
    prefix,
    command,
    senderType,
  } = messageInfo;

  if (!mentionedJid?.length) {
    return sock.sendMessage(
      remoteJid,
      {
        text: `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${prefix + command} @TAG*_`,
      },
      { quoted: message },
    );
  }

  const mentionedNumber = extractNumber(mentionedJid[0]);

  const numberJid = await convertToJid(sock, mentionedNumber);

  const isOwner = numberJid && config.owner_number.includes(numberJid);

  const gan = isOwner
    ? ['83', '97', '100', '102', '120', '9999', '127', '86']
    : [
        '10',
        '30',
        '20',
        '40',
        '50',
        '60',
        '70',
        '62',
        '74',
        '83',
        '97',
        '100',
        '29',
        '94',
        '75',
        '82',
        '41',
        '39',
      ];

  const selectedAnswer = gan[Math.floor(Math.random() * gan.length)];

  const responseText = `*Pertanyaan:* ${command} @${numberJid.split('@')[0]}\n\n*Jawaban:* ${selectedAnswer}`;

  try {
    await sendMessageWithMention(sock, remoteJid, responseText, message, senderType);
  } catch (error) {
    console.error('Error sending message:', error);
  }
}

export default {
  handle,
  Commands: ['cekganteng'],
  OnlyPremium: false,
  OnlyOwner: false,
};
