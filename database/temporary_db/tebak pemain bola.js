const DB_tebak_pemain_bola = {};

function addUser(remoteJid, data) {
  DB_tebak_pemain_bola[remoteJid] = data;
}

function removeUser(remoteJid) {
  delete DB_tebak_pemain_bola[remoteJid];
}

function getUser(remoteJid) {
  return DB_tebak_pemain_bola[remoteJid] || null;
}

function isUserPlaying(remoteJid) {
  return Boolean(DB_tebak_pemain_bola[remoteJid]);
}

export { DB_tebak_pemain_bola, addUser, removeUser, getUser, isUserPlaying };
