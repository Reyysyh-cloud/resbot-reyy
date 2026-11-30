import { findSewa } from "../../lib/sewa.js";
import { selisihHari } from "../../lib/utils.js";
import { getGroupMetadata } from "../../lib/cache.js";

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, message } = messageInfo;
  if (!isGroup) return;

  const { subject } = await getGroupMetadata(sock, remoteJid);

  const dataSewa = await findSewa(remoteJid);

  if (!dataSewa) {
    await sock.sendMessage(
      remoteJid,
      { text: "_Grup Tidak Termasuk Sewa Bot_" },
      { quoted: message }
    );
    return;
  }

  const selisihHariSewa = selisihHari(dataSewa.expired);

  await sock.sendMessage(
    remoteJid,
    {
      text: `_*Name Group:*_ ${subject}

_*Masa Sewabot:*_ _*${selisihHariSewa}*_`,
    },
    { quoted: message }
  );
}

export default {
  handle,
  Commands: ["ceksewa"],
  OnlyPremium: false,
  OnlyOwner: false,
};
