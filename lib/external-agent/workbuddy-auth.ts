import {AgentRpc} from "./rpc";
import {workbuddyConfig} from "./providers";
export type WorkbuddyAuthState={status:"idle"|"waiting"|"authenticated"|"failed";url?:string;error?:string};
type Login={state:WorkbuddyAuthState;rpc?:AgentRpc;timer?:ReturnType<typeof setTimeout>};
const root=globalThis as typeof globalThis&{__moocerWorkbuddyLogin?:Login};
export function workbuddyAuthState(){return root.__moocerWorkbuddyLogin?.state||{status:"idle" as const};}
export function cancelWorkbuddyAuth(){const old=root.__moocerWorkbuddyLogin;if(old){clearTimeout(old.timer);old.rpc?.close();}root.__moocerWorkbuddyLogin={state:{status:"idle"}};}
export async function startWorkbuddyAuth(){
 if(root.__moocerWorkbuddyLogin?.state.status==="waiting")return workbuddyAuthState();
 cancelWorkbuddyAuth();const login:Login={state:{status:"waiting"}};root.__moocerWorkbuddyLogin=login;
 try{
  const config=await workbuddyConfig();if(!config)throw Error("请先安装或配置 CodeBuddy CLI。");
  const rpc=new AgentRpc(config.command,config.args,process.cwd(),undefined,config.env);login.rpc=rpc;
  rpc.onNotification=(method,params)=>{if(method!=="_codebuddy.ai/authUrl"||typeof params.authUrl!=="string")return;try{const url=new URL(params.authUrl);if(url.protocol==="https:")login.state={status:"waiting",url:url.href};}catch{/* Reject non-URL notifications. */}};
  const init=await rpc.request<{authMethods?:Array<{id:string}>}>("initialize",{protocolVersion:1,clientCapabilities:{},clientInfo:{name:"moocer",version:"0.4.0"}});
  const account=await rpc.request<{userInfo?:unknown}>("_codebuddy.ai/getUserInfo",{});
  if(account.userInfo){login.state={status:"authenticated"};rpc.close();return login.state;}
  const method=process.env.MOOCER_WORKBUDDY_REGION||process.env.CODEBUDDY_INTERNET_ENVIRONMENT||"internal";
  if(!init.authMethods?.some(m=>m.id===method))throw Error("此 CLI 未提供当前地区的登录方式，请检查 MOOCER_WORKBUDDY_REGION。");
  login.timer=setTimeout(()=>{login.state={status:"failed",error:"登录等待超时，请重试。"};rpc.close();},5*60*1000);login.timer.unref();
  // Authentication belongs to the CLI; keep URLs in memory and never copy credentials.
  void rpc.request("authenticate",{methodId:method},5*60*1000).then(()=>{if(root.__moocerWorkbuddyLogin===login)login.state={status:"authenticated"};}).catch(()=>{if(root.__moocerWorkbuddyLogin===login&&login.state.status==="waiting")login.state={status:"failed",error:"登录未完成，请重试，或在终端中登录 CodeBuddy CLI。"};}).finally(()=>{clearTimeout(login.timer);rpc.close();});
  return login.state;
 }catch(error){login.rpc?.close();login.state={status:"failed",error:error instanceof Error?error.message:"无法开始登录。"};return login.state;}
}
