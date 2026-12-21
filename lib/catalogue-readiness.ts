import {uuidPattern} from "./commerce-read.ts";
import {record} from "./expansion-read.ts";

const PRODUCT_LIMIT=30, SPEC_LIMIT=90;
type IntakeStatus="draft"|"under_review"|"approved";
type ValueKind="text"|"integer"|"boolean";
export type Intake={id:string;name:string;sku:string;variant:string;status:IntakeStatus;madeByYou:boolean};
export type RequiredSpec={variant:string;code:string;kind:ValueKind;value:string|null};
export type Readiness={intake:Intake;specs:RequiredSpec[];missing:number|null;specificationMessage:string;reviewMessage:string;action:"submit"|"review"|null;publication:"blocked"};

function intakeRow(raw:unknown):Intake|null{
 const r=record(raw);
 if(!r||typeof r.id!=="string"||!uuidPattern.test(r.id)||typeof r.variant!=="string"||!uuidPattern.test(r.variant)||
  typeof r.name!=="string"||!r.name.startsWith("Synthetic ")||r.name.length>120||r.name.length<11||
  typeof r.sku!=="string"||!/^SYNTHETIC-[A-Z0-9-]{3,48}$/.test(r.sku)||
  (r.status!=="draft"&&r.status!=="under_review"&&r.status!=="approved")||typeof r.made_by_you!=="boolean")return null;
 return {id:r.id,name:r.name,sku:r.sku,variant:r.variant,status:r.status,madeByYou:r.made_by_you};
}
function specRow(raw:unknown):RequiredSpec|null{
 const r=record(raw);
 if(!r||typeof r.variant!=="string"||!uuidPattern.test(r.variant)||typeof r.code!=="string"||!r.code||r.code.length>100||
  (r.value_kind!=="text"&&r.value_kind!=="integer"&&r.value_kind!=="boolean")||
  (r.value!==null&&typeof r.value!=="string"))return null;
 return {variant:r.variant,code:r.code,kind:r.value_kind,value:r.value};
}
function present(s:RequiredSpec):boolean{
 if(s.value===null)return false;
 switch(s.kind){
  case "text":return s.value.trim().length>0&&s.value.length<=250;
  case "integer":return /^-?[0-9]{1,12}$/.test(s.value);
  case "boolean":return s.value==="true"||s.value==="false";
 }
}
export function catalogueReadiness(rawIntakes:unknown,rawSpecs:unknown,rawCapabilities:unknown):{rows:Readiness[];truncated:boolean}|null{
 const caps=record(rawCapabilities);
 if(!caps||(caps.catalogue_submit!==true&&caps.catalogue_review!==true)||
  !Array.isArray(rawIntakes)||!Array.isArray(rawSpecs)||rawIntakes.length>PRODUCT_LIMIT+1||rawSpecs.length>SPEC_LIMIT+1)return null;
 const intakes=rawIntakes.map(intakeRow),specs=rawSpecs.map(specRow);
 if(intakes.some(x=>x===null)||specs.some(x=>x===null))return null;
 const validIntakes=intakes as Intake[],validSpecs=specs as RequiredSpec[];
 if(new Set(validIntakes.map(r=>r.id)).size!==validIntakes.length||new Set(validIntakes.map(r=>r.variant)).size!==validIntakes.length||
  new Set(validSpecs.map(r=>JSON.stringify([r.variant,r.code]))).size!==validSpecs.length)return null;
 const intakeTruncated=validIntakes.length>PRODUCT_LIMIT,specTruncated=validSpecs.length>SPEC_LIMIT;
 // When the intake queue is complete, stale/orphan spec rows indicate an inconsistent snapshot.
 const pendingVariants=new Set(validIntakes.filter(r=>r.status!=="approved").map(r=>r.variant));
 if(!intakeTruncated&&validSpecs.some(s=>!pendingVariants.has(s.variant)))return null;
 return {truncated:intakeTruncated||specTruncated,rows:validIntakes.slice(0,PRODUCT_LIMIT).map<Readiness>(intake=>{
  const required=validSpecs.slice(0,SPEC_LIMIT).filter(s=>s.variant===intake.variant);
  const unavailable=intake.status==="approved"||specTruncated;
  const missing=unavailable?null:required.filter(s=>!present(s)).length;
  const specificationMessage=intake.status==="approved"?"Prior synthetic review recorded; specification rows are not returned after approval.":
   specTruncated?"Specification view is incomplete. Submission and review controls are withheld.":missing!==0?
   `${missing} of ${required.length} listed required specifications missing or invalid.`:
   required.length===0?"No required specifications returned; the database remains the authority.":
   `${required.length} listed required specifications have values of the expected type.`;
  let action:Readiness["action"]=null,reviewMessage:string;
  if(intake.status==="approved")reviewMessage="Synthetic approval recorded. This is not commercial verification.";
  else if(intake.status==="draft"&&(!intake.madeByYou||caps.catalogue_submit!==true))reviewMessage="Only the authorized draft maker may submit.";
  else if(intake.status==="under_review"&&(intake.madeByYou||caps.catalogue_review!==true))reviewMessage="An authorized reviewer other than the maker is required.";
  else if(unavailable||missing!==0)reviewMessage="Resolve missing or incomplete specification information first.";
  else if(intake.status==="draft"){action="submit";reviewMessage="Maker may request synthetic review, subject to live database checks.";}
  else{action="review";reviewMessage="Distinct reviewer may record synthetic approval, subject to live database checks.";}
  return {intake,specs:required,missing,specificationMessage,reviewMessage,action,publication:"blocked"};
 })};
}
