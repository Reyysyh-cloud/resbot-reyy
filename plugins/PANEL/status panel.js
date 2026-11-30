import config from "../../config.js";

import {
  createUser,
  createServer,
  deleteServer,
  panelReady,
  deleteUser,
} from "../../lib/panel.js";
import { reply, random, logWithTime } from "../../lib/utils.js";
import axios from "axios";

async function checkDomainAccessibility(url) {
  try {
    const response = await axios.get(url, { timeout: 5000 });
    return response.status >= 200 && response.status < 300;
  } catch (error) {
    return false;
  }
}

async function handle(sock, messageInfo) {
  const { m, remoteJid, message, prefix, command } = messageInfo;

  try {
    if (!panelReady()) {
      const warningMessage = `
⚠️ _Konfigurasi panel belum selesai._

_Silakan lengkapi bagian:_ *PANEL_URL*, *PANEL_PLTA*, dan *PANEL_ID_EGG* _di file *config.js*._

_Pastikan Anda adalah pemilik *server panel* atau *admin panel* untuk mendapatkan informasi tersebut._`;
      return await reply(m, warningMessage.trim());
    }

    const panelURL = config.PANEL.URL;
    const isDomainAccessible = await checkDomainAccessibility(panelURL);
    if (!isDomainAccessible) {
      const inaccessibleMessage = `❌ _Panel tidak dapat diakses._ \n\n_Pastikan domain ${panelURL} aktif dan dapat dijangkau._`;
      return await reply(m, inaccessibleMessage);
    }

    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const email = `testingpanel${random(4)}@gmail.com`;
    const username = `testingpanel${random(4)}`;
    const password = random();

    const userResult = await createUser(email, username, password);
    if (!userResult) throw new Error("Gagal membuat user testing.");
    const userId = userResult.attributes.id;

    const resources = {
      memory: 1024,
      swap: 0,
      disk: config.PANEL.default_disk || 10240,
      io: 500,
      cpu: config.PANEL.cpu_default || 200,
    };

    const serverName = username;
    const serverResult = await createServer(serverName, userId, resources);
    if (!serverResult) {
      await deleteUser(userId);
      throw new Error("Gagal membuat server untuk user testing.");
    }

    logWithTime("PANEL", `Berhasil membuat server`);
    const serverId = serverResult.attributes.id;

    await deleteServer(serverId);
    logWithTime("PANEL", `Berhasil delete server - ${serverId}`);

    await deleteUser(userId);
    logWithTime("PANEL", `Berhasil delete users - ${userId}`);

    const successMessage = `✅ _Status Panel : Terhubung_`;
    return await reply(m, successMessage);
  } catch (error) {
    const errorHeader = "❌ Terjadi kesalahan:\n";

    let errorDetails = "Tidak ada detail error.";
    if (error.errors && Array.isArray(error.errors)) {
      errorDetails = error.errors
        .map(
          (err) =>
            `- ${err.detail || "Detail tidak tersedia."} (${
              err.code || "Kode tidak tersedia."
            })`
        )
        .join("\n");
    } else if (error.message) {
      errorDetails = error.message;
    }

    const errorMessage = `${errorHeader}\n${errorDetails}`;

    await sock.sendMessage(
      remoteJid,
      { text: errorMessage },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["statuspanel"],
  OnlyPremium: false,
  OnlyOwner: true,
};
