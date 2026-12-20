import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { settings } from "@/lib/config";
export async function serverClient(){
 const config=settings(); if(!config)return null;
 const store=await cookies();
 return createServerClient(config.url,config.key,{db:{schema:"api"}, cookies:{
  getAll:()=>store.getAll(),
  setAll(values){try{values.forEach(({name,value,options})=>store.set(name,value,options))}catch{/* Server components are read-only. Proxy handles refresh. */}}
 }});
}
