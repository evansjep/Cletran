import {FEATURES,uuidPattern,type Feature} from "./commerce-read.ts";
const marker=/^synthetic-[A-Za-z0-9_-]{1,80}$/;
const isId=(v:unknown):v is string=>typeof v==="string"&&uuidPattern.test(v);
export type Kind="source"|"media"|"compatibility";
export const claims={source:["manufacturer_reference","supplier_reference"],media:["illustrative_media"],compatibility:["compatible","limited","incompatible","unverified"]} as const;
export const isKind=(v:unknown):v is Kind=>v==="source"||v==="media"||v==="compatibility";
const isClaim=(kind:Kind,v:unknown):v is string=>typeof v==="string"&&(claims[kind] as readonly string[]).includes(v);
const isFeature=(v:unknown):v is Feature=>typeof v==="string"&&(FEATURES as readonly string[]).includes(v);
const isMarker=(v:unknown):v is string=>typeof v==="string"&&marker.test(v);
export function parseEvidenceCommand(form:FormData){
 const get=(key:string)=>{const v=form.get(key);return typeof v==="string"?v.trim():""};
 const operation=get("operation"),request_key=get("request_key"),reason=get("reason");
 if(!isId(request_key)||!isMarker(reason))return null;
 if(operation==="evidence.create"){
  const variant=get("variant"),kind=get("kind"),claim=get("claim"),reference=get("reference"),device=get("device"),feature=get("feature");
  if(!isId(variant)||!isKind(kind)||!isClaim(kind,claim)||!isMarker(reference))return null;
  if(kind==="compatibility"?(!isId(device)||!isFeature(feature)):(device!==""||feature!==""))return null;
  return {operation,request_key,payload:{variant,kind,claim,reference,device:device||null,feature:feature||null,reason}};
 }
 const subject=get("subject");
 if(!isId(subject))return null;
 if(operation==="evidence.review"){
  const decision=get("decision");
  if(decision!=="approved"&&decision!=="rejected")return null;
  return {operation,request_key,payload:{subject,decision,reason}};
 }
 if(operation==="evidence.revoke")return {operation,request_key,payload:{subject,reason}};
 return null;
}
type Variant={id:string;sku:string};
type Device={id:string;model:string;region:"NG"};
export type EvidenceRow={id:string;variant_id:string;sku:string;kind:Kind;device_id:string|null;device_model:string|null;region:"NG"|null;feature:Feature|null;claim:string;revision:number;synthetic_reference:string;made_by_you:boolean;state:"pending"|"approved"|"rejected"|"revoked"};
type Queue={can_make:boolean;can_check:boolean;can_compat:boolean;variants:Variant[];devices:Device[];records:EvidenceRow[];truncated:boolean};
const object=(x:unknown):x is Record<string,unknown>=>typeof x==="object"&&x!==null&&!Array.isArray(x);
const nonempty=(x:unknown):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=200;
const variant=(x:unknown):x is Variant=>object(x)&&isId(x.id)&&nonempty(x.sku);
const device=(x:unknown):x is Device=>object(x)&&isId(x.id)&&nonempty(x.model)&&x.region==="NG";
const row=(x:unknown):x is EvidenceRow=>object(x)&&isId(x.id)&&isId(x.variant_id)&&nonempty(x.sku)&&isKind(x.kind)&&isClaim(x.kind,x.claim)
 &&typeof x.revision==="number"&&Number.isInteger(x.revision)&&x.revision>=1&&x.revision<=1000000&&isMarker(x.synthetic_reference)&&typeof x.made_by_you==="boolean"
 &&(x.state==="pending"||x.state==="approved"||x.state==="rejected"||x.state==="revoked")
 &&(x.kind==="compatibility"?isId(x.device_id)&&nonempty(x.device_model)&&x.region==="NG"&&isFeature(x.feature):x.device_id===null&&x.device_model===null&&x.region===null&&x.feature===null);
function bounded<T extends {id:string}>(raw:unknown,limit:number,valid:(v:unknown)=>v is T):T[]|null{
 if(!Array.isArray(raw)||raw.length>limit+1||!raw.every(valid)||new Set(raw.map(x=>x.id.toLowerCase())).size!==raw.length)return null;
 return raw;
}
export function decodeEvidenceQueue(raw:unknown):Queue|null{
 if(!object(raw)||typeof raw.can_make!=="boolean"||typeof raw.can_check!=="boolean"||typeof raw.can_compat!=="boolean"||(!raw.can_make&&!raw.can_check))return null;
 const variants=bounded(raw.variants,30,variant),devices=bounded(raw.devices,50,device),records=bounded(raw.records,50,row);
 if(!variants||!devices||!records||(!raw.can_make&&(variants.length>0||devices.length>0)))return null;
 const scopes=records.map(r=>[r.variant_id,r.kind,r.device_id,r.feature].join(":"));
 if(new Set(scopes).size!==scopes.length||records.some(r=>!r.made_by_you&&(!raw.can_check||r.kind==="compatibility"&&!raw.can_compat)))return null;
 return {can_make:raw.can_make,can_check:raw.can_check,can_compat:raw.can_compat,variants:variants.slice(0,30),devices:devices.slice(0,50),records:records.slice(0,50),truncated:variants.length>30||devices.length>50||records.length>50};
}
export function evidenceAction(q:Pick<Queue,"can_check"|"can_compat">,r:EvidenceRow){
 if(r.made_by_you||!q.can_check||r.kind==="compatibility"&&!q.can_compat)return null;
 return r.state==="pending"?"review":r.state==="approved"?"revoke":null;
}
