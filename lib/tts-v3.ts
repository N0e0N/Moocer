import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import WebSocket from "ws";
import { loadBackendEnv } from "./env";

const MESSAGE={fullServerResponse:0x9,audioOnlyServer:0xb,error:0xf};
const SESSION_FINISHED=152;
type TtsV3Options={speakerId?:string;speechRate?:number;pitchRate?:number;loudnessRate?:number};

function clientRequest(payload:Buffer){
  const header=Buffer.from([0x11,0x10,0x10,0x00]),size=Buffer.alloc(4);size.writeUInt32BE(payload.length);
  return Buffer.concat([header,size,payload]);
}

function readSizedString(data:Buffer,state:{offset:number}){
  if(state.offset+4>data.length)return "";
  const size=data.readUInt32BE(state.offset);state.offset+=4;
  const value=data.subarray(state.offset,state.offset+size).toString("utf8");state.offset+=size;return value;
}

function parseMessage(data:Buffer){
  if(data.length<8)throw new Error("TTS V3 返回了无效数据包。");
  const headerBytes=(data[0]&0x0f)*4,type=data[1]>>4,flag=data[1]&0x0f,state={offset:headerBytes};let event=0,errorCode=0;
  if((type===MESSAGE.fullServerResponse||type===MESSAGE.audioOnlyServer)&&(flag===1||flag===3))state.offset+=4;
  else if(type===MESSAGE.error){errorCode=data.readUInt32BE(state.offset);state.offset+=4}
  if(flag===4){
    event=data.readInt32BE(state.offset);state.offset+=4;
    if(event===50||event===51||event===52)readSizedString(data,state);else readSizedString(data,state);
  }
  if(state.offset+4>data.length)return {type,event,errorCode,payload:Buffer.alloc(0)};
  const size=data.readUInt32BE(state.offset);state.offset+=4;
  return {type,event,errorCode,payload:data.subarray(state.offset,state.offset+size)};
}

function parseToneFidelity(value:string|undefined){
  if(!value?.trim())return undefined;
  if(value.toLowerCase()==="true"||value.toLowerCase()==="false")return value.toLowerCase()==="true";
  const number=Number(value);return Number.isFinite(number)?number:undefined;
}

export async function synthesizeV3(text:string,output:string,options:TtsV3Options={}){
  const env=loadBackendEnv(),url=env.VOLCENGINE_AUDIO_WS_URL,key=env.VOLCENGINE_AUDIO_API_KEY,resourceId=env.VOLCENGINE_AUDIO_RESOURCE_ID,speaker=options.speakerId?.trim()||env.VOLCENGINE_AUDIO_SPEAKER;
  if(!url||!key||!resourceId||!speaker)throw new Error("backend.env 中缺少 TTS V3 WebSocket 配置。");
  if(!text.trim())throw new Error("TTS V3 的纯口播文本为空。");
  const audioParams:Record<string,string|number|boolean>={format:"mp3",sample_rate:Number(env.VOLCENGINE_AUDIO_SAMPLE_RATE||48000),bit_rate:Number(env.VOLCENGINE_AUDIO_BIT_RATE||160000),speech_rate:Math.round(options.speechRate??Number(env.VOLCENGINE_AUDIO_SPEECH_RATE||0)),loudness_rate:Math.round(options.loudnessRate??Number(env.VOLCENGINE_AUDIO_LOUDNESS_RATE||0))};
  if(options.pitchRate)audioParams.pitch_rate=Math.round(options.pitchRate);
  const fidelity=parseToneFidelity(env.VOLCENGINE_AUDIO_TONE_FIDELITY);if(fidelity!==undefined)audioParams.tone_fidelity=fidelity;
  const reqParams:Record<string,unknown>={text,speaker,audio_params:audioParams};if(env.VOLCENGINE_AUDIO_REQUEST_MODEL?.trim())reqParams.model=env.VOLCENGINE_AUDIO_REQUEST_MODEL.trim();
  const requestId=randomUUID(),payload=Buffer.from(JSON.stringify({user:{uid:randomUUID()},req_params:reqParams}));
  const audio=await new Promise<Buffer>((resolve,reject)=>{
    const chunks:Buffer[]=[],socket=new WebSocket(url,{headers:{"X-Api-Key":key,"X-Api-Resource-Id":resourceId,"X-Api-Request-Id":requestId,"X-Control-Require-Usage-Tokens-Return":"text_words"},handshakeTimeout:30000,maxPayload:32*1024*1024});
    const timeout=setTimeout(()=>{socket.terminate();reject(new Error("TTS V3 生成超时。"))},300000);
    const fail=(error:unknown)=>{clearTimeout(timeout);reject(error instanceof Error?error:new Error(String(error)))};
    socket.once("error",fail);
    socket.on("open",()=>socket.send(clientRequest(payload)));
    socket.on("message",raw=>{
      try{
        const message=parseMessage(Buffer.isBuffer(raw)?raw:Buffer.from(raw as ArrayBuffer));
        if(message.type===MESSAGE.error){fail(new Error(`TTS V3 错误 ${message.errorCode}：${message.payload.toString("utf8")}`));socket.close();return}
        if(message.type===MESSAGE.audioOnlyServer&&message.payload.length)chunks.push(message.payload);
        if(message.type===MESSAGE.fullServerResponse&&message.event===SESSION_FINISHED){clearTimeout(timeout);const result=Buffer.concat(chunks);if(!result.length){fail(new Error("TTS V3 没有返回音频。"));return}resolve(result);socket.close()}
      }catch(error){fail(error);socket.close()}
    });
    socket.on("close",()=>{clearTimeout(timeout)});
  });
  await fs.writeFile(output,audio);
  return {bytes:audio.length,requestId,resourceId,speaker,model:env.VOLCENGINE_AUDIO_REQUEST_MODEL||""};
}
