import test from "node:test";
import assert from "node:assert/strict";
import { latestStageState,nextStageVersion,stageStates } from "../lib/course-versioning.ts";

const project={courseStates:[
  {id:"preview-2",stage:"慕课预览",createdAt:"2026-01-03T00:00:00.000Z",version:2},
  {id:"analysis-1",stage:"解析与规划",createdAt:"2026-01-01T00:00:00.000Z",version:1},
  {id:"preview-1",stage:"慕课预览",createdAt:"2026-01-02T00:00:00.000Z",version:1},
]};

test("keeps independent version sequences for each course stage",()=>{
  assert.deepEqual(stageStates(project,"慕课预览").map(item=>item.id),["preview-1","preview-2"]);
  assert.equal(nextStageVersion(project,"慕课预览"),3);
  assert.equal(nextStageVersion(project,"解析与规划"),2);
});

test("resolves the latest parent within the selected stage",()=>{
  assert.equal(latestStageState(project,"慕课预览")?.id,"preview-2");
  assert.equal(latestStageState(project,"成片"),undefined);
});

