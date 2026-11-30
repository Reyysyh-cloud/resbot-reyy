import { logCustom } from "../../lib/logger.js";
import { getJadwalSholatLengkap } from "../../lib/features.js";
import { isServerBusyError } from "../../lib/apiClient.js";

async function handle(sock, messageInfo) {
  const { remoteJid, message, prefix, command, content } = messageInfo;

  try {
    if (!content) {
      const usageMessage = `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${
        prefix + command
      } sambas*_`;
      await sock.sendMessage(
        remoteJid,
        { text: usageMessage },
        { quoted: message }
      );
      return;
    }

    await sock.sendMessage(remoteJid, {
      react: { text: "⏰", key: message.key },
    });

    const hasil = await getJadwalSholatLengkap(content);

    const prayerSchedule = hasil?.jadwal;
    if (prayerSchedule) {
      const catatanCache = hasil.kedaluwarsa
        ? `\n\n_⚠️ Server sedang sibuk, menampilkan jadwal tersimpan terakhir._`
        : "";
      const formattedSchedule =
        `_Jadwal Sholat Area *${content.toUpperCase()}*_\n\n` +
        `_${prayerSchedule.tanggal}_\n\n` +
        `◧ [ ${prayerSchedule.imsak} ] Imsak\n` +
        `◧ [ ${prayerSchedule.subuh} ] *Subuh*\n` +
        `◧ [ ${prayerSchedule.dhuha} ] Dhuha\n` +
        `◧ [ ${prayerSchedule.dzuhur} ] *Dzuhur*\n` +
        `◧ [ ${prayerSchedule.ashar} ] *Ashar*\n` +
        `◧ [ ${prayerSchedule.maghrib} ] *Maghrib*\n` +
        `◧ [ ${prayerSchedule.isya} ] *Isya*` +
        catatanCache;

      await sock.sendMessage(
        remoteJid,
        { text: formattedSchedule },
        { quoted: message }
      );
    } else {
      logCustom("info", content, `ERROR-COMMAND-${command}.txt`);
      const noDataMessage = `⚠️ _Tidak ada hasil untuk kota *${content}*._`;
      await sock.sendMessage(
        remoteJid,
        { text: noDataMessage },
        { quoted: message }
      );
    }
  } catch (error) {
    logCustom("info", content, `ERROR-COMMAND-${command}.txt`);
    const errorMessage = isServerBusyError(error)
      ? `⚠️ _Server sedang sibuk, coba lagi sebentar._`
      : `Maaf, terjadi kesalahan saat memproses permintaan Anda.\n\n` +
        `Detail Kesalahan: ${error.message}`;
    await sock.sendMessage(
      remoteJid,
      { text: errorMessage },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["jadwalsholat", "jadwalshalat"],
  OnlyPremium: false,
  OnlyOwner: false,
};
