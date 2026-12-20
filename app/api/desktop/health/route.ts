import {NextResponse} from "next/server";
export const runtime="nodejs";
export async function GET(){return NextResponse.json({ready:true,product:"MOOCER"},{headers:{"Cache-Control":"no-store"}});}
