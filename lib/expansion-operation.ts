import {uuidPattern} from "./commerce-read.ts";
const operations=["catalogue.draft","catalogue.spec","catalogue.submit","catalogue.review","identity.cancel","warehouse.propose","warehouse.approve","warehouse.cancel","warehouse.revoke","fulfillment.dispatch","fulfillment.status","quote.request","quote.prepare","quote.approve","quote.convert"] as const;
export function parseExpansionCommand(form:FormData){
 const get=(k:string)=>{const v=form.get(k);return typeof v==="string"?v.trim():""};
 const operation=get("operation"),request_key=get("request_key"),reason=get("reason");
 if(!operations.some(s=>s===operation)||!uuidPattern.test(request_key)||!reason||reason.length>1000)return null;
 const id=(s:string)=>uuidPattern.test(s),evidence=get("evidence"),subject=get("subject"),target=get("target");
 const evidenceOK=/^synthetic-[A-Za-z0-9_-]{1,80}$/.test(evidence);
 const qty=get("qty"),quantityOK=/^[0-9]{1,3}$/.test(qty)&&Number(qty)>=1&&Number(qty)<=100;
 let payload:Record<string,string|number>={reason};
 if(operation==="catalogue.draft"){
  const category=get("category"),brand=get("brand"),warranty=get("warranty"),name=get("name"),sku=get("sku");
  if(![category,brand,warranty].every(id)||!name.startsWith("Synthetic ")||name.length<11||name.length>120||!/^SYNTHETIC-[A-Z0-9-]{3,48}$/.test(sku)||!evidenceOK)return null;
  payload={reason,category,brand,warranty,name,sku,evidence};
 }else if(operation==="quote.request"){
  const organization=get("organization"),variant=get("variant");
  if(!id(organization)||!id(variant)||!quantityOK)return null;payload={reason,organization,variant,qty:Number(qty)};
 }else{
  if(!id(subject))return null;payload={reason,subject};
  switch(operation){
  case "catalogue.spec":{const code=get("code"),value=get("value");if(!code||code.length>100||!value||value.length>250||!evidenceOK)return null;payload={...payload,code,value,evidence};break;}
  case "catalogue.review":if(!evidenceOK)return null;payload.evidence=evidence;break;
  case "warehouse.propose":case "warehouse.revoke":{
   const warehouse=get("warehouse");if(!id(warehouse))return null;payload.warehouse=warehouse;
   if(operation==="warehouse.propose"){if(!evidenceOK)return null;payload.evidence=evidence;}break;
  }
  case "fulfillment.dispatch":if(!quantityOK)return null;payload.qty=Number(qty);break;
  case "fulfillment.status":if(!["dispatched","delivered","exception"].includes(target))return null;payload.target=target;break;
  }
 }
 return {operation,request_key,payload};
}
