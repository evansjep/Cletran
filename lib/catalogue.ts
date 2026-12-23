import { createClient } from "@supabase/supabase-js";
import { settings } from "./config";
import { formatMinorNGN } from "./amounts";
import { PAGE_SIZE,MAX_PAGE,likePattern,pageBounds,type Search } from "./catalogue-query";
import {validSpecification,decodeCompatibilityBatch,type Specification,type Feature} from "./commerce-read";
export type Product = {product_id:string;name:string;slug:string;category_id:string;variant_id:string;sku:string;variant_name:string;market:string;currency:string;amount_minor:number;tax_bps:number};
export type Device={id:string;model:string;region:string};
export type ReadResult<T>={data:T; state:"ready"|"unconfigured"|"unavailable"};
export type CataloguePage=ReadResult<Product[]>&{hasNext:boolean};
export const productFields="product_id,name,slug,category_id,variant_id,sku,variant_name,market,currency,amount_minor,tax_bps";
function client(){const c=settings();return c?createClient(c.url,c.key,{db:{schema:"api"},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})}}):null}
function validProduct(p:unknown):p is Product{
 if(typeof p!=="object"||p===null)return false;
 const x=p as Record<string,unknown>;
 return ["product_id","name","slug","category_id","variant_id","sku","variant_name"].every(k=>typeof x[k]==="string")&&["product_id","category_id","variant_id"].every(k=>uuid(x[k] as string))&&x.market==="NG"&&x.currency==="NGN"&&typeof x.amount_minor==="number"&&Number.isSafeInteger(x.amount_minor)&&x.amount_minor>=0&&typeof x.tax_bps==="number"&&Number.isSafeInteger(x.tax_bps)&&x.tax_bps>=0&&x.tax_bps<=10000;
}
function validRows(data:unknown):data is Product[]{return Array.isArray(data)&&data.every(validProduct)&&new Set(data.map(p=>p.variant_id)).size===data.length}
export async function cataloguePage(search:Search):Promise<CataloguePage>{
 const db=client();if(!db)return {data:[],state:"unconfigured",hasNext:false};
 if(!search.valid)return {data:[],state:"ready",hasNext:false};
 try{
  let query=db.from("catalogue").select(productFields).eq("market","NG");
  if(search.q)query=query.ilike(search.field,likePattern(search.q));
  if(search.sort!=="name")query=query.order("amount_minor",{ascending:search.sort==="price-low"});
  const {from,to}=pageBounds(search.page);
  const {data,error}=await query.order("name").order("variant_id").range(from,to);
  if(error||!validRows(data))return {data:[],state:"unavailable",hasNext:false};
  return {data:data.slice(0,PAGE_SIZE),state:"ready",hasNext:data.length>PAGE_SIZE&&search.page<MAX_PAGE};
 }catch{return {data:[],state:"unavailable",hasNext:false}}
}
export async function productById(id:string):Promise<ReadResult<Product|null>>{
 const db=client();if(!db)return {data:null,state:"unconfigured"};
 if(!uuid(id))return {data:null,state:"ready"};
 try{
  const {data,error}=await db.from("catalogue").select(productFields).eq("market","NG").eq("variant_id",id).maybeSingle();
  if(error||(data!==null&&!validProduct(data)))return {data:null,state:"unavailable"};
  return {data,state:"ready"};
 }catch{return {data:null,state:"unavailable"}}
}
export async function productsByIds(ids:string[]):Promise<ReadResult<Product[]>>{
 const db=client();if(!db)return {data:[],state:"unconfigured"};
 if(!ids.length)return {data:[],state:"ready"};
 if(ids.length>100||ids.some(id=>!uuid(id)))return {data:[],state:"unavailable"};
 try{
  const {data,error}=await db.from("catalogue").select(productFields).eq("market","NG").in("variant_id",[...new Set(ids)]).limit(100);
  if(error||!validRows(data))return {data:[],state:"unavailable"};
  return {data,state:"ready"};
 }catch{return {data:[],state:"unavailable"}}
}
export async function devices():Promise<ReadResult<Device[]>>{
 const db=client(); if(!db)return {data:[],state:"unconfigured"};
 try{
  const {data,error}=await db.from("device_registry").select("id,model,region").eq("region","NG").order("model").order("id").limit(100);
  if(error||!Array.isArray(data)||!data.every(x=>typeof x.id==="string"&&uuid(x.id)&&typeof x.model==="string"&&x.region==="NG"))return {data:[],state:"unavailable"};
  return {data,state:"ready"};
 }catch{return {data:[],state:"unavailable"}}
}
export const compatibilityLabels={verified_compatible:"Verified in local evidence",limitations:"Conditional — check requirements",incompatible:"Incompatible",unverified:"Unverified — do not assume compatibility"} as const;
export type Compatibility=keyof typeof compatibilityLabels;
export async function compatibility(variant:string,device:string,feature:Feature="charging"):Promise<Compatibility|null>{
 const db=client(); if(!db||!uuid(variant)||!uuid(device))return null;
 try{
  const {data,error}=await db.rpc("compatibility",{variant,device,feature});
  return error||typeof data!=="string"||!Object.hasOwn(compatibilityLabels,data)?null:data as Compatibility;
 }catch{return null}
}
export async function compatibilityBatch(variants:string[],device:string,feature:Feature="charging"):Promise<(Compatibility|null)[]>{
 const unavailable=()=>variants.map(()=>null);
 const db=client();
 if(!db||!variants.length||variants.length>12||!uuid(device)||variants.some(id=>!uuid(id))||new Set(variants.map(id=>id.toLowerCase())).size!==variants.length)return unavailable();
 try{
  const {data,error}=await db.rpc("compatibility_batch",{variants,device,feature});
  return error?unavailable():decodeCompatibilityBatch(data,variants)??unavailable();
 }catch{return unavailable()}
}
export function uuid(s:string){return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)}
export const money=formatMinorNGN;

export async function specifications(ids:string[]):Promise<ReadResult<Specification[]>>{
 const db=client();if(!db)return {data:[],state:"unconfigured"};
 if(!ids.length||ids.length>3||ids.some(id=>!uuid(id)))return {data:[],state:"unavailable"};
 try{
  const {data,error}=await db.from("product_specifications").select("variant_id,code,name,value_kind,unit,text_value,int_value,bool_value").in("variant_id",ids).order("code").order("variant_id").limit(151);
  if(error||!Array.isArray(data)||data.length>150||!data.every(validSpecification))return {data:[],state:"unavailable"};
  return {data,state:"ready"};
 }catch{return {data:[],state:"unavailable"}}
}
