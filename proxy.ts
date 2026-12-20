import { NextResponse,type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { settings } from "./lib/config";
export async function proxy(request:NextRequest){
 let response=NextResponse.next({request});
 const config=settings();
 // Hosted mode is read-only: never refresh sessions or call hosted Auth.
 if(!config||config.mode!=="local")return response;
 const client=createServerClient(config.url,config.key,{cookies:{
  getAll:()=>request.cookies.getAll(),
  setAll(values){values.forEach(({name,value})=>request.cookies.set(name,value));response=NextResponse.next({request});values.forEach(({name,value,options})=>response.cookies.set(name,value,options))}
 }});
 await client.auth.getUser();
 return response;
}
export const config={matcher:["/admin/:path*","/account/:path*","/cart/:path*","/login","/signup","/auth/:path*","/shop/:path*"]};
