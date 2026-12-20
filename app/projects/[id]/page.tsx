import { redirect } from "next/navigation";

export default async function ProjectRoute({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  redirect(`/?project=${encodeURIComponent(id)}`);
}
