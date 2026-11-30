import {
  sendMessageWithMention,
  getCurrentTime,
  getCurrentDate,
  reply,
  getSenderType,
} from '../../lib/utils.js';
import { getGroupMetadata, pesertaAdalahAdmin, jidPesertaGrup } from '../../lib/cache.js';
import { sendImageAsSticker } from '../../lib/exif.js';
import { checkMessage } from '../../lib/participants.js';
import mess from '../../strings.js';
import config from '../../config.js';
import fs from 'fs';

async function handle(sock, messageInfo) {
  const { m, remoteJid, sender, senderLid, message, isQuoted } = messageInfo;

  try {
    const groupMetadata = await getGroupMetadata(sock, remoteJid);
    const participants = groupMetadata.participants;
    const isAdmin = pesertaAdalahAdmin(participants, sender, senderLid);
    if (!isAdmin) {
      await sock.sendMessage(remoteJid, { text: mess.general.isAdmin }, { quoted: message });
      return;
    }

    if (!isQuoted) {
      return await reply(m, '⚠️ _Balas sebuah pesanan berupa teks._');
    }

    const first_checksetdone = await checkMessage(remoteJid, 'setdone');

    const date = getCurrentDate();
    const time = getCurrentTime();

    const groupName = groupMetadata.subject || 'Grup';

    const note = isQuoted.content?.caption ? isQuoted.content.caption : isQuoted.text;

    const quotedJid = jidPesertaGrup(participants, isQuoted.sender) || isQuoted.sender;
    const quotedSender = `@${quotedJid.split('@')[0]}`;
    const statusJid = getSenderType(quotedJid);

    if (first_checksetdone) {
      try {
        if (first_checksetdone.endsWith('.webp')) {
          const buffer = fs.readFileSync(first_checksetdone);

          const options = {
            packname: config.sticker_packname,
            author: config.sticker_author,
          };

          await sendImageAsSticker(sock, remoteJid, buffer, options, message);
          return;
        } else {
          const messageSetdone = first_checksetdone
            .replace(/@time/g, time)
            .replace(/@tanggal/g, date)
            .replace(/@date/g, date)
            .replace(/@grub/g, groupName)
            .replace(/@catatan/g, note)
            .replace(/@sender/g, quotedSender);

          await sendMessageWithMention(sock, remoteJid, messageSetdone, message, statusJid, [
            quotedJid,
          ]);
          return;
        }
      } catch (error) {
        console.error('Error processing setdone:', error);
      }
    }

    const templateMessage = `_*TRANSAKSI BERHASIL「 ✅ 」*_

⏰ Jam      : ${time} WIB
📅 Tanggal  : ${date}
📂 Grup     : ${groupName}
📝 Catatan  : ${note}

${quotedSender} _Terima kasih sudah order!_`;

    await sendMessageWithMention(sock, remoteJid, templateMessage, message, statusJid, [quotedJid]);
  } catch (error) {
    console.error('Terjadi kesalahan:', error);
  }
}

export default {
  handle,
  Commands: ['done', 'd', 'selesai'],
  OnlyPremium: false,
  OnlyOwner: false,
};
