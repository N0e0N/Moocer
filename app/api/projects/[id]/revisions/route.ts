import { NextResponse } from "next/server";
export const runtime="nodejs";
export async function POST(){return NextResponse.json({error:"该内置模型入口已停用。请在左侧对话中使用已配置的 Agent Skill。",code:"USE_AGENT_SKILLS",replacement:"/api/projects/:id/agent"},{status:410});}
export const PATCH=POST;
