import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { getProject,saveProject } from "../lib/store";

const sourceId=process.argv[2];
const baseUrl=(process.argv[3]||"http://localhost:3000").replace(/\/$/,"");
if(!sourceId)throw new Error("请提供用于测试的课程项目 ID。");

const testId=`revision-ui-e2e-${crypto.randomBytes(4).toString("hex")}`;
const testDir=path.join(process.cwd(),"data","projects",testId);
const artifactDir=path.join(process.cwd(),"test-artifacts");
const officialSnapshot=(project:Awaited<ReturnType<typeof getProject>>)=>JSON.stringify({
  targetMinutes:project.targetMinutes,
  slides:project.slides,
  voicePlan:project.voicePlan
});
async function json(response:Response){
  const body=await response.json();
  if(!response.ok)throw new Error(`${response.status} ${JSON.stringify(body)}`);
  return body;
}

await fs.mkdir(testDir,{recursive:true});
await fs.mkdir(artifactDir,{recursive:true});
let browser:Awaited<ReturnType<typeof chromium.launch>>|undefined;
try{
  const source=await getProject(sourceId),project=structuredClone(source);
  project.id=testId;project.courseStates=[];delete project.pendingRevision;
  const outlinePath=path.join(testDir,"outline.md");
  await fs.copyFile(source.outlinePath,outlinePath);project.outlinePath=outlinePath;
  await fs.cp(path.join(path.dirname(source.outlinePath),"thumbnails"),path.join(testDir,"thumbnails"),{recursive:true});
  await saveProject(project);

  const baseline=officialSnapshot(await getProject(testId));
  const requestText="第 1 页保持知识事实不变，讲述时先引导学生观察课件标题和模块信息，再用一句话说明课程目标。";
  const created=await json(await fetch(`${baseUrl}/api/projects/${testId}/revisions`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:requestText,stage:"解析与规划"})}));
  assert.deepEqual(created.proposal.affectedPages,[1]);
  assert.ok(created.proposal.approach?.length>10);
  assert.equal(officialSnapshot(await getProject(testId)),baseline,"生成提案时不应修改正式内容");

  const conflict=await fetch(`${baseUrl}/api/projects/${testId}/revisions`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:"第 2 页缩短一点",stage:"解析与规划"})});
  assert.equal(conflict.status,409,"存在待确认提案时必须拦截新提案");

  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1});
  await page.goto(`${baseUrl}/?project=${testId}`,{waitUntil:"networkidle",timeout:120000});
  await page.getByRole("button",{name:/教案解析/}).click();
  await page.locator(".modification-proposal").waitFor({state:"visible"});
  assert.match(await page.locator(".modification-proposal").innerText(),/第 1 页/);
  assert.equal(await page.locator(".analysis-sequence-item.change-highlight").count(),1);
  assert.equal(await page.locator(".analysis-page-list button.change-highlight").count(),1);
  assert.equal(await page.getByRole("button",{name:"接受修改"}).isVisible(),true);
  assert.equal(await page.getByRole("button",{name:"拒绝"}).isVisible(),true);
  await page.screenshot({path:path.join(artifactDir,"revision-pending.png"),fullPage:true});

  await page.getByRole("button",{name:"拒绝"}).click();
  await page.locator(".modification-proposal").waitFor({state:"detached"});
  assert.equal(await page.locator(".change-highlight").count(),0);
  assert.equal(officialSnapshot(await getProject(testId)),baseline,"拒绝提案后正式内容必须完全不变");

  const restored=await getProject(testId);restored.pendingRevision=created.proposal;await saveProject(restored);
  await page.reload({waitUntil:"networkidle"});
  await page.getByRole("button",{name:/教案解析/}).click();
  await page.locator(".modification-proposal").waitFor({state:"visible"});
  await page.getByRole("button",{name:"接受修改"}).click();
  await page.locator(".modification-proposal").waitFor({state:"detached",timeout:120000});
  const accepted=await getProject(testId);
  assert.notEqual(officialSnapshot(accepted),baseline,"接受后应写入正式内容");
  assert.equal(accepted.pendingRevision,undefined);
  assert.equal(accepted.targetMinutes,source.targetMinutes,"无时长要求时课程总时长不应变化");
  assert.equal(accepted.slides[0].plannedDurationSeconds,source.slides[0].plannedDurationSeconds,"无时长要求时本页时长应严格保持");
  assert.deepEqual(accepted.voicePlan?.sections.map(section=>section.targetMinutes),source.voicePlan?.sections.map(section=>section.targetMinutes),"无关章节时长不应被重算");
  assert.equal(accepted.slides[1].title,source.slides[1].title,"未指定页不应被修改");
  assert.equal(await page.locator(".change-highlight").count(),0);
  await page.screenshot({path:path.join(artifactDir,"revision-accepted.png"),fullPage:true});

  console.log(JSON.stringify({ok:true,testProject:testId,model:created.proposal.model,scope:created.proposal.scope,api:{proposal:true,concurrentBlocked:true,rejectPreserved:true,acceptApplied:true},ui:{proposalVisible:true,affectedChapterHighlighted:true,affectedPageHighlighted:true,rejectCleared:true,acceptCleared:true},screenshots:["test-artifacts/revision-pending.png","test-artifacts/revision-accepted.png"]},null,2));
}finally{
  await browser?.close();
  await fs.rm(testDir,{recursive:true,force:true});
}
