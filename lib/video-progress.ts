import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

export type VideoProgress={
  status:"idle"|"running"|"complete"|"error";
  phase:"video"|"finalizing"|"complete"|"error";
  label:string;
  percent:number;
  completedPages:number;
  totalPages:number;
  currentPage?:number;
  range?:string;
  updatedAt:string;
  error?:string;
  completedBatches?:number;
  totalBatches?:number;
  concurrency?:number;
  batches?:VideoBatchProgress[];
};

export type VideoBatchProgress={
  batch:number;
  startPage:number;
  endPage:number;
  range:string;
  status:"pending"|"running"|"complete"|"error";
  phase:"video"|"finalizing"|"complete"|"error";
  label:string;
  percent:number;
  completedPages:number;
  totalPages:number;
  currentPage?:number;
  error?:string;
};

const fileFor=(projectDirectory:string)=>path.join(projectDirectory,"video-progress.json");
export async function writeVideoProgress(projectDirectory:string,progress:Omit<VideoProgress,"updatedAt">){
  const file=fileFor(projectDirectory),temporary=`${file}.${randomUUID()}.tmp`;await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(temporary,`${JSON.stringify({...progress,updatedAt:new Date().toISOString()},null,2)}\n`,"utf8");await fs.rename(temporary,file);
}
export async function readVideoProgress(projectDirectory:string):Promise<VideoProgress>{
  try{return JSON.parse(await fs.readFile(fileFor(projectDirectory),"utf8")) as VideoProgress}
  catch{return {status:"idle",phase:"video",label:"等待导出视频",percent:0,completedPages:0,totalPages:0,updatedAt:new Date().toISOString()}}
}
