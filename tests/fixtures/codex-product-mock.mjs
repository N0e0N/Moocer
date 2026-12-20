#!/usr/bin/env node
// Deterministic Codex App Server protocol fixture. Never used by the normal application.
import {createInterface} from 'node:readline';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
if(process.argv.includes('--version')){console.log('codex-cli protocol-simulation');process.exit(0);}
const send=packet=>process.stdout.write(JSON.stringify(packet)+'\n');
let client;
async function call(name,args={}){
 send({method:'item/started',params:{item:{type:'mcpToolCall',tool:name}}});
 const result=await client.callTool({name,arguments:args});if(result.isError)throw Error(result.content[0]?.text||'工具失败');return result.content[0]?.type==='text'?JSON.parse(result.content[0].text):result;
}
async function turn(params){
 const prompt=params.input[0].text;
 await call('product_describe');const context=await call('course_context');
 if(prompt.includes('模拟规划')){
  await call('skill_read',{id:'course-planning'});await call('artifact_read',{artifact:'analysis'});
  await call('artifact_select',{artifact:'analysis',page:1});
  const pages=context.pages.map(p=>({page:p.page,teachingTask:'解释机制',learningOutcome:`理解${p.title}`,visualFocus:p.title,continuity:'从提问走向理解与实践',targetChars:200}));
  await call('course_propose_plan',{instruction:'规划整门示例课程',summary:'协议模拟：建立三页教学规划',plan:{courseSummary:'协议模拟验收用课程规划',courseThesis:'用真实问题驱动学习',sections:[{title:'提问与实践',startPage:1,endPage:context.pages.at(-1).page,purpose:'建立提问、验证、实践的学习关系',targetMinutes:3}],pages}});
 }else if(prompt.includes('模拟口播')){
  await call('skill_read',{id:'course-narration'});await call('artifact_select',{artifact:'preview',page:2});await call('course_pages',{pages:[2]});
  await call('course_propose_revision',{targetArtifact:'preview',instruction:'只为第2页生成口播，保留计划时长',summary:'协议模拟：第2页口播',approach:'用一个真实问题引导观察和验证。',pages:[{page:2,teachingTask:'解释机制',learningOutcome:'从真实问题开始学习',visualFocus:'第2页标题',continuity:'从提问过渡到实践',recordingDirection:'自然、清楚',plannedDurationSeconds:60,narration:'这是协议模拟验收的口播内容。学习可以从一个真实问题开始，先说清楚自己卡在哪里，再尝试验证答案，把得到的信息变成自己的理解。'}]});
 }else if(prompt.includes('模拟设置')){
  await call('course_propose_settings',{instruction:'修改示例课程标题',summary:'协议模拟：更新课程标题',settings:{title:'协议模拟验收 · 已完成数据控制'}});
 }else if(prompt.includes('模拟配音')){
  await call('skill_read',{id:'course-production'});await call('course_request_job',{instruction:'为第2页补齐配音，复用已有测试音频',summary:'协议模拟：第2页配音任务',job:{kind:'audio',pages:[2],force:false}});
 }else if(prompt.includes('模拟导出')){
  await call('skill_read',{id:'course-production'});await call('artifact_read',{artifact:'preview'});await call('course_request_job',{instruction:'导出第2页示例视频',summary:'协议模拟：第2页成片导出',job:{kind:'video',startPage:2,endPage:2,batchSize:1}});
 }else if(prompt.includes('展示成片')){
  const artifact=await call('artifact_read',{artifact:'final'});const version=artifact.content.versions[0];if(!version)throw Error('没有真实成片');await call('artifact_select',{artifact:'final',videoVersionId:version.id});await call('course_job_status');
 }else throw Error('未定义的协议模拟指令');
 send({method:'item/agentMessage/delta',params:{itemId:'fixture-message',delta:'协议模拟已完成真实工具调用。内容或媒体任务提案请在界面审阅；未确认前不会改动正式产物。'}});
}
for await(const line of createInterface({input:process.stdin})){
 const packet=JSON.parse(line);if(packet.id===undefined)continue;
 try{
  if(packet.method==='initialize')send({id:packet.id,result:{userAgent:'protocol-simulation'}});
  else if(packet.method==='account/read')send({id:packet.id,result:{account:{type:'chatgpt',email:'protocol-test@local.invalid'},requiresOpenaiAuth:true}});
  else if(packet.method==='model/list')send({id:packet.id,result:{data:[{model:'protocol-test',displayName:'协议模拟（非真实模型）',supportedReasoningEfforts:[]}],nextCursor:null}});
  else if(packet.method==='thread/start'||packet.method==='thread/resume'){
   const config=packet.params.config['mcp_servers.moocer'];client=new Client({name:'moocer-protocol-fixture',version:'1.0'});await client.connect(new StdioClientTransport({command:config.command,args:config.args,env:{...process.env,...config.env}}));send({id:packet.id,result:{thread:{id:'protocol-fixture-thread'}}});
  }else if(packet.method==='turn/start'){
   send({id:packet.id,result:{turn:{id:'protocol-turn'}}});try{await turn(packet.params);send({method:'turn/completed',params:{turn:{status:'completed'}}});}catch(error){send({method:'turn/completed',params:{turn:{status:'failed',error:{message:error.message}}}});}finally{await client?.close();}
  }else send({id:packet.id,error:{code:-32601,message:'unsupported test method'}});
 }catch(error){send({id:packet.id,error:{code:-32000,message:error.message}});}
}
