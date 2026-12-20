import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
/** Copy whole courses atomically. Existing destination ids are never overwritten. */
export async function importCourses(source,userData){
 const projects=path.join(source,'data','projects'),target=path.join(userData,'data','projects');
 const entries=await fs.readdir(projects,{withFileTypes:true});await fs.mkdir(target,{recursive:true});let imported=0,skipped=0;
 for(const entry of entries){
  if(!entry.isDirectory()||!/^[a-zA-Z0-9_-]+$/.test(entry.name))continue;
  try{await fs.access(path.join(target,entry.name));skipped++;continue;}catch{}
  const input=path.join(projects,entry.name),temporary=path.join(target,`.import-${crypto.randomUUID()}`);
  try{await fs.access(path.join(input,'project.json'));await fs.cp(input,temporary,{recursive:true,dereference:false,filter:async file=>!(await fs.lstat(file)).isSymbolicLink()});await fs.rename(temporary,path.join(target,entry.name));imported++;}
  catch(error){await fs.rm(temporary,{recursive:true,force:true});throw error;}
 }
 return {imported,skipped};
}
export async function importConfiguration(source,userData){
 const destination=path.join(userData,'backend.env');try{await fs.access(destination);return false;}catch{}
 for(const file of [path.join(source,'.env.local'),path.join(source,'..','backend.env')]){
  try{await fs.copyFile(file,destination,1);await fs.chmod(destination,0o600);return true;}catch(error){if(error.code!=='ENOENT'&&error.code!=='EEXIST')throw error;}
 }
 return false;
}
