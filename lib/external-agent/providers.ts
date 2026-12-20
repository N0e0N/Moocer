import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { AgentRpc } from "./rpc";
import { loadBackendEnv } from "../env";
const exec=promisify(execFile);
export type ProviderId="codex"|"workbuddy"|"acp";
export type AgentModel={id:string;name:string;efforts:string[]};
export type ProviderInfo={id:ProviderId;name:string;available:boolean;detail:string;models:AgentModel[];authenticated?:boolean};
export async function codexCommand(){
  loadBackendEnv();
  const candidates=[process.env.MOOCER_CODEX_COMMAND,...(process.env.MOOCER_DATA_DIR?[path.join(process.cwd(),"node_modules","@openai","codex","bin","codex.js")]:[]),...(process.env.PATH||"").split(path.delimiter).map(dir=>path.join(dir,process.platform==="win32"?"codex.cmd":"codex")),"/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex","/Applications/Codex.app/Contents/Resources/codex"];
  for(const candidate of [...new Set(candidates.filter((p):p is string=>!!p))]){
    try{await fs.access(candidate);await exec(candidate,["--version"],{timeout:5000});return candidate;}catch{/* Try the next compatible installation. */}
  }
  return null;
}
export function acpConfig(){
  loadBackendEnv();const command=process.env.MOOCER_ACP_COMMAND;
  if(!command)return null;
  const args:unknown=JSON.parse(process.env.MOOCER_ACP_ARGS||"[]");
  if(!Array.isArray(args)||args.some(arg=>typeof arg!=="string"))throw new Error("MOOCER_ACP_ARGS 必须为 JSON 字符串数组。");
  return {command,args:args as string[],name:process.env.MOOCER_ACP_NAME||"自定义 ACP Agent"};
}
export async function initializeCodex(rpc:AgentRpc){await rpc.request("initialize",{clientInfo:{name:"moocer",title:"MOOCER",version:"0.2.0"}});rpc.notify("initialized");}
export async function providerStatus():Promise<ProviderInfo[]>{
  const buddyStatus=workbuddyStatus();
  const command=await codexCommand();
  const codex:ProviderInfo={id:"codex",name:"Codex",available:!!command,detail:command?"已检测到本地 CLI":"未检测到可用 CLI，请安装并运行 codex login。",models:[]};
  if(command){const rpc=new AgentRpc(command,["app-server"],process.cwd());try{
    await initializeCodex(rpc);
    const account=await rpc.request<{account:unknown;requiresOpenaiAuth:boolean}>("account/read",{refreshToken:false});
    codex.authenticated=!!account.account||!account.requiresOpenaiAuth;
    codex.detail=codex.authenticated?"账号已登录 · Codex ACP（发送消息后建立会话）":"请在本机终端运行 codex login 后刷新。";
    const models=await rpc.request<{data:Array<{model:string;displayName:string;supportedReasoningEfforts?:Array<{reasoningEffort:string}>}>}>("model/list",{limit:100,includeHidden:false});
    if(codexUsesAcp()){
      const adapter=await codexAcpConfig(),probe=new AgentRpc(adapter.command,adapter.args,process.cwd(),undefined,adapter.env);
      try{const result=await probe.request<{protocolVersion:number}>("initialize",{protocolVersion:1,clientCapabilities:{},clientInfo:{name:"moocer",version:"0.3.0"}});if(result.protocolVersion!==1)throw new Error("Codex ACP 协议版本不兼容");}finally{probe.close();}
    }else codex.detail="账号已登录 · App Server 兼容模式";
    codex.models=models.data.map(m=>({id:m.model,name:m.displayName,efforts:(m.supportedReasoningEfforts||[]).map(e=>e.reasoningEffort)}));
  }catch(error){codex.available=false;codex.detail=error instanceof Error?error.message:"无法读取账号状态";}finally{rpc.close();}}
  let acp:ProviderInfo={id:"acp",name:"自定义 ACP",available:false,detail:"在 .env.local 配置 MOOCER_ACP_COMMAND 与 MOOCER_ACP_ARGS。",models:[]};
  try{const config=acpConfig();if(config)acp={...acp,name:config.name,available:true,detail:"已配置，连接时协商 ACP 能力"};}catch(error){acp.detail=String(error);}
  return [codex,await buddyStatus,acp];
}

// The bundled adapter speaks ACP stdio; pin it in package-lock for reproducible installs.
export async function codexAcpConfig(instructions?:string){
  const command=await codexCommand();
  const adapter=path.join(process.cwd(),"node_modules","@agentclientprotocol","codex-acp","dist","index.js");
  await fs.access(adapter);
  const config:Record<string,unknown>={approval_policy:"never",...(instructions?{developer_instructions:instructions}:{})};
  // Session-only HTTPS provider: avoid repeating a slow WS timeout in restricted networks.
  // Respect custom providers; never rewrite ~/.codex/config.toml or auth files.
  if(command&&process.env.MOOCER_CODEX_HTTPS_ONLY!=="0"){
    const probe=new AgentRpc(command,["app-server"],process.cwd());
    try{
      await initializeCodex(probe);
      const result=await probe.request<{config:{model_provider?:string}}>("config/read",{includeLayers:false});
      if(!result.config.model_provider||result.config.model_provider==="openai"){
        config.model_provider="moocer_https";
        config.model_providers={moocer_https:{name:"OpenAI",wire_api:"responses",requires_openai_auth:true,supports_websockets:false}};
      }
    }finally{probe.close();}
  }
  return {command:process.execPath,args:[adapter],env:{...process.env,...(command?{CODEX_PATH:command}:{}),INITIAL_AGENT_MODE:"read-only",...(typeof config.model_provider==="string"?{MODEL_PROVIDER:config.model_provider}:{}),CODEX_CONFIG:JSON.stringify(config)}};
}
export function codexUsesAcp(){loadBackendEnv();return process.env.MOOCER_CODEX_TRANSPORT!=="app-server";}


/** WorkBuddy uses Tencent's official standalone CodeBuddy ACP engine.
 * The desktop lite bundle is not a standalone CLI; do not claim desktop login reuse.
 */
export async function workbuddyConfig(instructions?:string){
  loadBackendEnv();
  const configured=process.env.MOOCER_WORKBUDDY_COMMAND;
  const customArgs:unknown=JSON.parse(process.env.MOOCER_WORKBUDDY_ARGS||'["--acp"]');
  if(!Array.isArray(customArgs)||customArgs.some(a=>typeof a!=="string"))throw new Error("MOOCER_WORKBUDDY_ARGS 必须为 JSON 字符串数组。");
  const bundled=path.join(process.cwd(),"node_modules","@tencent-ai","codebuddy-code","bin","codebuddy");
  const candidates=configured?[{command:configured,args:customArgs as string[]}]:[
    {command:process.execPath,args:[bundled,"--acp"]},
    ...(process.env.PATH||"").split(path.delimiter).map(dir=>({command:path.join(dir,"codebuddy"),args:["--acp"]}))];
  const env={...process.env,DISABLE_AUTOUPDATER:"1",CODEBUDDY_INTERNET_ENVIRONMENT:process.env.MOOCER_WORKBUDDY_REGION||process.env.CODEBUDDY_INTERNET_ENVIRONMENT||"internal"};
  for(const candidate of candidates){
    try{
      const script=candidate.command===process.execPath?candidate.args.slice(0,1):[];
      await exec(candidate.command,[...script,"--version"],{timeout:5000,env});
      return {...candidate,args:[...candidate.args,"--tools","NoDefer(mcp__moocer__*)","--strict-mcp-config","--allowedTools","mcp__moocer__*",...(instructions?["--append-system-prompt",instructions]:[])],env};
    }catch{/* Try an installed CLI only; the desktop app alone is insufficient. */}
  }
  return null;
}
async function workbuddyStatus():Promise<ProviderInfo>{
  const info:ProviderInfo={id:"workbuddy",name:"WorkBuddy",available:false,detail:"未找到可用 CodeBuddy ACP CLI；可设置 MOOCER_WORKBUDDY_COMMAND。",models:[]};
  let rpc:AgentRpc|undefined;
  try{const config=await workbuddyConfig();if(!config)return info;
    rpc=new AgentRpc(config.command,config.args,process.cwd(),undefined,config.env);
    const init=await rpc.request<{protocolVersion:number}>("initialize",{protocolVersion:1,clientCapabilities:{},clientInfo:{name:"moocer",version:"0.4.0"}},20000);
    if(init.protocolVersion!==1)throw new Error("WorkBuddy 不支持 ACP v1。");
    info.available=true;
    const account=await rpc.request<{userInfo?:unknown}>("_codebuddy.ai/getUserInfo",{},10000);
    info.authenticated=!!account.userInfo;
    if(info.authenticated){
      const session=await rpc.request<{models?:{availableModels?:Array<{modelId:string;name:string;_meta?:{effortOptions?:Array<{value:string}>}}>}}>("session/new",{cwd:process.cwd(),mcpServers:[]},30000);
      info.models=(session.models?.availableModels||[]).map(m=>({id:m.modelId,name:m.name,efforts:(m._meta?.effortOptions||[]).map(e=>e.value).filter(value=>["none","minimal","low","medium","high","xhigh","max","ultra"].includes(value))}));
    }
    info.detail=info.authenticated?"CodeBuddy ACP 已握手 · CLI 账号已登录":"ACP 已握手，CLI 尚未登录。请点击登录 WorkBuddy；桌面登录不会自动复用。";
  }catch(error){info.detail=error instanceof Error?error.message:"WorkBuddy ACP 连接失败。";}finally{rpc?.close();}
  return info;
}
