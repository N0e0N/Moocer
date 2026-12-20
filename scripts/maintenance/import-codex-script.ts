import fs from "node:fs/promises";
import path from "node:path";
import { loadBackendEnv } from "../../lib/env";
import { getProject, projectDir, saveProject, saveWorkflowArtifacts } from "../../lib/store";
import type { PlaybackPlan, VoicePlan, VoiceScript } from "../../lib/types";

const projectId=process.argv[2];
if(!projectId)throw new Error("Usage: tsx scripts/maintenance/import-codex-script.ts <project-id>");

type SourcePage={page:number;title:string;teachingTask:string;learningOutcome:string;recordingDirection:string;targetTotalSeconds:number;visualHoldSeconds:number;narration:string};
type Source={lesson:number;targetTotalSeconds:number;calibratedCharactersPerSecond:number;narratorProfile:string;pages:SourcePage[];narrationExtensions?:Record<string,string>;conversationalOpenings?:Record<string,string>;extensionBridges?:Record<string,string>;extensionTrimPrefixes?:Record<string,string>;openingSentenceCounts?:Record<string,number>};
const directory=await projectDir(projectId);
const source=JSON.parse(await fs.readFile(path.join(directory,"analysis/codex-script-source.json"),"utf8")) as Source;
const project=await getProject(projectId);
if(source.pages.length!==project.slides.length)throw new Error(`Source has ${source.pages.length} pages; project has ${project.slides.length}.`);
source.pages.forEach((page,index)=>{if(page.page!==index+1)throw new Error(`Expected page ${index+1}, found ${page.page}.`)});
const sum=(values:number[])=>values.reduce((total,value)=>total+value,0);
const round=(value:number)=>Math.round(value*10)/10;
const charCount=(text:string)=>Array.from(text).length;
const mergedNarration=(page:SourcePage)=>{
  const key=String(page.page),opening=source.conversationalOpenings?.[key];let extension=source.narrationExtensions?.[key];
  let narration=page.narration;
  if(opening){for(let count=source.openingSentenceCounts?.[key]||1;count>0;count--)narration=narration.replace(/^.*?[。！？]/,"");narration=opening+narration}
  const trimPrefix=source.extensionTrimPrefixes?.[key];if(extension&&trimPrefix&&extension.startsWith(trimPrefix))extension=extension.slice(trimPrefix.length);
  if(extension)narration=`${narration} ${source.extensionBridges?.[key]||"再往下想一步，"}${extension}`;
  narration=narration
    .replaceAll("请看","你看")
    .replaceAll("请注意","注意")
    .replaceAll("请你","你可以")
    .replaceAll("页面中的","这里的")
    .replaceAll("这一页","这里")
    .replaceAll("实际上","其实")
    .replaceAll("因此，","所以，");
  if(page.page===12)narration=narration.replace("第一，目标明确。小鸭水池要给作品集增加氛围，辣椒游戏要让选择和切开变得可玩，数据大屏则要把多类指标组织在一个持续运行的界面里。第二，对象具体。小鸭、辣椒、印章、文字粒子、地图和小屏幕，都是程序能够操作的对象，而不是空泛的“高级感”。第三，规则可描述。点击、选择、滑动、翻转、刷新和显示，都可以被转成明确的程序逻辑。第四，结果可判断。","先看目标：小鸭水池是为了给作品集增加氛围，辣椒游戏要让选择和切开变得可玩，数据大屏则要把很多指标组织起来。再看对象，小鸭、辣椒、印章、文字粒子、地图和小屏幕，全都是程序能操作的东西，不是空泛的“高级感”。接着，点击、选择、滑动、翻转、刷新，这些动作都能被说成明确规则。最后，还得能判断结果到底行不行。");
  if(page.page===19)narration=narration.replace("第一，目标：我要解决什么问题，最终交付什么作品。第二，内容：页面里有哪些信息、对象和层级。第三，交互：用户能做什么，操作之后发生什么。第四，视觉：颜色、字体、构图、动效和参考气质是什么。第五，验收标准：怎样判断这一版已经完成。","先说目标：你到底要解决什么问题，最后交付什么。然后交代内容，里面有哪些信息和对象。接着说交互，用户能做什么，操作之后发生什么。再补上视觉，包括颜色、字体、构图和动效。最后一定要有验收标准，说明怎样才算做完。");
  if(page.page===28)narration=narration.replace("第一步，定义：把主题、受众、场景和成功标准写清楚，产物是一份简明需求。第二步，选择：根据项目特点决定使用网页、移动端还是硬件，并选择能完成它的工具，产物是技术路线。第三步，构建：先做最小可行版本，也就是 MVP，只验证最核心的内容和交互，产物是一号可运行版本。第四步，迭代与发布：根据观察和报错逐轮修正，整理资源、说明和运行方式，产物是可展示、可复现的项目。","定义的时候，把主题、受众、场景和成功标准写清楚，留下一份简明需求。接着选路线，决定做网页、移动端还是硬件。然后先搭一个 MVP，只验证最核心的内容和交互。等它跑起来，再根据观察和报错逐轮修正，最后整理成别人也能打开、能复现的项目。");
  if(page.page===35)narration=narration.replace("请提供五项证据。第一，发生了什么现象。第二，如何稳定重现，从打开哪个页面、点击哪个按钮开始。第三，你原本期待什么。第四，实际出现了什么。第五，完整报错文本和相关截图。","你只要把五件事讲清楚：先说你看到了什么现象，再交代从哪里开始、点了什么才会重现；然后说你原本期待什么，实际又发生了什么；最后，把完整报错和截图一起给它。");
  if(page.page===42)narration=narration.replace("第一，把一次生成当成终稿。正确做法是先运行、观察，再用小步反馈收敛。第二，因为代码能运行就完全相信它。能运行不代表安全、清晰、无版权风险，也不代表体验合格；重要项目必须检查数据、权限和依赖。第三，在首版不断增加功能，直到项目失控。正确做法是守住 MVP，新增想法先放进后续清单。","第一个坑，是把一次生成当成终稿。先运行、先观察，再一点点把它改准。第二个坑，是看到代码能跑就完全相信它；能跑不代表安全、清晰，也不代表体验合格，数据、权限和依赖都要检查。第三个坑，是首版越做越大。守住 MVP，新冒出来的想法先放进后续清单。");
  return narration;
};
const splitSentences=(text:string)=>text.match(/[^。！？；]+[。！？；]?/g)?.map(item=>item.trim()).filter(Boolean)||[text];
const makePrompt=(page:SourcePage,voiceoverId:number,duration:number,narration:string)=>{
  const sentences=splitSentences(narration),total=Math.max(1,sum(sentences.map(charCount)));let cursor=0;
  const timed=sentences.map((sentence,index)=>{const end=index===sentences.length-1?duration:round(cursor+duration*charCount(sentence)/total);const result=`[${cursor.toFixed(1)}s:${end.toFixed(1)}s]【${sentence}】`;cursor=end;return result});
  return [`#口播${voiceoverId}`,`描述：<${page.recordingDirection}>`,`台词：`,...timed].join("\n");
};

const sections=[
  {title:"课程导入",startPage:1,endPage:2,purpose:"建立学习目标与路线",targetMinutes:2.5},
  {title:"案例引入",startPage:3,endPage:12,purpose:"从六类真实作品提炼对象、规则与反馈",targetMinutes:8.5},
  {title:"概念建立",startPage:13,endPage:15,purpose:"解释Vibe Coding、LLM与上下文",targetMinutes:3.5},
  {title:"使用哲学",startPage:16,endPage:26,purpose:"掌握描述、生成、运行、观察、反馈循环",targetMinutes:10.5},
  {title:"四步工作流",startPage:27,endPage:37,purpose:"从问题定义推进到发布交付",targetMinutes:11.5},
  {title:"学习准备与总结",startPage:38,endPage:46,purpose:"补齐最低编程概念并形成下一课行动",targetMinutes:8.5}
];
const allowedTasks=new Set(["导入","提出问题","展示案例","解释机制","比较","总结","转场"]);
const normalizedTask=(task:string,page:number):VoicePlan["pages"][number]["teachingTask"]=>{
  if(allowedTasks.has(task))return task as VoicePlan["pages"][number]["teachingTask"];
  if(page<=2)return "导入";if(page<=12)return "展示案例";if(task.includes("总结"))return "总结";return "解释机制";
};

const voicePages:VoiceScript["pages"]=[],timeline:VoiceScript["timeline"]=[],generationBatches:VoiceScript["generation_batches"]=[],events:PlaybackPlan["events"]=[];
let absolute=0,totalChars=0,totalSpeech=0,totalHolds=0,totalGaps=0;
project.slides=project.slides.map((slide,index)=>{
  const page=source.pages[index],narration=mergedNarration(page),narrationChanged=slide.narration!==narration,gap=index===0?0:(slide.type==="transition"||page.teachingTask==="转场"?1:.6),hold=page.visualHoldSeconds;
  const speech=round(page.targetTotalSeconds-gap-hold);
  if(speech<=0)throw new Error(`Page ${page.page} has no speech time.`);
  absolute=round(absolute+gap);totalGaps=round(totalGaps+gap);
  events.push({type:"page_flip",page:page.page,planned_at_seconds:absolute});
  const audioPrompt=makePrompt(page,index+1,speech,narration);
  absolute=round(absolute+speech);totalSpeech=round(totalSpeech+speech);
  if(hold){events.push({type:"visual_hold",page:page.page,seconds:hold});absolute=round(absolute+hold);totalHolds=round(totalHolds+hold)}
  totalChars+=charCount(narration);
  voicePages.push({page:page.page,title:page.title,teachingTask:page.teachingTask,audio_prompt:audioPrompt});
  timeline.push({type:"voice",page:page.page,audio_prompt:audioPrompt});
  generationBatches.push({batch:index+1,range:`#口播${index+1}-#口播${index+1}`,batch_timeline:`0.0s-${speech.toFixed(1)}s`});
  return {...slide,title:page.title,narration,teachingTask:page.teachingTask,learningOutcome:page.learningOutcome,recordingDirection:page.recordingDirection,audioPrompt,voiceoverId:index+1,plannedDurationSeconds:speech,audioOutdated:narrationChanged&&!!slide.aiAudioUrl?true:slide.audioOutdated};
});
if(Math.abs(absolute-source.targetTotalSeconds)>.1)throw new Error(`Timeline is ${absolute}s, expected ${source.targetTotalSeconds}s.`);
if(project.mediaManifest)project.mediaManifest.pages=project.mediaManifest.pages.map(media=>({...media,watch_seconds:source.pages[media.page-1]?.visualHoldSeconds||0}));

const voicePlan:VoicePlan={
  courseThesis:"Vibe Coding不是把创作交给AI，而是以清晰意图启动生成、以运行反馈持续迭代、以可检查标准完成交付。",
  manuscript:source.pages.map(page=>`第${page.page}页 ${page.title}\n${mergedNarration(page)}`).join("\n\n"),
  sections,
  pages:source.pages.map(page=>({page:page.page,teachingTask:normalizedTask(page.teachingTask,page.page),learningOutcome:page.learningOutcome,visualFocus:page.title,continuity:`承接第${Math.max(1,page.page-1)}页并推进至第${Math.min(source.pages.length,page.page+1)}页`,targetChars:charCount(mergedNarration(page))}))
};
const env=loadBackendEnv();
project.status="scripted";project.targetMinutes=45;project.voicePlan=voicePlan;
project.voiceScript={doubao_role_setting:`角色设定：${source.narratorProfile}。课程受众：${project.audience}。不加背景音乐和音效。`,pages:voicePages,generation_batches:generationBatches,timeline};
project.playbackPlan={events};
project.design={voice:{role:source.narratorProfile,speakerId:env.VOLCENGINE_AUDIO_SPEAKER,speechRate:Number(env.VOLCENGINE_AUDIO_SPEECH_RATE||0),pitchRate:0,loudnessRate:Number(env.VOLCENGINE_AUDIO_LOUDNESS_RATE||0)},style:project.style,preview:{},updatedAt:new Date().toISOString()};
await saveProject(project);await saveWorkflowArtifacts(project);

const calibratedSpeechSeconds=totalChars/source.calibratedCharactersPerSecond;
const budget={lesson:source.lesson,pageCount:source.pages.length,targetTotalSeconds:source.targetTotalSeconds,totalNarrationCharacters:totalChars,calibratedCharactersPerSecond:source.calibratedCharactersPerSecond,calibratedNaturalSpeechSeconds:round(calibratedSpeechSeconds),plannedSpeechSeconds:totalSpeech,visualHoldSeconds:totalHolds,pageTransitionSeconds:totalGaps,plannedTotalSeconds:absolute,calibrationDifferenceSeconds:round(calibratedSpeechSeconds+totalHolds+totalGaps-source.targetTotalSeconds),note:"短句实测语速用于字符预算；最终每页时间戳按2700秒总时长分配，生成音频后仍需以真实时长复测。"};
await fs.writeFile(path.join(directory,"analysis/calibration_profile.json"),`${JSON.stringify({provider:"Volcengine TTS V3",resourceId:"seed-icl-2.0",model:"seed-tts-2.0-standard",sampleCharacters:37,sampleDurationSeconds:7.848,charactersPerSecond:source.calibratedCharactersPerSecond,sampleOutput:"tts-v3-test.mp3",measuredAt:"2026-08-22"},null,2)}\n`);
await fs.writeFile(path.join(directory,"analysis/character_budget.json"),`${JSON.stringify(budget,null,2)}\n`);
await fs.writeFile(path.join(directory,"analysis/content_analysis.md"),`# 第9课内容分析\n\n- 课件实际页数：46页。教案文字写为39页，但HTML第40—46页包含条件与循环、术语、误区、PRD示例、路线图、课前准备和总结，因此按“课件优先”全部保留。\n- 素材：9段视频、11张静态图片，均已逐项检查；案例覆盖网页动效、小游戏、移动UI、生成海报、数据大屏和硬件小屏。\n- 课程主线：案例观察 → 概念与上下文 → 生成反馈循环 → 四步工作流 → 最低编程概念与行动准备。\n- 固定总时长：2700秒（45分钟）；页面口播、转场与视觉停留共同组成完整时间线。\n- 口播生成方式：由Codex依据SYSTEM_PROMPT(1).md和实际课件编写，未调用Web项目原有的脚本生成模型。\n`);
console.log(JSON.stringify({projectId,status:project.status,pages:project.slides.length,characters:totalChars,plannedSeconds:absolute,plannedSpeechSeconds:totalSpeech,visualHoldSeconds:totalHolds,transitionSeconds:totalGaps},null,2));
