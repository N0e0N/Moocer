const {contextBridge,ipcRenderer}=require('electron');
// No filesystem, shell, process or general-purpose IPC is exposed to renderer content.
if(process.isMainFrame)contextBridge.exposeInMainWorld('moocerDesktop',Object.freeze({
 platform:process.platform,
 info:()=>ipcRenderer.invoke('moocer:info'),
 openDataFolder:()=>ipcRenderer.invoke('moocer:open-data'),
 importCourses:()=>ipcRenderer.invoke('moocer:import'),
}));
