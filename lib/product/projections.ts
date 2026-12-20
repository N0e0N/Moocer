import type {Project,Slide,VoiceScript,PlaybackPlan,PendingRevision} from "../types";
const round=(value:number)=>Math.round(value*10)/10;
const spokenChars=(text:string)=>(text.match(/[\u3400-\u9fffA-Za-z0-9]/g)||[]).length;
const spokenDuration=(text:string)=>round(Math.max(2.5,spokenChars(text)/4.8));
const MIN_SEGMENT_CHARS=17;
const MAX_SEGMENT_CHARS=72;
function mergeShortSegments(segments:string[]){
  const merged:string[]=[];let current="";
  for(const segment of segments){
    current+=segment;
    if(spokenChars(current)>=MIN_SEGMENT_CHARS){merged.push(current);current=""}
  }
  if(current){
    const previous=merged.at(-1);
    if(previous&&spokenChars(previous)+spokenChars(current)<=MAX_SEGMENT_CHARS)merged[merged.length-1]=previous+current;
    else merged.push(current);
  }
  return merged;
}
const splitSegments=(text:string)=>{
  if(spokenDuration(text)<=16)return [text];
  const sentences=text.match(/[^。！？；]+[。！？；]?/g)||[text];
  return sentences.flatMap(sentence=>spokenDuration(sentence)<=16?[sentence]:mergeShortSegments((sentence.match(/[^，、：]+[，、：]?/g)||[sentence]).filter(Boolean))).filter(Boolean);
};
const pauseAfter=(segment:string,next:string)=>{
  const clean=segment.trim();
  if(/[,，、：]$/.test(clean))return .35;
  if(/[？?]$/.test(clean))return .9;
  if(/[！!]$/.test(clean))return .7;
  if(/[；;]$/.test(clean))return .45;
  if(/^(先看|请观察|想一想|注意|先不要急)/.test(clean))return .8;
  if(/^(所以|因此|接下来|现在|最后|换句话说|也就是说|这时|当)/.test(next.trim()))return .65;
  return spokenChars(clean)<=16?.65:.5;
};
function lineDuration(text:string){const segments=splitSegments(text);return round(spokenDuration(text)+segments.slice(0,-1).reduce((sum,segment,index)=>sum+pauseAfter(segment,segments[index+1]),0))}
function timestamped(text:string,start:number,end:number){
  const segments=splitSegments(text),total=Math.max(1,spokenChars(text)),pauses:number[]=segments.map((segment,index)=>index===segments.length-1?0:pauseAfter(segment,segments[index+1]));
  const available=end-start-pauses.reduce<number>((sum,pause)=>sum+pause,0);let cursor=start;
  return segments.map((segment,index)=>{const segmentEnd=index===segments.length-1?end:round(cursor+available*spokenChars(segment)/total),result=`[${cursor.toFixed(1)}s:${segmentEnd.toFixed(1)}s]【${segment.trim()}】`;cursor=round(segmentEnd+pauses[index]);return result});
}
function voiceScriptPage(slide:Pick<Slide,"page"|"title"|"teachingTask"|"recordingDirection"|"narration">,voiceoverId:number){
  const narration=slide.narration?.trim()||"",duration=lineDuration(narration),direction=(slide.recordingDirection||"语气平稳，核心判断清楚落点").replace(/^<|>$/g,"");
  return {
    page:slide.page,
    title:slide.title,
    teachingTask:slide.teachingTask||"解释机制",
    audio_prompt:[`#口播${voiceoverId}`,`描述：<${direction}>`,"台词：",...timestamped(narration,0,duration)].join("\n")
  };
}
export function refreshSlideVoicePrompt(slide:Slide,voiceoverId:number){
  const result=voiceScriptPage(slide,voiceoverId);
  return {audioPrompt:result.audio_prompt,plannedDurationSeconds:lineDuration(slide.narration||"")};
}
function buildArtifacts(project:Project,slides:Slide[]):{voiceScript:VoiceScript;playbackPlan:PlaybackPlan;slides:Slide[]}{
  const persona=project.design?.voice?.role?.trim()||"35至45岁、有经验的大学讲师。普通话清晰，语速约每秒4.8个汉字，语气平静、温和、有教学现场感。不加背景音乐和音效";
  const role=`角色设定：${persona}。讲述像带着学生共同观察画面，术语与作品名清楚落点。课程受众：${project.audience}。讲述风格：${project.style}`;
  const lines=slides.map((slide,index)=>({...slide,id:index+1,duration:lineDuration(slide.narration||""),isTransition:slide.type==="transition"||slide.teachingTask==="转场"}));
  const timeline:VoiceScript["timeline"]=[],generation_batches:VoiceScript["generation_batches"]=[],voicePages:VoiceScript["pages"]=[];
  for(const line of lines){
    const end=line.duration,audioPrompt=voiceScriptPage(line,line.id).audio_prompt;
    timeline.push({type:"voice",page:line.page,audio_prompt:audioPrompt});
    voicePages.push({page:line.page,title:line.title,teachingTask:line.teachingTask||"解释机制",audio_prompt:audioPrompt});
    generation_batches.push({batch:line.id,range:`#口播${line.id}-#口播${line.id}`,batch_timeline:`0.0s-${end.toFixed(1)}s`});
    line.audioPrompt=audioPrompt;line.voiceoverId=line.id;line.plannedDurationSeconds=line.duration;
  }
  let absolute=0;const events:PlaybackPlan["events"]=[];
  lines.forEach((line,index)=>{if(index)absolute=round(absolute+(line.isTransition?1:.6));events.push({type:"page_flip",page:line.page,planned_at_seconds:absolute});absolute=round(absolute+line.duration);const hold=project.mediaManifest?.pages.find(page=>page.page===line.page)?.watch_seconds||0;if(hold){events.push({type:"visual_hold",page:line.page,seconds:hold});absolute=round(absolute+hold)}});
  return {voiceScript:{doubao_role_setting:role,pages:voicePages,generation_batches,timeline},playbackPlan:{events},slides:lines.map(line=>{const slide={...line};delete (slide as Partial<typeof line>).id;delete (slide as Partial<typeof line>).duration;delete (slide as Partial<typeof line>).isTransition;return slide})};
}

export function rebuildCourseArtifacts(project:Project){
  const artifacts=buildArtifacts(project,project.slides);
  const narrated=new Set(project.slides.filter(slide=>slide.narration?.trim()).map(slide=>slide.page));
  const narratedIds=new Set(project.slides.flatMap((slide,index)=>narrated.has(slide.page)?[index+1]:[]));
  project.voiceScript={...artifacts.voiceScript,pages:artifacts.voiceScript.pages.filter(page=>narrated.has(page.page)),timeline:artifacts.voiceScript.timeline.filter(event=>narrated.has(event.page)),generation_batches:artifacts.voiceScript.generation_batches.filter(batch=>narratedIds.has(batch.batch))};
  let absolute=0;
  project.playbackPlan={events:project.slides.flatMap((slide,index)=>{
    if(index)absolute+=slide.type==="transition"?1:.6;
    const events:PlaybackPlan["events"]=[{type:"page_flip",page:slide.page,planned_at_seconds:Math.round(absolute*10)/10}];
    absolute+=slide.plannedDurationSeconds||0;
    const hold=project.mediaManifest?.pages.find(page=>page.page===slide.page)?.watch_seconds||0;
    if(hold){events.push({type:"visual_hold",page:slide.page,seconds:hold});absolute+=hold;}
    return events;
  })};
}
export function applyRevisionResult(project:Project,pages:number[],result:{pages:PendingRevision["pages"];summary?:string;approach?:string}){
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

