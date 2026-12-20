import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const base=process.env.MOOCER_VERIFY_URL||'http://127.0.0.1:3010',id=`skill-conversation-${Date.now()}`,source=path.resolve('data/projects/agent-real-demo'),dir=path.resolve('data/projects',id);
await fs.mkdir(dir,{recursive:true});for(const name of ['deck.html','outline.md','thumbnails'])await fs.cp(path.join(source,name),path.join(dir,name),{recursive:true});
const original=JSON.parse(await fs.readFile(path.join(source,'project.json'),'utf8'));
await fs.writeFile(path.join(dir,'project.json'),JSON.stringify({...original,id,title:'Skill 连续对话验收',sourcePath:path.join(dir,'deck.html'),outlinePath:path.join(dir,'outline.md'),pendingRevision:undefined,pendingAgentPlan:undefined,pendingOperation:undefined,workspace:undefined,courseStates:[],videoVersions:[]},null,2));
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}),errors=[];
try{
 const page=await browser.newPage({viewport:{width:1512,height:982}});page.on('pageerror',e=>errors.push(e.message));await page.goto(`${base}/?project=${id}`,{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Agent 设置',exact:true}).click();await page.locator('.agent-settings select').nth(1).selectOption('gpt-6.1-sol',{timeout:45000});await page.locator('.agent-settings select').nth(2).selectOption('low');await page.getByRole('button',{name:'Agent 设置',exact:true}).click();
 const send=async text=>{await page.getByRole('textbox',{name:'给 AI 助手的要求'}).fill(text);await page.getByRole('button',{name:'发送给 Agent',exact:true}).click({timeout:45000});await page.getByRole('button',{name:'停止 Agent 任务',exact:true}).waitFor({state:'detached',timeout:240000});if(await page.locator('.agent-error').count())throw Error(await page.locator('.agent-error').innerText());};
 await page.locator('.agent-artifact-card').filter({hasText:'教案解析'}).waitFor();assert.equal(await page.locator('.agent-artifact-card').count(),3);
 await page.getByRole('button',{name:'打开慕课预览产物',exact:true}).click();await page.locator('.preview-editor').waitFor();
 await page.getByRole('button',{name:'继续修改慕课预览',exact:true}).click();
 await send('请先读取产品目录和相关Skill，读取第2页已接受的口播，为第2页做一个更口语化的修改提案，开头用“先想一个你遇到过的问题”。保持其他页和时长不变，用artifact_select打开preview第2页。不要自行接受。');
 const get=async()=>await (await fetch(`${base}/api/projects/${id}`)).json();let p=await get();assert.ok(p.pendingRevision);assert.deepEqual(p.pendingRevision.affectedPages,[2]);const before=p.slides.map(s=>({...s}));
 let chats=await (await fetch(`${base}/api/projects/${id}/agent`)).json(),first=chats.conversations[0];assert.equal(first.transport,'acp');const remote=first.remoteId;assert.equal(first.messages.at(-1).artifacts.length,3);assert.equal(first.messages[0].reference.artifact,'preview');
 await page.getByRole('button',{name:'接受修改',exact:true}).click();await page.getByRole('region',{name:'待确认的课程修改'}).waitFor({state:'detached'});
 await send('继续刚才第2页的修改：我已经接受了。请重新读取已接受的内容，再提交一个更短的版本，保留刚才要求的开头、事实和60秒计划时长，不要动其他页。不要自行接受。');
 p=await get();assert.ok(p.pendingRevision);assert.deepEqual(p.pendingRevision.affectedPages,[2]);assert.match(p.slides[1].narration,/先想一个你遇到过的问题/);assert.deepEqual(p.slides[0],before[0]);assert.deepEqual(p.slides[2],before[2]);
 chats=await (await fetch(`${base}/api/projects/${id}/agent`)).json();const continued=chats.conversations[0];assert.equal(continued.id,first.id);assert.equal(continued.remoteId,remote);assert.equal(continued.messages.filter(m=>m.role==='user').length,2);
 await page.screenshot({path:'outputs/skill-conversation-desktop.png',fullPage:true});await page.reload({waitUntil:'networkidle'});await page.locator('.agent-message.assistant .agent-artifact-card').first().waitFor({timeout:30000});assert.ok(await page.locator('.agent-artifact-card').count()>=6);
 await page.getByRole('button',{name:'打开成片产物',exact:true}).last().click();await page.locator('.final-editor').waitFor({timeout:5000}).catch(async()=>{await page.getByText('还没有成片',{exact:true}).waitFor();});
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'展开 AI 助手'}).click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:'outputs/skill-conversation-mobile.png',fullPage:true});assert.deepEqual(errors,[]);
 const evidence={projectId:id,realCodexACP:true,sameRemoteSession:true,turns:2,acceptedThenContinued:true,threeArtifacts:true,cardsPersistedAfterReload:true,unselectedPagesUnchanged:true,mobileOverflow:false};await fs.writeFile('outputs/skill-conversation-verification.json',JSON.stringify(evidence,null,2));console.log(evidence);
}finally{await browser.close();}
