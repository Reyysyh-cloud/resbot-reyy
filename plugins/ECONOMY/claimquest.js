import { claimQuestReward } from '../../lib/resbot_econ.js';

const plugin = {
  command: ['claimquest'],
  help: ['claimquest [daily/weekly] [id]'],
  tags: ['economy'],
  run: async (m, { conn, args }) => {
    const type = args[0]?.toLowerCase();
    const questId = args[1];

    if (!type || !questId || !['daily', 'weekly'].includes(type)) {
      return m.reply(`❌ Format salah!\nContoh: \`.claimquest daily harvest_10_carrot\``);
    }

    const res = claimQuestReward(m.sender, questId, type === 'weekly');
    if (!res.ok) {
      if (res.reason === 'quest_not_found') return m.reply('❌ Quest tidak ditemukan.');
      if (res.reason === 'not_completed') return m.reply('❌ Quest belum diselesaikan.');
      if (res.reason === 'already_claimed') return m.reply('❌ Hadiah quest sudah pernah diklaim.');
      if (res.reason === 'quest_expired') return m.reply('❌ Quest sudah kadaluarsa atau berganti periode.');
      return m.reply(`❌ Gagal klaim hadiah: ${res.reason}`);
    }

    return m.reply(`🎉 **HADIAH QUEST BERHASIL DIKLAIM!**\n\n💰 Money: +${res.reward.money || 0}\n💎 Diamond: +${res.reward.diamond || 0}\n✨ XP: +${res.reward.xp || 0}`);
  }
};

// Adaptor: plugin ini ditulis gaya `command`/`run(m, ...)`, bot ini memanggil `Commands`/`handle(sock, messageInfo)`.
export default {
  Commands: plugin.command,
  OnlyPremium: false,
  OnlyOwner: false,
  async handle(sock, messageInfo) {
    const { remoteJid, message, senderLid, prefix, command, content } = messageInfo;
    const text = String(content || '').trim();
    const m = {
      sender: senderLid,
      reply: (teks) => sock.sendMessage(remoteJid, { text: teks }, { quoted: message }),
    };
    return plugin.run(m, {
      conn: sock,
      command,
      args: text ? text.split(/\s+/) : [],
      text,
      usedPrefix: prefix,
    });
  },
};
