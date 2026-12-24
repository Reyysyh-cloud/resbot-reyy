import chokidar from 'chokidar';
import config from './config.js';
const mode = config.mode;

import { findGroup } from './lib/group.js';
import chalk from 'chalk';
import handler from './lib/handler.js';
import mess from './strings.js';
import { updateParticipant, getGroupMetadata } from './lib/cache.js';
import { ambilFoto, jagaKudeta } from './lib/antiKudeta.js';

import path from 'path';
import { handleActiveFeatures } from './lib/participant_update.js';
import { tanganiErrorDisk } from './lib/diskGuard.js';

import {
  logWithTime,
  log,
  danger,
  success,
  findClosestCommand,
  logTracking,
} from './lib/utils.js';

import { isOwner, hasOwner, isPremiumUser, updateUser, findUser } from './lib/users.js';

import { reloadPlugins } from './lib/plugins.js';
import { logCustom } from './lib/logger.js';
import { createBoundedMap } from './lib/boundedStore.js';
import { isDestinationAllowed } from './lib/destination.js';
import { jagaChatPribadi } from './lib/chatPribadi.js';
import { modePercobaan, PERINTAH_TERKUNCI } from './lib/modeBot.js';
import { pakaiPercobaan } from './lib/percobaan.js';
import { isAccGroup } from './lib/accGroups.js';
import { devDetect } from './lib/devlog.js';
import { chatBerhenti, chatSelesai, chatTahap, chatError, jejakAktif } from './lib/trace.js';
import { pecahRantai, jalankanRantai } from './lib/rantaiCommand.js';

const lastMessageTime = createBoundedMap({ max: 5000, ttl: 60 * 60 * 1000 });
const lastSent_participantUpdate = createBoundedMap({ max: 5000, ttl: 60 * 60 * 1000 });
const destinationNoticeAt = createBoundedMap({ max: 5000, ttl: 60 * 60 * 1000 });

const sessionNoticeAt = createBoundedMap({ max: 5000, ttl: 60 * 60 * 1000 });
const pluginsPath = path.join(process.cwd(), 'plugins');
let plugins = [];

let readyPromise = null;
let pluginsLoaded = false;

function ensureReady() {
  if (!readyPromise) {
    const handlersReady = handler
      .initHandlers()
      .catch((error) => console.error('❌ ERROR: Gagal memuat handler:', error));

    const pluginsReady = reloadPlugins()
      .then((loadedPlugins) => {
        plugins = loadedPlugins;
        pluginsLoaded = true;
        logWithTime('System', `Load All Plugins done... (${plugins.length} plugin)`);
      })
      .catch((error) => {
        console.error('❌ ERROR: Gagal memuat plugins:', error);
      });

    readyPromise = Promise.all([handlersReady, pluginsReady]).then(() => {
      success('System', `Handler & plugin dimuat (${plugins.length} plugin)`);
    });
  }
  return readyPromise;
}

if (mode === 'development') {
  const watcher = chokidar.watch(pluginsPath, {
    persistent: true,
    ignoreInitial: true,
    ignored: /(^|[\/\\])\../,
  });

  watcher.on('change', (filePath) => {
    if (filePath.endsWith('.js') && pluginsLoaded) {
      logWithTime('System', `File changed: ${filePath}`);

      reloadPlugins()
        .then((loadedPlugins) => {
          plugins = loadedPlugins;
        })
        .catch((error) => {
          console.error('❌ ERROR: Gagal memuat plugins:', error);
        });
    }
  });

  logWithTime('System', 'Hot reload active in development mode.');
} else {
  logWithTime('System', 'Hot reload disabled in production mode.');
}



async function processMessage(sock, messageInfo) {
  const { remoteJid, isGroup, message, sender, senderLid, pushName, fullText, prefix, command } =
    messageInfo;

  const isPremiumUsers = isPremiumUser(senderLid);
  // Baileys dapat memberikan identitas pengirim dalam beberapa bentuk.
  // Periksa semua identitas pengirim yang tersedia, termasuk participant.
  const ownerCandidates = [
    senderLid,
    sender,
    messageInfo.participant,
    messageInfo.key?.participant,
  ].filter(Boolean);
  const isOwnerUsers = ownerCandidates.some((jid) => {
    if (isOwner(jid)) return true;
    const value = String(jid);
    if (!value.includes('@')) {
      const digits = value.replace(/\\D/g, '');
      return digits ? isOwner(`${digits}@s.whatsapp.net`) : false;
    }
    return false;
  });
  const isGroupMessage = Boolean(isGroup || String(remoteJid || '').endsWith('@g.us'));

  if (String(config.mode).toLowerCase() === 'development' && !isAccGroup(remoteJid)) {
    const { isForwarded, isTagSw, isTagSwGc, type } = messageInfo;
    if (isForwarded && isGroup) devDetect('antiforward', { remoteJid, sender, isGroup });
    if (isTagSw || isTagSwGc) {
      devDetect('antitagsw', { remoteJid, sender, isGroup, isTagSwGc: Boolean(isTagSwGc) });
    }
    if (type === 'poll' && isGroup) devDetect('antipolling', { remoteJid, sender, isGroup });
  }

  try {
    const modeSetup = command === 'id' && !hasOwner();

    if (!isDestinationAllowed(isGroup) && !isOwnerUsers && !modeSetup) {
      const lastNotice = destinationNoticeAt.get(remoteJid);
      if (!lastNotice || Date.now() - lastNotice > 60_000) {
        destinationNoticeAt.set(remoteJid, Date.now());
        logWithTime('SYSTEM', `Destination handle only - ${config.bot_destination} chat`);
      }
      chatBerhenti(
        'Setelan DESTINATION',
        `bot hanya melayani chat '${config.bot_destination}' (config.js)`,
        messageInfo,
      );
      return;
    }

    // Chat pribadi hanya untuk owner & premium (.addprem); user lain diperingatkan lalu diblokir.
    if (!isGroup && !isOwnerUsers && !isPremiumUsers && !modeSetup) {
      const lanjut = await jagaChatPribadi(sock, messageInfo);
      if (!lanjut) {
        chatBerhenti(
          'Chat pribadi VIP',
          'chat pribadi hanya untuk owner & premium (lib/chatPribadi.js)',
          messageInfo,
        );
        return;
      }
    }

    if (isGroup && !isOwnerUsers && !isAccGroup(remoteJid) && !modeSetup) {
      chatBerhenti('Sistem .acc', 'grup ini belum diaktifkan owner (ketik .acc di grup)', messageInfo);
      return;
    }

    if (typeof sock.sessionReady === 'function' && !sock.sessionReady()) {
      const lastNotice = sessionNoticeAt.get(remoteJid);
      if (!lastNotice || Date.now() - lastNotice > 60_000) {
        sessionNoticeAt.set(remoteJid, Date.now());
        logWithTime('SYSTEM', 'Sesi belum siap kirim pesan - pesan masuk dilewati');
      }
      chatBerhenti('Sesi WhatsApp', 'sesi sedang putus/reconnect, bot belum bisa mengirim', messageInfo);
      return;
    }

    await ensureReady();

    // Owner Chat: OFF berarti bot ini mengabaikan SEMUA pesan owner di grup,
    // termasuk command ber-prefix. Pengaturan ON/OFF dilakukan lewat chat pribadi.
    // Dengan begitu bot cadangan tidak ikut menjawab command owner di grup.
    if (isGroupMessage && isOwnerUsers) {
      const pengaturanOwnerChat = await findGroup('ownerchat_global');
      if (pengaturanOwnerChat?.fitur?.ownerchat === false) {
        logTracking(`Owner Chat OFF - seluruh pesan owner di grup diabaikan: ${remoteJid}`);
        chatBerhenti('Owner Chat', 'mode OFF, semua pesan owner di grup diabaikan', messageInfo);
        return;
      }
    }

    const shouldContinue = await handler.preProcess(sock, messageInfo);
    if (!shouldContinue) {
      chatBerhenti(
        `Handler: ${messageInfo.dihentikanOleh || 'tidak diketahui'}`,
        'fitur ini sengaja menghentikan pemrosesan pesan',
        messageInfo,
      );
      return;
    }

    let truncatedContent = fullText.length > 10 ? fullText.slice(0, 10) + '...' : fullText;

    const currentTime = Date.now();
    const lastTime = lastMessageTime.get(remoteJid);
    if (lastTime && currentTime - lastTime < config.rate_limit && prefix && !isOwnerUsers) {
      danger(
        pushName,
        jejakAktif()
          ? `Rate limit : ${truncatedContent} - chat ${remoteJid} baru dipakai ${currentTime - lastTime}ms lalu (batas ${config.rate_limit}ms)`
          : `Rate limit : ${truncatedContent}`,
      );
      chatBerhenti(
        'Rate limit',
        `chat ini baru dipakai ${currentTime - lastTime}ms lalu, batas ${config.rate_limit}ms (jendela dipakai BERSAMA satu grup)`,
        messageInfo,
      );
      return;
    }
    if (prefix) {
      lastMessageTime.set(remoteJid, currentTime);
    }

    if (truncatedContent.trim() && prefix) {
      const logMessage =
        config.mode === 'production'
          ? () => log(pushName, truncatedContent)
          : () => logWithTime('CHAT', `${pushName}(${sender.split('@')[0]}) - ${truncatedContent}`);

      logMessage();
    }

    if (!pushName || pushName.trim() === '') {
      logWithTime('DOUBLE CHAT', `${sender.split('@')[0]} - (No Name) - ${truncatedContent}`);
    }

    async function cekIzin(plugin, infoPlugin) {
      const cmd = infoPlugin.command;

      if (plugin.OnlyPremium && !isPremiumUsers && !isOwnerUsers) {
        logTracking(`Handler - Bukan premium (${cmd})`);
        chatBerhenti(`Plugin ${cmd}`, 'khusus user premium', infoPlugin);
        await sock.sendMessage(remoteJid, { text: mess.general.isPremium }, { quoted: message });
        return false;
      }

      if (plugin.OnlyGroup && !isGroup) {
        chatBerhenti(`Plugin ${cmd}`, 'khusus grup', infoPlugin);
        await sock.sendMessage(remoteJid, { text: mess.game.isGroup }, { quoted: message });
        return false;
      }

      if (plugin.OnlyOwner && !isOwnerUsers) {
        logTracking(`Handler - Bukan Owner (${cmd})`);
        chatBerhenti(`Plugin ${cmd}`, 'khusus owner', infoPlugin);
        await sock.sendMessage(remoteJid, { text: mess.general.isOwner }, { quoted: message });
        return false;
      }

      let isGrubPremium = false;
      const settingGroups = await findGroup(remoteJid);
      if (settingGroups?.fitur?.premium && new Date(settingGroups.fitur.premium) > new Date()) {
        isGrubPremium = true;
      }

      // ─── Mode percobaan: tiap user maksimal MAKS_PERCOBAAN perintah (lib/modeBot.js) ───
      if (modePercobaan()) {
        if (!isPremiumUsers && !isOwnerUsers) {
          if (PERINTAH_TERKUNCI.includes(cmd)) {
            chatBerhenti(`Plugin ${cmd}`, 'fitur dikunci di bot percobaan', infoPlugin);
            await sock.sendMessage(
              remoteJid,
              { text: mess.general.fiturTerkunci },
              { quoted: message },
            );
            return false;
          }

          if (!isGrubPremium) {
            const jatah = pakaiPercobaan(senderLid);
            if (!jatah.ok) {
              logTracking('Handler - Percobaan habis ');
              chatBerhenti(`Plugin ${cmd}`, 'jatah percobaan user habis', infoPlugin);
              await sock.sendMessage(remoteJid, { text: mess.general.limit }, { quoted: message });
              return false;
            }
          }
        }
        return true;
      }

      // ─── Mode bebas: limit seperti rilis resmi 2.0 (habis -> user bebas .claim) ───
      if (!isPremiumUsers && !isOwnerUsers && plugin.limitDeduction && !isGrubPremium) {
        try {
          const dataUsers = await findUser(senderLid, 'Debug 1');
          if (!dataUsers) {
            chatBerhenti(`Plugin ${cmd}`, `data user ${senderLid} tidak ditemukan`, infoPlugin);
            return false;
          }

          const [docId, userData] = dataUsers;

          const isLimitExceeded = userData.limit < plugin.limitDeduction || userData.limit < 1;
          if (isLimitExceeded) {
            logTracking('Handler - Limit habis ');
            chatBerhenti(`Plugin ${cmd}`, 'limit user habis', infoPlugin);
            await sock.sendMessage(remoteJid, { text: mess.general.limit }, { quoted: message });
            return false;
          }

          await updateUser(senderLid, {
            limit: userData.limit - plugin.limitDeduction,
          });
        } catch (error) {
          console.error(`Terjadi kesalahan saat mengurangi limit pengguna: ${error.message}`);
        }
      }

      return true;
    }

    const rantai = pecahRantai(messageInfo, plugins);

    if (rantai?.galat) {
      chatBerhenti('Rantai command', 'susunan rantai tidak valid', messageInfo);
      return await sock.sendMessage(remoteJid, { text: rantai.galat }, { quoted: message });
    }

    if (rantai?.langkah) {
      const urutan = rantai.langkah.map((l) => l.command).join(' -> ');
      chatTahap(`Rantai command dijalankan (${urutan})`, messageInfo);
      await jalankanRantai(sock, messageInfo, rantai.langkah, { plugins, cekIzin });
      chatSelesai(`Rantai command selesai (${urutan})`, messageInfo);
      return;
    }

    let commandFound = false;

    for (const plugin of plugins) {
      if (!Array.isArray(plugin?.Commands) || !plugin.Commands.includes(command)) continue;

      if (typeof plugin.handle !== 'function') {
        danger('Plugin', `Plugin untuk command "${command}" tidak punya fungsi handle`);
        continue;
      }

      commandFound = true;

      if (!(await cekIzin(plugin, messageInfo))) return;

      chatTahap(`Plugin ${command} dijalankan`, messageInfo);
      const pluginResult = await plugin.handle(sock, messageInfo);
      chatSelesai(`Plugin ${command} selesai`, messageInfo);

      logTracking(`Plugins - ${command} dijalankan oleh ${senderLid}`);

      if (pluginResult === false) {
        return;
      }
    }

    if (!commandFound && prefix && command) {
      chatBerhenti('Pencarian command', `command '${prefix}${command}' tidak ada di folder plugins`, messageInfo);
    } else if (!commandFound) {
      chatSelesai('Pesan biasa - tidak ada command untuk dijalankan', messageInfo);
    }

    if (config.commandSimilarity && !commandFound) {
      const closestCommand = findClosestCommand(command, plugins);
      if (closestCommand && command != '' && fullText.length < 20 && prefix) {
        logTracking(`Handler - Command tidak ditemukan (${command})`);
        logCustom(
          'info',
          `_Command *${command}* tidak ditemukan_ \n\n_Apakah maksud Anda *.${closestCommand}*?_`,
          `ERROR-COMMAND-NOT-FOUND.txt`,
        );
        return await sock.sendMessage(
          remoteJid,
          {
            text: `_Command *${command}* tidak ditemukan_ \n\n_Apakah maksud Anda *.${closestCommand}*?_`,
          },
          { quoted: message },
        );
      }
    }
  } catch (error) {
    logCustom('error', error, `ERROR-processMessage.txt`);
    tanganiErrorDisk(error);
    chatError('processMessage', error, messageInfo);
    danger(command, `Kesalahan di processMessage: ${error}`);
  }
}

async function participantUpdate(sock, messageInfo) {
  const { id, action, participants, author } = messageInfo;
  const now = Date.now();

  try {
    const settingGroups = await findGroup(id);
    const validActions = ['promote', 'demote', 'add', 'remove'];

    let fotoKudeta = null;
    if (settingGroups?.fitur?.antikudeta && ['demote', 'remove'].includes(action)) {
      fotoKudeta = ambilFoto(await getGroupMetadata(sock, id));
    }

    if (validActions.includes(action)) {
      try {
        await updateParticipant(sock, id, participants, action);
      } catch (e) {
        console.log('error updateParticipant :', e?.message || e);
      }
    } else {
      return console.log('action tidak valid :', action);
    }

    if (!isDestinationAllowed(true)) {
      return;
    }

    if (!isAccGroup(id)) {
      return;
    }

    if (fotoKudeta) {
      const isOwnerBot = (j) => {
        const teks = String(j);
        const nomor = teks.split('@')[0].split(':')[0];
        return isOwner(teks) || isOwner(`${nomor}@s.whatsapp.net`) || isOwner(`${nomor}@lid`);
      };
      jagaKudeta({
        sock,
        id,
        action,
        participants,
        author,
        foto: fotoKudeta,
        botNomor: global.phone_number_bot || config.phone_number_bot,
        isOwnerBot,
        log: (pesan) => console.log(chalk.yellowBright(`[antikudeta] ${pesan}`)),
      }).catch((e) => console.log('error antikudeta :', e?.message || e));
    }

    if (settingGroups) {
      const target = participants?.[0];
      const kunci = `${id}-${action}-${typeof target === 'string' ? target : target?.id || ''}`;

      const lastSent = lastSent_participantUpdate.get(kunci);
      if (lastSent && now - lastSent < config.rate_limit) {
        return console.log(chalk.redBright(`Rate limit : ${kunci}`));
      }
      lastSent_participantUpdate.set(kunci, now);

      await handleActiveFeatures(sock, messageInfo, settingGroups.fitur);
    }
  } catch (error) {
    logCustom('error', error, `ERROR-participantUpdate.txt`);
    console.error(chalk.redBright(`Error: ${error.message}`));
  }
}

export { processMessage, participantUpdate, ensureReady };
