import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLUGIN_DIR = path.join(ROOT, 'plugins');

let cache = {
  time: 0,
  data: [],
};

const sinonim = {
  musik: ['lagu', 'audio', 'sound', 'spotify', 'play'],
  lagu: ['musik', 'audio', 'sound', 'tebak lagu'],
  sound: ['musik', 'lagu', 'audio', 'play'],
  download: ['unduh', 'save', 'saver'],
  gambar: ['foto', 'image', 'stiker', 'sticker'],
  stiker: ['sticker', 'gambar', 'foto'],
  uang: ['money', 'saldo', 'ekonomi', 'kirim uang'],
  diamond: ['ekonomi', 'market', 'kirim diamond'],
  xp: ['level', 'pengalaman', 'booster'],
  tambang: ['mining', 'beliung', 'bijih'],
  mining: ['tambang', 'beliung', 'bijih'],
  uno: ['game', 'kartu', 'permainan'],
  admin: ['owner', 'grup', 'group'],
  grup: ['group', 'admin', 'member'],
  cari: ['search', 'finder', 'pencarian'],
};

async function getJsFiles(dir) {
  const hasil = [];
  let entries = [];

  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return hasil;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      hasil.push(...await getJsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      hasil.push(fullPath);
    }
  }

  return hasil;
}

function getCommands(source) {
  const match = source.match(/Commands\s*:\s*\[([\s\S]*?)\]/);
  if (!match) return [];

  return [...match[1].matchAll(/['"`]([^'"`]+)['"`]/g)]
    .map(item => item[1].trim())
    .filter(Boolean);
}

function getDescription(source) {
  const lines = source
    .split('\n')
    .slice(0, 35)
    .map(line => line.trim())
    .filter(Boolean);

  return lines
    .filter(line =>
      line.startsWith('//') ||
      line.startsWith('*') ||
      line.startsWith('/*')
    )
    .join(' ')
    .replace(/[/*]/g, ' ')
    .slice(0, 250);
}

async function buildCatalog() {
  const files = await getJsFiles(PLUGIN_DIR);
  const catalog = [];

  for (const file of files) {
    try {
      const source = await fs.readFile(file, 'utf8');
      const commands = getCommands(source);

      if (!commands.length) continue;

      const relative = path.relative(ROOT, file).replace(/\\/g, '/');

      catalog.push({
        file: relative,
        category: relative.split('/')[1] || 'Plugin',
        commands,
        description: getDescription(source),
        searchable: `${relative} ${commands.join(' ')} ${source.slice(0, 2500)}`
          .toLowerCase(),
      });
    } catch (error) {
      console.error('[AI CATALOG]', relativePath(file), error.message);
    }
  }

  return catalog;
}

function relativePath(file) {
  return path.relative(ROOT, file).replace(/\\/g, '/');
}

async function getCatalog() {
  if (Date.now() - cache.time < 60000 && cache.data.length) {
    return cache.data;
  }

  cache.data = await buildCatalog();
  cache.time = Date.now();

  return cache.data;
}

function expandWords(text) {
  const words = text.toLowerCase().match(/[a-z0-9_]+/g) || [];
  const expanded = new Set(words);

  for (const word of words) {
    for (const synonym of sinonim[word] || []) {
      expanded.add(synonym);
    }
  }

  return [...expanded];
}

export async function searchBotFeatures(question) {
  try {
    const catalog = await getCatalog();
    const words = expandWords(question);

    const results = catalog
      .map(item => {
        let score = 0;

        for (const word of words) {
          if (word.length < 2) continue;

          if (item.searchable.includes(word)) {
            score += item.commands.some(command =>
              command.toLowerCase().includes(word)
            ) ? 5 : 2;
          }
        }

        return { ...item, score };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);

    if (!results.length) {
      return 'Tidak ditemukan plugin yang cocok dengan pertanyaan ini.';
    }

    return results.map((item, index) => [
      `${index + 1}. Kategori: ${item.category}`,
      `File: ${item.file}`,
      `Command: ${item.commands.map(cmd => `.${cmd}`).join(', ')}`,
      item.description ? `Keterangan: ${item.description}` : '',
    ].filter(Boolean).join('\n')).join('\n\n');
  } catch (error) {
    console.error('[AI CATALOG ERROR]', error);
    return 'Katalog fitur bot gagal dibaca.';
  }
}
