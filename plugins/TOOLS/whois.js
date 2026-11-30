import whois from "whois";
import { promisify } from "util";

import { reply } from "../../lib/utils.js";
import { logCustom } from "../../lib/logger.js";

const whoisLookup = promisify(whois.lookup);

function extractDomain(url) {
  try {
    const formattedUrl = url.startsWith("http") ? new URL(url).hostname : url;
    return formattedUrl.replace(/^www\./, "");
  } catch {
    return null;
  }
}

async function handle(sock, messageInfo) {
  const { m, remoteJid, message, prefix, command, content } = messageInfo;

  try {
    if (!content) {
      return await reply(
        m,
        `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${
          prefix + command
        } autoresbot.com*_`
      );
    }

    const domain = extractDomain(content);
    if (!domain) {
      return await reply(
        m,
        `_Input tidak valid. Contoh: ${prefix}${command} autoresbot.com_`
      );
    }

    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const data = await whoisLookup(domain);

    await reply(m, data || "_Data WHOIS tidak ditemukan._");
  } catch (error) {
    console.error("Error in handle function:", error);
    logCustom("info", content, `ERROR-COMMAND-${command}.txt`);
    await sock.sendMessage(
      remoteJid,
      { text: `_Error: ${error.message}_` },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["whois"],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
