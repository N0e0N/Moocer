const fs=require("fs");
const path=require("path");
const os=require("os");
const {spawn}=require("child_process");
const {fileURLToPath,pathToFileURL}=require("url");
const {chromium}=require("playwright");

function executable(){
  if(process.env.MOOCER_CHROMIUM_PATH&&fs.existsSync(process.env.MOOCER_CHROMIUM_PATH))return process.env.MOOCER_CHROMIUM_PATH;
  const own=chromium.executablePath();if(fs.existsSync(own))return own;
  const cache=path.join(os.homedir(),"Library","Caches","ms-playwright");
  if(process.platform==="darwin"&&fs.existsSync(cache)){
    const folder=fs.readdirSync(cache).filter(name=>/^chromium-\d+$/.test(name)).sort().at(-1);
    if(folder){const file=path.join(cache,folder,"chrome-mac-arm64","Google Chrome for Testing.app","Contents","MacOS","Google Chrome for Testing");if(fs.existsSync(file))return file}
  }
  return own;
}
function writeProgress(plan,item,index,fraction=1){
  if(!plan.progress_path)return;
  const finished=plan.cached_pages+index+(fraction>=1?1:0),position=(plan.progress_offset||0)+index+Math.max(0,Math.min(1,fraction)),percent=Math.round(5+(position/Math.max(1,plan.progress_total||plan.pages.length))*48);
  fs.writeFileSync(plan.progress_path,`${JSON.stringify({status:"running",phase:"video",label:`正在快速合成第 ${item.page} 页画面`,percent,completedPages:finished,totalPages:plan.total_pages,currentPage:item.page,updatedAt:new Date().toISOString()},null,2)}\n`);
}
function run(command,args){
  return new Promise((resolve,reject)=>{
    const child=spawn(command,args,{stdio:["ignore","ignore","pipe"]});let error="";
    child.stderr.on("data",chunk=>{error+=chunk;if(error.length>12000)error=error.slice(-12000)});
    child.on("error",reject);child.on("close",code=>code===0?resolve():reject(new Error(error.slice(-3000)||`${command} 失败`)));
  });
}
function mediaPath(url){
  if(!url.startsWith("file:"))throw new Error(`快速合成只支持本地课件视频：${url}`);
  return fileURLToPath(url);
}
function even(value){const rounded=Math.max(2,Math.round(value));return rounded%2===0?rounded:rounded+1}
function position(value,limit){return Math.max(-limit,Math.min(limit,Math.round(value)))}

(async()=>{
  const [planPath]=process.argv.slice(2),plan=JSON.parse(fs.readFileSync(planPath,"utf8"));
  const browser=await chromium.launch({headless:true,executablePath:executable(),args:["--autoplay-policy=no-user-gesture-required","--allow-file-access-from-files"]});
  try{
    const context=await browser.newContext({viewport:{width:1920,height:1080}}),page=await context.newPage();
    const deckUrl=new URL(pathToFileURL(plan.html_path).href);deckUrl.searchParams.set("slide","1");
    await page.goto(deckUrl.href,{waitUntil:"load"});
    await page.evaluate(async()=>{if(document.fonts?.ready)await document.fonts.ready;const nav=document.getElementById("nav");if(nav)nav.style.display="none";const deck=document.getElementById("deck");if(deck)deck.style.transition="none"});
    for(const [index,item] of plan.pages.entries()){
      fs.mkdirSync(path.dirname(item.visual_path),{recursive:true});
      const background=item.visual_path.replace(/\.[^.]+$/,".png");
      const videos=await page.evaluate(async slideIndex=>{
        const slides=Array.from(document.querySelectorAll(".slide"));
        const current=slides[slideIndex];
        if(!current)throw new Error(`找不到第 ${slideIndex+1} 页课件元素`);
        if(typeof window.go==="function")window.go(slideIndex);
        else if(typeof window.show==="function")window.show(slideIndex);
        else slides.forEach((slide,index)=>slide.classList.toggle("active",index===slideIndex));
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const style=getComputedStyle(current),rect=current.getBoundingClientRect();
        const visible=style.display!=="none"&&style.visibility!=="hidden"&&Number(style.opacity||1)>0&&rect.width>1&&rect.height>1;
        if(!visible)throw new Error(`课件未切换到第 ${slideIndex+1} 页`);
        document.querySelectorAll("video, audio").forEach(media=>{media.pause();media.muted=true});
        await new Promise(resolve=>setTimeout(resolve,900));
        current.getAnimations({subtree:true}).forEach(animation=>{const timing=animation.effect?.getTiming?.();if(timing?.iterations!==Infinity){try{animation.finish()}catch{animation.pause()}}});
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        return Array.from(current.querySelectorAll("video")).map(media=>{
          const rect=media.getBoundingClientRect(),style=getComputedStyle(media);
          return {src:media.currentSrc||media.src,x:rect.x,y:rect.y,width:rect.width,height:rect.height,fit:style.objectFit||"fill",position:style.objectPosition||"50% 50%"};
        }).filter(media=>media.width>1&&media.height>1&&media.x<1920&&media.y<1080&&media.x+media.width>0&&media.y+media.height>0);
      },item.slide_index);
      await page.screenshot({path:background,type:"png"});writeProgress(plan,item,index,.15);
      const args=["-y","-loop","1","-framerate","25","-i",background];
      for(const video of videos)args.push("-stream_loop","-1","-i",mediaPath(video.src));
      let chain="[0:v]scale=1920:1080,setsar=1[base0]",last="base0";
      videos.forEach((video,videoIndex)=>{
        const width=even(video.width),height=even(video.height),input=videoIndex+1,prepared=`media${videoIndex}`,next=`base${videoIndex+1}`;
        const sizing=video.fit==="cover"?`scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`:video.fit==="contain"?`scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black`:`scale=${width}:${height}`;
        chain+=`;[${input}:v]${sizing},setsar=1[${prepared}];[${last}][${prepared}]overlay=${position(video.x,1920)}:${position(video.y,1080)}:shortest=0:eof_action=repeat[${next}]`;last=next;
      });
      args.push("-filter_complex",chain,"-map",`[${last}]`,"-t",Number(item.duration_seconds).toFixed(3),"-r","25","-an","-c:v","libx264","-preset","veryfast","-crf","20","-pix_fmt","yuv420p","-movflags","+faststart",item.visual_path);
      await run("ffmpeg",args);writeProgress(plan,item,index,1);
    }
    await context.close();
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
