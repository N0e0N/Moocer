import fs from 'node:fs/promises';
import path from 'node:path';
const source=path.resolve('data/projects/agent-preview-demo'),id='agent-protocol-demo',dir=path.resolve('data/projects',id);
await fs.mkdir(dir,{recursive:true});for(const name of ['deck.html','outline.md','thumbnails'])await fs.cp(path.join(source,name),path.join(dir,name),{recursive:true});
const original=JSON.parse(await fs.readFile(path.join(source,'project.json'),'utf8'));
const project={id,title:'协议模拟验收 · 学习方法',sourceType:'html',sourceFile:'deck.html',sourcePath:`data/projects/${id}/deck.html`,outlinePath:`data/projects/${id}/outline.md`,audience:original.audience,style:original.style,targetMinutes:3,status:'parsed',createdAt:new Date().toISOString(),slides:original.slides.map(s=>({page:s.page,title:s.title,text:s.text,type:s.type,plannedDurationSeconds:60}))};
await fs.writeFile(path.join(dir,'project.json'),JSON.stringify(project,null,2));console.log(id);
