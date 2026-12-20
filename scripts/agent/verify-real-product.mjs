import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const base=process.env.MOOCER_VERIFY_URL||'http://127.0.0.1:3010',id='agent-real-demo',dir=path.resolve('data/projects',id),source=path.resolve('data/projects/agent-preview-demo');
await fs.mkdir(dir,{recursive:true});for(const name of ['deck.html','outline.md','thumbnails'])await fs.cp(path.join(source,name),path.join(dir,name),{recursive:true});
const original=JSON.parse(await fs.readFile(path.join(source,'project.json'),'utf8'));
const project={...original,id,title:'真实 Codex 接入验收 · 示例',sourcePath:`data/projects/${id}/deck.html`,outlinePath:`data/projects/${id}/outline.md`,pendingRevision:undefined,pendingAgentPlan:undefined,pendingOperation:undefined,workspace:undefined,agentConfig:undefined,courseStates:[],videoVersions:[],createdAt:new Date().toISOString()};await fs.writeFile(path.join(dir,'project.json'),JSON.stringify(project,null,2));
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const page=await browser.newPage({viewport:{width:1512,height:982}});await page.goto(`${base}/?project=${id}`,{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'新建对话',exact:true}).click();
 const send=page.getByRole('button',{name:'发送给 Agent'});await page.getByRole('textbox',{name:'给 AI 助手的要求'}).fill('请验证MOOCER新产物接口：先调用product_describe发现产物与Skill；读取course-narration Skill和第2页真实课件；为第2页提交一段约80字的自然口播提案，围绕从真实问题开始学习，保留60秒计划时长，其余页面和规划保持原样。用artifact_select将右侧展示到preview第2页。不要接受提案，不要申请媒体任务。');
 await send.click({timeout:30000});await page.getByRole('button',{name:'停止 Agent 任务'}).waitFor({state:'detached',timeout:300000});
 if(await page.locator('.agent-error').count())throw Error(await page.locator('.agent-error').innerText());
 const before=await (await fetch(`${base}/api/projects/${id}`)).json();if(!before.pendingRevision?.model.startsWith('external:codex'))throw Error('真实Codex没有提交提案');if(before.slides[1].narration)throw Error('提案提前改变正文');if(before.workspace?.artifact!=='preview'||before.workspace?.page!==2)throw Error('Agent未控制右侧选择');
 await page.screenshot({path:'outputs/real-product-proposal.png',fullPage:true});await page.getByRole('button',{name:'接受修改',exact:true}).click();await page.getByRole('region',{name:'待确认的课程修改'}).waitFor({state:'detached',timeout:15000});
 const after=await (await fetch(`${base}/api/projects/${id}`)).json();if(!after.slides[1].narration||after.slides[1].plannedDurationSeconds!==60||JSON.stringify(before.slides[0])!==JSON.stringify(after.slides[0])||JSON.stringify(before.slides[2])!==JSON.stringify(after.slides[2]))throw Error('真实提案接受后范围或时间错误');
 const evidence={mode:'real_codex_account',proposalAcceptedInUI:true,rightArtifact:'preview',rightPage:2,unselectedPagesUnchanged:true,durationPreserved:true};await fs.writeFile('outputs/real-product-verification.json',JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence));
}finally{await browser.close();}
