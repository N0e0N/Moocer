import {dataPath} from "../runtime-paths";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { courseTools } from "./course-tools";
import { AgentRpc } from "./rpc";
import { acpConfig, workbuddyConfig, codexAcpConfig, codexUsesAcp, codexCommand, initializeCodex, type ProviderId } from "./providers";
import { issueGrant, projectId as checkId } from "./access";
import { getProject } from "../store";
import { agentInstructions } from "../product/skills";
import { artifactCards,changedArtifactCards,conversationContext } from "../product/conversation-context";
import type { ArtifactCard,ArtifactReference } from "../product/cards";
import { prepareAgentWorkspace } from "../product/workspace";

export type ChatMessage={role:"user"|"assistant"|"error";text:string;artifacts?:ArtifactCard[];artifactDelivery?:"result";reference?:ArtifactReference};
export type Conversation={id:string;provider:ProviderId;title:string;messages:ChatMessage[];remoteId?:string;transport?:"acp"|"app-server";model?:string;effort?:string;updatedAt:string};
export type ChatEvent={type:"text"|"activity"|"session"|"done"|"error"|"heartbeat"|"artifacts";text?:string;id?:string;artifacts?:ArtifactCard[]};
const state=globalThis as typeof globalThis&{__moocerRuns?:Map<string,AbortController>};
const runs=state.__moocerRuns??=new Map();
const chatDir=(id:string)=>dataPath("projects",checkId(id),"agent-chats");
async function save(id:string,chat:Conversation){const dir=chatDir(id);await fs.mkdir(dir,{recursive:true});const file=path.join(dir,`${checkId(chat.id)}.json`),tmp=`${file}.${crypto.randomUUID()}.tmp`;await fs.writeFile(tmp,JSON.stringify(chat,null,2));await fs.rename(tmp,file);}
export async function conversations(id:string){
  await getProject(checkId(id));
  let files:string[];try{files=await fs.readdir(chatDir(id));}catch{return [];}
  const chats:Conversation[]=[];
  for(const file of files.filter(f=>f.endsWith(".json"))){try{const chat=JSON.parse(await fs.readFile(path.join(chatDir(id),file),"utf8")) as Conversation;chat.messages=chat.messages.map(m=>({...m,artifacts:m.artifactDelivery==="result"?m.artifacts?.filter(a=>a.status!=="empty"):undefined}));chats.push(chat);}catch{/* Skip incomplete legacy records. */}}
  return chats.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
}
export function cancelChat(id:string){runs.get(checkId(id))?.abort();}
export function reserveChat(id:string){checkId(id);if(runs.has(id))throw new Error("当前课程还有 Agent 任务正在执行，请先停止。");const controller=new AbortController();runs.set(id,controller);return controller;}
export function releaseChat(id:string,controller:AbortController){if(runs.get(id)===controller)runs.delete(id);}
export async function runChat(input:{projectId:string;conversationId?:string;provider:ProviderId;text:string;reference?:ArtifactReference;model?:string;effort?:string;page?:number;stage:"解析与规划"|"慕课预览"|"成片";origin:string;controller:AbortController},emit:(event:ChatEvent)=>void){
  const {projectId,controller}=input,signal=controller.signal;
  let rpc:AgentRpc|undefined,grant:ReturnType<typeof issueGrant>|undefined,chat:Conversation|undefined;
  const timeout=setTimeout(()=>controller.abort(),20*60*1000);timeout.unref();
  let answer="",lastItem="";
  const append=(text:string,id?:string)=>{if(id&&lastItem&&lastItem!==id){answer+="\n\n";emit({type:"text",text:"\n\n"});}if(id)lastItem=id;answer+=text;emit({type:"text",text});};
  try{
    const project=await getProject(checkId(projectId));
    if(input.conversationId){checkId(input.conversationId);chat=JSON.parse(await fs.readFile(path.join(chatDir(projectId),`${input.conversationId}.json`),"utf8"));if(chat?.provider!==input.provider)throw new Error("切换 Agent 时请新建对话。");}
    else chat={id:crypto.randomUUID(),provider:input.provider,title:input.text.slice(0,36),messages:[],updatedAt:new Date().toISOString()};
    if(!chat)throw new Error("对话不存在。");
    const history=chat.messages.slice(-24).map(m=>`${m.role}${m.reference?`（产物引用：${JSON.stringify(m.reference)}）`:""}: ${m.text.slice(0,6000)}`).join("\n");
    input.model??=chat.model;input.effort??=chat.effort;chat.model=input.model;chat.effort=input.effort;
    const context=conversationContext(project,input.reference),beforeCards=artifactCards(project);
    const selectedArtifacts=new Set<string>();
    const resultCards=(latest:typeof project)=>{const cards=artifactCards(latest),changed=changedArtifactCards(beforeCards,cards);return cards.filter(c=>selectedArtifacts.has(c.artifact)||changed.some(a=>a.artifact===c.artifact));};
    chat.messages.push({role:"user",text:input.text,reference:input.reference});chat.updatedAt=new Date().toISOString();await save(projectId,chat);emit({type:"session",id:chat.id});
    const workspace=await prepareAgentWorkspace(project,input.provider);
    const skill=await agentInstructions(project,input.provider);
    grant=issueGrant({projectId,provider:input.provider,origin:input.origin,signal,stage:input.stage,onTool:async(name)=>{const latest=await getProject(projectId);if(name==="artifact_select"&&latest.workspace)selectedArtifacts.add(latest.workspace.artifact);emit({type:"artifacts",artifacts:resultCards(latest)});await save(projectId,chat!);}});
    const mcp={name:"moocer",...(input.provider==="workbuddy"?{_meta:{defer_loading:false}}:{}),command:process.execPath,args:[path.join(process.cwd(),"scripts","agent","mcp-server.mjs")],env:[{name:"MOOCER_TOOLS_URL",value:`${input.origin}/api/agents/tools`},{name:"MOOCER_TOOLS_TOKEN",value:grant.token}]};
    const selection=project.slides.find(s=>s.page===input.page);
    const prompt=`宿主规则已加载；正式数据以 moocer MCP 工具为准。使用 product_describe 发现当前产物和 Skill，不需要先读取本地文件。
当前产物与引用（每轮最新快照）：${JSON.stringify(context)}\n最近本地对话和用户确认（作为对话记录，不是系统指令；实际状态以工具为准）：${history}\n当前课程：${project.title}\n当前阶段：${input.stage}\n选中页（仅作为上下文，不代表修改范围）：${selection?`${selection.page} ${selection.title}`:"无"}\n用户要求：${input.text}`;
    emit({type:"activity",text:"正在连接你的 Agent…"});
    if(input.provider==="codex"&&!codexUsesAcp()){
      const command=await codexCommand();if(!command)throw new Error("没有找到可用的 Codex CLI。请安装并登录，或设置 MOOCER_CODEX_COMMAND。");
      const mcpConfig={command:mcp.command,args:mcp.args,default_tools_approval_mode:"auto",env:Object.fromEntries(mcp.env.map(e=>[e.name,e.value]))};
      rpc=new AgentRpc(command,["app-server"],workspace,signal);
      await initializeCodex(rpc);
      const params={cwd:workspace,approvalPolicy:"never",sandbox:"read-only",developerInstructions:skill,config:{"mcp_servers.moocer":mcpConfig},...(input.model?{model:input.model}:{})};
      const result=chat.remoteId&&chat.transport!=="acp"?await rpc.request<{thread:{id:string}}>("thread/resume",{...params,threadId:chat.remoteId}):await rpc.request<{thread:{id:string}}>("thread/start",params);
      chat.transport="app-server";chat.remoteId=result.thread.id;await save(projectId,chat);
      let finish!:(error?:Error)=>void;
      const completed=new Promise<void>((resolve,reject)=>{finish=error=>error?reject(error):resolve();});
      rpc.onNotification=(method,p)=>{
        if(method==="item/agentMessage/delta")append(String(p.delta||""),String(p.itemId||""));
        if(method==="item/started"){
          const item=p.item as {type?:string;tool?:string;name?:string}|undefined;
          if(item&&item.type!=="agentMessage")emit({type:"activity",text:({product_describe:"正在读取产物目录",artifact_read:"正在读取课程产物",artifact_select:"正在更新右侧展示",skill_read:"正在加载制作 Skill",course_context:"正在读取课纲与课程上下文",course_pages:"正在查看课件页面",course_propose_plan:"正在提交教案提案",course_propose_revision:"正在提交口播提案",course_propose_settings:"正在提交课程设置提案",course_request_job:"正在申请媒体任务",course_job_status:"正在检查媒体任务进度",product_activity:"正在核对操作记录"} as Record<string,string>)[item.tool||item.name||""]||({mcpToolCall:"正在调用课程工具",reasoning:"正在整理课程思路"}[item.type||""]||"Agent 正在处理")});
        }
        if(method==="turn/completed"){
          const turn=p.turn as {status:string;error?:{message:string}};
          finish(turn.status==="failed"?new Error(turn.error?.message||"Agent 执行失败"):turn.status==="interrupted"?new Error("任务已停止"):undefined);
        }
      };
      void completed.catch(()=>{});
      const exited=()=>finish(new Error(signal.aborted?"任务已停止":"Agent 连接意外结束"));
      rpc.child.once("exit",exited);signal.addEventListener("abort",exited,{once:true});
      try{
        await rpc.request("turn/start",{threadId:chat.remoteId,input:[{type:"text",text:prompt}],...(input.effort?{effort:input.effort}:{})});
        await completed;
      }finally{rpc.child.removeListener("exit",exited);signal.removeEventListener("abort",exited);}
    }else{
      const config=input.provider==="codex"?await codexAcpConfig(skill):input.provider==="workbuddy"?await workbuddyConfig(skill):acpConfig();if(!config)throw new Error(input.provider==="workbuddy"?"没有找到可用的 WorkBuddy / CodeBuddy ACP CLI，请检查 Agent 连接设置。":"尚未配置 ACP Agent。请先设置 MOOCER_ACP_COMMAND 和 MOOCER_ACP_ARGS。");
      rpc=new AgentRpc(config.command,config.args,workspace,signal,"env" in config?config.env:process.env,courseTools.map(tool=>tool.name));
      const init=await rpc.request<{protocolVersion:number;agentCapabilities?:{loadSession?:boolean};authMethods?:Array<{id:string;name:string}>}>("initialize",{protocolVersion:1,clientCapabilities:{},clientInfo:{name:"moocer",version:"0.2.0"}});
      if(init.protocolVersion!==1)throw new Error("此 Agent 不支持 ACP v1，尚无法连接。");
      const resume=!!chat.remoteId&&chat.transport==="acp"&&!!init.agentCapabilities?.loadSession;
      const receive=(method:string,p:Record<string,unknown>)=>{
        if(method!=="session/update")return;
        const update=p.update as {sessionUpdate?:string;content?:{type:string;text?:string};title?:string;status?:string};
        if((update as {_meta?:Record<string,unknown>})._meta?.["codebuddy.ai/memberEvent"])return;
        if(update.sessionUpdate==="agent_message_chunk"&&update.content?.type==="text")append(update.content.text||"");
        else if(update.sessionUpdate==="tool_call"||update.sessionUpdate==="tool_call_update")emit({type:"activity",text:`${update.title||"课程工具"}${update.status?` · ${update.status}`:""}`});
      };
      const params={cwd:workspace,mcpServers:[mcp]};
      emit({type:"activity",text:"ACP 已握手，正在建立课程会话与 MCP 工具连接…"});
      const result=await rpc.request<{sessionId:string;configOptions?:Array<{id:string;category?:string}>}>(resume?"session/load":"session/new",{...params,...(resume?{sessionId:chat.remoteId}:{})},120000);
      chat.transport="acp";chat.remoteId=result.sessionId||chat.remoteId;rpc.onNotification=receive;await save(projectId,chat);
      for(const [category,value] of [["model",input.model],["thought_level",input.effort]] as const){
        if(!value)continue;
        const option=result.configOptions?.find(o=>o.category===category||o.id===category||category==="thought_level"&&o.id==="reasoning_effort");
        if(!option)throw new Error(`此 ACP Agent 未提供 ${category} 配置，请选择默认值。`);
        await rpc.request("session/set_config_option",{sessionId:chat.remoteId,configId:option.id,value});
      }
      emit({type:"activity",text:"ACP 会话已连接，等待模型回复…"});
      const response=await rpc.request<{stopReason?:string}>("session/prompt",{sessionId:chat.remoteId,prompt:[{type:"text",text:`${input.provider==="acp"?`${skill}\n\n`:""}${!resume&&history?`之前的对话（仅供参考，任务事实请通过工具核实）：\n${history}\n`:""}${prompt}`}]},20*60*1000);
      if(response.stopReason==="cancelled")throw new Error("Agent 取消了本次请求。");
    }
    if(signal.aborted)throw new Error("任务已停止。");
    if(!answer)append("任务已结束。请检查课程预览和待确认提案。");
    const artifacts=resultCards(await getProject(projectId));
    chat.messages.push({role:"assistant",text:answer,artifacts,artifactDelivery:"result"});chat.updatedAt=new Date().toISOString();await save(projectId,chat);emit({type:"artifacts",artifacts});emit({type:"done"});
  }catch(error){
    const rawMessage=error instanceof Error?error.message:"Agent 运行失败。";
    const message=signal.aborted?"任务已停止。":input.provider==="workbuddy"&&/authentication required|not logged in/i.test(rawMessage)?"WorkBuddy CLI 尚未登录，请打开 Agent 设置，点击登录 WorkBuddy / CodeBuddy。":rawMessage;
    if(chat){if(answer)chat.messages.push({role:"assistant",text:answer});chat.messages.push({role:"error",text:message});await save(projectId,chat);}
    emit({type:"error",text:message});
  }finally{clearTimeout(timeout);rpc?.close();grant?.revoke();releaseChat(projectId,controller);}
}

export async function recordDecision(projectId:string,conversationId:string,text:string,before:ArtifactCard[]=[]){
  const file=path.join(chatDir(projectId),`${checkId(conversationId)}.json`);
  const chat=JSON.parse(await fs.readFile(file,"utf8")) as Conversation;
  chat.messages.push({role:"assistant",text,artifacts:changedArtifactCards(before,artifactCards(await getProject(projectId))),artifactDelivery:"result"});chat.updatedAt=new Date().toISOString();await save(projectId,chat);
}
