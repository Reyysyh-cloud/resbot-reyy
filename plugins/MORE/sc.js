
import { reply } from "../../lib/utils.js";

async function handle(sock, messageInfo) {
  const { m } = messageInfo;

  const text = `╭「 𝙎𝘾𝙍𝙄𝙋𝙏 𝘼𝙐𝙏𝙊𝙍𝙀𝙎𝘽𝙊𝙏 𝙍𝙀𝙔𝙔 𝙎𝙔𝙃 」
│
│◧ ᴠᴇʀꜱɪᴏɴ : 2.0
│◧ ᴛʏᴘᴇ : ᴘʟᴜɢɪɴꜱ ᴇꜱᴍ
│◧ ꜱᴏᴜʀᴄᴇ ᴄᴏᴅᴇ ᴛᴇʀʙᴜᴋᴀ
│◧ ʜᴀʀɢᴀ : ꜰʀᴇᴇ
│◧ ꜰʀᴇᴇ ᴀᴘɪ ᴋᴇʏ
│◧ ꜰʀᴇᴇ ᴜᴘᴅᴀᴛᴇ
│◧ ʙɪꜱᴀ ʀᴜɴ ᴅɪ ᴘᴀɴᴇʟ
│◧ ᴅɪᴋᴇᴍʙᴀɴɢᴋᴀɴ ᴏʟᴇʜ 𝙍𝙀𝙔𝙔 𝙎𝙔𝙃
╰────────────────────────◧

╭「 𝘿𝙄𝙍𝙀𝘾𝙏 𝘿𝙊𝙒𝙉𝙇𝙊𝘼𝘿 」
◧ https://github.com/Reyysyh-cloud/autoresbot-publis-beta-tes-reyy/archive/refs/heads/main.zip
╰────────────────────────◧`;

  await reply(m, text);
}

export default {
  handle,
  Commands: ["sc", "script"],
  OnlyPremium: false,
  OnlyOwner: false,
};
