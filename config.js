import fs from 'fs';
import moment from 'moment-timezone';

// ===== Koneksi =====
const CONNECTION = 'pairing'; // qr | pairing
const PAIRING_CODE = ''; // opsional, 8 karakter (A-Z kecuali I,O,U + 1-9, tanpa 0). Kosong = otomatis
const NOMOR_BOT = '628xxxxxxx';
const DESTINATION = 'group'; // group | private | both
const MODE = 'production'; // production | development

// ===== Identitas =====
const BOT_NAME = 'Bot';
const OWNER_NAME = 'reyy';
const FOOTER = 'Bot';
const APIKEY = '';
const EMAIL = 'autoresbot@gmail.com';
const REGION = 'Indonesia';
const WEBSITE = 'autoresbot.com';

// ===== Owner =====
const DATA_OWNER = [
  '63252587401454@lid',
];

// Nama owner yang tampil di command .owner
const OWNER_NAMES = {
  '63252587401454@lid': 'reyy',
};

// ===== Chat =====
const RATE_LIMIT = 3000; // ms per chat
const SIMILARITY = true; // saran command yang mirip
const TRACE_CHAT = null; // null = ikut MODE | true = selalu nyala | false = mati
const ANTI_CALL = false;
const AUTO_READ = false;
const PRESENCE_UPDATE = ''; // unavailable | available | composing | recording | paused
const ALWAYS_ONLINE = true;
const MIDNIGHT_RESTART = false;
const STATUS_SCHEDULED = true;

// ===== Backup Telegram =====
const AUTO_BACKUP = false; // butuh token & chat id di bawah
const TELEGRAM_BOT_TOKEN = ''; // dari @BotFather
const TELEGRAM_CHAT_ID = ''; // dari @Get_myidrobot

// ===== Welcome =====
const TYPE_WELCOME = '1'; // 1-6
const BG_WELCOME2 = 'https://api.autoresbot.com/api/maker/bg-default';

// ===== Panel Pterodactyl =====
const PANEL_URL = '';
const PANEL_PLTA = '';
const PANEL_DESCRIPTION = 'Butuh Bantuan Hubungi 6282162739321';
const PANEL_ID_EGG = 15;
const PANEL_ID_LOCATION = 1;
const PANEL_DEFAULT_DISK = 5120; // MB, 0 = unlimited
const PANEL_DEFAULT_CPU = 90;

// ===== Anti badword & anti spam (grup) =====
const BADWORD_WARNING = 3;
const BADWORD_ACTION = 'both'; // kick | block | both

const SPAM_LIMIT = 3;
const SPAM_COULDOWN = 10; // detik
const SPAM_WARNING = 3;
const SPAM_ACTION = 'both'; // kick | block | both

// ===== Dashboard web =====
const DASHBOARD = false;
const DASHBOARD_PASSWORD = ''; // kosong = dibuat otomatis
const DASHBOARD_PORT = 3000;

const config = {
  APIKEY,
  phone_number_bot: NOMOR_BOT,
  type_connection: CONNECTION,
  pairing_code: PAIRING_CODE,
  bot_destination: DESTINATION,
  mode: MODE,
  version: global.version,

  name_bot: BOT_NAME,
  footer: FOOTER,
  owner_name: OWNER_NAME,
  owner_number: DATA_OWNER,
  owner_names: OWNER_NAMES,
  owner_website: WEBSITE,
  owner_email: EMAIL,
  region: REGION,

  rate_limit: RATE_LIMIT,
  status_prefix: true, // true = wajib prefix
  prefix: ['.', '!', '#'],
  commandSimilarity: SIMILARITY,
  trace_chat: TRACE_CHAT,

  sticker_packname: OWNER_NAME,
  sticker_author: `Date: ${moment.tz('Asia/Jakarta').format('DD/MM/YY')}\nOwner: ${OWNER_NAME}`,

  anticall: ANTI_CALL,
  autoread: AUTO_READ,
  PresenceUpdate: PRESENCE_UPDATE,
  always_online: ALWAYS_ONLINE,
  midnight_restart: MIDNIGHT_RESTART,
  scheduled: STATUS_SCHEDULED,

  autobackup: AUTO_BACKUP,
  TELEGRAM: {
    token: TELEGRAM_BOT_TOKEN,
    chat_id: TELEGRAM_CHAT_ID,
  },

  typewelcome: TYPE_WELCOME,
  bgwelcome2: BG_WELCOME2,

  PANEL: {
    URL: PANEL_URL,
    KEY_APPLICATION: PANEL_PLTA,
    description: PANEL_DESCRIPTION,
    SERVER_EGG: PANEL_ID_EGG,
    id_location: PANEL_ID_LOCATION,
    default_disk: PANEL_DEFAULT_DISK,
    cpu_default: PANEL_DEFAULT_CPU,
  },

  SPAM: {
    limit: SPAM_LIMIT,
    couldown: SPAM_COULDOWN,
    warning: SPAM_WARNING,
    action: SPAM_ACTION,
  },

  BADWORD: {
    warning: BADWORD_WARNING,
    action: BADWORD_ACTION,
  },

  dashboard: {
    enabled: DASHBOARD,
    password: DASHBOARD_PASSWORD,
    port: DASHBOARD_PORT,
  },
};

// Override lokal opsional lewat local.config.js (lihat local.config.example.js)
const LOCAL_CONFIG = new URL('./local.config.js', import.meta.url);
if (fs.existsSync(LOCAL_CONFIG)) {
  try {
    const local = (await import(LOCAL_CONFIG.href)).default;
    mergeConfig(config, local);
    console.log('[CONFIG] local.config.js dipakai');
  } catch (err) {
    console.warn(`[CONFIG] local.config.js gagal dimuat, memakai config.js saja: ${err.message}`);
  }
}

function mergeConfig(target, source) {
  if (!isPlainObject(source)) return;
  for (const [key, value] of Object.entries(source)) {
    if (isPlainObject(value) && isPlainObject(target[key])) mergeConfig(target[key], value);
    else target[key] = value;
  }
}

function isPlainObject(value) {
  return Object.prototype.toString.call(value) === '[object Object]';
}

export default config;
