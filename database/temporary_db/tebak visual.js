const DB_tebak_visual = {};

function addUser(remoteJid, data) {
  DB_tebak_visual[remoteJid] = data;
}

function removeUser(remoteJid) {
  const data = DB_tebak_visual[remoteJid];
  if (data?.timers) data.timers.forEach((t) => clearTimeout(t));
  delete DB_tebak_visual[remoteJid];
}

function getUser(remoteJid) {
  return DB_tebak_visual[remoteJid] || null;
}

function isUserPlaying(remoteJid) {
  return Boolean(DB_tebak_visual[remoteJid]);
}

export { DB_tebak_visual, addUser, removeUser, getUser, isUserPlaying };
