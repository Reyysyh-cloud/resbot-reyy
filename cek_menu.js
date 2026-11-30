// cek_menu.js
// Mengecek seluruh menu bot: plugin mana yang error dan menu/command apa saja yang terdampak.
// Cara pakai: letakkan file ini di folder root bot (sejajar index.js), lalu jalankan:
//   node cek_menu.js
// Hasil ditampilkan di terminal dan disimpan ke cek_menu_hasil.txt
// Catatan: jalankan setelah "npm install" agar semua paket terbaca.

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
process.chdir(ROOT);

const PLUGINS_DIR = path.join(ROOT, 'plugins');
const HANDLE_DIR = path.join(ROOT, 'handle');
const HASIL_FILE = path.join(ROOT, 'cek_menu_hasil.txt');

const baris = [];
function tulis(teks = '') {
  console.log(teks);
  baris.push(teks);
}

async function kumpulkanJs(dir) {
  const hasil = [];
  let entri;
  try {
    entri = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return hasil;
  }
  for (const e of entri) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) hasil.push(...(await kumpulkanJs(full)));
    else if (e.name.endsWith('.js')) hasil.push(full);
  }
  return hasil;
}

function ringkasError(err) {
  const kode = err?.code || '';
  const pesan = String(err?.message || err).split('\n')[0];
  if (kode === 'ERR_MODULE_NOT_FOUND') {
    const m = pesan.match(/Cannot find (?:package|module) '([^']+)'/);
    if (m && !m[1].startsWith('/') && !m[1].startsWith('.')) {
      return `paket "${m[1]}" belum terpasang atau salah nama`;
    }
    return `file import tidak ditemukan (${pesan})`;
  }
  if (err instanceof SyntaxError) return `error penulisan kode: ${pesan}`;
  return pesan;
}

// Meniru logika database/menu.js: menentukan command apa yang tampil di menu
function command_menu(plugin, namaFile) {
  const { Commands, MenuCommands } = plugin ?? {};
  if (!Array.isArray(Commands)) return [];

  const bersih = (list) =>
    list.filter((c) => typeof c === 'string' && c.trim()).map((c) => c.trim());

  const semua = bersih(Commands);
  if (semua.length === 0) return [];

  if (MenuCommands === 'all' || MenuCommands === true) return semua;
  if (Array.isArray(MenuCommands)) {
    const dipilih = bersih(MenuCommands);
    if (dipilih.length > 0) return dipilih;
  }

  const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const dariNama = norm(namaFile.replace(/\.js$/i, ''));
  const cocok = semua.find((c) => norm(c) === dariNama);
  return [cocok ?? semua[0]];
}

// Membaca Commands/MenuCommands dari teks file, dipakai untuk plugin yang gagal di-import
function bacaStatis(teks) {
  const ambil = (regex) => {
    const m = teks.match(regex);
    if (!m) return [];
    return [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]);
  };
  return {
    commands: ambil(/(?<!Menu)Commands\s*:\s*\[([^\]]*)\]/),
    menu: ambil(/MenuCommands\s*:\s*\[([^\]]*)\]/),
  };
}

async function main() {
  tulis('='.repeat(60));
  tulis('CEK MENU BOT');
  tulis(`Waktu: ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}`);
  tulis('='.repeat(60));

  const semuaFile = await kumpulkanJs(PLUGINS_DIR);
  const pluginOk = [];
  const pluginGagal = [];

  // 1. Import setiap file plugin
  for (const file of semuaFile) {
    const rel = path.relative(ROOT, file);
    const kategori = path.basename(path.dirname(file)).toLowerCase();
    const nama = path.basename(file);
    try {
      const mod = await import(pathToFileURL(file).href);
      const plugin = mod.default || mod;
      pluginOk.push({ file, rel, kategori, nama, plugin });
    } catch (err) {
      const teks = await fs.readFile(file, 'utf8').catch(() => '');
      pluginGagal.push({
        rel,
        kategori,
        nama,
        alasan: ringkasError(err),
        statis: bacaStatis(teks),
      });
    }
  }

  // 2. Cek struktur plugin yang berhasil di-import
  const masalahStruktur = [];
  const menuItems = []; // { cmd, kategori, file, status, alasan }
  const pemilikCommand = new Map(); // cmd -> Set(file)

  for (const p of pluginOk) {
    const cmdSemua = Array.isArray(p.plugin?.Commands)
      ? p.plugin.Commands.filter((c) => typeof c === 'string')
      : [];

    for (const c of cmdSemua) {
      if (!pemilikCommand.has(c)) pemilikCommand.set(c, new Set());
      pemilikCommand.get(c).add(p.rel);
    }

    let masalah = null;
    if (cmdSemua.length === 0) masalah = 'tidak punya Commands';
    else if (typeof p.plugin?.handle !== 'function') masalah = 'tidak punya fungsi handle';

    if (masalah) masalahStruktur.push({ rel: p.rel, alasan: masalah });

    for (const cmd of command_menu(p.plugin, p.nama)) {
      menuItems.push({
        cmd,
        kategori: p.kategori,
        file: p.rel,
        status: masalah ? 'ERROR' : 'OK',
        alasan: masalah || '',
      });
    }
  }

  // 3. Command dari plugin yang gagal di-import (tidak muncul di menu sama sekali)
  for (const g of pluginGagal) {
    const daftar = g.statis.menu.length ? g.statis.menu : g.statis.commands.slice(0, 1);
    if (daftar.length === 0) {
      menuItems.push({
        cmd: `(${g.nama})`,
        kategori: g.kategori,
        file: g.rel,
        status: 'ERROR',
        alasan: g.alasan,
        perkiraan: true,
      });
      continue;
    }
    for (const cmd of daftar) {
      menuItems.push({
        cmd,
        kategori: g.kategori,
        file: g.rel,
        status: 'ERROR',
        alasan: g.alasan,
        perkiraan: true,
      });
    }
  }

  // 4. Handler (folder handle/) yang gagal di-import
  const handlerGagal = [];
  for (const file of await kumpulkanJs(HANDLE_DIR)) {
    try {
      await import(pathToFileURL(file).href);
    } catch (err) {
      handlerGagal.push({ rel: path.relative(ROOT, file), alasan: ringkasError(err) });
    }
  }

  // 5. Command yang dipakai bersama banyak plugin (info saja)
  const bersama = [...pemilikCommand.entries()].filter(([, set]) => set.size > 1);

  // ---------- Tampilkan hasil ----------
  const totalMenu = menuItems.length;
  const menuError = menuItems.filter((m) => m.status === 'ERROR');
  const menuOk = totalMenu - menuError.length;

  tulis('');
  tulis('RINGKASAN');
  tulis(`- File plugin dicek        : ${semuaFile.length}`);
  tulis(`- File plugin berhasil    : ${pluginOk.length}`);
  tulis(`- File plugin GAGAL       : ${pluginGagal.length}`);
  tulis(`- Total item menu         : ${totalMenu}`);
  tulis(`- Item menu OK            : ${menuOk}`);
  tulis(`- Item menu ERROR         : ${menuError.length}`);
  tulis(`- Handler GAGAL           : ${handlerGagal.length}`);

  tulis('');
  tulis('MENU YANG ERROR');
  if (menuError.length === 0) {
    tulis('  Tidak ada. Semua item menu siap dipakai.');
  } else {
    const perKategori = {};
    for (const m of menuError) (perKategori[m.kategori] ??= []).push(m);
    for (const [kat, list] of Object.entries(perKategori)) {
      tulis(`  [${kat.toUpperCase()}]`);
      for (const m of list) {
        const tanda = m.perkiraan ? ' (perkiraan)' : '';
        tulis(`    - .${m.cmd}${tanda}`);
        tulis(`        file  : ${m.file}`);
        tulis(`        sebab : ${m.alasan}`);
      }
    }
  }

  tulis('');
  tulis('FILE PLUGIN YANG GAGAL DIMUAT (item menu-nya hilang dari .menu)');
  if (pluginGagal.length === 0) tulis('  Tidak ada.');
  for (const g of pluginGagal) {
    tulis(`  - ${g.rel}`);
    tulis(`      sebab : ${g.alasan}`);
  }

  tulis('');
  tulis('PLUGIN TANPA HANDLE / COMMANDS');
  if (masalahStruktur.length === 0) tulis('  Tidak ada.');
  for (const m of masalahStruktur) tulis(`  - ${m.rel}: ${m.alasan}`);

  tulis('');
  tulis('HANDLER (handle/) YANG GAGAL DIMUAT');
  if (handlerGagal.length === 0) tulis('  Tidak ada.');
  for (const h of handlerGagal) {
    tulis(`  - ${h.rel}`);
    tulis(`      sebab : ${h.alasan}`);
  }

  tulis('');
  tulis('INFO: COMMAND DIPAKAI BERSAMA (normal jika tiap plugin punya kata kunci sendiri)');
  if (bersama.length === 0) tulis('  Tidak ada.');
  for (const [cmd, set] of bersama) {
    tulis(`  - ${cmd} dipakai ${set.size} plugin`);
  }

  tulis('');
  tulis(
    menuError.length === 0 && pluginGagal.length === 0 && handlerGagal.length === 0
      ? 'KESIMPULAN: semua menu aman.'
      : 'KESIMPULAN: ada menu/plugin yang error. Perbaiki bagian di atas.'
  );

  await fs.writeFile(HASIL_FILE, baris.join('\n') + '\n', 'utf8');
  tulis(`Hasil disimpan ke: ${HASIL_FILE}`);

  process.exitCode = menuError.length || pluginGagal.length || handlerGagal.length ? 1 : 0;
}

main().catch((err) => {
  console.error('Script cek menu gagal jalan:', err);
  process.exitCode = 1;
});
