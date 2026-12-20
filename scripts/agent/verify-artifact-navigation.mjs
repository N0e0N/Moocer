import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const {projectId:id}=JSON.parse(await fs.readFile('outputs/skill-conversation-verification.json','utf8')),base='http://127.0.0.1:3010';
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const page=await browser.newPage({viewport:{width:1512,height:982}});await page.goto(`${base}/?project=${id}`,{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'打开慕课预览产物',exact:true}).last().click();
 await page.waitForFunction(()=>document.querySelector('iframe[title="课程课件预览"]')?.contentWindow?.__currentSlideIndex===1);
 assert.match(await page.frameLocator('iframe[title="课程课件预览"]').locator('.slide.active h1').innerText(),/从一个真实问题开始/);
 await page.getByRole('button',{name:'打开教案解析产物',exact:true}).last().click();await page.locator('.design-panel').waitFor();
 await page.getByRole('button',{name:'打开慕课预览产物',exact:true}).last().click();await page.waitForFunction(()=>document.querySelector('iframe[title="课程课件预览"]')?.contentWindow?.__currentSlideIndex===1);
 await page.waitForFunction(()=>!document.querySelector('.design-panel'));await page.locator('.agent-message.assistant .agent-artifact-cards').last().scrollIntoViewIfNeeded();await page.screenshot({path:'outputs/skill-artifact-cards.png',fullPage:true});
 console.log({actualSlideSynced:true,stageRemountSynced:true,artifactCards:true});
}finally{await browser.close();}
