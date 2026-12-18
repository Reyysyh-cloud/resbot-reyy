import { transferBalance } from '../../lib/users.js';
import { convertToJid } from '../../lib/utils.js';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, sender, senderLid, mentionedJid, command, prefix } =
    messageInfo;

  if (!content || content.trim() === '') {
    return await sock.sendMessage(
      remoteJid,
      {
        text: `⚠️ _Masukkan format yang valid_\n\n_Contoh: *${prefix + command} @tag 50*_`,
      },
      { quoted: message },
    );
  }

  try {
    const args = content.trim().split(/\s+/);
    if (args.length < 2) {
      return await sock.sendMessage(
        remoteJid,
        {
          text: `⚠️ _Format tidak valid. Contoh:_ *${prefix + command} @tag 50*`,
        },
        { quoted: message },
      );
    }

    const target = args[0];
    const receiverJid = await convertToJid(sock, target);

    const receiverCandidates = [mentionedJid?.[0], target, receiverJid];
    const receiverLabel = String(receiverJid || target).replace(/\D/g, '') || target;

    const diamondToSend = parseInt(args[1], 10);

    const result = transferBalance([senderLid, sender], receiverCandidates, diamondToSend, 'diamond');

    if (!result.ok) {
      const messages = {
        amount: `⚠️ _Jumlah diamond harus berupa angka positif_\n\n_Contoh: *${
          prefix + command
        } @tag 50*_`,
        self: `⚠️ _Anda tidak bisa mengirim diamond ke diri sendiri._`,
        sender_not_found: `⚠️ _Anda belum terdaftar, silakan chat di grup terlebih dahulu._`,
        recipient_not_found: `⚠️ _Penerima tidak ditemukan, pastikan target sudah chat di grub ini._`,
        insufficient: `⚠️ _Diamond Anda tidak cukup untuk mengirim ${diamondToSend} diamond._`,
        verification_failed: `⚠️ _Verifikasi transaksi gagal, transaksi dibatalkan. Diamond Anda tidak berkurang._`,
        error: `⚠️ _Terjadi kesalahan saat memproses transaksi. Diamond Anda tidak berkurang._`,
      };

      console.error(
        `[SENDDIAMOND] Failed: ${result.reason}${
          result.detail ? ` (${result.detail})` : ''
        } | from=${senderLid} to=${receiverCandidates.filter(Boolean).join('|')} amount=${diamondToSend}`,
      );

      return await sock.sendMessage(
        remoteJid,
        { text: messages[result.reason] || messages.error },
        { quoted: message },
      );
    }

    console.log(
      `[SENDDIAMOND] Success | from=${result.fromDocId} to=${result.toDocId} amount=${diamondToSend} | ` +
        `sender ${result.fromBefore}->${result.fromAfter} recipient ${result.toBefore}->${result.toAfter}`,
    );

    return await sock.sendMessage(
      remoteJid,
      {
        text: `✅ _Berhasil mengirim ${diamondToSend} diamond ke ${receiverLabel}._\n\nKetik *.me* untuk melihat detail akun Anda.`,
      },
      { quoted: message },
    );
  } catch (error) {
    console.error(`[SENDDIAMOND] Failed: unexpected error (${error.message})`);

    return await sock.sendMessage(
      remoteJid,
      {
        text: `⚠️ Terjadi kesalahan saat memproses permintaan Anda. Silakan coba lagi nanti.`,
      },
      { quoted: message },
    );
  }
}

export default {
  handle,
  Commands: ['senddiamond', 'senddm'],
  OnlyPremium: false,
  OnlyOwner: false,
};
