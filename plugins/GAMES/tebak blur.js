import { mulaiTebakVisual } from '../../lib/tebakVisual.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message } = messageInfo;
  return await mulaiTebakVisual({ sock, message, remoteJid, jenis: 'blur' });
}

export default {
  handle,
  Commands: ['tebakblur'],
  OnlyPremium: false,
  OnlyOwner: false,
};
