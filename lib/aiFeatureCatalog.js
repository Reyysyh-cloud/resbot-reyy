import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLUGIN_DIR = path.join(ROOT, 'plugins');
const CACHE_MS = 60_000;
let cache = { time: 0, data: [] };

const synonyms = {
  musik: ['lagu', 'audio', 'sound', 'spotify', 'play', 'putar'],
  lagu: ['musik', 'audio', 'sound', 'spotify', 'putar'],
  sound: ['musik', 'lagu', 'audio', 'play'],
  suara: ['audio', 'sound', 'voice', 'tts'],
  download: ['unduh', 'save', 'saver', 'unduhan'],
  gambar: ['foto', 'image', 'stiker', 'sticker', 'img'],
  stiker: ['sticker', 'gambar', 'foto'],
  sticker: ['stiker', 'gambar', 'foto'],
  uang: ['money', 'saldo', 'ekonomi', 'kirim', 'transfer'],
  money: ['uang', 'saldo', 'ekonomi', 'transfer'],
  diamond: ['ekonomi', 'market', 'kirim', 'jual', 'beli'],
  xp: ['level', 'pengalaman', 'booster', 'rank'],
  level: ['xp', 'rank', 'peringkat'],
  tambang: ['mining', 'beliung', 'bijih', 'gali'],
  mining: ['tambang', 'beliung', 'bijih', 'gali'],
  uno: ['game', 'kartu', 'permainan'],
  game: ['permainan', 'uno', 'tebak', 'duel'],
  admin: ['owner', 'grup', 'group', 'moderasi'],
  grup: ['group', 'admin', 'member', 'anggota'],
  anggota: ['member', 'grup', 'group'],
  emoji: ['emot', 'reaction', 'reaksi', 'sticker'],
  emot: ['emoji', 'reaction', 'reaksi'],
  ai: ['kecerdasan', 'chatbot', 'asisten'],
  owner: ['admin', 'pemilik', 'addowner', 'delowner'],
  peternakan: ['ternak', 'hewan', 'kandang'],
  ladang: ['kebun', 'tanam', 'panen', 'bibit'],
};

async function getJsFiles(dir) {
  let entries = [];
  try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return []; }
  const out = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await getJsFiles(full));
    else if (entry.isFile() && entry.name.toLowerCase().endsWith('.js')) out.push(full);
  }
  return out;
}

function extractCommands(source) {
  const found = [];
  const re = /Commands\s*:\s*\[([\s\S]*?)\]/g;
  for (const match of source.matchAll(re)) {
    for (const item of match[1].matchAll(/['"`]([^'"`]+)['"`]/g)) {
      const command = item[1].trim();
      if (command && !found.includes(command)) found.push(command);
    }
  }
  return found;
}

function extractDescription(source) {
  const lines = source.split('\n').slice(0, 60);
  const comments = lines.filter(line => /^\s*(\/\/|\*|\/\*)/.test(line));
  return comments.join(' ').replace(/\/\*|\*\/|\/\//g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220);
}

async function buildCatalog() {
  const files = await getJsFiles(PLUGIN_DIR);
  const catalog = [];
  for (const file of files) {
    try {
      const source = await fs.readFile(file, 'utf8');
      const commands = extractCommands(source);
      if (!commands.length) continue;
      const relative = path.relative(ROOT, file).replace(/\\/g, '/');
      const category = relative.split('/')[1] || 'Plugin';
      const description = extractDescription(source);
      const filename = path.basename(file, '.js').replace(/[._-]+/g, ' ');
      const searchable = `${filename} ${category} ${relative} ${commands.join(' ')} ${description}`.toLowerCase();
      catalog.push({ file: relative, category, filename, commands, description, searchable });
    } catch (error) {
      console.error('[AI CATALOG]', path.relative(ROOT, file), error.message);
    }
  }
  return catalog;
}

async function getCatalog() {
  if (Date.now() - cache.time < CACHE_MS && cache.data.length) return cache.data;
  cache.data = await buildCatalog();
  cache.time = Date.now();
  return cache.data;
}

function tokenize(value) {
  return (String(value || '').toLowerCase().match(/[a-z0-9]+/g) || [])
    .filter(word => word.length > 1);
}

function expandTokens(tokens) {
  const expanded = new Set(tokens);
  for (const token of tokens) {
    for (const synonym of synonyms[token] || []) expanded.add(synonym);
  }
  return [...expanded];
}

export async function searchBotFeatures(question) {
  try {
    const catalog = await getCatalog();
    const originalTokens = tokenize(question);
    const tokens = expandTokens(originalTokens);
    if (!catalog.length) return 'Belum ada plugin dengan deklarasi Commands yang berhasil dibaca.';

    const results = catalog.map(item => {
      let score = 0;
      const commandTokens = tokenize(item.commands.join(' '));
      const fileTokens = tokenize(`${item.filename} ${item.category}`);
      const searchTokens = new Set(tokenize(item.searchable));
      for (const token of tokens) {
        if (commandTokens.includes(token)) score += 9;
        else if (fileTokens.includes(token)) score += 5;
        else if (searchTokens.has(token)) score += 2;
      }
      // Utamakan kecocokan nama command penuh.
      const q = String(question || '').toLowerCase();
      for (const command of item.commands) {
        if (new RegExp(`(^|[^a-z0-9])\\.?${command.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}($|[^a-z0-9])`, 'i').test(q)) score += 18;
      }
      return { ...item, score };
    }).filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score || a.file.localeCompare(b.file))
      .slice(0, 10);

    if (!results.length) return 'Tidak ditemukan plugin yang cocok. Jangan menebak command. Tanyakan detail tambahan jika maksud pengguna belum jelas.';

    return results.map((item, index) => {
      // Metadata lokasi dan nama file sengaja tidak dikirim ke model AI.
      const ringkasan = String(item.description || '')
        .replace(/(?:plugins|lib)\/[a-z0-9_./ -]+/gi, '')
        .replace(/\b(?:file|lokasi)\s+plugin\b\s*:?/gi, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 180);
      return [
        `${index + 1}. Kategori fitur: ${item.category}`,
        `Command tersedia: ${item.commands.map(command => `.${command}`).join(', ')}`,
        ringkasan ? `Ringkasan: ${ringkasan}` : '',
      ].filter(Boolean).join('\n');
    }).join('\n\n');
  } catch (error) {
    console.error('[AI CATALOG ERROR]', error);
    return 'Katalog fitur bot gagal dibaca.';
  }
}
