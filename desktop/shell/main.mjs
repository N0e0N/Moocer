import {app,BrowserWindow,Menu,dialog,ipcMain,shell,session} from 'electron';
import fs from 'node:fs/promises';
import {createWriteStream} from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import {spawn,execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {importCourses,importConfiguration} from './state.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
app.setName('MOOCER');
if(process.env.MOOCER_DESKTOP_PROFILE)app.setPath('userData',path.resolve(process.env.MOOCER_DESKTOP_PROFILE));
const locked=app.requestSingleInstanceLock();
if(!locked)app.quit();
let mainWindow,service,origin='',quitting=false,log;
const token=crypto.randomBytes(32).toString('hex');
const userData=app.getPath('userData');
const runtime=app.isPackaged?path.join(process.resourcesPath,'runtime'):path.resolve(here,'../../.desktop-stage/runtime');
const bin=app.isPackaged?path.join(process.resourcesPath,'bin'):path.resolve(here,'../../.desktop-stage/bin');
const browserHome=app.isPackaged?path.join(process.resourcesPath,'browser'):path.resolve(here,'../../.desktop-stage/browser');
const serviceHeader={'x-moocer-desktop-token':token};
function trusted(url){try{return new URL(url).origin===origin;}catch{return false;}}
function validateSender(event){if(event.sender!==mainWindow?.webContents||event.senderFrame!==event.sender.mainFrame||!trusted(event.senderFrame.url))throw Error('Untrusted desktop request');}
async function importDialog(){
 const result=await dialog.showOpenDialog(mainWindow,{title:'选择原 MOOCER 项目文件夹',message:'文件夹中应包含 data/projects。仅复制课程，不覆盖已有课程。',properties:['openDirectory']});if(result.canceled)return null;
 const imported=await importCourses(result.filePaths[0],userData);await dialog.showMessageBox(mainWindow,{type:'info',message:`已导入 ${imported.imported} 门课程`,detail:`保留已有 ${imported.skipped} 门课程。`,buttons:['好']});mainWindow.webContents.reload();return imported;
}
function menu(){Menu.setApplicationMenu(Menu.buildFromTemplate([
 ...(process.platform==='darwin'?[{label:'MOOCER',submenu:[{role:'about'},{type:'separator'},{label:'打开课程数据目录',click:()=>shell.openPath(path.join(userData,'data'))},{label:'打开配置文件',click:async()=>{const file=path.join(userData,'backend.env');await fs.writeFile(file,'# MOOCER 桌面版服务配置；API key 仅保存在本机。\n',{flag:'a',mode:0o600});await shell.openPath(file);}},{label:'打开运行日志',click:()=>shell.openPath(path.join(userData,'logs'))},{type:'separator'},{role:'hide'},{role:'hideOthers'},{role:'unhide'},{type:'separator'},{role:'quit'}]}]:[]),
 {label:'文件',submenu:[{label:'课程列表',accelerator:'CmdOrCtrl+L',click:()=>mainWindow.loadURL(origin)},{label:'导入已有课程…',accelerator:'CmdOrCtrl+O',click:()=>importDialog().catch(showFailure)},{type:'separator'},{role:'close'}]},
 {label:'编辑',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
 {label:'视图',submenu:[{role:'reload'},{role:'toggleDevTools'},{type:'separator'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{role:'togglefullscreen'}]},
 {label:'窗口',submenu:[{role:'minimize'},{role:'zoom'},...(process.platform==='darwin'?[{role:'front'}]:[])]},
 {label:'帮助',submenu:[{label:'桌面版运行信息',click:()=>dialog.showMessageBox(mainWindow,{type:'info',message:`MOOCER ${app.getVersion()}`,detail:`数据：${userData}\n运行时：内置 Node / Chromium / FFmpeg / PDF 工具\nAgent：本地 Codex 与 CodeBuddy ACP\nPPT 转 PDF 仍需安装 LibreOffice。`,buttons:['好']})}]}
]));}
async function choosePort(){return new Promise((resolve,reject)=>{const server=net.createServer();server.once('error',reject);server.listen(0,'127.0.0.1',()=>{const port=server.address().port;server.close(()=>resolve(port));});});}
function stopService(){
 if(!service?.pid)return;
 const parent=service.pid;const ids=new Set([parent]);
 try{const rows=execFileSync('/bin/ps',['-axo','pid=,ppid='],{encoding:'utf8'}).trim().split('\n').map(line=>line.trim().split(/\s+/).map(Number));let changed=true;while(changed){changed=false;for(const [pid,ppid]of rows)if(ids.has(ppid)&&!ids.has(pid)){ids.add(pid);changed=true;}}}catch{}
 for(const pid of [...ids].reverse())try{process.kill(pid,'SIGTERM');}catch{}
 try{process.kill(-parent,'SIGTERM');}catch{}
 service=undefined;
}
async function showFailure(error){if(quitting)return;await dialog.showMessageBox({type:'error',message:'MOOCER 未能启动',detail:`${error instanceof Error?error.message:String(error)}\n日志：${path.join(userData,'logs')}`,buttons:['退出']});quitting=true;app.quit();}
async function startService(){
 const port=await choosePort();origin=`http://127.0.0.1:${port}`;
 const logs=path.join(userData,'logs');await fs.mkdir(logs,{recursive:true});log=createWriteStream(path.join(logs,'service.log'),{flags:'a',mode:0o600});
 const chromiumRelative=(await fs.readFile(path.join(browserHome,"executable.txt"),"utf8")).trim();
 const env={...process.env,MOOCER_CHROMIUM_PATH:path.join(browserHome,chromiumRelative),NODE_ENV:'production',PORT:String(port),HOSTNAME:'127.0.0.1',MOOCER_DATA_DIR:path.join(userData,'data'),BACKEND_ENV_PATH:path.join(userData,'backend.env'),MOOCER_DESKTOP_TOKEN:token,PLAYWRIGHT_BROWSERS_PATH:browserHome,NEXT_TELEMETRY_DISABLED:'1',PATH:[bin,'/opt/homebrew/bin','/usr/local/bin','/Applications/LibreOffice.app/Contents/MacOS',process.env.PATH||''].join(path.delimiter)};
 delete env.ELECTRON_RUN_AS_NODE;
 service=spawn(path.join(bin,'node'),[path.join(runtime,'server.js')],{cwd:runtime,env,stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32'});
 service.stdout.pipe(log);service.stderr.pipe(log);let failure;
 service.once('error',error=>{failure=error;});service.once('exit',code=>{failure=new Error(`内置服务已退出 (${code})。`);if(mainWindow&&!quitting)void showFailure(failure);});
 for(let attempt=0;attempt<200;attempt++){
  if(failure)throw failure;
  try{const response=await fetch(`${origin}/api/desktop/health`,{headers:serviceHeader,signal:AbortSignal.timeout(1500)});if(response.ok&&(await response.json()).ready)return;}catch{}
  await new Promise(resolve=>setTimeout(resolve,150));
 }
 throw Error('内置课程服务启动超时，请查看运行日志。');
}
async function createWindow(){
 await session.defaultSession.cookies.set({url:origin,name:'moocer-desktop',value:token,httpOnly:true,sameSite:'strict'});
 session.defaultSession.setPermissionRequestHandler((contents,permission,callback,details)=>{callback(contents===mainWindow?.webContents&&trusted(details.requestingUrl||contents.getURL())&&permission==='media'&&!(details.mediaTypes||[]).includes('video'));});
 session.defaultSession.setPermissionCheckHandler((contents,permission,requestingOrigin)=>contents===mainWindow?.webContents&&trusted(requestingOrigin)&&permission==='media');
 session.defaultSession.webRequest.onHeadersReceived((details,callback)=>{
  let main=false;try{main=trusted(details.url)&&new URL(details.url).pathname==='/';}catch{}
  callback({responseHeaders:{...details.responseHeaders,...(main?{'Content-Security-Policy':["default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' blob: data:; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'self'"]}:{})}});
 });
 session.defaultSession.on('will-download' ,(_event,item)=>{item.setSaveDialogOptions({defaultPath:path.join(app.getPath('downloads'),path.basename(item.getFilename()))});});
 mainWindow=new BrowserWindow({title:'MOOCER',width:1512,height:982,minWidth:760,minHeight:620,show:false,backgroundColor:'#f6f6f1',titleBarStyle:process.platform==='darwin'?'hiddenInset':'default',trafficLightPosition:{x:18,y:28},webPreferences:{preload:path.join(here,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true}});
 mainWindow.webContents.setWindowOpenHandler(({url})=>{try{const parsed=new URL(url);if(parsed.protocol==='https:')void shell.openExternal(parsed.href);}catch{}return {action:'deny'};});
 mainWindow.webContents.on('will-navigate',(event,url)=>{if(!trusted(url)){event.preventDefault();try{if(new URL(url).protocol==='https:')void shell.openExternal(url);}catch{}}});
 mainWindow.webContents.on('did-finish-load',()=>{mainWindow?.webContents.executeJavaScript("document.documentElement.dataset.desktop='true';",true).catch(()=>{});});
 mainWindow.once('ready-to-show',()=>mainWindow.show());mainWindow.on('closed',()=>{mainWindow=undefined;});
 ipcMain.removeHandler('moocer:info');ipcMain.handle('moocer:info',event=>{validateSender(event);return {version:app.getVersion(),platform:process.platform,dataDirectory:path.join(userData,'data'),packaged:app.isPackaged};});
 ipcMain.removeHandler('moocer:open-data');ipcMain.handle('moocer:open-data',event=>{validateSender(event);return shell.openPath(path.join(userData,'data'));});
 ipcMain.removeHandler('moocer:import');ipcMain.handle('moocer:import',event=>{validateSender(event);return importDialog();});
 menu();await mainWindow.loadURL(origin);
}
if(locked){
 app.on('second-instance',()=>{if(mainWindow){if(mainWindow.isMinimized())mainWindow.restore();mainWindow.show();mainWindow.focus();}});
 app.whenReady().then(async()=>{
  await fs.mkdir(path.join(userData,'data'),{recursive:true});
  const source=process.env.MOOCER_IMPORT_FROM||(!app.isPackaged?path.resolve(here,'../..'):undefined);
  if(source){let exists=true;try{await fs.access(path.join(userData,'data','projects'));}catch{exists=false;}if(!exists){await importCourses(source,userData);await importConfiguration(source,userData);}}
  await startService();await createWindow();
 }).catch(showFailure);
 app.on('activate',()=>{if(!mainWindow&&origin&&!quitting)void createWindow().catch(showFailure);});
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',()=>{quitting=true;stopService();log?.end();});
}
