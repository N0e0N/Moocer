import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { getProject,saveProject } from "../lib/store";
import { applyRevisionResult,createCourseRevisionProposal } from "../lib/revision-agent";
import { generateProjectAudio } from "../lib/audio-generation";

const sourceId=process.argv[2];
if(!sourceId)throw new Error("请提供用于测试的课程项目 ID。");
const source=await getProject(sourceId),testId=`agent-e2e-${crypto.randomBytes(4).toString("hex")}`,testDir=path.join(process.cwd(),"data","projects",testId);
await fs.mkdir(testDir,{recursive:true});
try{
  const outlinePath=path.join(testDir,"outline.md");
  await fs.copyFile(source.outlinePath,outlinePath);
  const project=structuredClone(source);project.id=testId;project.outlinePath=outlinePath;project.courseStates=[];
  await saveProject(project);
  const page=project.slides.find(slide=>slide.narration)?.page||project.slides[0]?.page;
  assert.ok(page,"测试课程没有页面。");
  const before=project.slides.find(slide=>slide.page===page),beforeTargetMinutes=project.targetMinutes,beforeSectionMinutes=project.voicePlan?.sections.map(section=>section.targetMinutes);
  const proposal=await createCourseRevisionProposal(project,{query:`第 ${page} 页保持原知识事实不变，把本页讲述方向调整为先指出学生需要观察的画面，再用一句简洁的话解释核心概念。`,stage:"慕课预览"});
  assert.deepEqual(project.slides.find(slide=>slide.page===page),before,"生成提案时不应修改正式内容");
  applyRevisionResult(project,proposal.affectedPages,{summary:proposal.summary,pages:proposal.pages});
  await generateProjectAudio(project,[page],true);
  await saveProject(project);
  const stored=await getProject(testId),after=stored.slides.find(slide=>slide.page===page);
  assert.equal(proposal.affectedPages.length,1);assert.equal(proposal.affectedPages[0],page);assert.equal(proposal.model,"doubao-seed-2-1-turbo-260628");assert.equal(proposal.pages[0].page,page);assert.notDeepEqual(after,before);assert.ok(after?.aiAudioPath);assert.equal(after?.audioOutdated,false);assert.equal(after?.plannedDurationSeconds,before?.plannedDurationSeconds);assert.equal(stored.targetMinutes,beforeTargetMinutes);assert.deepEqual(stored.voicePlan?.sections.map(section=>section.targetMinutes),beforeSectionMinutes);
  console.log(JSON.stringify({ok:true,model:proposal.model,sourceProject:sourceId,testProject:testId,page,summary:proposal.summary,persisted:true,audioRegenerated:true},null,2));
}finally{
  await fs.rm(testDir,{recursive:true,force:true});
}
