import { mulaiGameTeks } from '../../lib/gameTeks.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message } = messageInfo;
  return await mulaiGameTeks({ sock, message, remoteJid, jenis: 'emoji' });
}

export default {
  handle,
  Commands: ['tebakemoji'],
  OnlyPremium: false,
  OnlyOwner: false,
};
