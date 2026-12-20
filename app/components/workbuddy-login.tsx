"use client";
import {useEffect,useState} from "react";
type Auth={status:"idle"|"waiting"|"authenticated"|"failed";url?:string;error?:string};
export default function WorkbuddyLogin({onAuthenticated}:{onAuthenticated:()=>Promise<void>}){
 const [auth,setAuth]=useState<Auth>({status:"idle"}),[busy,setBusy]=useState(false);
 useEffect(()=>{if(auth.status!=="waiting")return;let disposed=false;const timer=setInterval(()=>{void fetch("/api/agents/workbuddy/auth",{cache:"no-store"}).then(r=>r.json()).then(async(data:Auth)=>{if(disposed)return;setAuth(data);if(data.status==="authenticated")await onAuthenticated();}).catch(()=>{});},1500);return()=>{disposed=true;clearInterval(timer);};},[auth.status,onAuthenticated]);
 async function start(){setBusy(true);try{const response=await fetch("/api/agents/workbuddy/auth",{method:"POST"}),data=await response.json();if(!response.ok)throw Error(data.error);setAuth(data);if(data.status==="authenticated")await onAuthenticated();}catch(e){setAuth({status:"failed",error:e instanceof Error?e.message:"登录失败"});}finally{setBusy(false);}}
 async function cancel(){await fetch("/api/agents/workbuddy/auth",{method:"DELETE"});setAuth({status:"idle"});}
 return <div className="workbuddy-login">{auth.status==="waiting"?<><p role="status">请在官方登录页面完成授权，完成后会自动重新检测。</p>{auth.url?<a className="workbuddy-auth-link" href={auth.url} target="_blank" rel="noopener noreferrer">打开官方登录页面 ↗</a>:<p>正在请求登录页面，也可查看系统浏览器是否已打开。</p>}<button type="button" onClick={cancel}>取消登录</button></>:<button type="button" className="workbuddy-auth-link" disabled={busy} onClick={start}>{busy?"正在启动登录…":"登录 WorkBuddy / CodeBuddy"}</button>}{auth.status==="authenticated"&&<p role="status">已登录。</p>}{auth.error&&<p role="alert">{auth.error}</p>}</div>;
}
