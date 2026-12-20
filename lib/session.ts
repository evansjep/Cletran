import { serverClient } from "@/lib/supabase/server";
import { isLocal } from "@/lib/config";
import { redirect } from "next/navigation";
export async function requireSession(){
 if(!isLocal())redirect("/login?notice=local-only");
 const client=await serverClient(); if(!client)redirect("/login?notice=unavailable");
 const {data:{user},error}=await client.auth.getUser();
 if(error||!user)redirect("/login?notice=sign-in");
 const check=await client.rpc("ensure_session");
 if(check.error||check.data!==user.id)redirect("/login?notice=session");
 return {client,user};
}
