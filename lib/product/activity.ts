import {dataPath} from "../runtime-paths";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import { safeId } from "../external-agent/contracts";
const file=(id:string)=>dataPath("projects",safeId.parse(id),"agent-activity.jsonl");
export async function recordActivity(projectId:string,provider:string,tool:string,status:"completed"|"failed",summary:string){await fs.appendFile(file(projectId),JSON.stringify({id:crypto.randomUUID(),provider,tool,status,summary:summary.slice(0,400),createdAt:new Date().toISOString()})+"\n");}
export async function readActivity(projectId:string,limit=20){try{return (await fs.readFile(file(projectId),"utf8")).trim().split("\n").filter(Boolean).slice(-Math.min(100,limit)).map(line=>JSON.parse(line));}catch{return [];}}
