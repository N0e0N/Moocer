import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, cp } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createServer } from 'node:http';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const repo=process.cwd(),temp=await mkdtemp(path.join(os.tmpdir(),'moocer-agent-test-'));
await cp(path.join(repo,"skills"),path.join(temp,"skills"),{recursive:true});
await cp(path.join(repo,"prompts"),path.join(temp,"prompts"),{recursive:true});
process.chdir(temp);
const {fingerprint,validatePlan,validateChanges}=await import('../lib/external-agent/contracts.ts');
const {executeCourseTool,courseTools}=await import('../lib/external-agent/course-tools.ts');
const {getProject,saveProject}=await import('../lib/store.ts');
const {rebuildCourseArtifacts}=await import('../lib/agent.ts');
const {applyRevisionResult}=await import('../lib/revision-agent.ts');
const {AgentRpc}=await import('../lib/external-agent/rpc.ts');
const {issueGrant,readGrant,localRequest}=await import('../lib/external-agent/access.ts');
const {withCourseLock}=await import('../lib/external-agent/lock.ts');
const dir=path.join(temp,'data/projects/test-course');
await mkdir(dir,{recursive:true});await writeFile(path.join(dir,'outline.md'),'教学目标：掌握分析方法');
const project=()=>({id:'test-course',title:'测试课程',sourceType:'html',sourcePath:path.join(dir,'deck.html'),outlinePath:path.join(dir,'outline.md'),status:'parsed',audience:'初学者',targetMinutes:2,style:'自然',createdAt:new Date().toISOString(),slides:[1,2,3].map(page=>({page,title:`第${page}页`,text:'真实课件内容',type:'static',narration:'原来的口播',plannedDurationSeconds:40}))});
const pageChange=page=>({page,teachingTask:'解释机制',learningOutcome:'理解方法',visualFocus:'示例',continuity:'承接前文',recordingDirection:'平稳',plannedDurationSeconds:10,narration:'改好的口播内容'});
const plan=()=>({courseThesis:'理解分析方法',sections:[{title:'第一章',startPage:1,endPage:3,purpose:'建立方法',targetMinutes:2}],pages:[1,2,3].map(page=>({page,teachingTask:'解释机制',learningOutcome:'学习目标',visualFocus:'画面',continuity:'衔接',targetChars:200}))});
test.after(async()=>{process.chdir(repo);await rm(temp,{recursive:true,force:true});});

test('规划准确覆盖全课，拒绝重复、漏页和交叠章节',()=>{
  assert.equal(validatePlan(project(),plan()).pages.length,3);
  const duplicate=plan();duplicate.pages[2].page=2;assert.throws(()=>validatePlan(project(),duplicate));
  const gap=plan();gap.sections[0].endPage=2;assert.throws(()=>validatePlan(project(),gap));
  const overlap=plan();overlap.sections.push({...overlap.sections[0],startPage:2});assert.throws(()=>validatePlan(project(),overlap));
  assert.throws(()=>validateChanges(project(),[pageChange(9)]));
  assert.throws(()=>validateChanges(project(),[pageChange(1),pageChange(1)]));
});

test('提案暂存不修改正文，保留时长，拒绝覆盖，接受后音频过期',async()=>{
  const p=project();p.slides[0].aiAudioUrl='/old.mp3';await saveProject(p);
  await executeCourseTool(p.id,'course_propose_revision',{instruction:'第1页更口语化',summary:'优化表达',approach:'保持事实与时长',pages:[pageChange(1)]},'codex','慕课预览');
  const pending=await getProject(p.id);
  assert.equal(pending.slides[0].narration,'原来的口播');assert.equal(pending.pendingRevision.pages[0].plannedDurationSeconds,40);
  assert.equal(pending.pendingRevision.baseFingerprint,fingerprint(pending));
  await assert.rejects(()=>executeCourseTool(p.id,'course_propose_revision',{instruction:'第2页',summary:'优化',approach:'优化',pages:[pageChange(2)]},'codex','慕课预览'));
  const rejected=structuredClone(pending);delete rejected.pendingRevision;assert.deepEqual(JSON.parse(JSON.stringify(rejected.slides)),p.slides);
  const untouched=JSON.stringify(pending.slides.slice(1));
  applyRevisionResult(pending,[1],{pages:pending.pendingRevision.pages});rebuildCourseArtifacts(pending);
  assert.equal(pending.slides[0].narration,'改好的口播内容');assert.equal(pending.slides[0].audioOutdated,true);assert.equal(JSON.stringify(pending.slides.slice(1)),untouched);
  assert.deepEqual(pending.slides.map(s=>s.plannedDurationSeconds),[40,40,40]);
  assert.ok(pending.voiceScript.pages[0].audio_prompt.includes('改好的口播内容'));
  assert.notEqual(pending.pendingRevision.baseFingerprint,fingerprint(pending));
});

test('课程锁顺序执行，失败后也释放锁',async()=>{
  const order=[];
  await Promise.all([withCourseLock('same',async()=>{await new Promise(r=>setTimeout(r,20));order.push(1);}),withCourseLock('same',async()=>{order.push(2);})]);
  assert.deepEqual(order,[1,2]);await assert.rejects(withCourseLock('same',async()=>{throw Error('test');}));await withCourseLock('same',async()=>order.push(3));assert.equal(order.at(-1),3);
});

test('本机同源限制、随机工具令牌和撤销生效',()=>{
  assert.throws(()=>localRequest(new Request('http://127.0.0.1:3000/api/agents',{headers:{origin:'https://evil.example'}})));
  assert.throws(()=>localRequest(new Request('http://evil.example/api/agents')));
  assert.equal(localRequest(new Request('http://localhost:3000/api/agents')),'http://localhost:3000');
  assert.equal(localRequest(new Request('http://localhost:3000/api/agents',{headers:{host:'127.0.0.1:3000',origin:'http://127.0.0.1:3000'}})),'http://127.0.0.1:3000');
  assert.throws(()=>localRequest(new Request('http://localhost:3000/api/agents',{headers:{host:'evil.example'}})));
  const grant=issueGrant({projectId:'test-course',provider:'codex',origin:'http://localhost',signal:new AbortController().signal,stage:'解析与规划'});
  const request=new Request('http://localhost',{headers:{authorization:`Bearer ${grant.token}`}});
  assert.equal(readGrant(request).projectId,'test-course');grant.revoke();assert.throws(()=>readGrant(request));
});

test('真实 MCP stdio 握手、工具发现、按需读取和错误返回',async()=>{
  await saveProject(project());
  const controller=new AbortController(),grant=issueGrant({projectId:'test-course',provider:'codex',origin:'http://127.0.0.1',signal:controller.signal,stage:'解析与规划'});
  const server=createServer(async(req,res)=>{
    let raw='';for await(const chunk of req)raw+=chunk;
    try{const access=readGrant(new Request('http://localhost',{headers:{authorization:req.headers.authorization||''}})),body=JSON.parse(raw);
      const result=body.action==='list'?{tools:courseTools}:await executeCourseTool(access.projectId,body.name,body.arguments,access.provider,access.stage);
      res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result));
    }catch(error){res.statusCode=400;res.end(JSON.stringify({error:error.message}));}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const transport=new StdioClientTransport({command:process.execPath,args:[path.join(repo,'scripts/agent/mcp-server.mjs')],env:{...process.env,MOOCER_TOOLS_URL:`http://127.0.0.1:${server.address().port}`,MOOCER_TOOLS_TOKEN:grant.token}});
  const client=new Client({name:'qa',version:'1.0'});
  try{await client.connect(transport);const list=await client.listTools();assert.equal(list.tools.length,courseTools.length);
    const read=await client.callTool({name:'course_context',arguments:{}});assert.ok(read.content[0].text.includes('测试课程'));
    const invalid=await client.callTool({name:'course_pages',arguments:{pages:[999]}});assert.equal(invalid.isError,true);
    controller.abort();const expired=await client.callTool({name:'course_context',arguments:{}});assert.equal(expired.isError,true);
  }finally{await client.close();grant.revoke();await new Promise(r=>server.close(r));}
});

test('RPC 错误和进程退出及时结束，不遗留等待',async()=>{
  const file=path.join(temp,'mock-rpc.mjs');await writeFile(file,`import{createInterface}from'node:readline';for await(const l of createInterface({input:process.stdin})){const p=JSON.parse(l);if(p.method==='exit')process.exit(1);process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:p.id,error:{code:-32000,message:'mock failure'}})+'\\n');}`);
  const rpc=new AgentRpc(process.execPath,[file],temp);
  await assert.rejects(rpc.request('test',{}),/mock failure/);await assert.rejects(rpc.request('exit',{}),/连接已结束/);rpc.close();
});

test('真实路由处理拒绝、接受、过期提案和重复接受',async()=>{
  const {PATCH}=await import('../app/api/projects/[id]/agent/route.ts');
  const call=(proposalId,decision)=>PATCH(new Request('http://localhost:3000/api/projects/test-course/agent',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({proposalId,decision})}),{params:Promise.resolve({id:'test-course'})});
  await saveProject(project());
  const proposal=async()=>{await executeCourseTool('test-course','course_propose_plan',{instruction:'规划整课',summary:'三页规划',plan:plan()},'codex','解析与规划');return (await getProject('test-course')).pendingAgentPlan.id;};
  const rejected=await proposal();assert.equal((await call(rejected,'reject')).status,200);assert.equal((await getProject('test-course')).voicePlan,undefined);
  const stale=await proposal();const changed=await getProject('test-course');changed.slides[0].narration='用户刚修改的内容';await saveProject(changed);
  const staleResult=await call(stale,'accept');assert.equal(staleResult.status,400);assert.match((await staleResult.json()).error,/发生变化/);
  await call(stale,'reject');const accepted=await proposal();assert.equal((await call(accepted,'accept')).status,200);
  const stored=await getProject('test-course');assert.equal(stored.voicePlan.pages.length,3);assert.equal(stored.pendingAgentPlan,undefined);assert.equal(stored.courseStates.length,1);
  assert.equal((await call(accepted,'accept')).status,400);
});

test('Codex 会话流式回复、历史持久化、恢复和取消',async()=>{
  const {runChat,reserveChat,recordDecision}=await import('../lib/external-agent/chat.ts');
  await mkdir(path.join(temp,'skills/moocer-course-agent'),{recursive:true});await writeFile(path.join(temp,'skills/moocer-course-agent/SKILL.md'),'课程规则');
  const executable=path.join(temp,'codex-mock');
  await writeFile(executable,`#!/usr/bin/env node
import {createInterface} from 'node:readline';
if(process.argv.includes('--version')){console.log('codex-cli mock');process.exit(0);}
const send=p=>process.stdout.write(JSON.stringify(p)+'\\n');
for await(const line of createInterface({input:process.stdin})){const p=JSON.parse(line);if(!p.id)continue;
if(p.method==='initialize')send({id:p.id,result:{}});
else if(p.method==='thread/start'||p.method==='thread/resume')send({id:p.id,result:{thread:{id:'remote-test'}}});
else if(p.method==='turn/start'){send({id:p.id,result:{turn:{id:'turn-test'}}});if(!p.params.input[0].text.includes('HANG')){send({method:'item/agentMessage/delta',params:{itemId:'m1',delta:'读取成功'}});send({method:'turn/completed',params:{turn:{status:'completed'}}});}}
}`);
  const {chmod}=await import('node:fs/promises');await chmod(executable,0o755);
  const previous=process.env.MOOCER_CODEX_COMMAND,oldTransport=process.env.MOOCER_CODEX_TRANSPORT;process.env.MOOCER_CODEX_TRANSPORT='app-server';process.env.MOOCER_CODEX_COMMAND=executable;
  try{
    const events=[],base={projectId:'test-course',provider:'codex',text:'测试',stage:'解析与规划',origin:'http://localhost:3000'};
    await runChat({...base,controller:reserveChat('test-course')},e=>events.push(e));
    assert.ok(events.some(e=>e.type==='text'&&e.text==='读取成功'));assert.equal(events.at(-1).type,'done');
    const id=events.find(e=>e.type==='session').id;
    const stored=JSON.parse(await (await import('node:fs/promises')).readFile(path.join(dir,'agent-chats',id+'.json'),'utf8'));assert.equal(stored.messages.length,2);assert.deepEqual(stored.messages.at(-1).artifacts,[]);assert.equal(stored.messages.at(-1).artifactDelivery,'result');assert.equal(stored.remoteId,'remote-test');
    await recordDecision('test-course',id,'用户接受修改');
    const decided=JSON.parse(await (await import('node:fs/promises')).readFile(path.join(dir,'agent-chats',id+'.json'),'utf8'));assert.equal(decided.messages.at(-1).text,'用户接受修改');
    const second=[];await runChat({...base,conversationId:id,controller:reserveChat('test-course')},e=>second.push(e));assert.equal(second.at(-1).type,'done');
    const cancel=reserveChat('test-course'),stopped=[];setTimeout(()=>cancel.abort(),150);
    await runChat({...base,text:'HANG',controller:cancel},e=>stopped.push(e));assert.equal(stopped.at(-1).type,'error');assert.match(stopped.at(-1).text,/停止/);
  }finally{if(oldTransport===undefined)delete process.env.MOOCER_CODEX_TRANSPORT;else process.env.MOOCER_CODEX_TRANSPORT=oldTransport;if(previous===undefined)delete process.env.MOOCER_CODEX_COMMAND;else process.env.MOOCER_CODEX_COMMAND=previous;}
});

test('ACP v1 能力协商、会话创建、流式回复及不支持恢复时补充历史',async()=>{
  const {runChat,reserveChat}=await import('../lib/external-agent/chat.ts');
  const mock=path.join(temp,'acp-mock.mjs');
  await writeFile(mock,`import {createInterface} from 'node:readline';const send=p=>process.stdout.write(JSON.stringify(p)+'\\n');for await(const line of createInterface({input:process.stdin})){const p=JSON.parse(line);if(p.jsonrpc!=='2.0')process.exit(2);if(p.method==='initialize')send({id:p.id,result:{protocolVersion:1,agentCapabilities:{loadSession:false}}});else if(p.method==='session/new'){if(p.params.mcpServers[0].name!=='moocer')process.exit(3);send({id:p.id,result:{sessionId:'acp-session'}});}else if(p.method==='session/prompt'){send({method:'session/update',params:{sessionId:'acp-session',update:{sessionUpdate:'agent_message_chunk',content:{type:'text',text:p.params.prompt[0].text.includes('之前的对话')?'已恢复上下文':'ACP已连接'}}}});send({id:p.id,result:{stopReason:'end_turn'}});}}`);
  const oldCommand=process.env.MOOCER_ACP_COMMAND,oldArgs=process.env.MOOCER_ACP_ARGS;process.env.MOOCER_ACP_COMMAND=process.execPath;process.env.MOOCER_ACP_ARGS=JSON.stringify([mock]);
  try{
    const base={projectId:'test-course',provider:'acp',text:'验证连接',stage:'解析与规划',origin:'http://localhost:3000'},events=[];
    await runChat({...base,controller:reserveChat('test-course')},e=>events.push(e));assert.equal(events.at(-1).type,'done');assert.ok(events.some(e=>e.text==='ACP已连接'));
    const continued=[];await runChat({...base,conversationId:events.find(e=>e.type==='session').id,controller:reserveChat('test-course')},e=>continued.push(e));assert.ok(continued.some(e=>e.text==='已恢复上下文'));
  }finally{if(oldCommand===undefined)delete process.env.MOOCER_ACP_COMMAND;else process.env.MOOCER_ACP_COMMAND=oldCommand;if(oldArgs===undefined)delete process.env.MOOCER_ACP_ARGS;else process.env.MOOCER_ACP_ARGS=oldArgs;}
});

test('Codex 默认使用 ACP，并通过标准配置设置模型和推理强度',async()=>{
  const {runChat,reserveChat}=await import('../lib/external-agent/chat.ts');
  const adapter=path.join(temp,'node_modules/@agentclientprotocol/codex-acp/dist');await mkdir(adapter,{recursive:true});
  await writeFile(path.join(adapter,'index.js'),`import {createInterface} from 'node:readline';if(!JSON.parse(process.env.CODEX_CONFIG).developer_instructions.includes('MOOCER 宿主 Agent 系统提示词'))process.exit(7);const send=p=>process.stdout.write(JSON.stringify(p)+'\\n');let configured=0;for await(const line of createInterface({input:process.stdin})){const p=JSON.parse(line);if(p.method==='initialize')send({id:p.id,result:{protocolVersion:1,agentCapabilities:{loadSession:true}}});else if(p.method==='session/new')send({id:p.id,result:{sessionId:'codex-acp-real-contract',configOptions:[{id:'model',category:'model'},{id:'reasoning_effort',category:'thought_level'}]}});else if(p.method==='session/set_config_option'){configured++;send({id:p.id,result:{configOptions:[]}});}else if(p.method==='session/prompt'){send({method:'session/update',params:{update:{sessionUpdate:'agent_message_chunk',content:{type:'text',text:configured===2?'ACP配置成功':'配置缺失'}}}});send({id:p.id,result:{stopReason:'end_turn'}});}}`);
  await writeFile(path.join(temp,'node_modules/@agentclientprotocol/codex-acp/package.json'),JSON.stringify({type:'module'}));
  const oldTransport=process.env.MOOCER_CODEX_TRANSPORT,oldHttps=process.env.MOOCER_CODEX_HTTPS_ONLY;
  delete process.env.MOOCER_CODEX_TRANSPORT;process.env.MOOCER_CODEX_HTTPS_ONLY='0';
  try{
    const events=[];await runChat({projectId:'test-course',provider:'codex',text:'验证默认ACP',stage:'慕课预览',origin:'http://localhost:3000',model:'test-model',effort:'low',controller:reserveChat('test-course')},e=>events.push(e));
    assert.equal(events.at(-1).type,'done');assert.ok(events.some(e=>e.text==='ACP配置成功'));
    const chat=JSON.parse(await readFile(path.join(dir,'agent-chats',events.find(e=>e.type==='session').id+'.json'),'utf8'));assert.equal(chat.transport,'acp');assert.equal(chat.remoteId,'codex-acp-real-contract');
  }finally{if(oldTransport===undefined)delete process.env.MOOCER_CODEX_TRANSPORT;else process.env.MOOCER_CODEX_TRANSPORT=oldTransport;if(oldHttps===undefined)delete process.env.MOOCER_CODEX_HTTPS_ONLY;else process.env.MOOCER_CODEX_HTTPS_ONLY=oldHttps;}
});

test('Codex ACP 新建与恢复均指定同一个 HTTPS provider，避免恢复后回到 WebSocket',async()=>{
  const {codexAcpConfig}=await import('../lib/external-agent/providers.ts');
  const file=path.join(temp,'codex-config-mock');await writeFile(file,`#!/usr/bin/env node
import {createInterface} from 'node:readline';if(process.argv.includes('--version')){console.log('codex test');process.exit(0);}for await(const line of createInterface({input:process.stdin})){const p=JSON.parse(line);if(p.id)process.stdout.write(JSON.stringify({id:p.id,result:p.method==='config/read'?{config:{model_provider:'openai'}}:{}})+'\\n');}`);await (await import('node:fs/promises')).chmod(file,0o755);
  const old=process.env.MOOCER_CODEX_COMMAND,https=process.env.MOOCER_CODEX_HTTPS_ONLY;process.env.MOOCER_CODEX_COMMAND=file;delete process.env.MOOCER_CODEX_HTTPS_ONLY;
  try{const config=await codexAcpConfig("MOOCER_TEST_DEVELOPER_RULES"),parsed=JSON.parse(config.env.CODEX_CONFIG);assert.equal(parsed.developer_instructions,"MOOCER_TEST_DEVELOPER_RULES");assert.equal(config.env.MODEL_PROVIDER,parsed.model_provider);assert.equal(parsed.model_providers[config.env.MODEL_PROVIDER].supports_websockets,false);}
  finally{if(old===undefined)delete process.env.MOOCER_CODEX_COMMAND;else process.env.MOOCER_CODEX_COMMAND=old;if(https===undefined)delete process.env.MOOCER_CODEX_HTTPS_ONLY;else process.env.MOOCER_CODEX_HTTPS_ONLY=https;}
});

test('WorkBuddy 独立ACP会话复用系统提示词、MCP、卡片及会话恢复',async()=>{
 const {runChat,reserveChat}=await import('../lib/external-agent/chat.ts');
 const mock=path.join(temp,'workbuddy-acp-mock.mjs');
 await writeFile(mock,`import {createInterface} from 'node:readline';if(process.argv.includes('--version')){console.log('workbuddy mock');process.exit(0);}const send=p=>process.stdout.write(JSON.stringify(p)+'\\n');let waiting;for await(const line of createInterface({input:process.stdin})){const p=JSON.parse(line);if(p.method==='initialize')send({id:p.id,result:{protocolVersion:1,agentCapabilities:{loadSession:true}}});else if(p.method==='session/new'||p.method==='session/load'){if(p.params.mcpServers[0].name!=='moocer'||!process.argv.includes('--strict-mcp-config')||process.argv[process.argv.indexOf('--tools')+1]!=='NoDefer(mcp__moocer__*)'||!process.argv.includes('--append-system-prompt'))process.exit(4);send({id:p.id,result:{sessionId:'workbuddy-session'}});}else if(p.method==='session/prompt'){waiting=p.id;send({id:99,method:'session/request_permission',params:{toolCall:{title:'mcp__moocer__artifact_select',kind:'other'},options:[{optionId:'once',kind:'allow_once'}]}});}else if(p.id===99){if(p.result.outcome.optionId!=='once')process.exit(5);send({method:'session/update',params:{update:{sessionUpdate:'agent_message_chunk',content:{type:'text',text:'WorkBuddyACP成功'}}}});send({id:waiting,result:{stopReason:'end_turn'}});}}`);
 const old=process.env.MOOCER_WORKBUDDY_COMMAND,args=process.env.MOOCER_WORKBUDDY_ARGS;process.env.MOOCER_WORKBUDDY_COMMAND=process.execPath;process.env.MOOCER_WORKBUDDY_ARGS=JSON.stringify([mock,'--acp']);
 try{const events=[],base={projectId:'test-course',provider:'workbuddy',text:'验证课程导航',stage:'慕课预览',origin:'http://localhost:3000'};await runChat({...base,controller:reserveChat('test-course')},e=>events.push(e));assert.equal(events.at(-1).type,'done');assert.ok(events.some(e=>e.text==='WorkBuddyACP成功'));assert.equal(events.find(e=>e.type==='artifacts').artifacts.length,0);
  const id=events.find(e=>e.type==='session').id,next=[];await runChat({...base,conversationId:id,controller:reserveChat('test-course')},e=>next.push(e));assert.equal(next.at(-1).type,'done');const chat=JSON.parse(await readFile(path.join(dir,'agent-chats',id+'.json'),'utf8'));assert.equal(chat.provider,'workbuddy');assert.equal(chat.remoteId,'workbuddy-session');assert.equal(chat.messages.filter(m=>m.role==='user').length,2);
 }finally{if(old===undefined)delete process.env.MOOCER_WORKBUDDY_COMMAND;else process.env.MOOCER_WORKBUDDY_COMMAND=old;if(args===undefined)delete process.env.MOOCER_WORKBUDDY_ARGS;else process.env.MOOCER_WORKBUDDY_ARGS=args;}
});

test('ACP权限只允许宿主登记的课程工具，拒绝命令执行及伪装名称',async()=>{
 const mock=path.join(temp,'permission-probe.mjs');await writeFile(mock,`import {createInterface} from 'node:readline';const send=p=>process.stdout.write(JSON.stringify(p)+'\\n');const titles=[['mcp__moocer__artifact_select','other'],['Bash course_context','execute'],['evil_course_propose_plan','other']];let index=0,answers=[];const ask=()=>send({id:100+index,method:'session/request_permission',params:{toolCall:{title:titles[index][0],kind:titles[index][1]},options:[{optionId:'once',kind:'allow_once'}]}});for await(const line of createInterface({input:process.stdin})){const p=JSON.parse(line);if(p.method==='probe'){globalThis.requestId=p.id;ask();}else if(p.result){answers.push(p.result.outcome.outcome);if(++index<titles.length)ask();else send({id:globalThis.requestId,result:{answers}});}}`);
 const rpc=new AgentRpc(process.execPath,[mock],temp,undefined,process.env,['artifact_select','course_context','course_propose_plan']);try{assert.deepEqual((await rpc.request('probe',{})).answers,['selected','cancelled','cancelled']);}finally{rpc.close();}
});

test('WorkBuddy登录走CLI认证且已登录时不再次登出；登录API拒绝外站',async()=>{
 const {startWorkbuddyAuth,cancelWorkbuddyAuth}=await import('../lib/external-agent/workbuddy-auth.ts');
 const route=await import('../app/api/agents/workbuddy/auth/route.ts');assert.equal((await route.POST(new Request('http://localhost:3010/api/agents/workbuddy/auth',{method:'POST',headers:{origin:'https://evil.example'}}))).status,400);
 const mock=path.join(temp,'workbuddy-auth-mock.mjs');await writeFile(mock,`import {createInterface} from 'node:readline';if(process.argv.includes('--version')){console.log('workbuddy mock');process.exit(0);}for await(const line of createInterface({input:process.stdin})){const p=JSON.parse(line);if(p.method==='authenticate')process.exit(8);if(p.id)process.stdout.write(JSON.stringify({id:p.id,result:p.method==='initialize'?{protocolVersion:1,authMethods:[{id:'internal'}]}:{userInfo:{userId:'test-account'}}})+'\\n');}`);
 const old=process.env.MOOCER_WORKBUDDY_COMMAND,args=process.env.MOOCER_WORKBUDDY_ARGS;process.env.MOOCER_WORKBUDDY_COMMAND=process.execPath;process.env.MOOCER_WORKBUDDY_ARGS=JSON.stringify([mock,'--acp']);
 try{cancelWorkbuddyAuth();const state=await startWorkbuddyAuth();assert.deepEqual(state,{status:'authenticated'});assert.ok(!JSON.stringify(state).includes('test-account'));}finally{cancelWorkbuddyAuth();if(old===undefined)delete process.env.MOOCER_WORKBUDDY_COMMAND;else process.env.MOOCER_WORKBUDDY_COMMAND=old;if(args===undefined)delete process.env.MOOCER_WORKBUDDY_ARGS;else process.env.MOOCER_WORKBUDDY_ARGS=args;}
});
