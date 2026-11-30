import { addSewa, findSewa } from "../../lib/sewa.js";
import config from "../../config.js";
import { selisihHari, hariini } from "../../lib/utils.js";
import { deleteCache } from "../../lib/globalCache.js";
import { gabungGrupViaLink, pastikanAnggota } from "../../lib/gabungGrup.js";

async function handle(sock, messageInfo) {
  let { remoteJid, message, content, sender, prefix, command } = messageInfo;

  if (!content || content.trim() === "") {
    return await sock.sendMessage(
      remoteJid,
      {
        text: `_⚠️ Format Penggunaan:_ \n\n_💬 Contoh:_ _*${
          prefix + command
        } https://chat.whatsapp.com/xxx 30*_\n\n_*30* artinya 30 hari, bot otomatis akan keluar apabila waktu habis_\n\n_Jika Bot Sudah Bergabung ke Grup Sewa dan untuk perpanjang silakan ketik *.tambahsewa*_`,
      },
      { quoted: message }
    );
  }

  content = content.replace(/\?mode=[^ ]+/gi, "");

  const args = content.trim().split(" ");
  if (args.length < 2) {
    return await sock.sendMessage(
      remoteJid,
      {
        text: `⚠️ Format tidak valid. Contoh penggunaan:\n\n_*${
          prefix + command
        } https://chat.whatsapp.com/xxx 30*_`,
      },
      { quoted: message }
    );
  }

  const groupIdRaw = args[0];
  const linkGrub = groupIdRaw ? groupIdRaw.split("?")[0] : null;

  const totalHari = parseInt(args[1], 10);

  if (!linkGrub.includes("chat.whatsapp.com")) {
    return await sock.sendMessage(
      remoteJid,
      {
        text: `⚠️ Link grup harus mengandung 'chat.whatsapp.com'. Contoh penggunaan:\n\n_*${
          prefix + command
        } https://chat.whatsapp.com/xxx 30*_`,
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
        } https://chat.whatsapp.com/xxx 30*_`,
      },
      { quoted: message }
    );
  }

  const result_sewa = linkGrub.split("https://chat.whatsapp.com/")[1];
  let res_linkgc = "";

  const currentDate = new Date();
  const expirationDate = new Date(
    currentDate.getTime() + totalHari * 24 * 60 * 60 * 1000 + 1 * 60 * 60 * 1000
  );
  const timestampExpiration = expirationDate.getTime();

  try {
    const infoGrub = await sock.groupGetInviteInfo(result_sewa);

    if (!infoGrub?.jid) {
      throw new Error("Link grup tidak valid atau info grup tidak terbaca");
    }

    res_linkgc = infoGrub.jid;
    let res_namegc = infoGrub.subject;

    let cek = await pastikanAnggota(sock, res_linkgc);

    if (!cek.ok) {
      const hasilGabung = await gabungGrupViaLink(sock, result_sewa);

      if (!hasilGabung.ok) {
        return await sock.sendMessage(
          remoteJid,
          {
            text: `⚠️ _Gagal bergabung ke grup._\n\n${hasilGabung.alasan}\n\n_Sewa TIDAK dicatat._`,
          },
          { quoted: message },
        );
      }

      cek = await pastikanAnggota(sock, res_linkgc);
    }
    if (!cek.ok) {
      return await sock.sendMessage(
        remoteJid,
        {
          text:
            `⚠️ _Gagal memastikan bot masuk grup._\n\n${cek.alasan}\n\n` +
            `_Sewa TIDAK dicatat. Masukkan bot ke grup itu secara manual, lalu ulangi *${prefix + command} ${linkGrub} ${totalHari}*._`,
        },
        { quoted: message },
      );
    }
    res_namegc = cek.subject || res_namegc;

    await addSewa(res_linkgc, {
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
          `\n\nName Grub : *${res_namegc}*` +
          `\nNomor Bot : ${config.phone_number_bot}` +
          `\nExpired : *${selisihHari(timestampExpiration)}*` +
          `\n\n_Untuk Mengecek status sewa ketik *.ceksewa* pada grub tersebut_`,
      },
      { quoted: message }
    );
  } catch (error) {
    console.error("Gagal bergabung ke grup:", error);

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
  Commands: ["sewabot"],
  OnlyPremium: false,
  OnlyOwner: true,
};
