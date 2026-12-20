import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile),base='http://127.0.0.1:3011',id='agent-protocol-demo',url=`${base}/?project=${id}`;
const read=async()=>await (await fetch(`${base}/api/projects/${id}`)).json();
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const evidence={mode:'deterministic_codex_protocol_simulation',checks:[],tts:'reused explicit local test audio; no TTS service called',video:'real local HTML/FFmpeg export'};
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:1512,height:982}});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url,{waitUntil:'networkidle'});await page.locator('.agent-workbench').waitFor();
 await page.getByRole('button',{name:'Skill 配置',exact:true}).click();await page.getByRole('region',{name:'Skill 配置'}).waitFor();
 if(await page.locator('.skill-item').count()!==6)throw Error('Skill未集中注册');
 await page.getByRole('button',{name:'保存配置',exact:true}).click();await page.getByText('已保存，下次发送时生效。',{exact:true}).waitFor();
 await page.screenshot({path:'outputs/product-skill-settings.png',fullPage:true});await page.getByRole('button',{name:'关闭 Skill 配置'}).click();evidence.checks.push('six skills configured through UI');
 async function send(text){await page.getByRole('textbox',{name:'给 AI 助手的要求'}).fill(text);await page.getByRole('button',{name:'发送给 Agent'}).click();await page.getByRole('button',{name:'停止 Agent 任务'}).waitFor({state:'detached',timeout:45000});if(await page.locator('.agent-error').count())throw Error(await page.locator('.agent-error').innerText());}
 async function accept(label='接受修改'){const button=page.getByRole('button',{name:label,exact:true});await button.waitFor();await button.click();await page.getByRole('region',{name:'待确认的课程修改'}).waitFor({state:'detached',timeout:15000});}
 await send('模拟规划');let p=await read();if(p.voicePlan||!p.pendingAgentPlan)throw Error('规划未暂存');await accept();p=await read();if(!p.voicePlan||p.pendingAgentPlan)throw Error('规划未接受');evidence.checks.push('analysis artifact proposed and accepted');
 await page.getByRole('button',{name:'交给 AI 助手生成口播'}).click();if(!(await page.getByRole('textbox',{name:'给 AI 助手的要求'}).inputValue()).includes('全部页面'))throw Error('右侧生成按钮未交给AI助手');
 await send('模拟口播');await page.getByRole('button',{name:'慕课预览',exact:false}).waitFor();p=await read();if(p.slides[1].narration||p.workspace.artifact!=='preview'||p.workspace.page!==2)throw Error('Agent未导航至第2页或提前改正文');
 await accept();p=await read();if(!p.slides[1].narration||p.slides[1].plannedDurationSeconds!==60||p.slides[0].narration||p.slides[2].narration)throw Error('单页口播写入范围不正确');evidence.checks.push('agent selected preview page 2 and changed only that artifact page');
 await send('模拟设置');await accept();p=await read();if(p.title!=='协议模拟验收 · 已完成数据控制')throw Error('设置未写入');evidence.checks.push('course settings staged and persisted');
 // Explicit synthetic fixture, used only to validate job transport and renderer without a paid TTS call.
 const dir=path.resolve('data/projects',id),audio=path.join(dir,'audio','protocol-fixture.wav');await fs.mkdir(path.dirname(audio),{recursive:true});await run('ffmpeg',['-y','-f','lavfi','-i','anullsrc=r=48000:cl=mono','-t','1','-c:a','pcm_s16le',audio]);
 const {getProject,saveProject}=await import('../../lib/store.ts');const project=await getProject(id);Object.assign(project.slides[1],{audioUrl:`/api/files/${id}/audio/protocol-fixture.wav`,audioPath:audio,durationSeconds:1,audioSource:'ai',aiAudioUrl:`/api/files/${id}/audio/protocol-fixture.wav`,aiAudioPath:audio,aiDurationSeconds:1,audioOutdated:false});await saveProject(project);
 await send('模拟配音');await accept('确认并启动');
 async function waitJob(kind){for(let n=0;n<90;n++){const {jobs}=await (await fetch(`${base}/api/projects/${id}/jobs`)).json();const job=jobs.find(j=>j.request.kind===kind);if(job?.status==='completed')return job;if(job?.status==='failed'||job?.status==='cancelled')throw Error(job.error||job.status);await new Promise(r=>setTimeout(r,1000));}throw Error('媒体任务超时');}
 await waitJob('audio');evidence.checks.push('audio job accepted, persisted and completed by reusing the labeled test fixture');
 await send('模拟导出');await accept('确认并启动');const videoJob=await waitJob('video');p=await read();if(!videoJob.outputVersionId||!p.videoVersions?.length)throw Error('没有真实成片产物');const output=p.videoVersions[0].batches[0].url;const media=await fetch(base+output);if(!media.ok||(await media.arrayBuffer()).byteLength<1000)throw Error('成片不可下载');evidence.checks.push('video job accepted and real MP4 produced');
 await send('展示成片');await page.locator('.final-stage video').waitFor();await page.screenshot({path:'outputs/product-flow-final.png',fullPage:true});
 const manifest=await (await fetch(`${base}/api/projects/${id}/artifacts`)).json();if(manifest.artifacts.find(a=>a.id==='final').status!=='ready')throw Error('新成片被错误标记过期');evidence.checks.push('agent selected the real final version on the right');
 if(errors.length)throw Error(errors.join('\n'));evidence.browserErrors=errors;await fs.writeFile('outputs/product-flow-verification.json',JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence));
}finally{await browser.close();}
