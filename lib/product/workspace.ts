import {dataPath} from "../runtime-paths";
import fs from "node:fs/promises";
import path from "node:path";
import type { Project } from "../types";
import { artifactManifest } from "./artifacts";
import { skillCatalog,readSkill,agentInstructions } from "./skills";
import { safeId } from "../external-agent/contracts";
export async function prepareAgentWorkspace(project:Project,provider:string){
  const workspace=dataPath("agent-workspaces",safeId.parse(project.id),safeId.parse(provider)),skillDirectory=path.join(workspace,".agents","skills");
  await fs.mkdir(workspace,{recursive:true});await fs.rm(skillDirectory,{recursive:true,force:true});await fs.mkdir(skillDirectory,{recursive:true});
  const catalog=await skillCatalog(project,provider),manifest=artifactManifest(project);
  for(const skill of catalog.skills.filter(s=>s.enabled)){const folder=path.join(skillDirectory,safeId.parse(skill.id));await fs.mkdir(folder,{recursive:true});await fs.writeFile(path.join(folder,"SKILL.md"),(await readSkill(project,provider,skill.id)).content);}
  await fs.writeFile(path.join(workspace,"AGENT-SYSTEM.md"),await agentInstructions(project,provider));
  await fs.writeFile(path.join(workspace,"product.json"),JSON.stringify({product:"MOOCER",schemaVersion:2,projectId:project.id,provider,artifacts:manifest.artifacts.map(({content,...a})=>({...a,contentAvailable:!!content})),skills:catalog.skills.filter(s=>s.enabled),transport:"The host supplies the moocer MCP server for this session. Never copy its ephemeral token."},null,2));
  await fs.writeFile(path.join(workspace,"START-HERE.md"),`# MOOCER Agent 工作区\n\n课程：${project.title}\n\n宿主固定规则见 AGENT-SYSTEM.md；它与当前课程数据分开管理。\n\n先调用 product_describe 发现最新产物、Skill和工具，再按需用 artifact_read、course_context、course_pages 读取。配置的 Skill 已放在 .agents/skills；参考资料通过 skill_read 读取。\n\nanalysis、preview、final 是右侧三个产物。artifact_select 控制右侧展示。内容与媒体任务只能通过工具提交提案并由用户确认，不能直接改本目录或原项目文件绕过应用。\n\nproduct.json 是启动时摘要；正式内容以工具返回的数据为准。当前目录只是 Agent 的工作上下文，不是课程数据的写入接口。\n`);
  return workspace;
}
