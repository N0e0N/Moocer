"use client";
import {useEffect,useRef,useState} from "react";
import {CircleNotch,FilmSlate,Microphone,X} from "@phosphor-icons/react";
import type {ProductJob} from "@/lib/product/schemas";
export default function AgentJobs({projectId,refreshKey,onRefresh}:{projectId:string;refreshKey:string;onRefresh:()=>Promise<void>}){
  const [jobs,setJobs]=useState<ProductJob[]>([]),[error,setError]=useState("");
  const refresh=useRef(onRefresh),lastTerminal=useRef("");
  useEffect(()=>{refresh.current=onRefresh;},[onRefresh]);
  useEffect(()=>{
    let disposed=false;
    const load=async()=>{try{const response=await fetch(`/api/projects/${projectId}/jobs`,{cache:"no-store"}),data=await response.json();if(!response.ok)throw new Error(data.error);if(disposed)return;setJobs(data.jobs);const finished=data.jobs.find((j:ProductJob)=>j.status==="completed"||j.status==="failed"||j.status==="cancelled");if(finished&&lastTerminal.current!==finished.updatedAt){lastTerminal.current=finished.updatedAt;await refresh.current();}}catch(e){if(!disposed)setError(String(e));}};
    void load();const timer=setInterval(()=>void load(),2000);return()=>{disposed=true;clearInterval(timer);};
  },[projectId,refreshKey]);
  async function cancel(id:string){const response=await fetch(`/api/projects/${projectId}/jobs/${id}`,{method:"DELETE"});if(!response.ok)setError("取消任务失败，请重试。");}
  if(!jobs.length&&!error)return null;
  return <section className="agent-job-list" aria-label="Agent 媒体任务">{jobs.filter(job=>job.status==="running"||job.status==="queued").map(job=><article key={job.id} className={`agent-job ${job.status}`}><header><span>{job.request.kind==="audio"?<Microphone size={16}/>:<FilmSlate size={16}/>} {job.request.kind==="audio"?"课程配音":"成片导出"}</span>{job.status==="running"||job.status==="queued"?<button type="button" aria-label="取消媒体任务" onClick={()=>void cancel(job.id)}><X size={15}/></button>:<small>{({completed:"已完成",failed:"失败",cancelled:"已取消"} as Record<string,string>)[job.status]}</small>}</header><p>{(job.status==="running"||job.status==="queued")&&<CircleNotch size={13} className="agent-spin"/>}{job.label}</p><progress max="100" value={job.progress} aria-label="媒体任务进度"/>{job.error&&<small className="agent-job-error">{job.error}</small>}</article>)}{error&&<p role="alert">{error}</p>}</section>;
}
