import { checkStatus } from '../../lib/apiMonitor.js';

async function handle(sock, messageInfo) {
  const status = await checkStatus();
  let text = '📊 *Status API Eksternal*\n\n';
  for (const [name, data] of Object.entries(status)) {
    text += `${name} : ${data.status} (${data.latency})\n`;
  }
  await sock.sendMessage(messageInfo.remoteJid, { text }, { quoted: messageInfo.message });
}

export default { handle, Commands: ['statusapi'], OnlyOwner: true };
