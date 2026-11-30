import config from '../config.js';
import fs from 'fs';
import path from 'path';
import chalk from 'chalk';
import { initAutoBackup } from './autobackup.js';

import './zapo/websocket-polyfill.js';
import { WaClient, fetchLatestWaWebVersion } from 'zapo-js';
import { createSessionStore } from './zapo/store.js';
import { migrateSessionIfNeeded } from './zapo/migrate.js';
import { createBaileysCompatSocket } from './zapo/socket.js';
import { createMediaProcessor } from './zapo/mediaProcessor.js';

const store = {
  contacts: {},
};

const MAX_RECONNECT = 5;

const sessionStates = new Map();

function getSessionState(folder) {
  let state = sessionStates.get(folder);
  if (!state) {
    state = {
      reconnecting: false,
      attempts: 0,
      qrCount: 0,
      presenceTimer: null,
      clientTooOldCount: 0,
    };
    sessionStates.set(folder, state);
  }
  return state;
}

let cachedWaVersion = null;

async function resolveWaVersion() {
  if (cachedWaVersion) return cachedWaVersion;
  try {
    const latest = await fetchLatestWaWebVersion({ timeoutMs: 10000 });
    cachedWaVersion = latest.version;
    logWithTime('System', `Versi WhatsApp Web: ${cachedWaVersion}`);
  } catch (error) {
    logWithTime('System', `Gagal mengambil versi WA terbaru, pakai bawaan zapo: ${error?.message || error}`);
  }
  return cachedWaVersion || undefined;
}

async function closeExistingSocket(folder) {
  const oldSock = sessions.get(folder);
  if (!oldSock) return;
  sessions.delete(folder);
  try {
    oldSock.ev?.removeAllListeners?.();
    await oldSock.ws?.close?.();
  } catch (error) {
    console.log(`Gagal menutup socket lama (${folder}): ${error?.message || error}`);
  }
}

const PRESENCE_REFRESH_MS = 10 * 60 * 1000;

const isAlwaysOnline = () => config.always_online !== false;

function stopPresenceKeepAlive(state) {
  if (state.presenceTimer) {
    clearInterval(state.presenceTimer);
    state.presenceTimer = null;
  }
}

function startPresenceKeepAlive(sock, state, folder) {
  stopPresenceKeepAlive(state);

  const kirimPresence = async () => {
    try {
      await sock.sendPresenceUpdate('available');
    } catch (error) {
      console.log(chalk.yellow(`Presence gagal (${folder}): ${error?.message || error}`));
    }
  };

  kirimPresence();
  state.presenceTimer = setInterval(kirimPresence, PRESENCE_REFRESH_MS);
}

global.statusConnected = global.statusConnected || {};

const pesanDiproses = createBoundedMap({ max: 20000, ttl: 10 * 60 * 1000 });

function hanyaKunciGrup(result) {
  if (result?.remoteJid === 'status@broadcast' || result?.isTagSw) return false;

  const isi = result?.message?.message;
  if (!isi || typeof isi !== 'object') return false;

  const kunci = Object.keys(isi);
  if (!kunci.includes('senderKeyDistributionMessage')) return false;

  return kunci.every((k) => k === 'senderKeyDistributionMessage' || k === 'messageContextInfo');
}

function storyBisaDibaca(pesan) {
  const key = pesan?.key;
  if (key?.remoteJid !== 'status@broadcast' || key.fromMe || !key.id) return false;
  if (!key.participant && !key.participantAlt) return false;

  const TEKNIS = new Set([
    'senderKeyDistributionMessage',
    'messageContextInfo',
    'protocolMessage',
    'reactionMessage',
  ]);
  return Object.keys(pesan.message ?? {}).some((k) => !TEKNIS.has(k));
}

function punyaIsi(result) {
  if (result?.fullText && result.fullText.trim()) return true;
  return Boolean(result?.type && result.type !== 'text' && result.type !== 'unknown');
}

const noLidNumbers = new Set();
const linkedNumbers = new Set();

async function resolveSenderLid(sock, result) {
  const { senderLid } = result;
  if (!senderLid) return;

  let pn = null;
  let lid = null;

  if (senderLid.endsWith('@lid')) {
    lid = senderLid;
    const key = result.message?.key || {};
    pn = [key.remoteJid, key.remoteJidAlt].find((j) => j?.endsWith('@s.whatsapp.net')) || null;
  } else if (senderLid.endsWith('@s.whatsapp.net')) {
    pn = senderLid;
    if (noLidNumbers.has(pn)) return;

    try {
      const found = await sock.signalRepository?.lidMapping?.getLIDForPN?.(pn);
      if (found?.endsWith('@lid')) {
        lid = found.replace(/:\d+(?=@)/, '');
        result.senderLid = lid;
      } else {
        noLidNumbers.add(pn);
      }
    } catch (error) {
      logWithTime('System', `Gagal mencari LID ${pn}: ${error?.message || error}`);
    }
  }

  if (!pn || !lid || linkedNumbers.has(pn)) return;
  linkedNumbers.add(pn);

  try {
    if (linkUserLid(pn, lid) === 'merged') {
      logWithTime('System', `Data user ${pn} disatukan ke ${lid}`);
    }
  } catch (error) {
    logWithTime('System', `Gagal menyatukan data user ${pn}: ${error?.message || error}`);
  }
}

function setStatusConnected(id, status) {
  global.statusConnected = global.statusConnected || {};
  global.statusConnected[id] = !!status;
}
import qrcode from 'qrcode-terminal';
import pino from 'pino';
const logger = pino({ level: 'silent' });

import { updateSocket } from './scheduled.js';
import { syncAlarm } from './alarm.js';
import { mulaiCekSewa } from './sewaCek.js';
import { logError } from './errorLogger.js';
import { sessions } from './cache.js';
import serializeMessage from './serializeMessage.js';
import { linkUserLid, isOwner } from './users.js';
import { isAccGroup } from './accGroups.js';
import { createBoundedMap, createBoundedSet } from './boundedStore.js';
import { getJadibot } from './jadibot.js';
import { chatMasuk, chatBerhenti, chatError, chatTahap, teksMentah } from './trace.js';

import { processMessage, participantUpdate, ensureReady } from '../autoresbot.js';

import {
  getnumberbot,
  logWithTime,
  setupSessionDirectory,
  restaring,
  success,
  danger,
  sleep,
  sendMessageWithMentionNotQuoted,
  validations,
  extractNumbers,
  getSenderType,
} from './utils.js';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function connectToWhatsApp(folder = 'session') {
  const state_session = getSessionState(folder);
  const numbersString = extractNumbers(folder);

  const sessionId = folder === 'session' ? config.phone_number_bot : numbersString || folder;

  const dataSession = await getJadibot(numbersString);
  if (dataSession) {
    if (dataSession.status == 'stop' || dataSession.status == 'logout') {
      return;
    }
  }

  for (const { key, validValues, validate, errorMessage } of validations) {
    const pesan = () => (typeof errorMessage === 'function' ? errorMessage() : errorMessage);

    const value = config[key]?.toLowerCase();
    if (validValues && !validValues.includes(value)) {
      return danger('Error config.js', pesan());
    }
    if (validate && !validate(config[key])) {
      return danger('Error config.js', pesan());
    }
  }

  const sessionDir = path.join(process.cwd(), folder);

  const version = await resolveWaVersion();

  await closeExistingSocket(folder);
  stopPresenceKeepAlive(state_session);

  await migrateSessionIfNeeded(sessionDir, (msg) => logWithTime('Migrasi', msg));

  const store_session = createSessionStore(sessionDir);

  const client = new WaClient(
    {
      store: store_session,
      sessionId: 'default',
      ...(version ? { version } : {}),
      auth: {
        deviceBrowser: 'chrome',
        deviceOsDisplayName: 'Ubuntu',
      },
      connectTimeoutMs: 30000,
      iqTimeoutMs: 30000,
      nodeQueryTimeoutMs: 30000,
      signalFetchKeyBundlesTimeoutMs: 30000,
      history: { enabled: false },
      keepAliveIntervalMs: 20000,
      markOnlineOnConnect: isAlwaysOnline(),
      media: { processor: createMediaProcessor() },
    },
    logger,
  );

  const sock = createBaileysCompatSocket(client, {
    contacts: store.contacts,
    storeSession: store_session.session('default'),
    sessionDir,
  });

  sessions.set(folder, sock);

  if (config.type_connection.toLowerCase() == 'pairing') {
    let pairingRequested = false;

    const mintaKodePairing = async () => {
      if (pairingRequested) return;
      pairingRequested = true;

      if (folder != 'session') {
        logWithTime('Jadibot', `Koneksi "${folder}" terputus`, 'merah');
        return;
      }

      const phoneNumber = config.phone_number_bot;
      try {
        const code = await client.auth.requestPairingCode(
          phoneNumber.trim(),
          undefined,
          config.pairing_code || undefined,
        );

        const formattedCode = code.slice(0, 4) + '-' + code.slice(4);

        console.log(chalk.blue('PHONE NUMBER: '), chalk.yellow(phoneNumber));
        console.log(chalk.blue('CODE PAIRING: '), chalk.yellow(formattedCode));
        logWithTime('System', 'Masukkan kode di HP: Perangkat Tertaut → Tautkan dengan nomor telepon');
      } catch (error) {
        pairingRequested = false;
        danger('Pairing', `Gagal meminta kode pairing: ${error?.message || error}`);
      }
    };

    client.on('auth_qr', mintaKodePairing);

    client.on('auth_pairing_required', ({ forceManual } = {}) => {
      if (!forceManual) return;
      pairingRequested = false;
      mintaKodePairing();
    });
  }


  try {
    setupSessionDirectory(sessionDir);
  } catch (error) {
    console.warn('[SESSION_DIR]', error?.message || error);
  }

  sock.ev.on('contacts.update', (contacts) => {
    contacts.forEach((contact) => {
      store.contacts[contact.id] = contact;
    });
  });

  sock.ev.on('messages.upsert', async (m) => {

    try {
      const mentah = m?.messages?.[0];
      const jejakAwal = {
        id: mentah?.key?.id,
        remoteJid: mentah?.key?.remoteJid,
        pushName: mentah?.pushName,
        teks: teksMentah(mentah),
      };
      if (mentah && m?.type !== 'append') chatMasuk(jejakAwal);

      if (Array.isArray(m?.messages) && m.messages.length > 1 && m?.type !== 'append') {
        chatBerhenti(
          'Batch pesan',
          `event ini membawa ${m.messages.length} pesan, tapi hanya pesan ke-1 yang diproses (${m.messages.length - 1} pesan dilewati)`,
          jejakAwal,
        );
      }

      if (config.autoread && m?.type !== 'append' && storyBisaDibaca(mentah)) {
        sock.readMessages([mentah.key]).catch((error) => {
          logWithTime('System', `Autoread story gagal: ${error?.message || error}`);
        });
      }

      const result = serializeMessage(m, sock);
      if (!result) {
        if (mentah && m?.type !== 'append') {
          chatBerhenti('Baca pesan', 'pesan tidak bisa dibaca / disaring (lihat baris di atas)', jejakAwal);
        }
        return;
      }

      const kunciPesan = `${result.remoteJid}:${result.id}`;
      const adaIsi = punyaIsi(result);
      const isiSalinanLama = result.id ? pesanDiproses.get(kunciPesan) : undefined;

      if (result.id && isiSalinanLama !== undefined) {
        if (isiSalinanLama === true || !adaIsi) {
          chatBerhenti(
            'Saringan pesan kembar',
            isiSalinanLama === true
              ? 'pesan dengan ID sama sudah diproses'
              : 'salinan kosong, sudah ada salinan lain dengan ID sama',
            result,
          );
          return;
        }

        chatTahap('Kiriman ulang dipakai - salinan pertama kosong (kunci grup)', result);
      }

      if (result.id) pesanDiproses.set(kunciPesan, adaIsi);

      if (!adaIsi && hanyaKunciGrup(result)) {
        chatBerhenti(
          'Pesan kunci grup',
          'salinan pembagian kunci (tanpa isi) - menunggu salinan aslinya',
          result,
        );
        return;
      }

      if (!result.isGroup) await resolveSenderLid(sock, result);

      const { id, message, remoteJid, command } = result;
      const key = message.key;

      const grupDiam =
        result.isGroup && !isAccGroup(remoteJid) && !isOwner(result.senderLid);

      try {
        if (config.autoread && !grupDiam) {
          try {
            await sock.readMessages([key]);
          } catch (error) {
            logWithTime('System', `Autoread gagal: ${error?.message || error}`);
          }
        }
        const validPresenceUpdates = [
          'unavailable',
          'available',
          'composing',
          'recording',
          'paused',
        ];
        const presenceValid =
          validPresenceUpdates.includes(config?.PresenceUpdate) &&
          !(isAlwaysOnline() && config.PresenceUpdate === 'unavailable');

        if (presenceValid && !grupDiam) {
          try {
            await sock.sendPresenceUpdate(config.PresenceUpdate, remoteJid);
          } catch (error) {
            logWithTime('System', `PresenceUpdate gagal: ${error?.message || error}`);
          }
        } else {
        }
        await processMessage(sock, result);
      } catch (error) {
        chatError('Pemrosesan pesan', error, result);
      }
    } catch (error) {
      console.log(chalk.redBright(`Error dalam message upsert: ${error.message}`));
    }
  });

  sock.ev.on('group-participants.update', async (m) => {

    if (!m || !m.id || !m.participants || !m.action) {
      logWithTime('System', `Participant tidak valid`);
      return;
    }
    const messageInfo = {
      id: m.id,
      participants: m.participants,
      action: m.action,
      author: m.author,
      store,
    };

    try {
      await participantUpdate(sock, messageInfo);
    } catch (error) {
      console.log(chalk.redBright(`Terjadi kesalahan di participant Update: ${error}`));
    }
  });

  sock.ev.on('call', async (calls) => {
    if (!config.anticall) return;
    for (let call of calls) {
      if (!call.isGroup && call.status === 'offer') {
        const callType = call.isVideo ? 'VIDEO' : 'SUARA';
        const userTag = `@${call.from.split('@')[0]}`;
        const statusJid = getSenderType(call.from);
        const messageText = `⚠️ _BOT TIDAK DAPAT MENERIMA PANGGILAN ${callType}._\n
_MAAF ${userTag}, KAMU AKAN DI *BLOCK*._
_Silakan Hubungi Owner Untuk Membuat Block!_
_Website: autoresbot.com/contact_`;

        logWithTime('System', `Call from ${call.from}`);

        await sendMessageWithMentionNotQuoted(sock, call.from, messageText, statusJid);
        await sleep(2000);
        await sock.updateBlockStatus(call.from, 'block');
      }
    }
  });

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (sock?.user?.id) {
      global.phone_number_bot = getnumberbot(sock.user.id);
    }

    if (qr && config.type_connection.toLowerCase() === 'qr') {
      if (folder !== 'session') return;

      state_session.qrCount++;
      logWithTime('System', `Menampilkan QR (${state_session.qrCount}/5)`);

      qrcode.generate(qr, { small: true });

      if (state_session.qrCount >= 5) {
        console.log('Terlalu banyak QR. Stop.');
        process.exit(0);
      }
    }

    if (connection === 'open') {
      state_session.attempts = 0;
      state_session.reconnecting = false;
      state_session.clientTooOldCount = 0;
      state_session.qrCount = 0;

      setStatusConnected(sessionId, true);

      const isSession = folder === 'session';
      success(isSession ? 'System' : 'Jadibot', 'Koneksi Terhubung');

      ensureReady();

      if (isAlwaysOnline()) {
        startPresenceKeepAlive(sock, state_session, folder);
      } else {
        stopPresenceKeepAlive(state_session);
      }

      if (isSession) {
        try {
          const restartTargets = await restaring();
          const groupIds = restartTargets
            ? [
                ...new Set(
                  restartTargets
                    .split(/\r?\n/)
                    .map((id) => id.trim())
                    .filter((id) => id.endsWith('@g.us')),
                ),
              ]
            : [];

          let allNotificationsSent = true;

          for (const groupId of groupIds) {
            try {
              await sock.sendMessage(groupId, {
                text: '✅ _Bot berhasil online kembali setelah restart._',
              });
            } catch (error) {
              allNotificationsSent = false;
              console.log(
                chalk.redBright(`Gagal kirim notif restart ke ${groupId}: ${error.message}`),
              );
            }
          }

          if (groupIds.length > 0 && allNotificationsSent) {
            const restartingFilePath = path.join(process.cwd(), 'restaring.txt');
            if (fs.existsSync(restartingFilePath)) {
              fs.unlinkSync(restartingFilePath);
            }
          }
        } catch (error) {
          console.log(chalk.redBright(`Gagal kirim notif restart: ${error.message}`));
        }
      }

      if (isSession) {
        initAutoBackup(sock);
      }

      try {
        updateSocket(sock);
      } catch (error) {
        console.error('Error updating scheduled tasks:', error);
      }

      if (isSession) {
        try {
          syncAlarm(sock);
        } catch (error) {
          console.error('Error menjadwalkan alarm:', error);
        }

        try {
          mulaiCekSewa();
        } catch (error) {
          console.error('Error memulai cek sewa:', error);
        }
      }
      return;
    }

    if (connection === 'close') {
      if (state_session.reconnecting) return;

      state_session.reconnecting = true;
      state_session.attempts++;

      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const code = typeof statusCode === 'number' ? statusCode : null;
      const reason =
        lastDisconnect?.error?.message || (typeof statusCode === 'string' ? statusCode : 'unknown');

      console.log(
        chalk.yellow(
          `Reconnect ${state_session.attempts}/${MAX_RECONNECT} | Reason: ${reason}${code ? ` (${code})` : ''}`,
        ),
      );

      setStatusConnected(sessionId, false);
      sessions.delete(folder);

      stopPresenceKeepAlive(state_session);

      try {
        sock.ev.removeAllListeners();
        client.removeAllListeners();
        await client.disconnect().catch(() => {});
      } catch (e) {
        console.log('Cleanup error:', e.message);
      }

      const LOGOUT_REASONS = new Set([
        'failure_not_authorized',
        'stream_error_device_removed',
        'stream_error_force_logout',
      ]);
      if (update.isLogout || code === 401 || code === 516 || LOGOUT_REASONS.has(reason)) {
        console.log(chalk.bgRed(`Session Logged Out (${reason}). Stop reconnect.`));
        console.log(
          chalk.yellow(
            `Perangkat tidak lagi tertaut. Hapus folder "${folder}" lalu jalankan ulang bot untuk pairing/scan ulang.`,
          ),
        );

        if (folder === 'session') {
          try {
            const { sendTelegramText, isTelegramConfigured } = await import('./telegramBackup.js');
            if (isTelegramConfigured()) {
              const waktu = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
              await sendTelegramText(
                `⚠️ <b>Bot WhatsApp Logout</b>\n\n` +
                  `Nomor: <code>${config.phone_number_bot || '-'}</code>\n` +
                  `Alasan: <code>${reason}${code ? ` (${code})` : ''}</code>\n` +
                  `Waktu: ${waktu}\n\n` +
                  `Sesi terputus/hilang. Hapus folder "session" lalu jalankan ulang bot untuk pairing/scan ulang.`,
              );
            }
          } catch (e) {
            console.warn('[TELEGRAM] Notifikasi logout dilewati:', e?.message || e);
          }
        }

        state_session.reconnecting = false;
        return;
      }

      if (state_session.attempts >= MAX_RECONNECT) {
        console.log(chalk.bgRed('Max reconnect reached. Stop.'));
        state_session.reconnecting = false;
        return;
      }

      const RESTART_REASONS = new Set([
        'comms_stopped',
        'client_disconnected',
        'stream_error_ack',
        'stream_error_other',
        'stream_error_xml_not_well_formed',
        'stream_error_force_login',
        'failure_service_unavailable',
      ]);
      const FORBIDDEN_REASONS = new Set(['failure_banned', 'failure_locked']);

      if (code === 405 || reason === 'failure_client_too_old') {
        state_session.clientTooOldCount++;
        cachedWaVersion = null;
        if (state_session.clientTooOldCount >= 2) {
          console.log(
            chalk.bgYellow.black(
              `405 berulang (${state_session.clientTooOldCount}x): versi klien ditolak WhatsApp.`,
            ),
          );
          console.log(
            chalk.yellow(
              'Saran: update zapo-js (ketik .updatezapo / npm install zapo-js@latest). ' +
                `Jika tetap 405, hapus folder "${folder}" lalu pairing ulang.`,
            ),
          );
        }
        console.log('Client too old (405). Mengambil versi WA terbaru, reconnect in 5s...');
        await delay(5000);
      } else if (RESTART_REASONS.has(reason) || code === 428 || code === 515) {
        console.log('Restart required. Reconnect in 3s...');
        await delay(3000);
      } else if (reason === 'stream_error_replaced') {
        console.log('Session replaced. Cooling down 15s...');
        await delay(15000);
      } else if (FORBIDDEN_REASONS.has(reason) || code === 402 || code === 403 || code === 406) {
        console.log('Forbidden. Cooling down 30s...');
        await delay(30000);
      } else {
        const backoff = 5000 * state_session.attempts;
        console.log(`Reconnect in ${backoff / 1000}s`);
        await delay(backoff);
      }

      try {
        await connectToWhatsApp(folder);
      } catch (error) {
        console.log(chalk.redBright(`Reconnect gagal (${folder}): ${error?.message || error}`));
        logError(error, { plugin: 'connection.js', command: 'reconnect', folder });
      } finally {
        state_session.reconnecting = false;
      }
      return;
    }
  });

  client.connect().catch((error) => {
    console.log(chalk.redBright(`Connect gagal (${folder}): ${error?.message || error}`));
    logError(error, { plugin: 'connection.js', command: 'connect', folder });
  });

  return sock;
}

export { connectToWhatsApp, punyaIsi, hanyaKunciGrup };
