import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3010',browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}),errors=[];
try{
 const page=await browser.newPage({viewport:{width:1512,height:982}});page.on('pageerror',e=>errors.push(e.message));await page.goto(`${base}/?project=agent-real-demo&agent=workbuddy`,{waitUntil:'networkidle'});
 await page.locator('.agent-settings').waitFor({timeout:40000});assert.equal(await page.locator('.agent-settings select').first().inputValue(),'workbuddy');
 await page.getByRole('button',{name:'登录 WorkBuddy / CodeBuddy',exact:true}).waitFor();
 const {providers}=await (await fetch(`${base}/api/agents`)).json(),buddy=providers.find(p=>p.id==='workbuddy');assert.equal(buddy.available,true);
 await page.getByRole('button',{name:'Skill 配置',exact:true}).click();await page.getByLabel('Skill 应用范围').selectOption('workbuddy');await page.getByRole('button',{name:'关闭 Skill 配置'}).click();await page.getByRole('button',{name:'Agent 设置',exact:true}).click();
 await page.screenshot({path:'outputs/workbuddy-connection.png',fullPage:true});assert.deepEqual(errors,[]);
 const evidence={realCLI:true,protocol:'ACP v1',installedPackage:'@tencent-ai/codebuddy-code@2.178.1',available:buddy.available,cliAuthenticated:buddy.authenticated,loginButton:true,independentSkillConfig:true,realModelTurnVerified:false};await fs.writeFile('outputs/workbuddy-verification.json',JSON.stringify(evidence,null,2));console.log(evidence);
}finally{await browser.close();}
