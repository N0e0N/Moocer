import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { ChatOpenAI } from "@langchain/openai";
import { z } from "zod";
import { loadBackendEnv } from "./env";
import { renderPrompt } from "./prompt";
import { formatRevisionScope } from "./revision-scope";
import { refreshSlideVoicePrompt } from "./agent";
import type { CourseStateStage, PendingRevision, Project, Slide } from "./types";

const teachingTask=z.enum(["导入","提出问题","展示案例","解释机制","比较","总结","转场"]);
const resultSchema=z.object({
  summary:z.string().min(1).max(80),
  approach:z.string().min(1).max(240),
  pages:z.array(z.object({page:z.number().int().positive(),teachingTask,learningOutcome:z.string().min(1),visualFocus:z.string().min(1),continuity:z.string().min(1),recordingDirection:z.string().min(1),plannedDurationSeconds:z.number().positive().max(1800),narration:z.string().nullable()}))
});
const scopeDecisionSchema=z.object({
  status:z.enum(["resolved","needs_clarification"]),
  pages:z.array(z.number().int().positive()),
  instruction:z.string(),
  clarification:z.string()
});
export type RevisionAgentResult=z.infer<typeof resultSchema>;

const timingIntentPattern=/(时长|时间|分钟|秒|压缩|缩短|延长|加长|加快|放慢|语速|节奏)/;

function createRevisionModel(){
  const env=loadBackendEnv(),model=env.VOLCENGINE_REVISION_MODEL||env.VOLCENGINE_LLM_MODEL;
  if(!env.VOLCENGINE_API_KEY||!model)throw new Error("backend.env 中缺少豆包 2.1 Turbo 配置。");
  if(!model.includes("doubao-seed-2-1-turbo"))throw new Error(`课程修改 Agent 必须使用豆包 2.1 Turbo，当前配置为 ${model}。`);
  return {model,client:new ChatOpenAI({apiKey:env.VOLCENGINE_API_KEY,model,temperature:.2,maxTokens:16000,timeout:360000,modelKwargs:{thinking:{type:env.VOLCENGINE_THINKING==="disabled"?"disabled":"enabled"}},configuration:{baseURL:(env.VOLCENGINE_BASE_URL||"https://ark.cn-beijing.volces.com/api/v3").replace(/\/$/,"")}})};
}

function pageContext(project:Project,page:number){
  const slide=project.slides.find(item=>item.page===page)!;
  const plan=project.voicePlan?.pages.find(item=>item.page===page);
  const section=project.voicePlan?.sections.find(item=>page>=item.startPage&&page<=item.endPage);
  return {page,title:slide.title,visibleText:slide.text.slice(0,5000),section:section?.title,teachingTask:plan?.teachingTask||slide.teachingTask||"解释机制",learningOutcome:plan?.learningOutcome||slide.learningOutcome||"",visualFocus:plan?.visualFocus||"",continuity:plan?.continuity||"",recordingDirection:slide.recordingDirection||"",plannedDurationSeconds:slide.plannedDurationSeconds||Math.max(8,Math.round((plan?.targetChars||80)/5)),narration:slide.narration||null};
}

async function resolveRevisionIntent(client:ChatOpenAI,project:Project,query:string,stage:Exclude<CourseStateStage,"成片">){
  const systemPrompt=await renderPrompt("course-revision-scope.system.md",{});
  const courseMap={
    chapters:(project.voicePlan?.sections||[]).map((section,index)=>({chapter:index+1,title:section.title,startPage:section.startPage,endPage:section.endPage})),
    pages:project.slides.map(slide=>({page:slide.page,title:slide.title}))
  };
  const userPrompt=await renderPrompt("course-revision-scope.user.md",{STAGE:stage,QUERY:query,COURSE_MAP_JSON:JSON.stringify(courseMap,null,2)});
  const decision=await client.withStructuredOutput(scopeDecisionSchema,{name:"course_revision_scope_agent"}).invoke([{role:"system",content:systemPrompt},{role:"user",content:userPrompt}]);
  if(decision.status==="needs_clarification"||!decision.pages.length)throw new Error(decision.clarification.trim()||"请说明要修改全部课程、具体章节或具体页码。");
  const available=new Set(project.slides.map(slide=>slide.page)),pages=[...new Set(decision.pages)].sort((a,b)=>a-b);
  const invalid=pages.filter(page=>!available.has(page));
  if(invalid.length)throw new Error(`课件中不存在第 ${invalid.join("、")} 页，请重新说明修改范围。`);
  const instruction=decision.instruction.trim();
  if(!instruction)throw new Error("已识别修改范围，但还需要说明具体想怎么修改。");
  return {pages,instruction};
}

export async function resolveCourseRevisionIntent(project:Project,query:string,stage:Exclude<CourseStateStage,"成片">){
  const {model,client}=createRevisionModel();
  return {...await resolveRevisionIntent(client,project,query.trim(),stage),model};
}

export function applyRevisionResult(project:Project,pages:number[],result:{pages:RevisionAgentResult["pages"];summary?:string;approach?:string}){
  const expected=new Set(pages),returned=new Set(result.pages.map(item=>item.page));
  if(result.pages.length!==pages.length||pages.some(page=>!returned.has(page))||result.pages.some(item=>!expected.has(item.page)))throw new Error("模型返回的页面与指定范围不一致，未写入任何修改。");
  const previousDurations=new Map(project.slides.map(slide=>[slide.page,slide.plannedDurationSeconds||0]));
  const resultMap=new Map(result.pages.map(item=>[item.page,item]));
  const planMap=new Map(project.voicePlan?.pages.map(item=>[item.page,item])||[]);
  project.slides=project.slides.map((slide,index)=>{
    const change=resultMap.get(slide.page);if(!change)return slide;
    const next:Slide={...slide,teachingTask:change.teachingTask,learningOutcome:change.learningOutcome,recordingDirection:change.recordingDirection,plannedDurationSeconds:change.plannedDurationSeconds};
    if(change.narration!==null){next.narration=change.narration.trim();const voice=refreshSlideVoicePrompt(next,index+1);next.audioPrompt=voice.audioPrompt;next.plannedDurationSeconds=change.plannedDurationSeconds;next.audioOutdated=!!(next.aiAudioUrl||next.recordingAudioUrl||next.audioUrl)}
    const plan=planMap.get(slide.page);if(plan)Object.assign(plan,{teachingTask:change.teachingTask,learningOutcome:change.learningOutcome,visualFocus:change.visualFocus,continuity:change.continuity,targetChars:Math.max(20,Math.round(change.plannedDurationSeconds*5))});
    return next;
  });
  if(project.voicePlan){
    let totalMinuteDelta=0;
    project.voicePlan.sections=project.voicePlan.sections.map(section=>{
      const durationChanged=pages.some(page=>page>=section.startPage&&page<=section.endPage&&(previousDurations.get(page)||0)!==(project.slides.find(slide=>slide.page===page)?.plannedDurationSeconds||0));
      if(!durationChanged)return section;
      const targetMinutes=Number((project.slides.filter(slide=>slide.page>=section.startPage&&slide.page<=section.endPage).reduce((sum,slide)=>sum+(slide.plannedDurationSeconds||0),0)/60).toFixed(1));
      totalMinuteDelta+=targetMinutes-section.targetMinutes;
      return {...section,targetMinutes};
    });
    if(totalMinuteDelta)project.targetMinutes=Math.max(1,Math.round((project.targetMinutes+totalMinuteDelta)*10)/10);
  }
  return project;
}

export async function createCourseRevisionProposal(project:Project,input:{query:string;stage:Exclude<CourseStateStage,"成片">}){
  const query=input.query.trim();if(!query)throw new Error("请说明要修改的范围和具体要求。");
  const {model,client}=createRevisionModel(),{pages,instruction}=await resolveRevisionIntent(client,project,query,input.stage);
  if(pages.length>80)throw new Error("单次最多修改 80 页，请缩小范围后分批提交。");
  const systemPrompt=await renderPrompt("course-revision.system.md",{}),scope=formatRevisionScope(pages,project.slides.length);
  const contexts=pages.map(page=>pageContext(project,page));
  const userPrompt=await renderPrompt("course-revision.user.md",{COURSE_TITLE:project.title,AUDIENCE:project.audience,STAGE:input.stage,SCOPE:scope,INSTRUCTION:instruction,PAGES_JSON:JSON.stringify(contexts,null,2)});
  const runId=`revision-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,directory=path.join(path.dirname(project.outlinePath),"generation-input","course-revisions",runId);
  await fs.mkdir(directory,{recursive:true});await Promise.all([fs.writeFile(path.join(directory,"system-prompt.md"),`${systemPrompt}\n`),fs.writeFile(path.join(directory,"user-prompt.md"),`${userPrompt}\n`)]);
  const agent=client.withStructuredOutput(resultSchema,{name:"course_revision_agent"});
  const result=await agent.invoke([{role:"system",content:systemPrompt},{role:"user",content:userPrompt}]);
  if(!timingIntentPattern.test(instruction)){
    const durationByPage=new Map(contexts.map(context=>[context.page,context.plannedDurationSeconds]));
    result.pages=result.pages.map(page=>({...page,plannedDurationSeconds:durationByPage.get(page.page)||page.plannedDurationSeconds}));
  }
  const proposal:PendingRevision={id:runId,stage:input.stage,scope,instruction,summary:result.summary,approach:result.approach,affectedPages:pages,pages:result.pages,model,createdAt:new Date().toISOString()};
  await fs.writeFile(path.join(directory,"result.json"),`${JSON.stringify({proposal,result},null,2)}\n`);
  return proposal;
}
