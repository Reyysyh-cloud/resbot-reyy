import fs from "fs";
import path from "path";
import ffmpeg from "fluent-ffmpeg";
import { tiktok } from "../../lib/scrape/tiktok.js";
import { downloadToBuffer, downloadQuotedMedia, extractLink } from "../../lib/utils.js";

function quotedText(message) {
  const ci = message?.message?.extendedTextMessage?.contextInfo ||
    message?.message?.videoMessage?.contextInfo ||
    message?.message?.imageMessage?.contextInfo ||
    message?.message?.documentMessage?.contextInfo;
  const q = ci?.quotedMessage;
  if (!q) return "";
  return [q.conversation,q.extendedTextMessage?.text,q.videoMessage?.caption,
    q.imageMessage?.caption,q.documentMessage?.caption].filter(Boolean).join("\n");
}
function ttLink(value) {
  const url=extractLink(String(value||""));
  return url && /tiktok\.com\//i.test(url) ? url : null;
}
function toMp3(input,output) {
  return new Promise((resolve,reject)=>ffmpeg(input).noVideo()
    .audioCodec("libmp3lame").audioBitrate("128k").format("mp3")
    .on("end",resolve).on("error",reject).save(output));
}
async function reply(sock,jid,msg,text) {
  return sock.sendMessage(jid,{text},{quoted:msg});
}
async function handle(sock,info) {
  const {remoteJid,message,content,prefix,command}=info;
  const link=ttLink(content)||ttLink(quotedText(message));
  let sourcePath=null, outputPath=null;
  try {
    await sock.sendMessage(remoteJid,{react:{text:"⏳",key:message.key}}).catch(()=>{});
    if(link) {
      const result=await tiktok(link);
      if(!result?.music) throw new Error("Audio TikTok tidak ditemukan.");
      const buffer=await downloadToBuffer(result.music,"mp3",{timeout:60000,retries:3});
      if(!buffer?.length) throw new Error("File audio kosong.");
      await sock.sendMessage(remoteJid,{audio:buffer,mimetype:"audio/mpeg",fileName:"tiktok.mp3",ptt:false},{quoted:message});
    } else {
      // downloadQuotedMedia mengembalikan nama file, bukan path lengkap.
      const fileName=await downloadQuotedMedia(message);
      if(!fileName) return reply(sock,remoteJid,message,
        `⚠️ Kirim link TikTok dengan ${prefix}${command} LINK atau balas video yang memiliki audio dengan ${prefix}${command}`);
      const name=path.basename(fileName);
      const candidates=[
        path.resolve(process.cwd(),"tmp",name),
        path.resolve(process.cwd(),"database","media",name)
      ];
      sourcePath=candidates.find(fs.existsSync);
      if(!sourcePath) throw new Error(`File ${name} tidak ditemukan di tmp atau database/media.`);
      const tmp=path.resolve(process.cwd(),"tmp");
      await fs.promises.mkdir(tmp,{recursive:true});
      outputPath=path.join(tmp,`tomp3_${Date.now()}_${Math.random().toString(36).slice(2,8)}.mp3`);
      await toMp3(sourcePath,outputPath);
      const buffer=await fs.promises.readFile(outputPath);
      if(!buffer.length) throw new Error("Hasil audio kosong.");
      await sock.sendMessage(remoteJid,{audio:buffer,mimetype:"audio/mpeg",fileName:"audio.mp3",ptt:false},{quoted:message});
    }
    await sock.sendMessage(remoteJid,{react:{text:"✅",key:message.key}}).catch(()=>{});
  } catch(err) {
    console.error(`[${command||"tomp3"}]`,err);
    await sock.sendMessage(remoteJid,{react:{text:"❌",key:message.key}}).catch(()=>{});
    await reply(sock,remoteJid,message,`❌ Gagal membuat audio MP3.\nDetail: ${err?.message||err}`);
  } finally {
    if(outputPath) await fs.promises.unlink(outputPath).catch(()=>{});
    if(sourcePath && sourcePath.startsWith(path.resolve(process.cwd(),"tmp")+path.sep))
      await fs.promises.unlink(sourcePath).catch(()=>{});
  }
}
export default {handle,Commands:["ttmp3","tomp3"],OnlyPremium:false,OnlyOwner:false,limitDeduction:1};
