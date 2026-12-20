import {NextResponse,type NextRequest} from "next/server";
/** The desktop service is private to the application window and its worker processes. */
export function proxy(request:NextRequest){
 const token=process.env.MOOCER_DESKTOP_TOKEN;
 if(token&&request.cookies.get("moocer-desktop")?.value!==token&&request.headers.get("x-moocer-desktop-token")!==token)return new NextResponse("Desktop session required",{status:403});
 return NextResponse.next();
}
export const config={matcher:["/((?!_next/static|_next/image|favicon.ico).*)"]};
