const fs=require("fs");
const path=require("path");
const {spawn}=require("child_process");

function run(command,args){
  return new Promise((resolve,reject)=>{
    const child=spawn(command,args,{stdio:["ignore","ignore","pipe"]});let error="";
    child.stderr.on("data",chunk=>{error+=chunk;if(error.length>12000)error=error.slice(-12000)});
    child.on("error",reject);child.on("close",code=>code===0?resolve():reject(new Error(error.slice(-3000)||`${command} 失败`)));
  });
}
function writeProgress(plan,item,index,fraction=1){
  if(!plan.progress_path)return;
  const finished=plan.cached_pages+index+(fraction>=1?1:0),position=(plan.progress_offset||0)+index+Math.max(0,Math.min(1,fraction)),percent=Math.round(5+(position/Math.max(1,plan.progress_total||plan.pages.length))*48);
  fs.writeFileSync(plan.progress_path,`${JSON.stringify({status:"running",phase:"video",label:`正在合成第 ${item.page} 页 PDF 画面`,percent,completedPages:finished,totalPages:plan.total_pages,currentPage:item.page,updatedAt:new Date().toISOString()},null,2)}\n`);
}

(async()=>{
  const [planPath]=process.argv.slice(2),plan=JSON.parse(fs.readFileSync(planPath,"utf8"));
  for(const [index,item] of plan.pages.entries()){
    fs.mkdirSync(path.dirname(item.visual_path),{recursive:true});
    const image=item.visual_path.replace(/\.[^.]+$/,".png"),base=image.slice(0,-4);writeProgress(plan,item,index,.05);
    await run("pdftoppm",["-f",String(item.pdf_page),"-l",String(item.pdf_page),"-singlefile","-png","-scale-to-x","1920","-scale-to-y","-1",plan.pdf_path,base]);writeProgress(plan,item,index,.25);
    await run("ffmpeg",["-y","-loop","1","-framerate","25","-i",image,"-vf","scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:white,setsar=1","-t",Number(item.duration_seconds).toFixed(3),"-r","25","-an","-c:v","libx264","-preset","veryfast","-crf","20","-pix_fmt","yuv420p","-movflags","+faststart",item.visual_path]);writeProgress(plan,item,index,1);
  }
})().catch(error=>{console.error(error);process.exit(1)});
