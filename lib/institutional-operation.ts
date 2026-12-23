import {uuidPattern} from "./commerce-read.ts";
export const appointmentRoles=["catalogue_editor","catalogue_reviewer","catalogue_publisher","pricing_officer","procurement_officer","procurement_approver","warehouse_operator","qa_officer","fulfillment_operator","care_agent","finance_officer","finance_approver","auditor","business_quote_editor","business_quote_approver","reconciliation_reviewer"] as const;
export function parseInstitutionalCommand(form:FormData){
 const get=(k:string)=>{const v=form.get(k);return typeof v==="string"?v.trim():""};
 const operation=get("operation"),request_key=get("request_key"),reason=get("reason"),subject=get("subject"),target=get("target"),evidence=get("evidence");
 const id=(s:string)=>uuidPattern.test(s);const synthetic=/^synthetic-[A-Za-z0-9_-]{1,80}$/;
 if(!id(request_key)||!reason||reason.length>1000)return null;
 let payload:Record<string,string|number>={reason};
 switch(operation){
 case "identity.propose":{
 const user=get("user"),factor=get("factor"),role=get("role");
 if(!id(user)||!id(factor)||!appointmentRoles.some(r=>r===role)||!synthetic.test(evidence))return null;
 payload={reason,user,factor,role,evidence};break;
 }
 case "supplier.propose":{
 const name=get("name");if(!name.startsWith("Synthetic ")||name.length<11||name.length>120||!synthetic.test(evidence))return null;
 payload={reason,name,evidence};break;
 }
 case "procurement.draft":{
 const supplier=get("supplier"),warehouse=get("warehouse"),variant=get("variant"),qty=get("qty"),unit_minor=get("unit_minor");
 if(![supplier,warehouse,variant].every(id)||!/^\d{1,5}$/.test(qty)||Number(qty)<1||Number(qty)>10000||!/^\d{1,12}$/.test(unit_minor)||BigInt(unit_minor)<=0n)return null;
 payload={reason,supplier,warehouse,variant,qty:Number(qty),unit_minor};break;
 }
 case "supplier.qualify":if(!["qualified","suspended"].includes(target)||!id(subject))return null;payload={reason,subject,target};break;
 case "return.inspect":if(!["accepted","rejected"].includes(target)||!id(subject))return null;payload={reason,subject,target};break;
 case "care.transition":if(!["review","resolved","closed"].includes(target)||!id(subject))return null;payload={reason,subject,target};break;
 case "identity.approve":case "identity.suspend":case "return.receive":case "refund.request_return":case "refund.approve_return":
 if(!id(subject))return null;payload={reason,subject};break;
 default:return null;
 }
 return {operation,request_key,payload};
}
