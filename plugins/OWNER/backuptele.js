import {
  BOT_CEK_ID,
  createAndSendTelegramBackup,
  cariChatId,
  getTelegramConfig,
  isTelegramConfigured,
  isTokenValid,
  jelaskanErrorTelegram,
  panduanSetup,
} from '../../lib/telegramBackup.js';
import { STAGE, buildErrorMessage } from '../../lib/backupErrors.js';
import { logCustom } from '../../lib/logger.js';

const TUNGGU_DETIK = 45;

const LABEL_JENIS = {
  private: 'Chat pribadi',
  group: 'Grup',
  supergroup: 'Grup',
  channel: 'Channel',
};

async function kirimChatId(sock, messageInfo, tokenArg) {
  const { remoteJid, message, prefix, command } = messageInfo;
  const perintah = `${prefix}${command}`;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  const token = String(tokenArg || getTelegramConfig().token || '').trim();

  if (!token) {
    return await balas(
      `⚠️ Token bot Telegram belum ada.\n\nKetik: *${perintah} id TOKEN_KAMU*\n\n_Token didapat dari @BotFather di Telegram (ketik /newbot)._`,
    );
  }

  if (!isTokenValid(token)) {
    return await balas(
      `⚠️ Format token tidak valid.\n\nToken berbentuk \`angka:huruf-acak\`, contoh:\n\`123456789:AAE-xxxxxxxxxxxxxxxxxxxxxxxxxx\`\n\nSalin ulang dari @BotFather.`,
    );
  }

  try {
    await sock.sendMessage(remoteJid, { react: { text: '⏰', key: message.key } });

    let { bot, chats } = await cariChatId(token);
    const namaBot = bot?.username ? `@${bot.username}` : 'bot kamu';

    if (chats.length === 0) {
      const perintahGrup = bot?.username ? `/start@${bot.username}` : '/start';
      await balas(
        `⏳ *Menunggu pesan di Telegram (${TUNGGU_DETIK} detik)...*\n\nSekarang buka Telegram lalu:\n• *Untuk grup:* ketik di grupnya\n  \`${perintahGrup}\`\n  _(pesan biasa tidak terbaca oleh bot, harus perintah ini)_\n• *Untuk chat pribadi:* buka ${namaBot} lalu klik *Start*\n\nChat ID akan muncul di sini begitu pesannya masuk.`,
      );

      ({ chats } = await cariChatId(token, { tungguDetik: TUNGGU_DETIK }));

      if (chats.length === 0) {
        return await balas(
          `ℹ️ Belum ada pesan yang masuk ke ${namaBot}.\n\nKetik lagi *${perintah} id*${tokenArg ? ' TOKEN_KAMU' : ''}, lalu dalam ${TUNGGU_DETIK} detik kirim \`${perintahGrup}\` di grup Telegram (atau klik Start di chat pribadi bot).\n\n_Hanya butuh ID akunmu sendiri? Buka ${BOT_CEK_ID} di Telegram lalu klik Start._`,
        );
      }
    }

    const daftar = chats
      .map((c) => `• *${c.nama}* (${LABEL_JENIS[c.type] || c.type})\n  Chat ID: \`${c.id}\``)
      .join('\n\n');

    const lines = [`✅ *Chat ID Telegram* — ${namaBot}`, '', daftar, ''];
    if (chats.length > 1) lines.push('Pilih salah satu sebagai tujuan backup.');
    lines.push(
      'Isi di *config.js* lalu restart bot:',
      '```',
      ...(tokenArg ? [`const TELEGRAM_BOT_TOKEN = 'token_kamu';`] : []),
      `const TELEGRAM_CHAT_ID = '${chats[0].id}';`,
      '```',
    );
    if (tokenArg) {
      lines.push('', '_Token bersifat rahasia. Hapus pesan yang berisi token setelah selesai._');
    }

    return await balas(lines.join('\n'));
  } catch (err) {
    const info = jelaskanErrorTelegram(err, STAGE.CONFIG);
    console.error(`[BACKUPTELE] Gagal mencari chat id: ${info.sebab}`);
    return await balas(buildErrorMessage(info, '❌ *Gagal mengambil Chat ID Telegram*'));
  }
}

async function handle(sock, messageInfo) {
  const { remoteJid, message, prefix, command, content } = messageInfo;

  const [sub, tokenArg] = String(content || '').trim().split(/\s+/);
  if (['id', 'cekid', 'chatid'].includes((sub || '').toLowerCase())) {
    return await kirimChatId(sock, messageInfo, tokenArg);
  }

  if (!isTelegramConfigured()) {
    return await sock.sendMessage(
      remoteJid,
      { text: panduanSetup(`${prefix}${command}`) },
      { quoted: message },
    );
  }

  let stage = STAGE.CONFIG;

  try {
    await sock.sendMessage(remoteJid, {
      react: { text: '⏰', key: message.key },
    });

    stage = STAGE.UPLOAD;
    const { backup, chat } = await createAndSendTelegramBackup({ type: 'Manual' });

    const tujuan = chat?.title || chat?.username || chat?.first_name || 'chat Telegram';

    return await sock.sendMessage(
      remoteJid,
      {
        text: `✅ _Berhasil, data backup telah terkirim ke Telegram_

Tujuan : ${tujuan}
Size : ${backup.size}
Time : ${backup.time}
`,
      },
      { quoted: message },
    );
  } catch (err) {
    const info = jelaskanErrorTelegram(err, stage);

    console.error(`[BACKUPTELE] Gagal pada tahap "${info.stage}":`, err);
    logCustom(
      'error',
      `[${info.stage}] ${info.sebab} | ${info.teknis || '-'}\n${err?.stack || ''}`,
      'ERROR-COMMAND-backuptele.txt',
    );

    return await sock.sendMessage(
      remoteJid,
      { text: buildErrorMessage(info, '❌ *Backup ke Telegram GAGAL*') },
      { quoted: message },
    );
  }
}

export default {
  handle,
  Commands: ['backuptele'],
  OnlyPremium: false,
  OnlyOwner: true,
};
