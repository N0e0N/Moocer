const fs=require('node:fs/promises');
const path=require('node:path');
// The standalone service is an independent Node runtime. electron-builder's
// Electron dependency pruning must not remove its traced or spawned packages.
exports.default=async function(context){
 // The Electron shell imports built-ins only; its backend dependencies live in runtime.
 await fs.rm(path.join(context.appOutDir,'MOOCER.app/Contents/Resources/app/node_modules'),{recursive:true,force:true});
 const source=path.join(context.packager.projectDir,'.desktop-stage/runtime');
 const target=path.join(context.appOutDir,'MOOCER.app/Contents/Resources/runtime');
 await fs.rm(target,{recursive:true,force:true});
 await fs.cp(source,target,{recursive:true,verbatimSymlinks:true});
 await fs.access(path.join(target,'node_modules/playwright/package.json'));
 await fs.access(path.join(target,'.next/node_modules', (await fs.readdir(path.join(target,'.next/node_modules'))).find(name=>name.startsWith('playwright-')),'package.json'));
};
