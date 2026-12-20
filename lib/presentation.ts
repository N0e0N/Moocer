import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run=promisify(execFile);

export async function presentationPdf(sourcePath:string){
  const projectDirectory=path.dirname(sourcePath),renderDirectory=path.join(projectDirectory,"render"),target=path.join(renderDirectory,"presentation.pdf");
  await fs.mkdir(renderDirectory,{recursive:true});
  try{
    const [sourceStat,targetStat]=await Promise.all([fs.stat(sourcePath),fs.stat(target)]);
    if(targetStat.size>1000&&targetStat.mtimeMs>=sourceStat.mtimeMs)return target;
  }catch{ /* Convert below when the cached PDF is missing or stale. */ }

  const temporary=await fs.mkdtemp(path.join(os.tmpdir(),"moocer-presentation-"));
  try{
    await run("soffice",["--headless","--convert-to","pdf","--outdir",temporary,sourcePath],{timeout:180000,maxBuffer:8*1024*1024});
    const converted=path.join(temporary,`${path.basename(sourcePath,path.extname(sourcePath))}.pdf`);
    const stat=await fs.stat(converted);
    if(stat.size<1000)throw new Error("演示文稿转换后的 PDF 无有效内容。");
    await fs.copyFile(converted,target);
    return target;
  }catch(error){
    throw new Error(`PPT 转换失败：${error instanceof Error?error.message:"无法调用演示文稿转换器"}`);
  }finally{
    await fs.rm(temporary,{recursive:true,force:true});
  }
}
