import { addSewa, findSewa } from "../../lib/sewa.js";
import config from "../../config.js";
import { selisihHari, hariini } from "../../lib/utils.js";
import { deleteCache } from "../../lib/globalCache.js";
import { pastikanAnggota } from "../../lib/gabungGrup.js";

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, sender, prefix, command } = messageInfo;

  if (!content || content.trim() === "") {
    return await sock.sendMessage(
      remoteJid,
      {
        text: `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${
          prefix + command
        } xxxx@g.us 30*_\n\n_*30* artinya 30 hari, bot otomatis akan keluar apabila waktu habis_\n\n_Jika Bot Sudah Bergabung ke Grup Sewa dan untuk perpanjang silakan ketik *.tambahsewa*_`,
      },
      { quoted: message }
    );
  }

  const args = content.trim().split(" ");
  if (args.length < 2) {
    return await sock.sendMessage(
      remoteJid,
      {
        text: `⚠️ Format tidak valid. Contoh penggunaan:\n\n_*${
          prefix + command
        } xxx@g.us 30*_`,
      },
      { quoted: message }
    );
  }

  const linkGrub = args[0];
  const totalHari = parseInt(args[1], 10);

  if (!linkGrub.includes("@g.us")) {
    return await sock.sendMessage(
      remoteJid,
      {
        text: `⚠️ ID grup harus mengandung '@g.us'. Contoh penggunaan:\n\n_*${
          prefix + command
        } xxx@g.us 30*_`,
      },
      { quoted: message }
    );
  }

  if (isNaN(totalHari) || totalHari <= 0) {
    return await sock.sendMessage(
      remoteJid,
      {
        text: `⚠️ Jumlah hari tidak valid. Contoh penggunaan:\n\n_*${
          prefix + command
        } xxx@g.us 30*_`,
      },
      { quoted: message }
    );
  }

  const currentDate = new Date();
  const expirationDate = new Date(
    currentDate.getTime() + totalHari * 24 * 60 * 60 * 1000 + 1 * 60 * 60 * 1000
  );
  const timestampExpiration = expirationDate.getTime();

  try {
    const cek = await pastikanAnggota(sock, linkGrub);
    if (!cek.ok) {
      return await sock.sendMessage(
        remoteJid,
        {
          text:
            `⚠️ _Gagal membuat sewa._\n\n${cek.alasan}\n\n` +
            `_Sewa TIDAK dicatat. Masukkan bot ke grup itu dulu, atau pakai *${prefix}sewabot <link grup> ${totalHari}*._`,
        },
        { quoted: message },
      );
    }

    await addSewa(linkGrub, {
      linkGrub: linkGrub,
      start: hariini,
      expired: timestampExpiration,
    });

    deleteCache(`sewa-${remoteJid}`);

    return await sock.sendMessage(
      remoteJid,
      {
        text:
          `_*Bot Sudah Bergabung*_` +
          `\nName Grub : *${cek.subject || "-"}*` +
          `\nNomor Bot : ${config.phone_number_bot}` +
          `\nExpired : *${selisihHari(timestampExpiration)}*` +
          `\n\n_Untuk Mengecek status sewa ketik *.ceksewa* pada grub tersebut_`,
      },
      { quoted: message }
    );
  } catch (error) {
    console.log(error);

    let info = "_Pastikan link grup valid._";

    if (error instanceof Error && error.message.includes("not-authorized")) {
      info = `_Kemungkinan Anda pernah dikeluarkan dari grup. Solusi: undang bot kembali atau masukkan secara manual._`;
    }

    return await sock.sendMessage(
      remoteJid,
      {
        text: `⚠️ _Gagal bergabung ke grup._\n\n${info}`,
      },
      { quoted: message }
    );
  }
}

export default {
  handle,
  Commands: ["sewabotid"],
  OnlyPremium: false,
  OnlyOwner: true,
};
