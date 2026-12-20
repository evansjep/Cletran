import {uuidPattern} from "./commerce-read.ts";
export type Operation="care.open"|"return.request"|"catalogue.transition"|"inventory.receive"|"inventory.inspect"|"procurement.transition"|"finance.settlement";
export type Payload=Record<string,string|number|boolean|null>;
const field=(form:FormData,key:string)=>{const v=form.get(key);return typeof v==="string"?v.trim():""};
const member=(value:string,values:string[])=>values.includes(value);
export function parseCommand(form:FormData):{operation:Operation;request_key:string;payload:Payload}|null{
 const operation=field(form,"operation") as Operation,request_key=field(form,"request_key"),reason=field(form,"reason"),id=field(form,"subject");
 const target=field(form,"target"),q=field(form,"qty");
 if(!uuidPattern.test(request_key))return null;
 const validReason=reason.length>=1&&reason.length<=1000,validId=uuidPattern.test(id),validQty=/^\d{1,6}$/.test(q)&&Number(q)>=1&&Number(q)<=100000;
 let payload:Payload;
 switch(operation){
  case "care.open":
   if(!validReason||!member(target,["warranty","technical","complaint"])||(id!==""&&!validId)||(target==="warranty"&&!validId))return null;
   payload={kind:target,ownership:id||null,reason};break;
  case "return.request":if(!validReason||!validId||!validQty)return null;payload={item:id,qty:Number(q),reason};break;
  case "catalogue.transition":if(!validReason||!validId||!member(target,["under_review","approved"]))return null;payload={product:id,target,reason};break;
  case "inventory.receive":if(!validId||!validQty)return null;payload={line:id,qty:Number(q)};break;
  case "inventory.inspect":if(!validId||!validReason||!member(target,["accepted","rejected"]))return null;payload={receipt:id,accepted:target==="accepted",reason};break;
  case "procurement.transition":if(!validId||!validReason||!member(target,["submitted","approved","ordered","closed","cancelled"]))return null;payload={po:id,target,reason};break;
  case "finance.settlement":{
   const reference=field(form,"reference"),gross=field(form,"gross"),fee=field(form,"fee"),net=field(form,"net");
   if(!validId||!/^synthetic-[A-Za-z0-9_-]{1,80}$/.test(reference)||![gross,fee,net].every(v=>/^\d{1,12}$/.test(v))||BigInt(gross)<=0n||BigInt(gross)!==BigInt(fee)+BigInt(net))return null;
   payload={order:id,reference,currency:"NGN",gross,fee,net};break;
  }
  default:return null;
 }
 return {operation,request_key,payload};
}
