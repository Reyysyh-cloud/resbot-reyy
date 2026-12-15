// Penyimpanan sesi game tebak pemain bola tanpa bergantung pada folder database
const DB_tebak_pemain_bola = {};

export function addUser(remoteJid, data) {
  DB_tebak_pemain_bola[remoteJid] = data;
}

export function removeUser(remoteJid) {
  delete DB_tebak_pemain_bola[remoteJid];
}

export function getUser(remoteJid) {
  return DB_tebak_pemain_bola[remoteJid] || null;
}

export function isUserPlaying(remoteJid) {
  return Boolean(DB_tebak_pemain_bola[remoteJid]);
}
