import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
const repo=process.cwd(),stage=path.join(repo,'.desktop-stage'),runtime=path.join(stage,'runtime'),bin=path.join(stage,'bin');
if(process.platform!=='darwin'||process.arch!=='arm64')throw Error('当前打包脚本针对 macOS Apple Silicon；其他平台需对应的运行时与媒体工具。');
await fs.rm(stage,{recursive:true,force:true});await fs.mkdir(runtime,{recursive:true});await fs.mkdir(path.join(bin,'lib'),{recursive:true});
const rejectNames=new Set(['data','outputs','desktop-dist','.desktop-stage','.git','.workbuddy','.openai']);
const filter=file=>{const parts=file.split(path.sep),base=path.basename(file);return !parts.some(p=>rejectNames.has(p))&&!base.startsWith('.env')&&base!=='backend.env';};
await fs.cp(path.join(repo,'.next','standalone'),runtime,{recursive:true,filter,verbatimSymlinks:true});
await fs.cp(path.join(repo,'.next','static'),path.join(runtime,'.next','static'),{recursive:true});
for(const folder of ['public','prompts','skills','resources','scripts/render'])try{await fs.cp(path.join(repo,folder),path.join(runtime,folder),{recursive:true,filter});}catch(e){if(e.code!=='ENOENT')throw e;}
await fs.mkdir(path.join(runtime,'scripts','agent'),{recursive:true});await fs.copyFile(path.join(repo,'scripts/agent/mcp-server.mjs'),path.join(runtime,'scripts/agent/mcp-server.mjs'));
// Spawned ACP and render tools are not visible to Next's import tracer. Copy production packages only.
const packages=new Set(),visited=new Set();
async function addPackage(name,from=repo){
 let directory=from,source;
 while(directory.startsWith(repo)){
  const candidate=path.join(directory,'node_modules',name);if(existsSync(path.join(candidate,'package.json'))){source=candidate;break;}
  const parent=path.dirname(directory);if(parent===directory)break;directory=parent;
 }
 if(!source)return;
 const real=await fs.realpath(source);if(visited.has(real))return;visited.add(real);
 const relative=path.relative(path.join(repo,'node_modules'),source);packages.add(relative);
 const metadata=JSON.parse(await fs.readFile(path.join(source,'package.json'),'utf8'));
 for(const dependency of Object.keys({...metadata.dependencies,...metadata.optionalDependencies}))await addPackage(dependency,source);
}
for(const name of ['@agentclientprotocol/codex-acp','@tencent-ai/codebuddy-code','@modelcontextprotocol/sdk','playwright'])await addPackage(name);
for(const name of [...packages].sort((a,b)=>a.length-b.length)){
 const target=path.join(runtime,'node_modules',name);await fs.rm(target,{recursive:true,force:true});await fs.cp(path.join(repo,'node_modules',name),target,{recursive:true,dereference:true});
}
// Copy a compatible Playwright browser so no Chrome installation or first-run download is required.
const ownBrowser=chromium.executablePath(),browserRoot=ownBrowser.slice(0,ownBrowser.indexOf('/chrome-mac-'));
if(!browserRoot||browserRoot===ownBrowser)throw Error(`无法定位 Playwright Chromium：${ownBrowser}`);
await fs.mkdir(path.join(stage,'browser'),{recursive:true});await fs.cp(browserRoot,path.join(stage,'browser',path.basename(browserRoot)),{recursive:true});
const browserExecutable=path.join(stage,'browser',path.basename(browserRoot),path.relative(browserRoot,ownBrowser));
await fs.writeFile(path.join(stage,'browser','executable.txt'),path.relative(path.join(stage,'browser'),browserExecutable));
// Relocate the Mach-O tool dependency closure; no Homebrew path is required at runtime.
const files=new Map(),names=new Map();
const system=file=>file.startsWith('/System/')||file.startsWith('/usr/lib/');
function deps(file){return execFileSync('/usr/bin/otool',['-L',file],{encoding:'utf8'}).split('\n').slice(1).map(l=>l.trim().split(' (')[0]).filter(p=>p&&!p.endsWith(':'));}
function resolveDependency(file,dependency){
 if(path.isAbsolute(dependency))return dependency;
 if(dependency.startsWith('@loader_path/'))return path.resolve(path.dirname(file),dependency.slice(13));
 if(dependency.startsWith('@executable_path/'))return path.resolve(path.dirname(file),dependency.slice(17));
 if(dependency.startsWith('@rpath/')){
  const name=dependency.slice(7),raw=execFileSync('/usr/bin/otool',['-l',file],{encoding:'utf8'}),rpaths=[...raw.matchAll(/cmd LC_RPATH\n\s*cmdsize \d+\n\s*path (.*?) \(offset/g)].map(m=>m[1]);
  for(const prefix of [path.dirname(file),...rpaths.map(r=>r.replace('@loader_path',path.dirname(file)))])try{const candidate=path.join(prefix,name);if(existsSync(candidate))return candidate;}catch{}
 }
 throw Error(`无法解析动态库 ${dependency}（${file}）`);
}
async function collect(source,target){
 const real=await fs.realpath(source);if(files.has(real))return;
 const base=path.basename(target);if(names.has(base)&&names.get(base)!==real)throw Error(`运行时工具名称冲突：${base}`);names.set(base,real);
 const item={real,target,dependencies:[]};files.set(real,item);
 for(const dependency of deps(real)){
  if(system(dependency))continue;
  const resolved=await fs.realpath(resolveDependency(real,dependency));if(resolved===real)continue;
  const next=path.join(bin,'lib',path.basename(resolved));item.dependencies.push({original:dependency,real:resolved});await collect(resolved,next);
 }
}
await collect(process.execPath,path.join(bin,'node'));
for(const tool of ['ffmpeg','ffprobe','pdftoppm','pdftotext','pdfinfo']){
 const executable=execFileSync('/bin/zsh',['-c',`command -v ${tool}`],{encoding:'utf8'}).trim();if(!executable)throw Error(`打包缺少 ${tool}`);await collect(executable,path.join(bin,tool));
}
for(const item of files.values()){await fs.copyFile(item.real,item.target);await fs.chmod(item.target,0o755);}
for(const item of files.values()){
 for(const dep of item.dependencies){const target=files.get(dep.real).target;execFileSync('/usr/bin/install_name_tool',['-change',dep.original,`@loader_path/${path.relative(path.dirname(item.target),target)}`,item.target],{stdio:'pipe'});}
 if(item.target.includes(`${path.sep}lib${path.sep}`))execFileSync('/usr/bin/install_name_tool',['-id',`@rpath/${path.basename(item.target)}`,item.target],{stdio:'pipe'});
 execFileSync('/usr/bin/codesign',['--force','--sign','-',item.target],{stdio:'pipe'});
}
await fs.writeFile(path.join(stage,'runtime-manifest.json'),JSON.stringify({platform:process.platform,arch:process.arch,node:process.version,productionPackages:packages.size,mediaLibraries:files.size,playwrightBrowser:path.basename(browserRoot),builtAt:new Date().toISOString()},null,2));
console.log(JSON.stringify({stage,productionPackages:packages.size,portableBinaries:files.size,browser:path.basename(browserRoot)}));
