import { KATEGORI, ALIAS_KATEGORI, peringkat, semuaProfil } from '../../lib/econ_view.js';

const MEDALI = ['🥇', '🥈', '🥉'];

const baris = (daftar, tampil) =>
  daftar.length
    ? daftar.map((p, i) => `${MEDALI[i] || `${i + 1}.`} ${p.nama} - ${tampil(p)}`).join('\n')
    : '_Belum ada data._';

async function handle(sock, messageInfo) {
  const { remoteJid, message, content, prefix, command } = messageInfo;
  const balas = (text) => sock.sendMessage(remoteJid, { text }, { quoted: message });

  const arg = String(content || '').trim().toLowerCase();
  const semua = semuaProfil();

  if (!arg) {
    let t = `🏅 *PERINGKAT RESBOT*\n\n`;
    for (const [k, [judul, , tampil]] of Object.entries(KATEGORI)) {
      t += `*${judul}*\n${baris(peringkat(k, 3, semua), tampil)}\n\n`;
    }
    return balas(t + `_Detail 10 teratas: ${prefix + command} ${Object.keys(KATEGORI).join(' | ')}_`);
  }

  const k = ALIAS_KATEGORI[arg] || arg;
  if (!KATEGORI[k]) return balas(`⚠️ _Kategori tidak dikenal._\n_Pilihan: ${Object.keys(KATEGORI).join(', ')}_`);
  const [judul, , tampil] = KATEGORI[k];
  return balas(`🏅 *PERINGKAT ${judul.toUpperCase()}* (Top 10)\n\n${baris(peringkat(k, 10, semua), tampil)}`);
}

export default { handle, Commands: ['peringkat', 'ranking'], OnlyPremium: false, OnlyOwner: false };
