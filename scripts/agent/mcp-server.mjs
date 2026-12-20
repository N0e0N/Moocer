import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
const url = process.env.MOOCER_TOOLS_URL;
const token = process.env.MOOCER_TOOLS_TOKEN;
if (!url || !token) throw new Error('MOOCER 工具连接未配置。请从应用内启动 agent。');
async function request(body) {
  const response = await fetch(url, { method:'POST', headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`,...(process.env.MOOCER_DESKTOP_TOKEN?{"x-moocer-desktop-token":process.env.MOOCER_DESKTOP_TOKEN}:{})}, body:JSON.stringify(body),signal:AbortSignal.timeout(30000) });
  const result = await response.json();
  if(!response.ok) throw new Error(result.error || '课程工具调用失败');
  return result;
}
const server = new Server({name:'moocer',version:'0.2.0'},{capabilities:{tools:{}},instructions:'MOOCER课程制作：先调用product_describe发现三个产物、Skill和工具。用artifact_read按需读取，skill_read读取已配置规则，artifact_select控制右侧展示。内容与媒体任务先生成提案，用户接受后生效。不可自行确认或直接写文件。'});
server.setRequestHandler(ListToolsRequestSchema,()=>request({action:'list'}));
server.setRequestHandler(CallToolRequestSchema,async({params})=>{
  try{return await request({name:params.name,arguments:params.arguments||{}});}catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
await server.connect(new StdioServerTransport());
