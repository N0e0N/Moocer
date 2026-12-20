import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { synthesizeV3 } from "./tts-v3";
import { loadBackendEnv } from "./env";

const LOUDNESS_TARGET={integrated:-16,truePeak:-1.5,range:11};
const MP3_COMPENSATED_TARGET=-15.55;
type ProcessOutput={stdout:string;stderr:string};

function runWithOutput(command:string,args:string[],cwd?:string,signal?:AbortSignal){return new Promise<ProcessOutput>((resolve,reject)=>{const p=spawn(command,args,{cwd,detached:!!signal});let stdout="",stderr="",aborted=false;const abort=()=>{aborted=true;try{if(p.pid)process.kill(-p.pid,"SIGTERM");else p.kill("SIGTERM")}catch{p.kill("SIGTERM")}};if(signal?.aborted)abort();else signal?.addEventListener("abort",abort,{once:true});p.stdout.on("data",data=>stdout+=data);p.stderr.on("data",data=>stderr+=data);p.on("error",reject);p.on("close",code=>{signal?.removeEventListener("abort",abort);if(aborted){reject(new Error("操作已取消"));return}if(code===0)resolve({stdout,stderr});else reject(new Error(stderr.slice(-2400)||`${command} 失败`))});});}

export type VoiceOptions={role?:string;speakerId?:string;speechRate?:number;pitchRate?:number;loudnessRate?:number};
export async function synthesize(text:string,output:string,_direction?:string,options:VoiceOptions={}){
  let last="未知错误",activeOptions={...options};
  for(let attempt=1;attempt<=3;attempt++){
    const raw=`${output}.source.mp3`;
    try{await synthesizeV3(text,raw,activeOptions);return await normalizeAudio(raw,output)}catch(error){last=error instanceof Error?error.message:String(error);const fallback=loadBackendEnv().VOLCENGINE_AUDIO_SPEAKER?.trim();if(last.includes("resource ID is mismatched with speaker")&&fallback&&activeOptions.speakerId!==fallback)activeOptions={...activeOptions,speakerId:fallback}}finally{await fs.rm(raw,{force:true})}
    if(attempt<3)await new Promise(r=>setTimeout(r,attempt*1500));
  }
  throw new Error(`TTS V3 音频生成失败：${last}`);
}
export async function run(command:string,args:string[],cwd?:string,signal?:AbortSignal){return (await runWithOutput(command,args,cwd,signal)).stdout;}
export async function probe(file:string){const out=await run("ffprobe",["-v","error","-show_entries","format=duration","-of","default=nw=1:nk=1",file]);return Number(out.trim());}
async function measureLoudness(input:string){
  const target=`I=${LOUDNESS_TARGET.integrated}:TP=${LOUDNESS_TARGET.truePeak}:LRA=${LOUDNESS_TARGET.range}`,analysis=await runWithOutput("ffmpeg",["-hide_banner","-nostats","-i",input,"-vn","-af",`loudnorm=${target}:print_format=json`,"-f","null","-"]);
  const report=[...analysis.stderr.matchAll(/\{\s*"input_i"[\s\S]*?\}/g)].at(-1)?.[0];
  return report?JSON.parse(report) as Record<string,string>:null;
}
export async function normalizeAudio(input:string,output:string){
  const stage=`${output}.loudness.wav`,target=`I=-15.5:TP=${LOUDNESS_TARGET.truePeak}:LRA=${LOUDNESS_TARGET.range}`;
  try{
    await run("ffmpeg",["-y","-i",input,"-vn","-af",`acompressor=threshold=0.08:ratio=3:attack=15:release=180:makeup=3,loudnorm=${target}:linear=false`,"-ac","1","-ar","48000","-c:a","pcm_s16le",stage]);
    const measured=await measureLoudness(stage),integrated=Number(measured?.input_i),gain=Number.isFinite(integrated)?MP3_COMPENSATED_TARGET-integrated:0;
    await run("ffmpeg",["-y","-i",stage,"-vn","-af",`volume=${gain.toFixed(2)}dB,alimiter=limit=0.79:attack=5:release=50:level=false`,"-ac","1","-ar","48000","-c:a","libmp3lame","-b:a","160k",output]);
    return probe(output);
  }finally{await fs.rm(stage,{force:true})}
}
export async function denoiseRecording(input:string,output:string){
  const denoised=`${output}.denoised.wav`,filters=[
    "highpass=f=70",
    "afftdn=nr=10:nf=-45:tn=1:gs=5",
    "lowpass=f=15000"
  ].join(",");
  try{
    await run("ffmpeg",["-y","-i",input,"-vn","-af",filters,"-ac","1","-ar","48000","-c:a","pcm_s16le",denoised]);
    return await normalizeAudio(denoised,output);
  }finally{await fs.rm(denoised,{force:true})}
}
export async function concatAudio(files:string[],output:string){const list=path.join(path.dirname(output),"audio-list.txt");await fs.writeFile(list,files.map(f=>`file '${f.replace(/'/g,"'\\''")}'`).join("\n"));await run("ffmpeg",["-y","-f","concat","-safe","0","-i",list,"-c:a","aac","-b:a","192k",output]);}
