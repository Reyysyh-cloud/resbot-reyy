import { getUser, removeUser, isUserPlaying, rapikanJawaban } from '../../lib/tebakVisual.js';
import { findUser, updateUser } from '../../lib/users.js';
import mess from '../../strings.js';

async function process(sock, messageInfo) {
  const { remoteJid, message, fullText, senderLid } = messageInfo;

  if (!isUserPlaying(remoteJid)) return true;
  const data = getUser(remoteJid);
  if (!data) return true;

  const jawabanPemain = rapikanJawaban(fullText);

  if (jawabanPemain.includes('nyerah')) {
    removeUser(remoteJid);
    if (mess.game_handler.menyerah) {
      await sock.sendMessage(
        remoteJid,
        {
          text: mess.game_handler.menyerah
            .replace('@answer', data.answer)
            .replace('@command', data.command),
        },
        { quoted: message },
      );
    }
    return false;
  }

  if (jawabanPemain === data.answer) {
    const user = await findUser(senderLid, 'tebak visual game');
    if (user) {
      const [, userData] = user;
      await updateUser(senderLid, { money: (userData.money || 0) + data.hadiah });
    }

    removeUser(remoteJid);
    await sock.sendMessage(
      remoteJid,
      { text: mess.game_handler.tebak_gambar.replace('@hadiah', data.hadiah) },
      { quoted: message },
    );
    return false;
  }

  return true;
}

export const name = 'Tebak Visual';
export const priority = 10;
export { process };
