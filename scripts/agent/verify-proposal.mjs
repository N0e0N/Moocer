import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const base='http://127.0.0.1:3010',id='agent-preview-demo';
const before=await (await fetch(`${base}/api/projects/${id}`)).json();
if(!before.pendingRevision?.model.startsWith('external:'))throw Error('示例还没有外部 Agent 提案');
if(before.slides[0].narration)throw Error('提案提前修改了正式口播');
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const page=await browser.newPage({viewport:{width:1512,height:982}});
 await page.goto(`${base}/?project=${id}`,{waitUntil:'networkidle'});
 await page.getByRole('region',{name:'待确认的课程修改'}).waitFor();
 await page.getByText('查看变更内容',{exact:false}).click();
 await page.screenshot({path:'outputs/agent-proposal-desktop.png',fullPage:true});
 await page.getByRole('button',{name:'接受修改',exact:true}).click();
 await page.getByRole('region',{name:'待确认的课程修改'}).waitFor({state:'detached'});
 const after=await (await fetch(`${base}/api/projects/${id}`)).json();
 if(!after.slides[0].narration||after.pendingRevision)throw Error('接受没有写入');
 if(after.slides[0].plannedDurationSeconds!==60)throw Error('计划时长被改变');
 if(JSON.stringify(before.slides.slice(1))!==JSON.stringify(after.slides.slice(1)))throw Error('未选中的页面被改变');
 if(!after.voiceScript.pages[0].audio_prompt.includes(after.slides[0].narration.slice(0,8)))throw Error('口播产物未更新');
 const result={realCodexTools:['course_context','course_pages','course_propose_revision'],uiAccept:true,otherPagesUnchanged:true,durationPreserved:true};
 await fs.writeFile('outputs/proposal-verification.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close();}
