// Run with node --import tsx scripts/agent/migrate-product.mjs. Back up data before migrating.
import fs from 'node:fs/promises';
import path from 'node:path';
import {getProject,saveProject} from '../../lib/store.ts';
import {artifactManifest} from '../../lib/product/artifacts.ts';
const root=path.resolve('data/projects'),entries=await fs.readdir(root,{withFileTypes:true}),results=[];
for(const entry of entries.filter(e=>e.isDirectory())){
 try{const project=await getProject(entry.name);await saveProject(project);const manifest=artifactManifest(project);results.push({id:project.id,schemaVersion:project.schemaVersion,artifacts:manifest.artifacts.map(a=>({id:a.id,status:a.status}))});}
 catch(error){results.push({id:entry.name,error:error.message});}
}
await fs.mkdir('outputs',{recursive:true});await fs.writeFile('outputs/product-migration.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results));if(results.some(r=>r.error))process.exitCode=1;
