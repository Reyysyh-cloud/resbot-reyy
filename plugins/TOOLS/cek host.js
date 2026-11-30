import { reply, isURL } from "../../lib/utils.js";

import axios from "axios";
import ApiAutoresbotModule from "api-autoresbot";
const ApiAutoresbot = ApiAutoresbotModule.default || ApiAutoresbotModule;

import config from "../../config.js";
import mess from "../../strings.js";

async function handle(sock, messageInfo) {
  const { m, remoteJid, message, prefix, command, content } = messageInfo;

  try {
    if (!content || !isURL(content)) {
      return await reply(
        m,
        `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _${
          prefix + command
        } https://autoresbot.com_`
      );
    }

    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const response = await axios.get("https://check-host.net/check-http", {
      params: {
        host: content,
        max_nodes: 20,
      },
      headers: {
        Accept: "application/json",
      },
    });

    const responseData = response.data;
    if (!responseData.ok) {
      return await reply(m, "Gagal memeriksa host.");
    }

    const permanentLink = responseData.permanent_link;

    const api = new ApiAutoresbot(config.APIKEY);
    const buffer = await api.getBuffer("/api/ssweb", {
      url: permanentLink,
      delay: 6000,
    });

    await sock.sendMessage(
      remoteJid,
      {
        image: buffer,
        caption: mess.general.success,
      },
      { quoted: message }
    );
  } catch (error) {
    console.error("Kesalahan dalam fungsi handle:", error);

    const errorMessage = error.message || "Terjadi kesalahan tak dikenal.";
    return await sock.sendMessage(
      remoteJid,
      { text: `_Error: ${errorMessage}_` },
      { quoted: message }
    );
  }
}
export default {
  handle,
  Commands: ["cekhost"],
  OnlyPremium: false,
  OnlyOwner: false,
  limitDeduction: 1,
};
