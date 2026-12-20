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

(async()=>{
  const [htmlPath,indexList=""]=process.argv.slice(2),indices=indexList.split(",").map(Number).filter(Number.isInteger);
  const browser=await chromium.launch({headless:true,executablePath:executable(),args:["--autoplay-policy=no-user-gesture-required","--allow-file-access-from-files"]});
  try{
    const page=await browser.newPage({viewport:{width:1920,height:1080}}),url=new URL(pathToFileURL(path.resolve(htmlPath)).href);url.searchParams.set("slide","1");
    await page.goto(url.href,{waitUntil:"load"});
    const result={};
    for(const index of indices){
      result[index]=await page.evaluate(async slideIndex=>{
        if(typeof window.go==="function")window.go(slideIndex);
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const slide=Array.from(document.querySelectorAll(".slide"))[slideIndex];if(!slide)return "realtime";
        const override=slide.getAttribute("data-render-mode");if(override==="realtime"||override==="fast")return override;
        if(slide.querySelector("video, canvas, iframe, model-viewer, svg animate, svg animateTransform, svg animateMotion, img[src$='.gif' i]"))return "realtime";
        const repeated=slide.getAnimations({subtree:true}).some(animation=>{const timing=animation.effect?.getTiming?.();return timing?.iterations===Infinity||Number(timing?.iterations)>1});
        return repeated?"realtime":"auto";
      },index);
    }
    process.stdout.write(JSON.stringify(result));
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
