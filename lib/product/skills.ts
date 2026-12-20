import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { Project } from "../types";
import { skillConfigSchema,type AgentConfiguration } from "./schemas";
const entry=z.object({id:z.string(),name:z.string(),description:z.string(),required:z.boolean().optional(),category:z.string(),tools:z.array(z.string()).default([]),stages:z.array(z.string()),file:z.string(),references:z.array(z.object({id:z.string(),file:z.string()}))});
export async function skillRegistry(){return z.object({version:z.number(),skills:z.array(entry),defaultEnabled:z.array(z.string())}).parse(JSON.parse(await fs.readFile(path.join(process.cwd(),"skills","registry.json"),"utf8")));}
export async function validateSkillConfig(input:unknown){const config=skillConfigSchema.parse(input),registry=await skillRegistry(),known=new Set(registry.skills.map(s=>s.id));for(const id of [...config.enabled,...Object.values(config.byProvider).flatMap(v=>v||[])])if(!known.has(id))throw new Error(`未知 Skill：${id}`);config.enabled=[...new Set([...registry.skills.filter(s=>s.required).map(s=>s.id),...config.enabled])];return config;}
export async function skillCatalog(project:Project,provider="codex"){
  const registry=await skillRegistry(),config:AgentConfiguration=project.agentConfig||{enabled:registry.defaultEnabled,byProvider:{}};
  const selected=provider==="codex"||provider==="workbuddy"||provider==="acp"?config.byProvider[provider]||config.enabled:config.enabled;
  return {version:registry.version,config,skills:registry.skills.map(({file,references,...s})=>({...s,enabled:!!s.required||selected.includes(s.id),references:references.map(r=>({id:r.id})),path:file}))};
}
export async function readSkill(project:Project,provider:string,id:string,reference?:string){
  const catalog=await skillCatalog(project,provider),selected=catalog.skills.find(s=>s.id===id);
  if(!selected||!selected.enabled)throw new Error("该 Skill 未为当前 Agent 启用，请在界面配置。");
  const registry=await skillRegistry(),skill=registry.skills.find(s=>s.id===id)!;
  const file=reference?skill.references.find(r=>r.id===reference)?.file:skill.file;
  if(!file)throw new Error("不存在的 Skill 参考资料。");
  return {id,reference,content:(await fs.readFile(path.join(process.cwd(),file),"utf8")).slice(0,50000),references:skill.references.map(r=>({id:r.id}))};
}
export async function agentInstructions(project:Project,provider:string){
  const core=await readSkill(project,provider,"moocer-course-agent"),catalog=await skillCatalog(project,provider);
  const system=await fs.readFile(path.join(process.cwd(),"prompts","moocer-agent.system.md"),"utf8");
  return `${system}\n\n## 产品操作 Skill\n${core.content}\n\n## 已配置的 Skill\n${catalog.skills.filter(s=>s.enabled).map(s=>`- ${s.id}: ${s.description}；产物=${s.stages.join("/")||"无"}；工具=${s.tools.join(",")||"无"}`).join("\n")}\n按任务调用 skill_read 加载需要的 Skill 与参考资料，不要假定禁用的 Skill 已生效。Skill 和产物接口对所有 Agent 使用相同的数据契约。`;
}
