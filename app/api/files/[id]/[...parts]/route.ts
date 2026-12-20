import {projectId} from "@/lib/external-agent/access";
import {dataPath} from "@/lib/runtime-paths";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export async function GET(request:Request,{params}:{params:Promise<{id:string;parts:string[]}>}){
  try{
    const {id,parts}=await params,root=dataPath("projects",projectId(id)),file=path.resolve(root,...parts);
    if(!file.startsWith(root+path.sep))return new NextResponse("Forbidden",{status:403});
    const stat=await fs.stat(file),ext=path.extname(file).toLowerCase(),download=new URL(request.url).searchParams.get("download")==="1";
    const types:Record<string,string>={".mp3":"audio/mpeg",".mp4":"video/mp4",".m4a":"audio/mp4",".webm":"audio/webm",".ogg":"audio/ogg",".wav":"audio/wav",".jpg":"image/jpeg",".jpeg":"image/jpeg",".png":"image/png",".webp":"image/webp"};
    const baseHeaders={"Accept-Ranges":"bytes","Cache-Control":"public, max-age=31536000, immutable","Content-Type":types[ext]||"application/octet-stream","Content-Disposition":download?`attachment; filename="${path.basename(file)}"`:"inline"};
    const range=request.headers.get("range");
    if(ext===".mp4"&&!download&&range){
      const match=/bytes=(\d*)-(\d*)/.exec(range),start=match?.[1]?Number(match[1]):0,requestedEnd=match?.[2]?Number(match[2]):start+4*1024*1024-1,end=Math.min(requestedEnd,stat.size-1);
      if(!match||start>end||start>=stat.size)return new NextResponse(null,{status:416,headers:{...baseHeaders,"Content-Range":`bytes */${stat.size}`}});
      const length=end-start+1,handle=await fs.open(file,"r"),chunk=Buffer.allocUnsafe(length);
      try{await handle.read(chunk,0,length,start)}finally{await handle.close()}
      return new NextResponse(chunk,{status:206,headers:{...baseHeaders,"Content-Length":String(length),"Content-Range":`bytes ${start}-${end}/${stat.size}`}});
    }
    const data=await fs.readFile(file);
    return new NextResponse(data,{headers:{...baseHeaders,"Content-Length":String(data.length)}});
  }catch{return new NextResponse("Not found",{status:404})}
}
