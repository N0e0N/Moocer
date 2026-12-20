import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";

type Packet = {id?:number|string;method?:string;params?:Record<string,unknown>;result?:unknown;error?:{message:string;code?:number}};
export class AgentRpc {
  child:ChildProcessWithoutNullStreams;
  private nextId=1;
  private pending=new Map<number,{resolve:(value:unknown)=>void;reject:(error:Error)=>void;timer:ReturnType<typeof setTimeout>}>();
  onNotification:(method:string,params:Record<string,unknown>)=>void=()=>{};
  private stderr="";
  private closed=false;
  constructor(command:string,args:string[],cwd:string,signal?:AbortSignal,env:NodeJS.ProcessEnv=process.env,private allowedMcpTools:readonly string[]=[]){
    this.child=spawn(command,args,{cwd,env,stdio:["pipe","pipe","pipe"],shell:false});
    this.child.stderr.on("data",chunk=>{this.stderr=(this.stderr+String(chunk)).slice(-3000);});
    const lines=createInterface({input:this.child.stdout});
    lines.on("line",line=>{try{this.receive(JSON.parse(line));}catch{/* Ignore non-protocol stdout lines. */}});
    this.child.on("error",error=>this.fail(new Error(`Agent 无法启动：${error.message}`)));
    this.child.on("exit",code=>{lines.close();this.fail(new Error(`Agent 连接已结束 (${code??"signal"})${this.stderr?`：${this.stderr.slice(-500)}`:""}`));});
    const abort=()=>this.close();
    signal?.addEventListener("abort",abort,{once:true});
    this.child.once("exit",()=>signal?.removeEventListener("abort",abort));
    if(signal?.aborted)this.close();
  }
  private send(packet:Packet){if(this.closed||this.child.stdin.destroyed)throw new Error("Agent 连接已关闭。");this.child.stdin.write(JSON.stringify({jsonrpc:"2.0",...packet})+"\n");}
  request<T=Record<string,unknown>>(method:string,params:Record<string,unknown>,timeout=30000):Promise<T>{
    return new Promise((resolve,reject)=>{
      const id=this.nextId++,timer=setTimeout(()=>{this.pending.delete(id);reject(new Error(`${method} 请求超时。`));},timeout);
      this.pending.set(id,{resolve:value=>resolve(value as T),reject,timer});
      try{this.send({id,method,params});}catch(error){clearTimeout(timer);this.pending.delete(id);reject(error);}
    });
  }
  notify(method:string,params:Record<string,unknown>={}){this.send({method,params});}
  private receive(packet:Packet){
    if(packet.method){
      if(packet.id!==undefined){
        // The course MCP API already stages writes for user review. Never grant generic file/terminal permissions.
        if(packet.method==="session/request_permission"){
          const call=packet.params?.toolCall as {title?:string;kind?:string}|undefined;
          const options=packet.params?.options as Array<{optionId:string;kind:string}>|undefined;
          const isCourseTool=!!call?.title&&this.allowedMcpTools.some(name=>[name,`mcp__moocer__${name}`,`mcp.moocer.${name}`,`moocer.${name}`].includes(call.title!));
          const allow=isCourseTool&&call?.kind!=="execute"?options?.find(o=>o.kind==="allow_once"):undefined;
          this.send({id:packet.id,result:{outcome:allow?{outcome:"selected",optionId:allow.optionId}:{outcome:"cancelled"}}});
        }else if(packet.method==="item/commandExecution/requestApproval"||packet.method==="item/fileChange/requestApproval")this.send({id:packet.id,result:{decision:"decline"}});
        else this.send({id:packet.id,error:{code:-32601,message:"此操作未接入 MOOCER。请使用课程 MCP 工具，或通过聊天向用户澄清。"}});
      }else this.onNotification(packet.method,packet.params||{});
    }else if(typeof packet.id==="number"){
      const pending=this.pending.get(packet.id);if(!pending)return;
      clearTimeout(pending.timer);this.pending.delete(packet.id);
      if(packet.error)pending.reject(new Error(packet.error.message));else pending.resolve(packet.result);
    }
  }
  private fail(error:Error){for(const pending of this.pending.values()){clearTimeout(pending.timer);pending.reject(error);}this.pending.clear();this.closed=true;}
  close(){this.fail(new Error("Agent 任务已停止。"));this.child.kill("SIGTERM");const timer=setTimeout(()=>{if(this.child.exitCode===null)this.child.kill("SIGKILL");},1500);timer.unref();}
}
