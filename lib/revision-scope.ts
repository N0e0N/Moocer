import type { Project } from "./types";

const uniqueSorted=(pages:number[])=>[...new Set(pages)].sort((a,b)=>a-b);
const range=(start:number,end:number)=>Array.from({length:end-start+1},(_,index)=>start+index);

export function resolveRevisionScope(scope:string,project:Pick<Project,"slides"|"voicePlan">){
  const input=scope.trim().replace(/[—–~～至]/g,"-").replace(/第|页/g,"").replace(/\s+/g,"");
  const available=uniqueSorted(project.slides.map(slide=>slide.page));
  if(!input)throw new Error("请填写修改范围，例如“全部”或“10–15 页”。");
  if(/^(全部|全课|所有|整课)$/.test(input))return available;
  const chapterMatch=input.match(/^(\d+)章$/);
  if(chapterMatch){
    const section=project.voicePlan?.sections[Number(chapterMatch[1])-1];
    if(!section)throw new Error(`没有找到第 ${chapterMatch[1]} 章。`);
    return available.filter(page=>page>=section.startPage&&page<=section.endPage);
  }
  const pages:number[]=[];
  for(const token of input.split(/[,，、]/).filter(Boolean)){
    const match=token.match(/^(\d+)(?:-(\d+))?$/);
    if(!match)throw new Error(`无法识别范围“${scope}”，请填写“全部”“第 2 章”或“10–15 页”。`);
    const start=Number(match[1]),end=Number(match[2]||match[1]);
    if(start>end)throw new Error(`页码范围 ${start}–${end} 的起始页不能大于结束页。`);
    pages.push(...range(start,end));
  }
  const missing=uniqueSorted(pages).filter(page=>!available.includes(page));
  if(missing.length)throw new Error(`课件中不存在第 ${missing.join("、")} 页。`);
  return uniqueSorted(pages);
}

export function formatRevisionScope(pages:number[],totalPages:number){
  if(pages.length===totalPages)return "全部";
  const groups:Array<[number,number]>=[];
  for(const page of pages){const last=groups.at(-1);if(last&&page===last[1]+1)last[1]=page;else groups.push([page,page])}
  return groups.map(([start,end])=>start===end?`第 ${start} 页`:`第 ${start}–${end} 页`).join("、");
}
