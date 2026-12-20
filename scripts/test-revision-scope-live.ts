import assert from "node:assert/strict";
import { getProject } from "../lib/store";
import { resolveCourseRevisionIntent } from "../lib/revision-agent";

const projectId=process.argv[2];
if(!projectId)throw new Error("请提供测试课程项目 ID。");
const project=await getProject(projectId);
const resolved=[
  {query:"全课的讲述更精炼一些",pages:project.slides.map(slide=>slide.page)},
  {query:"第一章压缩到 2 分钟",pages:project.slides.filter(slide=>slide.page>=project.voicePlan!.sections[0].startPage&&slide.page<=project.voicePlan!.sections[0].endPage).map(slide=>slide.page)},
  {query:"第 10–12 页增加前后衔接",pages:[10,11,12]},
  {query:"第 3、5 页改成先提问再解释",pages:[3,5]},
  {query:"LLM 大语言模型那一页增加一个通俗类比",pages:[6]}
];
const rejected=["时间短一点","第一章","第 999 页讲得更详细"];
const results=[];
for(const item of resolved){const result=await resolveCourseRevisionIntent(project,item.query,"解析与规划");assert.deepEqual(result.pages,item.pages);assert.ok(result.instruction);results.push({query:item.query,status:"resolved",pages:result.pages})}
for(const query of rejected){let message="";try{await resolveCourseRevisionIntent(project,query,"解析与规划")}catch(error){message=error instanceof Error?error.message:String(error)}assert.ok(message);results.push({query,status:"rejected",message})}
console.log(JSON.stringify({ok:true,model:"doubao-seed-2-1-turbo-260628",cases:results},null,2));
