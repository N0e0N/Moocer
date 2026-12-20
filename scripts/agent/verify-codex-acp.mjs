import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const base=process.env.MOOCER_VERIFY_URL||'http://127.0.0.1:3010';
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const page=await browser.newPage({viewport:{width:1512,height:982}});
 await page.goto(`${base}/?project=agent-real-demo`,{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'新建对话',exact:true}).click();
 await page.getByRole('textbox',{name:'给 AI 助手的要求'}).fill('ACP界面验证：调用product_describe读取当前课程，再调用artifact_select将右侧切换到preview第2页，不修改课程正文。最后只简短报告结果。');
 const start=Date.now();await page.getByRole('button',{name:'发送给 Agent',exact:true}).click({timeout:30000});
 await page.getByRole('button',{name:'停止 Agent 任务',exact:true}).waitFor({state:'detached',timeout:180000});
 if(await page.locator('.agent-error').count())throw Error(await page.locator('.agent-error').innerText());
 const {conversations}=await (await fetch(`${base}/api/projects/agent-real-demo/agent`)).json();const latest=conversations[0];
 if(latest.transport!=='acp'||latest.messages.at(-1)?.role!=='assistant')throw Error('没有完成真实ACP对话');
 if(latest.messages.some(m=>/Falling back|timed out/.test(m.text)))throw Error('仍有网络降级超时');
 const project=await (await fetch(`${base}/api/projects/agent-real-demo`)).json();
 if(project.workspace?.artifact!=='preview'||project.workspace?.page!==2)throw Error('未控制右侧产物');
 await fs.mkdir('outputs',{recursive:true});await page.screenshot({path:'outputs/codex-acp-ui.png',fullPage:true});
 const evidence={transport:'acp',adapter:'@agentclientprotocol/codex-acp@2.2.2',realAccount:true,browserChat:true,elapsedSeconds:Math.round((Date.now()-start)/1000),conversationId:latest.id,rightArtifact:'preview',rightPage:2,networkTimeoutWarning:false};
 await fs.writeFile('outputs/codex-acp-verification.json',JSON.stringify(evidence,null,2));console.log(evidence);
}finally{await browser.close();}
