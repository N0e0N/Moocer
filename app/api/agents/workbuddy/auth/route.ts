import {NextResponse} from "next/server";
import {localRequest} from "@/lib/external-agent/access";
import {startWorkbuddyAuth,workbuddyAuthState,cancelWorkbuddyAuth} from "@/lib/external-agent/workbuddy-auth";
export const runtime="nodejs";
export async function GET(request:Request){try{localRequest(request);return NextResponse.json(workbuddyAuthState(),{headers:{"Cache-Control":"no-store"}});}catch{return NextResponse.json({error:"仅允许本机同源访问。"},{status:403});}}
export async function POST(request:Request){try{localRequest(request);return NextResponse.json(await startWorkbuddyAuth(),{headers:{"Cache-Control":"no-store"}});}catch{return NextResponse.json({error:"登录启动失败。"},{status:400});}}
export async function DELETE(request:Request){try{localRequest(request);cancelWorkbuddyAuth();return NextResponse.json(workbuddyAuthState());}catch{return NextResponse.json({error:"仅允许本机同源访问。"},{status:403});}}
