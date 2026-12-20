"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowClockwise, ArrowRight, BookOpenText, CaretDown, CaretLeft, CaretRight, ChatCircleDots, Check, CheckCircle, ClockCountdown, DownloadSimple, FileHtml, FileText, FilmSlate, GraduationCap, ListBullets, MagicWand, Paperclip, Pause, Play, Sparkle, SpinnerGap, Star, WarningCircle, X } from "@phosphor-icons/react";

type Slide={page:number;title:string;text:string;type:string;narration?:string;audioPrompt?:string;voiceoverId?:number;teachingTask?:string;learningOutcome?:string;recordingDirection?:string;plannedDurationSeconds?:number;audioUrl?:string;durationSeconds?:number;audioSource?:"ai"|"recording";aiAudioUrl?:string;aiDurationSeconds?:number;aiNormalized?:boolean;recordingAudioUrl?:string;recordingDurationSeconds?:number;recordingDenoised?:boolean;recordingNormalized?:boolean;audioOutdated?:boolean};
type PlanSection={title:string;startPage:number;endPage:number;purpose:string;keyPoints?:string[];connectionToNext?:string;targetMinutes:number};
type KeyPage={page:number;title:string;reason:string};
type VoicePlan={courseSummary?:string;courseThesis:string;manuscript?:string;manuscriptFormatVersion?:number;sections:PlanSection[];keyPages?:KeyPage[];pages?:Array<{page:number;teachingTask:string;learningOutcome:string;visualFocus:string;continuity:string;targetChars:number}>};
type CourseDesign={voice:{role:string;speakerId?:string;speechRate:number;pitchRate:number;loudnessRate:number};style:string;preview:Record<string,string>;updatedAt:string};
type VideoBatchFile={id:string;url:string;batch:number;startPage:number;endPage:number;durationSeconds:number};
type VideoVersion={id:string;createdAt:string;startPage:number;endPage:number;durationSeconds:number;batchSize:number;concurrency:number;batches:VideoBatchFile[];url?:string;version?:number;analysisStateId?:string;previewStateId?:string};
type RevisionPage={page:number;teachingTask:"导入"|"提出问题"|"展示案例"|"解释机制"|"比较"|"总结"|"转场";learningOutcome:string;visualFocus:string;continuity:string;recordingDirection:string;narration:string|null};
type PendingRevision={id:string;stage:"解析与规划"|"慕课预览";scope:string;instruction:string;summary:string;approach?:string;affectedPages:number[];pages:RevisionPage[];model:string;createdAt:string};
type Project={id:string;title:string;sourceType:string;sourceFile?:string;status:string;createdAt?:string;targetMinutes:number;slides:Slide[];voicePlan?:VoicePlan;design?:CourseDesign;intentions?:{global:string[];chapters:Record<string,string[]>;pages:Record<string,string[]>};videoUrl?:string;videoVersions?:VideoVersion[];pendingRevision?:PendingRevision;error?:string};
type CourseStateStage="解析与规划"|"慕课预览"|"成片";
type BatchProgress={batch:number;startPage:number;endPage:number;range:string;status:"pending"|"running"|"complete"|"error";phase:string;label:string;percent:number;completedPages:number;totalPages:number;currentPage?:number;error?:string};
type GenerationProgress={status:"idle"|"running"|"complete"|"error";phase:string;label:string;percent:number;completedPages:number;totalPages:number;currentBatch?:number;totalBatches?:number;completedBatches?:number;concurrency?:number;currentPage?:number;range?:string;error?:string;batches?:BatchProgress[]};
const STYLE_PRESETS=[
  {label:"沉稳讲授",value:"条理清晰，循序展开；先引导观察，再解释概念，避免照读课件。",icon:BookOpenText},
  {label:"轻松对话",value:"自然亲切，像面对面交流；适当使用提问和回应，让讲解更有陪伴感。",icon:ChatCircleDots},
  {label:"严谨学术",value:"概念准确，论证完整；术语表达严谨，知识层次清晰。",icon:GraduationCap},
  {label:"热情引导",value:"节奏明快，善于鼓励；用有感染力的表达带动学习兴趣。",icon:Star},
  {label:"简洁要点",value:"重点优先，少铺陈；每句话都直接服务于核心知识。",icon:ListBullets}
];
const DEFAULT_SPEAKER_ID="S_33meMNZb2";
const SPEAKER_LABELS:Record<string,string>={[DEFAULT_SPEAKER_ID]:"罗晓阳"};
const SPEAKER_PROFILES:Record<string,string>={[DEFAULT_SPEAKER_ID]:"35–45 岁大学讲师，普通话清晰，语气平静温和，有自然的教学现场感。"};
const DEFAULT_COURSE_FORM={title:"",audience:"高校学生 / 零基础学习者",duration:"45",style:STYLE_PRESETS[0].value};
function timestampedNarration(slide?:Slide){
  if(!slide)return "";
  const lines=(slide.audioPrompt||"").split(/\r?\n/).map(line=>line.trim()).filter(line=>/^\[\d+(?:\.\d+)?s:\d+(?:\.\d+)?s\]/.test(line));
  return lines.length?lines.map(line=>line.replace(/[【】]/g,"")).join("\n\n"):(slide.narration||"");
}
function CourseCard({item,onOpen}:{item:Project;onOpen:(id:string)=>void}){
  const total=item.slides.length,narrated=item.slides.filter(slide=>slide.narration).length,audio=item.slides.filter(slide=>slide.aiAudioUrl).length;
  const hasVideo=!!item.videoVersions?.length||!!item.videoUrl,status=hasVideo?"成片已完成":audio===total&&total?"音频已完成":audio?`音频 ${audio} / ${total}`:narrated===total&&total?"口播已完成":narrated?`口播 ${narrated} / ${total}`:item.voicePlan?"章节已规划":"课件已解析";
  const progress=hasVideo?100:total?Math.round((narrated/total*.55+audio/total*.4)*100):0,code=item.title.match(/^L\d+/)?.[0]||item.sourceType.toUpperCase();
  return <motion.article className="course-card" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.35}}><button type="button" onClick={()=>onOpen(item.id)} aria-label={`打开课程：${item.title}`}><div className="course-card-preview"><img src={`/api/files/${item.id}/thumbnails/slide-01.jpg`} alt={`${item.title} 第一页课件预览`} onError={event=>{event.currentTarget.style.display="none"}}/><span>{code}</span><div className="course-card-open"><ArrowRight size={17} weight="bold"/></div></div><div className="course-card-body"><div className="course-card-title"><div><small>{status}</small><h3>{item.title}</h3></div><strong>{total}<span>页</span></strong></div><div className="course-card-progress" aria-label={`课程制作进度 ${progress}%`}><span style={{width:`${progress}%`}}/></div><div className="course-card-meta"><span>口播 {narrated}/{total}</span><span>音频 {audio}/{total}</span><span>{item.sourceType.toUpperCase()}</span></div></div></button></motion.article>
}
function LoadingState({label,progress,onCancel}:{label:string;progress:GenerationProgress|null;onCancel?:()=>void}){return <div className={`loading-state ${progress?"generation-loading":""}`} role="status" aria-live="polite"><div className="loading-line"><span/><span/><span/></div><p>{progress?.label||label}</p>{progress?<><div className="generation-progress-head"><span>{progress.phase==="planning"?"章节规划":progress.phase==="oralizing"?"口语化改写":progress.phase==="audio"?"逐页生成 MP3":progress.phase==="video"?"逐页导出 MP4":progress.phase==="finalizing"?"整理交付":"按章节撰写"}</span><strong>{progress.percent}%</strong></div><div className="generation-progress-track"><span style={{width:`${progress.percent}%`}}/></div><div className="generation-progress-meta"><span>{progress.currentPage?`正在处理第 ${progress.currentPage} 页`:progress.currentBatch?`第 ${progress.currentBatch} / ${progress.totalBatches} 章`:"准备生成"}</span>{onCancel&&<button type="button" className="generation-cancel" onClick={onCancel}><X size={13} weight="bold"/>取消</button>}</div>{progress.range&&<small>当前处理第 {progress.range} 页，正在依次完成初稿、口语化与时间戳</small>}</>:<small>处理时间取决于课件页数，请保持页面打开</small>}</div>}
function BatchStatusIcon({status}:{status:BatchProgress["status"]}){
  if(status==="complete")return <CheckCircle size={18} weight="fill"/>;
  if(status==="error")return <WarningCircle size={18} weight="fill"/>;
  if(status==="running")return <SpinnerGap className="batch-spinner" size={18} weight="bold"/>;
  return <ClockCountdown size={18} weight="duotone"/>;
}
function BatchProgressPanel({progress,onCancel}:{progress:GenerationProgress;onCancel?:()=>void}){
  if(!progress.batches?.length)return null;
  const completed=progress.completedBatches||0,total=progress.totalBatches||progress.batches.length;
  return <section className="export-monitor" aria-label="视频分批导出进度">
    <header className="export-monitor-head">
      <div className="export-monitor-title">
        <span className="export-monitor-icon"><FilmSlate size={19} weight="duotone"/></span>
        <div><small>VIDEO EXPORT</small><strong>分批顺序导出</strong><p>{progress.label}</p></div>
      </div>
      <div className="export-monitor-total"><strong>{progress.percent}<span>%</span></strong><small>总进度</small></div>
      {onCancel&&<button type="button" className="export-cancel" onClick={onCancel}><X size={14} weight="bold"/><span>取消导出</span></button>}
    </header>
    <div className="export-overall-track" aria-label={`总进度 ${progress.percent}%`}><span style={{width:`${progress.percent}%`}}/></div>
    <div className="export-monitor-stats">
      <div><span>已完成</span><strong>{completed}<small> / {total} 批</small></strong></div>
      <div><span>当前任务</span><strong>{Math.min(progress.concurrency||1,total)}<small> 批</small></strong></div>
      <div><span>导出范围</span><strong>{progress.range||`共 ${progress.totalPages} 页`}<small>{progress.range?" 页":""}</small></strong></div>
      <div><span>已处理</span><strong>{progress.completedPages}<small> / {progress.totalPages} 页</small></strong></div>
    </div>
    <div className="batch-progress-list">
      {progress.batches.map(batch=>{
        const stateLabel=batch.status==="complete"?"已完成":batch.status==="error"?"导出失败":batch.status==="pending"?"排队等待":"正在导出";
        return <article className={`batch-progress-row ${batch.status}`} key={batch.batch}>
          <div className="batch-status-icon"><BatchStatusIcon status={batch.status}/></div>
          <div className="batch-progress-copy"><div><strong>第 {String(batch.batch).padStart(2,"0")} 批</strong><span>{batch.range} 页</span></div><small>{batch.currentPage?`正在处理第 ${batch.currentPage} 页`:batch.label}</small></div>
          <div className="batch-progress-meter"><div><span style={{width:`${batch.percent}%`}}/></div><small>{batch.completedPages} / {batch.totalPages} 页</small></div>
          <div className="batch-progress-value"><strong>{batch.status==="complete"?100:batch.percent}<span>%</span></strong><small>{stateLabel}</small></div>
        </article>})}
    </div>
  </section>;
}
function InlineLoadingState({label,progress,onCancel}:{label:string;progress:GenerationProgress|null;onCancel?:()=>void}){
  if(progress?.batches?.length)return <div className="inline-loading-wrap" role="status" aria-live="polite"><BatchProgressPanel progress={progress} onCancel={onCancel}/></div>;
  return <div className="inline-loading-wrap" role="status" aria-live="polite"><div className="inline-loading-state"><span className="inline-loading-icon"><i/><i/><i/></span><div className="inline-loading-copy"><strong>{progress?.label||label}</strong><small>{progress?.phase==="audio"?"正在生成配音":progress?.phase==="video"?"正在录制并合成视频":progress?.phase==="planning"?"正在生成课程规划":"正在处理，请稍候"}</small></div>{progress&&<><div className="inline-loading-progress"><span style={{width:`${progress.percent}%`}}/></div><b>{progress.percent}%</b></>}{onCancel&&<button type="button" className="generation-cancel" onClick={onCancel}><X size={13} weight="bold"/>取消</button>}</div></div>;
}

function ModificationRail({currentStage,proposal,busy,busyLabel,progress,videoVersions,selectedVideoVersion,exportOpen,exportStart,exportEnd,exportBatchSize,totalPages,canExport,onCreate,onDecision,onCancel,onStageChange,onVideoVersionChange,onExportExpandedChange,onExportStartChange,onExportEndChange,onExportBatchSizeChange,onRunExport}:{currentStage:CourseStateStage;proposal?:PendingRevision;busy:boolean;busyLabel:string;progress:GenerationProgress|null;videoVersions:VideoVersion[];selectedVideoVersion:string;exportOpen:boolean;exportStart:number;exportEnd:number;exportBatchSize:number;totalPages:number;canExport:boolean;onCreate:(query:string)=>Promise<string|undefined>;onDecision:(decision:"accept"|"reject")=>void;onCancel:()=>void;onStageChange:(stage:CourseStateStage)=>void;onVideoVersionChange:(id:string)=>void;onExportExpandedChange:(open:boolean)=>void;onExportStartChange:(page:number)=>void;onExportEndChange:(page:number)=>void;onExportBatchSizeChange:(size:number)=>void;onRunExport:()=>void}){
  const [query,setQuery]=useState(""),[inputError,setInputError]=useState(""),[optimizeOpen,setOptimizeOpen]=useState(false);
  const canModify=currentStage!=="成片",stageProposal=proposal,showOptimize=optimizeOpen||!!stageProposal;
  const submit=async()=>{if(!query.trim()||busy||stageProposal)return;setInputError("");const message=await onCreate(query.trim());if(message)setInputError(message);else setQuery("")};
  return <aside className="modification-rail" aria-label="课程阶段与修改">
    <header><strong>课程制作</strong></header>
    <nav className="modification-stage-tabs" aria-label="课程制作阶段">{(["解析与规划","慕课预览","成片"] as CourseStateStage[]).map((stage,index)=>{const label=stage==="解析与规划"?"教案解析":stage==="慕课预览"?"慕课预览":"成片";return <button type="button" className={currentStage===stage?"active":""} onClick={()=>onStageChange(stage)} key={stage}><span>{String(index+1).padStart(2,"0")}</span><strong>{label}</strong></button>})}</nav>
    {busy&&<section className="modification-runtime" role="status" aria-live="polite">
      <SpinnerGap className="batch-spinner" size={17}/><div><strong>{busyLabel||"正在处理"}</strong><small>{progress?.currentPage?`正在处理第 ${progress.currentPage} 页`:progress?.range?`影响第 ${progress.range} 页`:"正在整理结果"}</small>{progress&&<span><i style={{width:`${progress.percent}%`}}/></span>}</div><button type="button" aria-label="取消当前任务" onClick={onCancel}><X size={13} weight="bold"/></button>
    </section>}
    {canModify&&<div className="rail-tools">
      <section className={`rail-tool ${showOptimize?"open":""}`}>
        <button type="button" className="rail-tool-trigger" aria-expanded={showOptimize} onClick={()=>{if(stageProposal)return;setOptimizeOpen(value=>!value);onExportExpandedChange(false)}}><span><MagicWand size={17} weight="duotone"/><strong>一键优化</strong></span><CaretDown size={13} weight="bold"/></button>
        {showOptimize&&<div className="rail-tool-panel">
          {stageProposal?<article className="modification-proposal">
            <header><b>{stageProposal.scope}</b><p>{stageProposal.instruction}</p></header>
            <div><small>调整思路</small><p>{stageProposal.approach||stageProposal.summary}</p></div>
            <footer><button type="button" className="reject" disabled={busy} onClick={()=>onDecision("reject")}><X size={14} weight="bold"/>拒绝</button><button type="button" className="accept" disabled={busy} onClick={()=>onDecision("accept")}><Check size={14} weight="bold"/>接受修改</button></footer>
          </article>:<>
            <textarea aria-label="优化要求" value={query} onChange={event=>{setQuery(event.target.value);if(inputError)setInputError("")}} placeholder={currentStage==="慕课预览"?"说明范围和要求，例如：第 6 页讲得更口语化，增加一个生活类比。":"说明范围和要求，例如：第一章时间缩短到 3 分钟。"}/>
            {inputError&&<p className="modification-input-error" role="alert">{inputError}</p>}
            <button type="button" className="modification-submit" disabled={!query.trim()||busy} onClick={submit}>{busy?<SpinnerGap className="batch-spinner" size={15}/>:<ArrowRight size={15} weight="bold"/>}{busy?"正在理解要求":"生成优化方案"}</button>
          </>}
        </div>}
      </section>
      {currentStage==="慕课预览"&&<section className={`rail-tool ${exportOpen?"open":""}`}>
        <button type="button" className="rail-tool-trigger" disabled={!canExport} aria-expanded={exportOpen} onClick={()=>{setOptimizeOpen(false);onExportExpandedChange(!exportOpen)}}><span><FilmSlate size={17} weight="duotone"/><strong>导出成片</strong></span><CaretDown size={13} weight="bold"/></button>
        {exportOpen&&<div className="rail-tool-panel rail-export-panel" role="region" aria-label="导出成片设置">
          <div className="rail-export-fields"><label><span>起始页</span><input type="number" min="1" max={totalPages} value={exportStart} onChange={event=>onExportStartChange(Number(event.target.value))}/></label><label><span>结束页</span><input type="number" min="1" max={totalPages} value={exportEnd} onChange={event=>onExportEndChange(Number(event.target.value))}/></label><label className="wide"><span>每批页数</span><input type="number" min="1" max="12" value={exportBatchSize} onChange={event=>onExportBatchSizeChange(Number(event.target.value))}/></label></div>
          <div className="export-range-shortcuts"><button type="button" onClick={()=>{onExportStartChange(1);onExportEndChange(totalPages)}}>全部页</button></div>
          <button className="export-range-submit" type="button" disabled={busy||exportStart<1||exportEnd>totalPages||exportStart>exportEnd||exportBatchSize<1||exportBatchSize>12} onClick={onRunExport}><FilmSlate size={15} weight="fill"/>开始导出</button>
        </div>}
      </section>}
    </div>}
    {currentStage==="成片"&&<section className="final-version-rail" aria-label="成片版本">
      <header><strong>成片版本</strong><span>{videoVersions.length}</span></header>
      {videoVersions.length?<div>{videoVersions.map((version,index)=>{const label=`成片 V${videoVersions.length-index}`;return <button type="button" className={selectedVideoVersion===version.id?"active":""} onClick={()=>onVideoVersionChange(version.id)} key={version.id}><span><strong>{label}</strong><small>第 {version.startPage}–{version.endPage} 页</small></span><b>{Math.max(1,version.batches.length)} 批</b></button>})}</div>:<p>导出后将在这里保留成片版本。</p>}
    </section>}
  </aside>
}

export default function Home(){
  const reduceMotion=useReducedMotion();
  const [deck,setDeck]=useState<File|null>(null),[outline,setOutline]=useState<File|null>(null),[project,setProject]=useState<Project|null>(null),[projects,setProjects]=useState<Project[]>([]),[busy,setBusy]=useState(""),[generationProgress,setGenerationProgress]=useState<GenerationProgress|null>(null),[error,setError]=useState(""),[selectedPage,setSelectedPage]=useState(0),[designOpen,setDesignOpen]=useState(false),[finalOpen,setFinalOpen]=useState(false),[selectedVideoVersion,setSelectedVideoVersion]=useState(""),[selectedVideoBatch,setSelectedVideoBatch]=useState(""),[globalPlaying,setGlobalPlaying]=useState(false),[exportOpen,setExportOpen]=useState(false),[exportStart,setExportStart]=useState(1),[exportEnd,setExportEnd]=useState(1),[exportBatchSize,setExportBatchSize]=useState(6);
  const deckFrame=useRef<HTMLIFrameElement>(null),thumbnailTimeline=useRef<HTMLDivElement>(null),deckObserver=useRef<MutationObserver|null>(null),deckSyncTimer=useRef<ReturnType<typeof setTimeout>|null>(null),audioPlayer=useRef<HTMLAudioElement>(null),globalPlaybackPending=useRef(false),generationController=useRef<AbortController|null>(null);
  const [audioCurrent,setAudioCurrent]=useState(0),[audioDuration,setAudioDuration]=useState(0),[audioPlaying,setAudioPlaying]=useState(false),[,setAudioPositions]=useState<Record<"ai"|"recording",number>>({ai:0,recording:0});
  const [scriptGenerating,setScriptGenerating]=useState(false);
  const [homeIntent,setHomeIntent]=useState(""),[homeDuration,setHomeDuration]=useState(45),[homeSpeaker,setHomeSpeaker]=useState(DEFAULT_SPEAKER_ID),[homeDragging,setHomeDragging]=useState(false);
  const homeFileInput=useRef<HTMLInputElement>(null);
  const activeSlide=useMemo(()=>project?.slides[selectedPage],[project,selectedPage]);
  const reportOutline=useMemo(()=>project?.voicePlan?.sections||[],[project?.voicePlan?.sections]);
  const teacherName=project?SPEAKER_LABELS[project.design?.voice?.speakerId||DEFAULT_SPEAKER_ID]||"默认教师":"";
  const reportKeyPages=useMemo<KeyPage[]>(()=>{if(!project)return [];if(project.voicePlan?.keyPages?.length)return project.voicePlan.keyPages;return [...project.slides].filter(slide=>slide.text.trim()).sort((a,b)=>b.text.length-a.text.length).slice(0,3).sort((a,b)=>a.page-b.page).map(slide=>({page:slide.page,title:slide.title,reason:"历史课程未保存重点页理由"}))},[project]);
  const activePlanSection=useMemo(()=>project?.voicePlan?.sections.find(section=>activeSlide&&activeSlide.page>=section.startPage&&activeSlide.page<=section.endPage)||project?.voicePlan?.sections[0],[project?.voicePlan?.sections,activeSlide]);
  const activePlanPage=useMemo(()=>project?.voicePlan?.pages?.find(page=>page.page===activeSlide?.page),[project?.voicePlan?.pages,activeSlide?.page]);
  const activeSectionSlides=useMemo(()=>project&&activePlanSection?project.slides.filter(slide=>slide.page>=activePlanSection.startPage&&slide.page<=activePlanSection.endPage):[],[project,activePlanSection]);
  const activePlanDuration=activeSlide?.plannedDurationSeconds||activeSlide?.durationSeconds||Math.max(15,Math.round((activePlanPage?.targetChars||120)/4.8));
  const previousPlanSlide=project&&selectedPage>0?project.slides[selectedPage-1]:undefined,nextPlanSlide=project&&selectedPage<project.slides.length-1?project.slides[selectedPage+1]:undefined;
  const videoVersions=useMemo<VideoVersion[]>(()=>project?.videoVersions?.length?project.videoVersions:project?.videoUrl?[{id:"v-legacy",createdAt:project.createdAt||new Date(0).toISOString(),startPage:1,endPage:project.slides.length,durationSeconds:project.slides.reduce((total,slide)=>total+(slide.durationSeconds||0),0),batchSize:project.slides.length,concurrency:1,batches:[{id:"v-legacy-b01",url:project.videoUrl,batch:1,startPage:1,endPage:project.slides.length,durationSeconds:project.slides.reduce((total,slide)=>total+(slide.durationSeconds||0),0)}]}]:[],[project]);
  const activeVideoVersion=useMemo(()=>videoVersions.find(version=>version.id===selectedVideoVersion)||videoVersions[0],[videoVersions,selectedVideoVersion]);
  const activeVideoBatch=useMemo(()=>activeVideoVersion?.batches.find(batch=>batch.id===selectedVideoBatch)||activeVideoVersion?.batches[0],[activeVideoVersion,selectedVideoBatch]);
  const currentStage:CourseStateStage=designOpen?"解析与规划":finalOpen?"成片":"慕课预览";
  const activeProposal=project?.pendingRevision?.stage===currentStage?project.pendingRevision:undefined,pendingPages=new Set(activeProposal?.affectedPages||[]),activePagePending=!!activeSlide&&pendingPages.has(activeSlide.page);
  const hasActiveNarration=!!(activeSlide?.audioPrompt||activeSlide?.narration);
  useEffect(()=>{fetch("/api/projects/list").then(response=>response.json()).then(data=>Array.isArray(data)&&setProjects(data)).catch(()=>{})},[]);
  // A project route redirects here with its id so shared/local links can open the course directly.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(()=>{const id=new URLSearchParams(window.location.search).get("project");if(id)void openProject(id)},[]);
  useEffect(()=>{const receive=(event:MessageEvent)=>{if(event.origin!==window.location.origin||event.data?.type!=="mooc-slide-change")return;const index=Number(event.data.index);if(Number.isInteger(index)&&index>=0&&index<(project?.slides.length||0)){if(globalPlaying)globalPlaybackPending.current=true;setSelectedPage(index)}};window.addEventListener("message",receive);return()=>window.removeEventListener("message",receive)},[project?.slides.length,globalPlaying]);
  useEffect(()=>{thumbnailTimeline.current?.querySelector<HTMLElement>(`.thumbnail[data-index="${selectedPage}"]`)?.scrollIntoView({behavior:reduceMotion?"auto":"smooth",block:"nearest",inline:"center"})},[selectedPage,reduceMotion]);
  useEffect(()=>{if(!globalPlaying||!globalPlaybackPending.current)return;const audio=audioPlayer.current;if(!audio||!activeSlide?.audioUrl){globalPlaybackPending.current=false;setGlobalPlaying(false);setError(`第 ${activeSlide?.page||selectedPage+1} 页没有音频，全局播放已暂停。`);return}globalPlaybackPending.current=false;audio.currentTime=0;setAudioCurrent(0);void audio.play().catch(()=>{setGlobalPlaying(false);setError("浏览器未能开始播放，请再点击一次全局播放。")})},[activeSlide?.audioUrl,activeSlide?.page,globalPlaying,selectedPage]);
  useEffect(()=>()=>{generationController.current?.abort();deckObserver.current?.disconnect();if(deckSyncTimer.current)clearTimeout(deckSyncTimer.current)},[]);
  async function request(url:string,options?:RequestInit){const response=await fetch(url,options),data=await response.json();if(!response.ok)throw new Error(data.error||"处理失败");return data}
  function beginGeneration(){generationController.current?.abort();const controller=new AbortController();generationController.current=controller;return controller}
  function finishGeneration(controller:AbortController){if(generationController.current===controller)generationController.current=null}
  function cancelled(reason:unknown){return reason instanceof Error&&reason.name==="AbortError"}
  function cancelGeneration(){const controller=generationController.current;if(generationProgress?.phase==="video"&&project)void fetch(`/api/projects/${project.id}/video/cancel`,{method:"POST"}).catch(()=>{}).finally(()=>controller?.abort());else controller?.abort();generationController.current=null;setBusy("");setGenerationProgress(null);setScriptGenerating(false);setError("")}
  function attachHomeFiles(files:FileList|File[]){
    let recognized=false;
    Array.from(files).forEach(file=>{const extension=file.name.split(".").pop()?.toLowerCase()||"";if(["html","htm","pdf","ppt","pptx","zip"].includes(extension)){setDeck(file);recognized=true}else if(["md","txt","docx"].includes(extension)){setOutline(file);recognized=true}});
    setHomeDragging(false);
    if(recognized)setError("");else setError("暂不支持这个文件格式，请上传课件或教案文件。");
  }
  async function createProject(){if(!deck){setError("请先上传一份课件。");return}const controller=beginGeneration();setBusy("正在解析课件与规划课程");setError("");try{const body=new FormData();body.append("deck",deck);if(outline)body.append("outline",outline);body.append("audience",DEFAULT_COURSE_FORM.audience);body.append("duration",String(homeDuration));body.append("style",DEFAULT_COURSE_FORM.style);body.append("intent",homeIntent.trim());body.append("speakerId",homeSpeaker);body.append("role",SPEAKER_PROFILES[homeSpeaker]||SPEAKER_PROFILES[DEFAULT_SPEAKER_ID]);const parsed=await request("/api/projects",{method:"POST",body,signal:controller.signal});const next=await request(`/api/projects/${parsed.id}/script`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"plan"}),signal:controller.signal});setProject(next);setFinalOpen(false);setSelectedVideoVersion("");setDesignOpen(true);setExportStart(1);setExportEnd(next.slides.length||1)}catch(reason){if(!cancelled(reason))setError(reason instanceof Error?reason.message:"处理失败")}finally{finishGeneration(controller);setBusy("")}}
  async function runVideoRange(){if(!project)return;const start=Math.max(1,Math.min(project.slides.length,Math.floor(exportStart))),end=Math.max(1,Math.min(project.slides.length,Math.floor(exportEnd)));if(start>end){setError("导出起始页不能大于结束页。");return}const controller=beginGeneration(),total=end-start+1;setGlobalPlaying(false);audioPlayer.current?.pause();setBusy(`正在分批导出第 ${start}–${end} 页`);setError("");setGenerationProgress({status:"running",phase:"video",label:`正在拆分第 ${start}–${end} 页`,percent:1,completedPages:0,totalPages:total,range:`${start}–${end}`});let timer:ReturnType<typeof setInterval>|undefined;try{const poll=async()=>{try{const [progressResponse,projectResponse]=await Promise.all([fetch(`/api/projects/${project.id}/video/progress`,{cache:"no-store",signal:controller.signal}),fetch(`/api/projects/${project.id}`,{cache:"no-store",signal:controller.signal})]);if(progressResponse.ok)setGenerationProgress(await progressResponse.json());if(projectResponse.ok){const current=await projectResponse.json();setProject(current);if(current.videoVersions?.[0]?.id)setSelectedVideoVersion(current.videoVersions[0].id)}}catch{return}};timer=setInterval(poll,1200);await poll();const next=await request(`/api/projects/${project.id}/video`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"batches",startPage:start,endPage:end,batchSize:exportBatchSize}),signal:controller.signal});setProject(next);setSelectedVideoVersion(next.videoVersions?.[0]?.id||"");setDesignOpen(false);setFinalOpen(true)}catch(reason){if(!cancelled(reason))setError(reason instanceof Error?reason.message:"视频导出失败")}finally{if(timer)clearInterval(timer);finishGeneration(controller);setBusy("");setGenerationProgress(null)}}
  function openDesign(){if(!project)return;audioPlayer.current?.pause();setGlobalPlaying(false);setExportOpen(false);setFinalOpen(false);setError("");setDesignOpen(true)}
  function openPreview(){setExportOpen(false);setFinalOpen(false);setDesignOpen(false)}
  function openFinal(){audioPlayer.current?.pause();setGlobalPlaying(false);setExportOpen(false);setDesignOpen(false);setFinalOpen(true);setSelectedVideoVersion(current=>current||videoVersions[0]?.id||"")}
  function navigateStage(stage:CourseStateStage){
    if(stage==="解析与规划")openDesign();else if(stage==="慕课预览")openPreview();else openFinal();
  }
  async function createModification(query:string):Promise<string|undefined>{
    if(!project||busy||currentStage==="成片")return;
    setBusy("正在整理优化方案");setError("");
    try{const response=await request(`/api/projects/${project.id}/revisions`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query,stage:currentStage})});setProject(response.project);const first=response.proposal?.affectedPages?.[0];if(first)setSelectedPage(Math.max(0,project.slides.findIndex(slide=>slide.page===first)));return undefined}
    catch(reason){return reason instanceof Error?reason.message:"无法理解修改要求，请同时说明修改范围和具体要求。"}
    finally{setBusy("")}
  }
  async function decideModification(decision:"accept"|"reject"){
    if(!project?.pendingRevision||busy)return;
    setBusy(decision==="accept"?(currentStage==="慕课预览"?"正在应用修改并更新语音":"正在应用修改"):"正在放弃修改");setError("");
    try{const response=await request(`/api/projects/${project.id}/revisions`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({decision,proposalId:project.pendingRevision.id})});setProject(response.project);if(response.warning)setError(response.warning)}
    catch(reason){setError(reason instanceof Error?reason.message:"修改处理失败")}
    finally{setBusy("")}
  }
  async function generateNarrationPreview(){
    if(!project||scriptGenerating)return;
    if(!project.voicePlan){setError("请先生成口播规划。");return}
    let current:Project=project;
    const sections=current.voicePlan?.sections||[];
    const controller=beginGeneration();setProject(current);setSelectedPage(0);openPreview();setScriptGenerating(true);setError("");
    try{
      for(const [sectionIndex,section] of sections.entries()){
        const sectionSlides=current.slides.filter((slide:Slide)=>slide.page>=section.startPage&&slide.page<=section.endPage);
        if(sectionSlides.length&&sectionSlides.every((slide:Slide)=>!!slide.narration)){
          if(sectionSlides.some((slide:Slide)=>!slide.aiAudioUrl)){current=await request(`/api/projects/${current.id}/audio`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"chapter",sectionIndex,force:false}),signal:controller.signal});setProject(current)}
          continue;
        }
        setGenerationProgress({status:"running",phase:"preparing",label:`正在生成：${section.title}`,percent:Math.round(sectionIndex/sections.length*100),completedPages:current.slides.filter((slide:Slide)=>!!slide.narration).length,totalPages:current.slides.length,currentBatch:sectionIndex+1,totalBatches:sections.length,range:`${section.startPage}-${section.endPage}`});
        let timer:ReturnType<typeof setInterval>|undefined;
        try{
          const poll=async()=>{try{const response=await fetch(`/api/projects/${current.id}/script/progress`,{cache:"no-store",signal:controller.signal});if(response.ok)setGenerationProgress(await response.json())}catch{return}};
          timer=setInterval(poll,900);await poll();
          current=await request(`/api/projects/${current.id}/script`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"chapter",sectionIndex}),signal:controller.signal});
          current=await request(`/api/projects/${current.id}/audio`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"chapter",sectionIndex,force:true}),signal:controller.signal});
          setProject(current);
        }finally{if(timer)clearInterval(timer)}
      }
      setGenerationProgress({status:"complete",phase:"complete",label:"口播稿预览已生成",percent:100,completedPages:current.slides.filter((slide:Slide)=>!!slide.narration).length,totalPages:current.slides.length});
    }catch(reason){if(!cancelled(reason)){const message=reason instanceof Error?reason.message:"口播稿生成失败";setError(`${message} 已完成的页面已保留，可点击“继续生成口播稿预览”从中断章节重试。`)}}finally{finishGeneration(controller);setScriptGenerating(false);setTimeout(()=>setGenerationProgress(null),cancelled(controller.signal.reason)?0:1400)}
  }
  function resetProject(){generationController.current?.abort();generationController.current=null;audioPlayer.current?.pause();setGlobalPlaying(false);setExportOpen(false);setProject(null);setSelectedPage(0);setDesignOpen(false);setFinalOpen(false);setSelectedVideoVersion("");setBusy("");setGenerationProgress(null);setScriptGenerating(false);setError("")}
  async function openProject(id:string){const controller=beginGeneration();setBusy("正在打开课程");setError("");try{const next=await request(`/api/projects/${id}`,{signal:controller.signal});setProject(next);setSelectedPage(0);setGlobalPlaying(false);setFinalOpen(false);setSelectedVideoVersion(next.videoVersions?.[0]?.id||"");setExportStart(1);setExportEnd(next.slides.length||1);setDesignOpen(!next.slides.length||!next.slides.every((slide:Slide)=>!!slide.narration))}catch(reason){if(!cancelled(reason))setError(reason instanceof Error?reason.message:"课程打开失败")}finally{finishGeneration(controller);setBusy("")}}
  function syncDeckPage(index:number){
    const win=deckFrame.current?.contentWindow as (Window&{go?:(index:number)=>void;show?:(index:number)=>void;__currentSlideIndex?:number})|null;
    if(!win)return;
    if(win.__currentSlideIndex===index)return;
    const move=(attempt=0)=>{if(typeof win.go==="function")win.go(index);else win.show?.(index);if(win.__currentSlideIndex!==index&&attempt<3)deckSyncTimer.current=setTimeout(()=>move(attempt+1),800)};
    if(deckSyncTimer.current)clearTimeout(deckSyncTimer.current);
    move();
  }
  function selectPage(index:number){if(!project||index<0||index>=project.slides.length)return;if(globalPlaying)globalPlaybackPending.current=true;audioPlayer.current?.pause();setAudioPlaying(false);setAudioCurrent(0);setAudioDuration(project.slides[index]?.durationSeconds||0);setSelectedPage(index);syncDeckPage(index)}
  async function toggleAudio(){const audio=audioPlayer.current;if(!audio||!activeSlide?.audioUrl)return;setGlobalPlaying(false);if(audio.paused)await audio.play();else audio.pause()}
  function seekAudio(value:number){const audio=audioPlayer.current;if(!audio)return;audio.currentTime=value;setAudioCurrent(value)}
  async function toggleGlobalPlayback(){const audio=audioPlayer.current;if(!project)return;if(globalPlaying){setGlobalPlaying(false);audio?.pause();return}if(!activeSlide?.audioUrl){setError(`第 ${activeSlide?.page||selectedPage+1} 页没有音频，无法开始全局播放。`);return}setError("");setGlobalPlaying(true);if(audio){try{await audio.play()}catch{setGlobalPlaying(false);setError("浏览器未能开始播放，请再点击一次。")}}}
  function handleAudioEnded(){setAudioPlaying(false);if(!globalPlaying||!project)return;if(selectedPage>=project.slides.length-1){setGlobalPlaying(false);return}const next=project.slides[selectedPage+1];if(!next.audioUrl){setGlobalPlaying(false);setError(`第 ${next.page} 页没有音频，全局播放已暂停。`);return}globalPlaybackPending.current=true;selectPage(selectedPage+1)}
  const formatAudioTime=(seconds:number)=>`${Math.floor((Number.isFinite(seconds)?seconds:0)/60)}:${String(Math.floor((Number.isFinite(seconds)?seconds:0)%60)).padStart(2,"0")}`;
  function connectDeckPageSync(){
    const frame=deckFrame.current,win=frame?.contentWindow as (Window&{__currentSlideIndex?:number})|null;if(!win)return;
    const deck=win.document.getElementById("deck"),nav=win.document.getElementById("nav");if(!deck)return;
    const notify=()=>{const activeDot=nav?.querySelector<HTMLElement>(".dot.active"),dotIndex=Number(activeDot?.dataset.i),index=Number.isInteger(win.__currentSlideIndex)?Number(win.__currentSlideIndex):dotIndex;if(Number.isInteger(index)&&index>=0)win.parent.postMessage({type:"mooc-slide-change",index},win.location.origin)};
    deckObserver.current?.disconnect();deckObserver.current=new MutationObserver(notify);deckObserver.current.observe(deck,{attributes:true,attributeFilter:["style"]});if(nav)deckObserver.current.observe(nav,{subtree:true,attributes:true,attributeFilter:["class"]});
    syncDeckPage(selectedPage);notify();
  }
  const designDone=!!project?.design;
  const narratedCount=project?.slides.filter(slide=>slide.narration).length||0;
  const narrationComplete=!!project?.slides.length&&narratedCount===project.slides.length;
  const planGenerating=!!project&&designOpen&&!project.voicePlan&&!!busy&&generationProgress?.phase==="planning";
  const projectOperationBusy=!!project&&!!busy&&!planGenerating;
  const generatingSection=scriptGenerating&&generationProgress?.currentBatch?project?.voicePlan?.sections[generationProgress.currentBatch-1]:undefined;
  const activePageGenerationState=!hasActiveNarration&&scriptGenerating?(generatingSection&&activeSlide&&activeSlide.page>=generatingSection.startPage&&activeSlide.page<=generatingSection.endPage?"generating":"pending"):"";
  return <main className={`page-shell ${project?`project-mode ${designOpen?"design-page":finalOpen?"final-page":"preview-page"}`:"home-mode"}`} id="content">
    <a href="#content" className="skip-link">跳到主要内容</a>
    {!project&&<><header className="home-nav"><span className="moocer-brand">MOOCER</span></header><div className={`home-content ${busy?"is-busy":""}`} aria-busy={!!busy}>
      <section className="home-studio" aria-labelledby="home-studio-title"><h1 id="home-studio-title">把课件变成一门课</h1><p className="home-studio-lead">上传课件，告诉我你想怎么讲。</p>
      <motion.section className={`home-create home-chat-create ${homeDragging?"is-dragging":""}`} initial={reduceMotion?false:{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{duration:.5,delay:.06,ease:[.2,.8,.2,1]}} aria-label="通过对话新建课程" onDragEnter={event=>{event.preventDefault();setHomeDragging(true)}} onDragOver={event=>{event.preventDefault();setHomeDragging(true)}} onDragLeave={()=>setHomeDragging(false)} onDrop={event=>{event.preventDefault();attachHomeFiles(event.dataTransfer.files)}}>
        {homeDragging&&<div className="home-chat-drop-hint"><Paperclip size={20} weight="duotone"/><strong>松开即可添加文件</strong></div>}
        <textarea aria-label="课程制作意图" value={homeIntent} onChange={event=>setHomeIntent(event.target.value)} onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey&&deck&&!busy){event.preventDefault();void createProject()}}} placeholder="上传课件，并告诉我这门课面向谁、重点讲什么、希望怎么讲……"/>
        {(deck||outline)&&<div className="home-chat-attachments">
          {deck&&<span><FileHtml size={15} weight="duotone"/><b>{deck.name}</b><button type="button" aria-label="移除课件" onClick={()=>setDeck(null)}><X size={12} weight="bold"/></button></span>}
          {outline&&<span><FileText size={15} weight="duotone"/><b>{outline.name}</b><button type="button" aria-label="移除教案" onClick={()=>setOutline(null)}><X size={12} weight="bold"/></button></span>}
        </div>}
        <div className="home-chat-toolbar">
          <div className="home-chat-tools">
            <input ref={homeFileInput} className="home-chat-file-input" type="file" multiple accept=".html,.htm,.pdf,.ppt,.pptx,.zip,.md,.txt,.docx" onChange={event=>{if(event.target.files)attachHomeFiles(event.target.files);event.currentTarget.value=""}}/>
            <button type="button" className="home-attach-button" aria-label="添加课件或教案" title="添加课件或教案，也可拖拽上传" onClick={()=>homeFileInput.current?.click()}><Paperclip size={18} weight="bold"/></button>
            <label className="home-inline-select"><GraduationCap size={15} weight="duotone"/><span>导师/音色</span><select aria-label="导师与音色" value={homeSpeaker} onChange={event=>setHomeSpeaker(event.target.value)}><option value={DEFAULT_SPEAKER_ID}>{SPEAKER_LABELS[DEFAULT_SPEAKER_ID]}</option></select></label>
            <label className="home-inline-select"><ClockCountdown size={15} weight="duotone"/><select aria-label="课程时长" value={homeDuration} onChange={event=>setHomeDuration(Number(event.target.value))}><option value={30}>30 分钟</option><option value={45}>45 分钟</option><option value={60}>60 分钟</option></select></label>
          </div>
          <button className="primary home-chat-send" disabled={!!busy||!deck} onClick={createProject} aria-label="开始解析课程"><ArrowRight size={17} weight="bold"/></button>
        </div>
        {error&&<div className="error" role="alert"><strong>课程没有创建成功</strong><span>{error}</span></div>}
      </motion.section></section>
      {busy&&<motion.div className="home-inline-loading" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}><InlineLoadingState label={busy} progress={generationProgress} onCancel={cancelGeneration}/></motion.div>}
      <section className="course-collection" aria-labelledby="course-library-title"><header><h2 id="course-library-title">我的课程</h2><span>{projects.length?`${projects.length} 门`:`暂无课程`}</span></header>{projects.length?<div className="course-grid">{projects.map(item=><CourseCard item={item} onOpen={openProject} key={item.id}/>)}</div>:<div className="course-empty"><BookOpenText size={24} weight="duotone"/><div><strong>还没有课程</strong></div></div>}</section>
      <footer className="home-footer"><span>MOOCER</span></footer>
    </div></>}

    {project&&<section className={`project-stage ${projectOperationBusy?"operation-busy":""}`} aria-busy={!!busy}>
      <header className="editor-topbar"><span className="moocer-brand editor-brand">MOOCER</span><button className="editor-back" onClick={resetProject}><CaretLeft size={14} weight="bold"/>课程列表</button><h1>{project.title.replace(/^L\d+\s*[·・]?\s*/,"")}</h1></header>
      <nav className="workflow-sidebar" aria-label="课程制作步骤">
        <button type="button" className={`${designDone?"done":""} ${designOpen?"active":""}`} onClick={()=>navigateStage("解析与规划")}><span>{designDone?<Check size={15} weight="bold"/>:"01"}</span><strong>教案解析</strong></button>
        <button type="button" className={`${narrationComplete?"done":""} ${!designOpen&&!finalOpen?"active":""}`} disabled={!narratedCount&&!scriptGenerating} onClick={()=>navigateStage("慕课预览")}><span>{narrationComplete?<Check size={15} weight="bold"/>:"02"}</span><strong>慕课预览</strong></button>
        <button type="button" className={`${videoVersions.length?"done":""} ${finalOpen?"active":""}`} onClick={()=>navigateStage("成片")}><span>{videoVersions.length?<Check size={15} weight="bold"/>:"03"}</span><strong>成片</strong></button>
      </nav>
      <div className="project-workspace">
      <div className="design-zone">
        <AnimatePresence initial={false}>{designOpen&&<motion.section className={`design-panel ${planGenerating?"is-planning":""}`} initial={{opacity:0,height:0}} animate={{opacity:1,height:"auto"}} exit={{opacity:0,height:0}} transition={{duration:.26,ease:[.2,.8,.2,1]}} aria-label="慕课设计">
          <section className="analysis-report" aria-label="课件解析报告">
            {project.voicePlan&&<>
              <section className="analysis-block analysis-overall" aria-labelledby="analysis-overall-title">
                <div className="analysis-overall-grid">
                  <article className="analysis-overall-main"><h3 id="analysis-overall-title">总内容摘要</h3><p>{project.voicePlan.courseSummary||project.voicePlan.courseThesis}</p><div><h3>课程主线</h3><p>{project.voicePlan.courseThesis}</p></div></article>
                  <aside className="analysis-overall-facts"><article><h3>教师</h3><strong>{teacherName}</strong></article><article><h3>课程时长</h3><strong>{project.targetMinutes}<span>分钟</span></strong></article></aside>
                </div>
              </section>
              <section className="analysis-block analysis-chapters" aria-label="分章节内容">
                <div className="analysis-chapter-scroll"><div className="analysis-chapter-sequence">{reportOutline.map((section,index)=>{
                  const hasPendingChange=activeProposal?.stage==="解析与规划"&&activeProposal.affectedPages.some(page=>page>=section.startPage&&page<=section.endPage);return <article className={`analysis-sequence-item ${activePlanSection===section?"active":""} ${hasPendingChange?"change-highlight":""}`} key={`${section.startPage}-${section.title}`}>
                    <button type="button" onClick={()=>setSelectedPage(Math.max(0,project.slides.findIndex(slide=>slide.page===section.startPage)))}>
                      <header><b>{String(index+1).padStart(2,"0")}</b><span>第 {section.startPage}–{section.endPage} 页</span></header>
                      <h4>{section.title}</h4>
                      <strong className="analysis-chapter-duration">{section.targetMinutes}<span>分钟</span></strong>
                      <div className="analysis-chapter-section"><small>本章任务</small><p>{section.purpose}</p></div>
                      {!!section.keyPoints?.length&&<div className="analysis-chapter-section"><small>重点信息</small><ul>{section.keyPoints.map(point=><li key={point}>{point}</li>)}</ul></div>}
                      {index<reportOutline.length-1&&<footer><small>衔接下一章</small><span>{section.connectionToNext||`进入${reportOutline[index+1]?.title}`}</span></footer>}
                    </button>
                  </article>
                })}</div></div>
              </section>
              {activeSlide&&activePlanSection&&<section className="analysis-deck-view" aria-label="当前章节课件">
                <div className="analysis-deck-body">
                  <button type="button" className={`analysis-slide-preview ${activePagePending?"change-highlight":""}`} aria-label={`查看第 ${activeSlide.page} 页课件`}><img src={`/api/files/${project.id}/thumbnails/slide-${String(activeSlide.page).padStart(2,"0")}.jpg`} alt={`第 ${activeSlide.page} 页：${activeSlide.title}`}/></button>
                  <aside className={`analysis-page-direction ${activePagePending?"change-highlight":""}`}><header><div><small>第 {activeSlide.page} 页 · 本章第 {Math.max(1,activeSectionSlides.findIndex(slide=>slide.page===activeSlide.page)+1)} 页</small><h3>{activeSlide.title}</h3></div><b>{Math.round(activePlanDuration)}<span>秒</span></b></header><dl>
                    <div><dt>本页讲什么</dt><dd>{activePlanPage?.teachingTask||activeSlide.text.slice(0,180)}</dd></div>
                    <div><dt>口播结构</dt><dd><div className="analysis-structure-lines"><span>从课件画面切入本页主题</span><span>{activePlanPage?.visualFocus||"围绕核心信息逐步讲解"}</span><span>{activePlanPage?.learningOutcome||"总结学生需要理解的内容"}</span></div></dd></div>
                    <div><dt>承接上一页</dt><dd>{previousPlanSlide?`承接“${previousPlanSlide.title}”，${activePlanPage?.continuity||"自然进入本页主题"}`:"完成课程开场，建立本节课的学习目标。"}</dd></div>
                    <div><dt>引出下一页</dt><dd>{nextPlanSlide?`由本页结论引出“${nextPlanSlide.title}”。`:"收束本节内容并完成课程总结。"}</dd></div>
                  </dl></aside>
                  <nav className="analysis-page-list" aria-label={`${activePlanSection.title}页面列表`}>{activeSectionSlides.map(slide=>{const index=project.slides.findIndex(item=>item.page===slide.page),keyPage=reportKeyPages.some(item=>item.page===slide.page);return <button type="button" className={`${slide.page===activeSlide.page?"active":""} ${keyPage?"key":""} ${pendingPages.has(slide.page)?"change-highlight":""}`} onClick={()=>setSelectedPage(index)} title={`第 ${slide.page} 页：${slide.title}`} aria-label={`第 ${slide.page} 页：${slide.title}`} key={slide.page}><img src={`/api/files/${project.id}/thumbnails/slide-${String(slide.page).padStart(2,"0")}.jpg`} alt=""/>{keyPage&&<Star size={11} weight="fill"/>}</button>})}</nav>
                </div>
              </section>}
            </>}
            {planGenerating&&<motion.div className="plan-loading" initial={{opacity:0,y:6}} animate={{opacity:1,y:0}}><LoadingState label={busy} progress={generationProgress} onCancel={cancelGeneration}/></motion.div>}
          </section>
          {project.voicePlan&&<footer className="analysis-confirm-bar"><button type="button" disabled={scriptGenerating||!!busy} onClick={narrationComplete?()=>navigateStage("慕课预览"):generateNarrationPreview}>{narrationComplete?"查看慕课预览":"确认并生成完整口播"}<ArrowRight size={15} weight="bold"/></button></footer>}
        </motion.section>}</AnimatePresence>
      </div>
      {error&&<div className="project-error error" role="alert"><strong>这一步没有完成</strong><span>{error}</span>{project.voicePlan&&!narrationComplete&&!scriptGenerating&&<button type="button" className="error-retry" onClick={generateNarrationPreview}><ArrowClockwise size={14} weight="bold"/>从中断章节继续</button>}</div>}
      {!designOpen&&!finalOpen&&<motion.section className="preview-editor" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:.22,ease:[.2,.8,.2,1]}}>
        <div className="preview-stage"><div className="deck-canvas"><div className="canvas-label"><span>课程画面</span><strong>{String(selectedPage+1).padStart(2,"0")} / {String(project.slides.length).padStart(2,"0")}</strong></div>{["html","htm"].includes(project.sourceType)?<iframe ref={deckFrame} title="课程课件预览" src={`/api/deck/${project.id}/${encodeURIComponent(project.sourceFile||"课件.html")}`} onLoad={connectDeckPageSync}/>:["pdf","ppt","pptx"].includes(project.sourceType)&&activeSlide?<img className="document-slide-image" src={`/api/files/${project.id}/thumbnails/slide-${String(activeSlide.page).padStart(2,"0")}.jpg`} alt={`第 ${activeSlide.page} 页：${activeSlide.title}`}/>:<div className="deck-unavailable"><FileHtml size={35} weight="duotone"/><span>当前格式暂不支持课件预览</span></div>}<audio key={`${activeSlide?.page}-${activeSlide?.audioUrl||"silent"}`} ref={audioPlayer} src={activeSlide?.audioUrl} preload="metadata" onLoadStart={()=>{setAudioPlaying(false);setAudioCurrent(0);setAudioDuration(activeSlide?.durationSeconds||0)}} onTimeUpdate={event=>{const time=event.currentTarget.currentTime;setAudioCurrent(time);const source=activeSlide?.audioSource==="recording"?"recording":"ai";setAudioPositions(current=>({...current,[source]:time}))}} onLoadedMetadata={event=>setAudioDuration(event.currentTarget.duration)} onPlay={()=>setAudioPlaying(true)} onPause={()=>setAudioPlaying(false)} onEnded={handleAudioEnded}/><div className="audio-timeline"><button aria-label={audioPlaying?"暂停本页音频":"播放本页音频"} disabled={!activeSlide?.audioUrl} onClick={toggleAudio}>{audioPlaying?<Pause size={15} weight="fill"/>:<Play size={15} weight="fill"/>}</button><span className="audio-time">{formatAudioTime(audioCurrent)}</span><input aria-label="本页音频播放进度" type="range" min="0" max={audioDuration||0} step="0.1" value={Math.min(audioCurrent,audioDuration||0)} disabled={!activeSlide?.audioUrl} onChange={event=>seekAudio(Number(event.target.value))} style={{"--audio-progress":`${audioDuration?audioCurrent/audioDuration*100:0}%`} as React.CSSProperties}/><span className="audio-time">{activeSlide?.audioUrl?formatAudioTime(audioDuration):"—:—"}</span></div><div className="page-nav"><button aria-label="上一页" disabled={selectedPage===0} onClick={()=>selectPage(selectedPage-1)}><CaretLeft size={17} weight="bold"/></button><button aria-label="下一页" disabled={selectedPage===project.slides.length-1} onClick={()=>selectPage(selectedPage+1)}><CaretRight size={17} weight="bold"/></button></div></div></div>
        <aside className={`script-panel ${activePagePending?"change-highlight":""}`}>
          <div className={`script-editor-wrap ${activePageGenerationState}`}>
            {activePageGenerationState?<div className="page-script-loading" role="status"><span className="page-script-loading-icon"><Sparkle size={20} weight="duotone"/></span><strong>{activePageGenerationState==="generating"?`正在生成第 ${activeSlide?.page} 页口播稿`:`第 ${activeSlide?.page} 页等待生成`}</strong></div>:<>
              <textarea aria-label="本页口播稿" readOnly placeholder={hasActiveNarration?"":"本页口播稿尚未生成。"} value={hasActiveNarration?timestampedNarration(activeSlide):""}/>
            </>}
          </div>
          <div className="script-panel-footer"><div className="page-audio-control"><div className="page-audio-player"><button aria-label={audioPlaying?"暂停本页音频":"播放本页音频"} disabled={!activeSlide?.audioUrl} onClick={toggleAudio}>{audioPlaying?<Pause size={14} weight="fill"/>:<Play size={14} weight="fill"/>}</button><span>{formatAudioTime(audioCurrent)}</span><input aria-label="本页音频播放进度" type="range" min="0" max={audioDuration||0} step="0.1" value={Math.min(audioCurrent,audioDuration||0)} disabled={!activeSlide?.audioUrl} onChange={event=>seekAudio(Number(event.target.value))} style={{"--audio-progress":`${audioDuration?audioCurrent/audioDuration*100:0}%`} as React.CSSProperties}/><span>{activeSlide?.audioUrl?formatAudioTime(audioDuration):"—:—"}</span></div></div></div>
        </aside>
        <div className="timeline-zone">
          <div className="timeline-toolbar">
            <div className="global-playback"><button className={globalPlaying?"active":""} type="button" disabled={!activeSlide?.audioUrl} onClick={toggleGlobalPlayback}>{globalPlaying?<Pause size={14} weight="fill"/>:<Play size={14} weight="fill"/>}<span>{globalPlaying?"暂停播放":"全局播放"}</span></button>{scriptGenerating&&<small>口播稿 {narratedCount} / {project.slides.length} 页已完成</small>}</div>
            {scriptGenerating&&<div className="timeline-actions"><button className="export-range-trigger audio-toolbar-action cancel-action" type="button" onClick={cancelGeneration}><X size={15} weight="bold"/><span>取消生成口播稿</span></button></div>}
          </div>
          <div className="thumbnail-timeline" ref={thumbnailTimeline}>{project.slides.map((slide,index)=>{const isGenerating=!!generatingSection&&slide.page>=generatingSection.startPage&&slide.page<=generatingSection.endPage&&!slide.narration,isPendingChange=pendingPages.has(slide.page);return <button className={`thumbnail ${index===selectedPage?"active":""} ${isPendingChange?"change-highlight":""} ${isGenerating?"generating":scriptGenerating&&!slide.narration?"pending":slide.narration?"ready":""}`} data-index={index} onClick={()=>selectPage(index)} title={slide.title} key={slide.page}><img src={`/api/files/${project.id}/thumbnails/slide-${String(slide.page).padStart(2,"0")}.jpg`} alt={`第 ${slide.page} 页：${slide.title}`} onError={event=>{event.currentTarget.style.display="none"}}/><b>{slide.page}</b>{isPendingChange&&<span className="thumbnail-change-dot" aria-label="本页有待确认修改"/>}{isGenerating&&<span className="thumbnail-state">生成中</span>}{!isGenerating&&slide.narration&&scriptGenerating&&<span className="thumbnail-state ready"><Check size={10} weight="bold"/></span>}</button>})}</div>
        </div>
      </motion.section>}
      {finalOpen&&<motion.section className="final-stage" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:.22,ease:[.2,.8,.2,1]}} aria-label="成片">
        <section className="final-player-panel">
          {activeVideoVersion&&activeVideoBatch?<><header className="final-batch-header"><div><strong>本版本包含 {activeVideoVersion.batches.length} 个分批结果</strong><span>导出范围第 {activeVideoVersion.startPage}–{activeVideoVersion.endPage} 页 · 总时长 {formatAudioTime(activeVideoVersion.durationSeconds)}</span></div><nav aria-label="选择分批成片">{activeVideoVersion.batches.map(batch=><button type="button" className={activeVideoBatch.id===batch.id?"active":""} onClick={()=>setSelectedVideoBatch(batch.id)} key={batch.id}>第 {batch.batch} 批<span>{batch.startPage}–{batch.endPage} 页</span></button>)}</nav></header><video key={activeVideoBatch.id} controls preload="metadata" src={activeVideoBatch.url}/><footer><div><strong>版本 {String(videoVersions.length-videoVersions.findIndex(version=>version.id===activeVideoVersion.id)).padStart(2,"0")} · 第 {activeVideoBatch.batch} 批</strong><span>{formatAudioTime(activeVideoBatch.durationSeconds)} · 第 {activeVideoBatch.startPage}–{activeVideoBatch.endPage} 页</span></div><div className="final-download-actions"><a className="final-download secondary" href={`${activeVideoBatch.url}${activeVideoBatch.url.includes("?")?"&":"?"}download=1`} download><DownloadSimple size={18} weight="bold"/>下载本批</a><a className="final-download" href={`/api/projects/${project.id}/video/${encodeURIComponent(activeVideoVersion.id)}/archive`}><DownloadSimple size={18} weight="bold"/>下载整版 ZIP</a></div></footer></>:<div className="final-empty"><FilmSlate size={32} weight="duotone"/><strong>还没有成片</strong><button type="button" onClick={openPreview}>返回慕课预览</button></div>}
        </section>
      </motion.section>}
      </div>
      <ModificationRail key={currentStage} currentStage={currentStage} proposal={project.pendingRevision} busy={!!busy||scriptGenerating} busyLabel={busy||generationProgress?.label||"正在生成口播稿"} progress={generationProgress} videoVersions={videoVersions} selectedVideoVersion={activeVideoVersion?.id||""} exportOpen={exportOpen} exportStart={exportStart} exportEnd={exportEnd} exportBatchSize={exportBatchSize} totalPages={project.slides.length} canExport={["html","htm","pdf","ppt","pptx"].includes(project.sourceType)&&!scriptGenerating} onCreate={createModification} onDecision={decideModification} onCancel={cancelGeneration} onStageChange={navigateStage} onVideoVersionChange={id=>{setSelectedVideoVersion(id);setSelectedVideoBatch("")}} onExportExpandedChange={open=>{if(open){setExportStart(selectedPage+1);setExportEnd(project.slides.length)}setExportOpen(open)}} onExportStartChange={setExportStart} onExportEndChange={setExportEnd} onExportBatchSizeChange={setExportBatchSize} onRunExport={runVideoRange}/>
    </section>}
  </main>
}
