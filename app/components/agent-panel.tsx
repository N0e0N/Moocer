"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, CircleNotch, Sparkle, Square, X, ArrowClockwise, BookOpenText, CaretDown, ChatCircleDots, FileText } from "@phosphor-icons/react";
import DesignIcon from "./design-icon";
import WorkbuddyLogin from "./workbuddy-login";
import ArtifactCards from "./artifact-cards";
import type { ArtifactCard,ArtifactReference } from "@/lib/product/cards";
import SkillSettings from "./skill-settings";
import AgentJobs from "./agent-jobs";
import type { PendingOperation } from "@/lib/product/schemas";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { PendingAgentPlan } from "@/lib/types";

type Message={role:"user"|"assistant"|"error";text:string;artifacts?:ArtifactCard[];reference?:ArtifactReference};
type Conversation={id:string;provider:string;title:string;messages:Message[];model?:string;effort?:string};
type Provider={id:string;name:string;available:boolean;authenticated?:boolean;detail:string;models:Array<{id:string;name:string;efforts:string[]}>};
type Revision={id:string;scope:string;instruction:string;summary:string;approach?:string;model:string;affectedPages:number[];pages:Array<{page:number;narration:string|null;learningOutcome:string;plannedDurationSeconds?:number}>};
type PanelProject={id:string;title:string;targetMinutes?:number;audience?:string;slides:Array<{page:number;title:string;narration?:string;audioOutdated?:boolean}>;pendingRevision?:Revision;pendingAgentPlan?:PendingAgentPlan;pendingOperation?:PendingOperation};
type Props={actionsRef:(node:HTMLDivElement|null)=>void;mode:"chat"|"copilot";onRevealArtifact:()=>void;project:PanelProject;page?:number;stage:"解析与规划"|"慕课预览"|"成片";onRefresh:()=>Promise<void>;locked:boolean};
async function jsonRequest(url:string,init?:RequestInit){const r=await fetch(url,init),data=await r.json();if(!r.ok)throw new Error(data.error||"请求失败");return data;}
export default function AgentPanel({project,page,stage,onRefresh,locked,onRevealArtifact,actionsRef}:Props){
  const [providers,setProviders]=useState<Provider[]>([]),[provider,setProvider]=useState("codex"),[model,setModel]=useState(""),[effort,setEffort]=useState(""),[settings,setSettings]=useState(false),[skillsOpen,setSkillsOpen]=useState(false),[courseSettings,setCourseSettings]=useState(false),[moreOpen,setMoreOpen]=useState(false),[newReply,setNewReply]=useState(false);
  const [reference,setReference]=useState<ArtifactReference|undefined>(),[turnArtifacts,setTurnArtifacts]=useState<ArtifactCard[]>([]);
  const [chats,setChats]=useState<Conversation[]>([]),[chatId,setChatId]=useState(""),[messages,setMessages]=useState<Message[]>([]),[draft,setDraft]=useState(""),[running,setRunning]=useState(false),[detecting,setDetecting]=useState(true),[activity,setActivity]=useState(""),[error,setError]=useState(""),[deciding,setDeciding]=useState(false),[mobileOpen,setMobileOpen]=useState(false);
  const scrollPinned=useRef(true);
  const abortRef=useRef<AbortController|null>(null),bottom=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null);
  const current=providers.find(p=>p.id===provider),available=!!current?.available&&current.authenticated!==false;
  const revision=project.pendingRevision?.model.startsWith("external:")?project.pendingRevision:undefined,plan=project.pendingAgentPlan,operation=project.pendingOperation,proposal=plan||revision||operation;
  const loadChats=useCallback(async()=>{const data=await jsonRequest(`/api/projects/${project.id}/agent`);setChats(data.conversations);return data.conversations as Conversation[];},[project.id]);
  const detect=useCallback(async()=>{setDetecting(true);try{const data=await jsonRequest("/api/agents");setProviders(data.providers);setError("");}catch(e){setError(String(e));}finally{setDetecting(false);}},[]);
  useEffect(()=>{
    let disposed=false;
    void Promise.all([jsonRequest(`/api/projects/${project.id}/agent`),jsonRequest("/api/agents")]).then(([history,status])=>{
      if(disposed)return;
      setChats(history.conversations);setProviders(status.providers);
      const requested=new URLSearchParams(window.location.search).get("agent");
      const preferred=["codex","workbuddy","acp"].includes(requested||"")?requested:undefined;
      const first=(preferred?history.conversations.find((chat:Conversation)=>chat.provider===preferred):history.conversations[0]) as Conversation|undefined;
      if(preferred){setProvider(preferred);setSettings(true);setMobileOpen(true);}
      if(first){setChatId(first.id);setMessages(first.messages);setProvider(first.provider);setModel(first.model||"");setEffort(first.effort||"");}
    }).catch(e=>{if(!disposed)setError(String(e));}).finally(()=>{if(!disposed)setDetecting(false);});
    return()=>{disposed=true;abortRef.current?.abort();};
  },[project.id]);
  useEffect(()=>{
    const compose=(event:Event)=>{const detail=(event as CustomEvent<{projectId:string;text:string}>).detail;if(detail?.projectId===project.id){setDraft(detail.text);setMobileOpen(true);input.current?.focus();}};
    window.addEventListener("moocer:compose",compose);return()=>window.removeEventListener("moocer:compose",compose);
  },[project.id]);
  useEffect(()=>{if(!running)return;const timer=setInterval(()=>void onRefresh().catch(()=>{}),1200);return()=>clearInterval(timer);},[running,onRefresh]);
  useEffect(()=>{if(scrollPinned.current)bottom.current?.scrollIntoView({block:"end"});else setNewReply(true);},[messages,activity]);
  useEffect(()=>{const settings=()=>{setSettings(v=>!v);setSkillsOpen(false);};const quote=(event:Event)=>{const target=(event as CustomEvent<{page?:number}>).detail?.page||page;setReference({artifact:stage==="解析与规划"?"analysis":stage==="成片"?"final":"preview",page:target});input.current?.focus();};window.addEventListener("moocer:agent-settings",settings);window.addEventListener("moocer:reference-page",quote);return()=>{window.removeEventListener("moocer:agent-settings",settings);window.removeEventListener("moocer:reference-page",quote);};},[stage,page]);
  useEffect(()=>{const close=(event:KeyboardEvent)=>{if(event.key==="Escape"){setMoreOpen(false);setSettings(false);setSkillsOpen(false);setCourseSettings(false);input.current?.focus();}};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close);},[]);
  useEffect(()=>{if(!skillsOpen&&!courseSettings)return;const dialog=document.querySelector<HTMLElement>('[aria-modal="true"]');if(!dialog)return;const controls=()=>Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]'));const returnFocus=input.current;controls()[0]?.focus();const trap=(event:KeyboardEvent)=>{if(event.key!=="Tab")return;const items=controls(),first=items[0],last=items[items.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}};dialog.addEventListener("keydown",trap);return()=>{dialog.removeEventListener("keydown",trap);returnFocus?.focus();};},[skillsOpen,courseSettings]);
  async function openArtifact(card:ArtifactCard){try{await jsonRequest(`/api/projects/${project.id}/artifacts`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({artifact:card.artifact,page:card.page,videoVersionId:card.videoVersionId})});await onRefresh();onRevealArtifact();setMobileOpen(false);}catch(e){setError(e instanceof Error?e.message:String(e));}}
  function referenceArtifact(card:ArtifactCard){void openArtifact(card).then(()=>{setMobileOpen(true);input.current?.focus();});setReference({artifact:card.artifact,page:card.page,videoVersionId:card.videoVersionId,revision:card.revision});setDraft("");input.current?.focus();}
  function newChat(){if(running)return;setChatId("");setMessages([]);setDraft("");setError("");setActivity("");setReference(undefined);setTurnArtifacts([]);input.current?.focus();}
  function changeProvider(id:string){if(id===provider)return;newChat();setProvider(id);setModel("");setEffort("");}
  async function send(){
    if(!draft.trim()||running||locked||!available)return;
    const text=draft.trim(),sentReference=reference,controller=new AbortController();abortRef.current=controller;setDraft("");setError("");setRunning(true);setActivity("正在连接…");setTurnArtifacts([]);setReference(undefined);
    setMessages(previous=>[...previous,{role:"user",text,reference:sentReference}]);
    let assistantStarted=false,terminal=false;
    try{
      const response=await fetch(`/api/projects/${project.id}/agent`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({conversationId:chatId||undefined,provider,text,reference:sentReference,model:model||undefined,effort:effort||undefined,page,stage}),signal:controller.signal});
      if(!response.ok){const data=await response.json();throw new Error(data.error||"Agent 请求失败");}
      if(!response.body)throw new Error("无法读取 Agent 回复。");
      const reader=response.body.getReader(),decoder=new TextDecoder();let buffer="";
      const consume=(line:string)=>{
        if(!line.trim())return;const event=JSON.parse(line) as {type:string;text?:string;id?:string;artifacts?:ArtifactCard[]};
        if(event.type==="done"||event.type==="error")terminal=true;
        if(event.type==="session"&&event.id)setChatId(event.id);
        if(event.type==="artifacts"&&event.artifacts){setTurnArtifacts(event.artifacts);void onRefresh().catch(()=>{});}
        if(event.type==="activity")setActivity(event.text||"正在处理…");
        if(event.type==="text"){
          const text=event.text||"";
          if(!assistantStarted){assistantStarted=true;setMessages(previous=>[...previous,{role:"assistant",text}]);}
          else setMessages(previous=>previous.map((m,i)=>i===previous.length-1?{...m,text:m.text+text}:m));
        }
        if(event.type==="error"){setError(event.text||"Agent 执行失败");setMessages(previous=>[...previous,{role:"error",text:event.text||"Agent 执行失败"}]);}
      };
      for(;;){const {done,value}=await reader.read();buffer+=decoder.decode(value,{stream:!done});let newline:number;while((newline=buffer.indexOf("\n"))>=0){consume(buffer.slice(0,newline));buffer=buffer.slice(newline+1);}if(done){consume(buffer);break;}}
      if(!terminal)throw new Error("Agent 连接中断，未收到完成结果。请检查连接后重试。");
    }catch(e){if(!controller.signal.aborted){setError(e instanceof Error?e.message:"连接失败");setDraft(text);setReference(sentReference);}else setActivity("任务已停止");}
    finally{setRunning(false);abortRef.current=null;setActivity("");await onRefresh().catch(()=>{});const history=await loadChats().catch(()=>undefined);const latest=history?.find(c=>c.id===chatId)||history?.[0];if(latest)setMessages(latest.messages);setTurnArtifacts([]);}
  }
  async function stop(){try{await jsonRequest(`/api/projects/${project.id}/agent`,{method:"DELETE"});}finally{abortRef.current?.abort();}}
  async function decide(decision:"accept"|"reject"){
    if(!proposal)return;setDeciding(true);setError("");
    try{const result=await jsonRequest(`/api/projects/${project.id}/agent`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({proposalId:proposal.id,decision,conversationId:chatId||undefined})});await onRefresh();setMessages(previous=>[...previous,{role:"assistant",text:result.message||(decision==="accept"?"修改已接受，右侧产物已更新。":"已拒绝提案，正式课程保持原样。")}]);const history=await loadChats();const chat=history.find(c=>c.id===chatId);if(chat)setMessages(chat.messages);}catch(e){setError(e instanceof Error?e.message:"提案处理失败");}finally{setDeciding(false);}
  }
  const suggestions=[{title:"先规划课程",detail:"梳理章节与教学节奏",text:"请根据课纲和全部课件，为整门课程提出章节与逐页教学规划。",icon:BookOpenText},{title:"让口播更自然",detail:"让讲述更自然、更清楚",text:`请读取第 ${page||1} 页，在保留事实和时长的前提下，让这一页的口播更自然、清楚，提交修改提案。`,icon:Sparkle},{title:"查看课件内容",detail:"先分析，再给修改建议",text:"请阅读当前课件，介绍它的主要内容，不修改课程。",icon:FileText}];
  return <>
    <button type="button" className="agent-mobile-toggle" onClick={()=>setMobileOpen(v=>!v)} aria-expanded={mobileOpen} aria-label={mobileOpen?"收起 AI 助手":"展开 AI 助手"}>{mobileOpen?<X size={20}/>:<ChatCircleDots size={20}/>}</button>
    <aside className={`agent-workbench ${mobileOpen?"mobile-open":""}`} aria-label="AI 课程工作区">
      
        <header className="agent-conversation-bar"><label><DesignIcon name="History"/><select aria-label="历史对话" value={chatId} disabled={running} onChange={e=>{const chat=chats.find(c=>c.id===e.target.value);if(chat){setChatId(chat.id);setMessages(chat.messages);setProvider(chat.provider);setModel(chat.model||"");setEffort(chat.effort||"");setReference(undefined);setError("");}else newChat();}}><option value="">课程制作对话</option>{chats.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label><button type="button" title="新建对话" aria-label="新建对话" disabled={running} onClick={newChat}><DesignIcon name="SquarePen"/></button></header>
        <div className="agent-conversation" onScroll={e=>{const el=e.currentTarget;scrollPinned.current=el.scrollHeight-el.scrollTop-el.clientHeight<80;if(scrollPinned.current)setNewReply(false);}} role="log" aria-label="与 Agent 的对话" aria-live="polite" aria-relevant="additions text">
          {!messages.length?<section className="agent-welcome"><h2>想怎么做这堂课？</h2><div className="agent-suggestions">{suggestions.map(s=><button type="button" key={s.title} onClick={()=>{setDraft(s.text);input.current?.focus();}}>{s.title}</button>)}</div></section>:messages.map((m,i)=><article className={`agent-message ${m.role}`} key={i}><div className="agent-message-label">{m.role==="user"?"你":m.role==="error"?"连接提示":current?.name||"Agent"}</div>{m.reference&&<span className="agent-reference-label">引用：{({analysis:"教案解析",preview:"慕课预览",final:"成片"})[m.reference.artifact]}{m.reference.page?` · 第 ${m.reference.page} 页`:""}</span>}<div className="agent-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{m.text}</ReactMarkdown></div>{m.artifacts&&<ArtifactCards cards={m.artifacts} onOpen={openArtifact} onReference={referenceArtifact} disabled={running}/>}</article>)}
          {running&&turnArtifacts.length>0&&<ArtifactCards cards={turnArtifacts} onOpen={openArtifact} onReference={referenceArtifact} disabled={running}/>}
          {proposal&&<section className="agent-proposal" aria-label="待确认的课程修改"><header><span><FileText size={16}/>{plan?"课程规划提案":operation?.kind==="media"?"媒体任务确认":operation?"课程设置提案":"课程修改提案"}</span><small>待审阅</small></header><h3>{proposal.summary}</h3>{revision&&<div className="review-excerpt"><small>第 {revision.pages[0]?.page} 页{revision.pages.length>1?` · 共 ${revision.pages.length} 页修改`:""}</small><p className="review-before">原文：{project.slides.find(s=>s.page===revision.pages[0]?.page)?.narration||"尚未生成口播"}</p>{revision.pages[0]?.narration!==null&&<blockquote>{revision.pages[0]?.narration}</blockquote>}</div>}<details><summary>查看完整修改 <CaretDown size={14}/></summary>{operation?<pre className="agent-operation-preview">{JSON.stringify(operation.settings||operation.job,null,2)}</pre>:plan?<div className="agent-plan-preview">{plan.plan.sections.map(s=><div key={s.startPage}><strong>{s.title}</strong><span>第 {s.startPage}–{s.endPage} 页 · {s.targetMinutes} 分钟</span><p>{s.purpose}</p></div>)}</div>:revision?.pages.map(p=><div className="agent-page-change" key={p.page}><strong>第 {p.page} 页</strong>{p.narration!==null&&<><small>原口播</small><p>{project.slides.find(s=>s.page===p.page)?.narration||"尚无口播"}</p><small>建议口播</small><p>{p.narration}</p></>}<small>教学目标</small><p>{p.learningOutcome}</p></div>)}</details><footer><button type="button" disabled={deciding||running||locked} onClick={()=>decide("reject")}>暂不采用</button><button type="button" className="agent-accept" disabled={deciding||running||locked} onClick={()=>decide("accept")}>{deciding?<CircleNotch size={15} className="agent-spin"/>:<Check size={15}/>}{operation?.kind==="media"?"确认并启动":"接受修改"}</button></footer></section>}
          <AgentJobs projectId={project.id} refreshKey={project.pendingOperation?.id||"none"} onRefresh={async()=>{await onRefresh();if(!running&&chatId){const history=await loadChats();const chat=history.find(c=>c.id===chatId);if(chat)setMessages(chat.messages);}}}/>
          {running&&<div className="agent-activity" role="status"><CircleNotch size={15} className="agent-spin"/><span>{activity||"Agent 正在处理…"}</span></div>}
          <div ref={bottom}/>
        </div>
        <div className="agent-input-area">
          {newReply&&<button type="button" className="new-reply" onClick={()=>{scrollPinned.current=true;setNewReply(false);bottom.current?.scrollIntoView({block:"end"});}}>有新回复 ↓</button>}
          <div className="session-command-row"><div className="session-production-slot" ref={actionsRef}/><div className="session-more"><button type="button" aria-label="更多操作" aria-expanded={moreOpen} onClick={()=>setMoreOpen(v=>!v)}><DesignIcon name="Ellipsis"/>更多</button>{moreOpen&&<div className="session-more-menu"><button type="button" onClick={()=>{setReference({artifact:stage==="解析与规划"?"analysis":stage==="成片"?"final":"preview",page});setMoreOpen(false);input.current?.focus();}}><DesignIcon name="Quote1"/>引用当前页</button><button type="button" onClick={()=>{setCourseSettings(true);setMoreOpen(false);}}><DesignIcon name="Settings3"/>课程设置</button><button type="button" onClick={()=>{setSkillsOpen(true);setMoreOpen(false);}}><DesignIcon name="Blocks"/>管理 Skill</button></div>}</div></div>
          {error&&<div className="agent-error" role="alert"><span>{error}</span><button type="button" aria-label="关闭错误提示" onClick={()=>setError("")}><X size={14}/></button></div>}
          {courseSettings&&<><button className="settings-backdrop" type="button" aria-label="关闭课程设置" onClick={()=>setCourseSettings(false)}/><form role="dialog" aria-modal="true" className="course-settings-drawer" aria-label="课程设置" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);setDraft(`请为当前课程提出设置修改建议：受众为${data.get("audience")}，目标时长${data.get("duration")}分钟，讲授风格为${data.get("style")}。请先提交待审阅提案。`);setCourseSettings(false);input.current?.focus();}}><header><h2>课程设置</h2><button type="button" aria-label="关闭课程设置面板" onClick={()=>setCourseSettings(false)}><X size={18}/></button></header><label>面向谁<input name="audience" required defaultValue={project.audience||"大学生与终身学习者"}/></label><label>目标时长（分钟）<input name="duration" type="number" min="1" max="240" required defaultValue={project.targetMinutes||45}/></label><label>讲授风格<input name="style" required defaultValue="自然、清楚、有启发"/></label><p>修改经你审阅后生效。</p><button type="submit">提出修改</button></form></>}
          {skillsOpen&&<SkillSettings projectId={project.id} onClose={()=>setSkillsOpen(false)}/>}
          {settings&&<section className="agent-settings" aria-label="Agent 连接设置"><header><strong>Agent 连接</strong><button type="button" onClick={detect} disabled={detecting} aria-label="重新检测连接"><ArrowClockwise size={16} className={detecting?"agent-spin":""}/></button></header><label>Agent<select value={provider} disabled={running} onChange={e=>changeProvider(e.target.value)}><option value="codex">Codex</option><option value="workbuddy">WorkBuddy</option><option value="acp">{providers.find(p=>p.id==="acp")?.name||"自定义 ACP"}</option></select></label><p role="status">{detecting?"正在检测…":available?(current?.authenticated===true?"已登录":"已配置"):current?.detail||"正在读取连接信息…"}</p>{available&&current?.detail&&<details className="connection-details"><summary>连接详情</summary><p>{current.detail}</p></details>}{provider==="workbuddy"&&<WorkbuddyLogin onAuthenticated={detect}/>}{!!current?.models.length&&<><label>模型<select value={model} disabled={running} onChange={e=>{setModel(e.target.value);setEffort("");}}><option value="">账号默认模型</option>{current?.models.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label><label>推理强度<select value={effort} disabled={running} onChange={e=>setEffort(e.target.value)}><option value="">模型默认</option>{(current?.models.find(m=>m.id===model)?.efforts||[]).map(e=><option key={e} value={e}>{e}</option>)}</select></label></>}<small>切换 Agent 将开启新对话。</small></section>}
          <div className="agent-composer">{reference&&<div className="agent-reference-chip"><FileText size={14}/><span>{({analysis:"教案解析",preview:"慕课预览",final:"成片"})[reference.artifact]}{reference.page?` · 第 ${reference.page} 页`:""}</span><button type="button" aria-label="取消产物引用" onClick={()=>setReference(undefined)}><X size={14}/></button></div>}<textarea ref={input} rows={2} maxLength={16000} aria-label="给 AI 助手的要求" value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send();}}} placeholder={available?"说说你想怎么修改…":"先连接你的 Agent，再开始对话"}/><div className="agent-composer-footer"><button type="button" className="agent-settings-button" aria-label="附加操作" onClick={()=>setMoreOpen(v=>!v)}><DesignIcon name="Plus"/></button><button type="button" className="agent-provider-button" onClick={()=>{setSkillsOpen(false);setSettings(v=>!v);}} aria-expanded={settings}><span className={`agent-status-dot ${available?"connected":""}`}/>{current?.name||"Codex"}<CaretDown size={12}/></button><button type="button" className="agent-settings-button" aria-label="Skill 配置" aria-expanded={skillsOpen} onClick={()=>{setSettings(false);setSkillsOpen(v=>!v);}}><BookOpenText size={17}/></button>{running?<button type="button" className="agent-send stop" aria-label="停止 Agent 任务" onClick={stop}><Square size={15} weight="fill"/></button>:<button type="button" className="agent-send" aria-label="发送给 Agent" disabled={!draft.trim()||!available||locked} onClick={send}><DesignIcon name={draft.trim()&&available&&!locked?"ArrowUpActive":"ArrowUp"}/></button>}</div></div>
          <p className="agent-composer-note">{locked?"课程任务正在执行，请完成后再发送。":detecting?"正在检测 Agent…":!available?"打开 Agent 设置，检查安装与登录状态。":""}</p>
        </div>
    </aside>
  </>;
}
