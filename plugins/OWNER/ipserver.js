import axios from "axios";

const checkIPs = async () => {
  try {
    const timeout = 15000;

    const ipv4Response = await axios.get("https://api.ipify.org", { timeout });
    const ipv4 = ipv4Response.data.trim();

    let ipv6 = "Not Supported";
    try {
      const ipv6Response = await axios.get("https://api6.ipify.org", {
        timeout,
      });
      ipv6 = ipv6Response.data.trim();
    } catch (error) {
      console.warn(`Failed to fetch IPv6: ${error.message}`);
    }

    return `_IP SERVER_
IPv4: ${ipv4}
IPv6: ${ipv6}`;
  } catch (error) {
    return `Gagal Saat Mengecek IP: ${error.message}`;
  }
};

async function handle(sock, messageInfo) {
  const { m, remoteJid, message } = messageInfo;

  try {
    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const response = await checkIPs();

    await sock.sendMessage(remoteJid, { text: response }, { quoted: message });
  } catch (error) {
    console.error("Error in handle function:", error);
    const errorMessage = `Maaf, terjadi kesalahan saat memproses permintaan Anda. Coba lagi nanti.

Detail Kesalahan: ${error.message}`;
    await sock.sendMessage(
      remoteJid,
      { text: errorMessage },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["ipserver"],
  OnlyPremium: false,
  OnlyOwner: true,
};
