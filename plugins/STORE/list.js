import { proto } from "zapo-js";
import { getDataByGroupId } from "../../lib/list.js";
import { applyTemplate } from "../../database/templates/list.js";
import { getGroupMetadata } from "../../lib/cache.js";
import { checkMessage } from "../../lib/participants.js";
import fs from "fs/promises";

import {
  sendMessageWithMention,
  getCurrentTime,
  getCurrentDate,
  getGreeting,
  getHari,
} from "../../lib/utils.js";

async function handle(sock, messageInfo) {
  const { remoteJid, isGroup, sender, message, content, senderType, prefix } =
    messageInfo;

  let idList = remoteJid;

  if (!isGroup) {
    idList = "owner";
  } else {
  }

  const first_checksetlist = await checkMessage(remoteJid, "setlist");

  let defaultLIst = 1;
  const result = await checkMessage(remoteJid, "templatelist");

  if (result) {
    defaultLIst = result;
  }

  let nameGrub = "";
  let size = "";
  let desc = "";

  if (isGroup) {
    const groupMetadata = await getGroupMetadata(sock, remoteJid);
    nameGrub = groupMetadata.subject || "";
    size = groupMetadata.size || "";
    desc = groupMetadata.desc || "";
  }

  try {
    const currentList = await getDataByGroupId(idList);

    if (!currentList || !currentList.list) {
      await sock.sendMessage(remoteJid, {
        text: "_Tidak Ada List Di Grup Ini, silakan ketik *addlist* untuk membuat baru_\n\n_Hanya *admin* yang dapat menambah / menghapus list_",
      });
      return;
    }

    if (Object.keys(currentList.list).length === 0) {
      await sock.sendMessage(remoteJid, {
        text: "_Tidak Ada List Di Grup Ini, silakan ketik *addlist* untuk membuat baru_\n\n_Hanya *admin* yang dapat menambah / menghapus list_",
      });
      return;
    }

    const keywordList = Object.keys(currentList.list).sort();

    const keywordList2 = keywordList;

    const firstElement =
      content > 0 && content <= keywordList.length
        ? keywordList[content - 1]
        : false;

    if (!firstElement) {
      const data = {
        name: `@${sender.split("@")[0]}`,
        date: getCurrentDate(),
        day: getHari(),
        desc: desc,
        group: nameGrub,
        greeting: getGreeting(),
        size: size,
        time: `${getCurrentTime()} WIB`,
        list: [...keywordList],
      };

      if (first_checksetlist) {

        let lines = first_checksetlist.split("\n");
        let formattedList = [];

        for (let line of lines) {
          if (line.includes("@x")) {
            let template = line.replace("@x", "").trim();
            let listItems = keywordList2
              .map((item) => `${template} ${item}`)
              .join("\n");
            formattedList.push(listItems);
          } else {
            formattedList.push(line);
          }
        }

        let message2 = formattedList.join("\n");

        message2 = message2
          .replace(/@name/g, data.name)
          .replace(/@date/g, data.date)
          .replace(/@day/g, data.day)
          .replace(/@desc/g, data.desc)
          .replace(/@group/g, data.group)
          .replace(/@greeting/g, data.greeting)
          .replace(/@size/g, data.size)
          .replace(/@time/g, data.time);

        const hasil = await sendMessageWithMention(
          sock,
          remoteJid,
          message2,
          message,
          senderType
        );
        await sendPilihList(sock, remoteJid, keywordList, prefix);
        return hasil;
      }

      const finalMessage = applyTemplate(defaultLIst, data);
      const hasil = await sendMessageWithMention(
        sock,
        remoteJid,
        finalMessage,
        message,
        senderType
      );
      await sendPilihList(sock, remoteJid, keywordList, prefix);
      return hasil;
    }

    const dataList = currentList.list[firstElement];

    if (!dataList?.content) {
      return await sock.sendMessage(remoteJid, {
        text: "_Tidak Ada List ditemukan_",
      });
    }

    const { text, media } = dataList.content;

    if (media) {
      const buffer = await getMediaBuffer(media);
      if (buffer) {
        await sendMediaMessage(sock, remoteJid, buffer, text, message);
      } else {
        console.error(`Media not found or failed to read: ${media}`);
      }
    } else {
      await sendMessageWithMention(sock, remoteJid, text, message, senderType);
    }
  } catch (error) {
    console.error(error);
  }
}

const BARIS_PER_BAGIAN = 10;
const MAKS_BAGIAN = 10;

async function sendPilihList(sock, remoteJid, keywordList, prefix) {
  try {
    const awalan = prefix || ".";

    const rows = keywordList
      .slice(0, BARIS_PER_BAGIAN * MAKS_BAGIAN)
      .map((keyword, index) => ({
        title: keyword.length > 24 ? `${keyword.slice(0, 21)}...` : keyword,
        description: `Lihat isi list ${keyword}`,
        rowId: `${awalan}list ${index + 1}`,
      }));

    if (!rows.length) return;

    const sections = [];
    for (let i = 0; i < rows.length; i += BARIS_PER_BAGIAN) {
      const akhir = Math.min(i + BARIS_PER_BAGIAN, rows.length);
      sections.push({
        title: rows.length > BARIS_PER_BAGIAN ? `List ${i + 1} - ${akhir}` : "Daftar List",
        rows: rows.slice(i, akhir),
      });
    }

    const keterangan =
      keywordList.length > rows.length
        ? `Menampilkan ${rows.length} dari ${keywordList.length} list. Sisanya ketik ${awalan}list <nomor>`
        : "Ketuk tombol di bawah untuk memilih list";

    try {
      await sock.sendMessage(remoteJid, {
        viewOnceMessage: {
          message: {
            interactiveMessage: {
              body: { text: keterangan },
              footer: { text: `Resbot ${global.version}` },
              nativeFlowMessage: {
                buttons: [
                  {
                    name: "single_select",
                    buttonParamsJson: JSON.stringify({
                      title: "Pilih List",
                      sections: sections.map((bagian) => ({
                        title: bagian.title,
                        rows: bagian.rows.map((baris) => ({
                          header: "",
                          title: baris.title,
                          description: baris.description,
                          id: baris.rowId,
                        })),
                      })),
                    }),
                  },
                ],
              },
            },
          },
        },
      });
      return;
    } catch (error) {
      console.warn(
        "[LIST] Menu native flow ditolak, mencoba bentuk list lama:",
        error?.message || error,
      );
    }

    await sock.sendMessage(remoteJid, {
      listMessage: {
        title: "Daftar List",
        description: keterangan,
        buttonText: "Pilih List",
        footerText: `Resbot ${global.version}`,
        listType: proto.Message.ListMessage.ListType.SINGLE_SELECT,
        sections,
      },
    });
  } catch (error) {
    console.warn("[LIST] Menu Pilih List gagal dikirim:", error?.message || error);
  }
}

async function getMediaBuffer(mediaFileName) {
  const filePath = `./database/media/${mediaFileName}`;
  try {
    return await fs.readFile(filePath);
  } catch (error) {
    console.error(`Failed to read media file: ${filePath}`, error);
    return null;
  }
}

async function sendMediaMessage(sock, remoteJid, buffer, caption, quoted) {
  try {
    await sock.sendMessage(remoteJid, { image: buffer, caption }, { quoted });
  } catch (error) {
    console.error("Failed to send media message:", error);
  }
}

export default {
  handle,
  Commands: ["list"],
  OnlyPremium: false,
  OnlyOwner: false,
};
