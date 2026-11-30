import { mulaiGameTeks } from '../../lib/gameTeks.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message } = messageInfo;
  return await mulaiGameTeks({ sock, message, remoteJid, jenis: 'susun' });
}

export default {
  handle,
  Commands: ['susunkata'],
  OnlyPremium: false,
  OnlyOwner: false,
};
