import { mulaiTebakVisual } from '../../lib/tebakVisual.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message } = messageInfo;
  return await mulaiTebakVisual({ sock, message, remoteJid, jenis: 'puzzle' });
}

export default {
  handle,
  Commands: ['tebakpuzzle'],
  OnlyPremium: false,
  OnlyOwner: false,
};
