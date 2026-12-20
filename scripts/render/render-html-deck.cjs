const fs=require("fs");
const path=require("path");
const os=require("os");
const {pathToFileURL}=require("url");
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
  fs.writeFileSync(plan.progress_path,`${JSON.stringify({status:"running",phase:"video",label:`正在录制第 ${item.page} 页画面`,percent,completedPages:finished,totalPages:plan.total_pages,currentPage:item.page,updatedAt:new Date().toISOString()},null,2)}\n`);
}

(async()=>{
  const [planPath]=process.argv.slice(2),plan=JSON.parse(fs.readFileSync(planPath,"utf8"));
  const browser=await chromium.launch({headless:true,executablePath:executable(),args:["--autoplay-policy=no-user-gesture-required","--allow-file-access-from-files"]});
  try{
    for(const [index,item] of plan.pages.entries()){
      fs.mkdirSync(path.dirname(item.visual_path),{recursive:true});
      const temporary=path.join(path.dirname(item.visual_path),`.record-${item.page}`);fs.mkdirSync(temporary,{recursive:true});
      const context=await browser.newContext({viewport:{width:1920,height:1080},recordVideo:{dir:temporary,size:{width:1920,height:1080}}});
      const page=await context.newPage(),video=page.video();
      const slideUrl=new URL(pathToFileURL(plan.html_path).href);slideUrl.searchParams.set("slide",String(item.slide_index+1));
      await page.goto(slideUrl.href,{waitUntil:"load"});
      await page.evaluate(async index=>{
        if(document.fonts?.ready)await document.fonts.ready;
        const nav=document.getElementById("nav");if(nav)nav.style.display="none";
        const deck=document.getElementById("deck");if(deck)deck.style.transition="none";
        const slides=Array.from(document.querySelectorAll(".slide")),currentSlide=slides[index];
        if(!currentSlide)throw new Error(`找不到第 ${index+1} 页课件元素`);
        if(typeof window.go==="function")window.go(index);
        else if(typeof window.show==="function")window.show(index);
        else slides.forEach((slide,slideIndex)=>slide.classList.toggle("active",slideIndex===index));
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const style=getComputedStyle(currentSlide),rect=currentSlide.getBoundingClientRect();
        const visible=style.display!=="none"&&style.visibility!=="hidden"&&Number(style.opacity||1)>0&&rect.width>1&&rect.height>1;
        if(!visible)throw new Error(`课件未切换到第 ${index+1} 页`);
        document.querySelectorAll("video, audio").forEach(media=>{media.pause();media.currentTime=0;media.muted=true});
        const videos=Array.from(currentSlide.querySelectorAll("video"));
        await Promise.all(videos.map(async media=>{
          if(media.readyState<2){
            await Promise.race([
              new Promise(resolve=>media.addEventListener("loadeddata",resolve,{once:true})),
              new Promise(resolve=>setTimeout(resolve,5000))
            ]);
          }
          media.currentTime=0;media.muted=true;
          await media.play().catch(()=>{});
        }));
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      },item.slide_index);
      const duration=Math.max(1000,Math.round(item.duration_seconds*1000)),started=Date.now();writeProgress(plan,item,index,0);
      while(Date.now()-started<duration){await page.waitForTimeout(Math.min(1000,duration-(Date.now()-started)));writeProgress(plan,item,index,Math.min(1,(Date.now()-started)/duration))}
      await page.close();await context.close();
      if(!video)throw new Error(`第 ${item.page} 页没有生成录制文件。`);
      await video.saveAs(item.visual_path);writeProgress(plan,item,index,1);
      fs.rmSync(temporary,{recursive:true,force:true});
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
