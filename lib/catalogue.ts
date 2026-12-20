import { createClient } from "@supabase/supabase-js";
import { settings } from "./config";
export type Product = {product_id:string;name:string;slug:string;category_id:string;variant_id:string;sku:string;variant_name:string;market:string;currency:string;amount_minor:number;tax_bps:number};
export type Device={id:string;model:string;region:string};
export type ReadResult<T>={data:T; state:"ready"|"unconfigured"|"unavailable"};
function client(){const c=settings();return c?createClient(c.url,c.key,{db:{schema:"api"},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})}}):null}
function validProduct(p:unknown):p is Product{
 if(typeof p!=="object"||p===null)return false;
 const x=p as Record<string,unknown>;
 return ["product_id","name","slug","category_id","variant_id","sku","variant_name","market","currency"].every(k=>typeof x[k]==="string")&&typeof x.amount_minor==="number"&&Number.isSafeInteger(x.amount_minor)&&x.amount_minor>=0&&typeof x.tax_bps==="number";
}
export async function catalogue():Promise<ReadResult<Product[]>>{
 const db=client(); if(!db)return {data:[],state:"unconfigured"};
 try{
  const {data,error}=await db.from("catalogue").select("product_id,name,slug,category_id,variant_id,sku,variant_name,market,currency,amount_minor,tax_bps").eq("market","NG").order("name").order("variant_id").limit(100);
  if(error||!Array.isArray(data)||!data.every(validProduct))return {data:[],state:"unavailable"};
  return {data,state:"ready"};
 }catch{return {data:[],state:"unavailable"}}
}
export async function devices():Promise<Device[]>{
 const db=client(); if(!db)return [];
 const {data,error}=await db.from("device_registry").select("id,model,region").eq("region","NG").order("model").limit(100);
 if(error||!data)return [];return data.filter((x):x is Device=>typeof x.id==="string"&&typeof x.model==="string"&&typeof x.region==="string");
}
export async function compatibility(variant:string,device:string):Promise<string|null>{
 const db=client(); if(!db||!uuid(variant)||!uuid(device))return null;
 const {data,error}=await db.rpc("compatibility",{variant,device,feature:"charging"});
 return error||!["verified_compatible","limitations","incompatible","unverified"].includes(data)?null:data;
}
export function uuid(s:string){return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)}
export function money(minor:number,currency="NGN"){if(!Number.isSafeInteger(minor)||minor<0)return "Price unavailable";try{return new Intl.NumberFormat("en-NG",{style:"currency",currency,maximumFractionDigits:2}).format(minor/100)}catch{return "Price unavailable"}}
