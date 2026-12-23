import Link from "next/link";
import {randomUUID} from "node:crypto";
import {requireSession} from "@/lib/session";
import {appointmentRoles} from "@/lib/institutional-operation";
import {submitInstitutional} from "@/app/institutional-actions";
import {uuidPattern} from "@/lib/commerce-read";
import type {ReactNode} from "react";
export const dynamic="force-dynamic";
type Row=Record<string,unknown>;
const record=(x:unknown):Row|null=>x&&typeof x==="object"&&!Array.isArray(x)?x as Row:null;
const val=(r:Row,k:string)=>typeof r[k]==="string"||typeof r[k]==="number"?String(r[k]):"";
function rows(x:unknown,fields:string[]):Row[]{
 if(!Array.isArray(x)||x.length>31)return [];
 const a=x.map(record);if(a.some(r=>!r||!uuidPattern.test(val(r,"id"))||fields.some(k=>!val(r,k))))return [];
 return (a as Row[]).slice(0,30);
}
function Command({operation,subject,target,label,children}:{operation:string;subject?:string;target?:string;label:string;children?:ReactNode}){
 return <form className="operation-form" action={submitInstitutional}><input type="hidden" name="operation" value={operation}/><input type="hidden" name="request_key" value={randomUUID()}/>{subject&&<input type="hidden" name="subject" value={subject}/>} {target&&<input type="hidden" name="target" value={target}/>}
 {children}<label>Reason<textarea name="reason" maxLength={1000} required rows={2}/></label><button className="button outline">{label}</button></form>;
}
function Options({items,name,label,display}:{items:Row[];name:string;label:string;display:string}){
 return <label>{label}<select name={name} required><option value="">Select</option>{items.map(r=><option key={val(r,"id")} value={val(r,"id")}>{val(r,display)}</option>)}</select></label>;
}
export default async function Governance({searchParams}:{searchParams:Promise<{notice?:string}>}){
 const {client}=await requireSession();const {notice}=await searchParams;
 const [c,q]=await Promise.all([client.rpc("staff_capabilities"),client.rpc("institutional_queue")]);
 const caps=c.error?null:record(c.data),queue=q.error?null:record(q.data);const can=(key:string)=>caps?.[key]===true;
 if(!queue||!caps)return <section className="wrap section"><h1>Institutional operations unavailable</h1><p>Live verified staff access and an assigned permission are required.</p><Link href="/account/security">Account security</Link></section>;
 const list=(key:string,fields:string[])=>rows(queue[key],fields);
 const suppliers=list("suppliers",["name","qualification"]), warehouses=list("warehouses",["name"]),variants=list("variants",["sku"]),qualified=suppliers.filter(s=>s.qualification==="qualified");
 return <section className="wrap section"><Link href="/admin">← Operations overview</Link><h1>Institutional operations.</h1><p>Isolated synthetic development records. No supplier contracts, real refunds, or external payments are enabled.</p>
 {notice==="recorded"&&<p role="status">Development operation recorded.</p>}{notice==="failed"&&<p role="alert">Operation rejected or unavailable. Check the current record and your authorization.</p>}
 <div className="account-grid">
 {can("roles_manage")&&<section className="panel"><h2>Staff appointments</h2><p>A distinct verified governor must review each appointment. Governor bootstrap is outside this interface.</p><Command operation="identity.propose" label="Propose appointment"><label>Target user ID<input name="user" required/></label><label>Verified authenticator factor ID<input name="factor" required/></label><label>Assigned role<select name="role" required>{appointmentRoles.map(r=><option key={r} value={r}>{r.replaceAll("_"," ")}</option>)}</select></label><label>Synthetic evidence reference<input name="evidence" required placeholder="synthetic-review"/></label></Command>
 {list("appointments",["role_code","status","user_id"]).map(r=><div key={val(r,"id")}><h3>{val(r,"role_code").replaceAll("_"," ")}</h3><p>{val(r,"user_id")} · {val(r,"status")}</p>{r.status==="pending"&&r.made_by_you===false&&<Command operation="identity.approve" subject={val(r,"id")} label="Approve appointment"/>}</div>)}
 <h3>Governed identities</h3>{list("identities",["status"]).map(r=><div key={val(r,"id")}><p>{val(r,"id")} · {val(r,"status")}</p>{r.status==="active"&&<Command operation="identity.suspend" subject={val(r,"id")} label="Suspend staff access"/>}</div>)}</section>}
 {(can("procurement_create")||can("procurement_approve"))&&<section className="panel"><h2>Supplier qualification</h2>{can("procurement_create")&&<Command operation="supplier.propose" label="Propose synthetic supplier"><label>Supplier name<input name="name" required maxLength={120} placeholder="Synthetic supplier"/></label><label>Synthetic evidence reference<input name="evidence" required placeholder="synthetic-verification"/></label></Command>}
 {!suppliers.length&&<p>No suppliers in this view.</p>}{suppliers.map(s=><div key={val(s,"id")}><h3>{val(s,"name")}</h3><p>{val(s,"qualification")}</p>{can("procurement_approve")&&s.governed===true&&s.made_by_you===false&&<>{s.qualification==="pending"&&<Command operation="supplier.qualify" subject={val(s,"id")} target="qualified" label="Qualify supplier"/>}{["pending","qualified"].includes(val(s,"qualification"))&&<Command operation="supplier.qualify" subject={val(s,"id")} target="suspended" label="Suspend supplier"/>}</>}</div>)}</section>}
 {can("procurement_create")&&<section className="panel"><h2>Draft purchase order</h2>{qualified.length&&warehouses.length&&variants.length?<Command operation="procurement.draft" label="Create synthetic PO draft"><Options name="supplier" label="Qualified supplier" items={qualified} display="name"/><Options name="warehouse" label="Assigned warehouse" items={warehouses} display="name"/><Options name="variant" label="Eligible variant" items={variants} display="sku"/><label>Quantity<input name="qty" type="number" min="1" max="10000" defaultValue="1" required/></label><label>Unit cost (kobo)<input name="unit_minor" inputMode="numeric" required pattern="[0-9]{1,12}"/></label></Command>:<p>Qualified supplier, assigned warehouse and eligible variant are required.</p>}</section>}
 {(can("inventory_receive")||can("inventory_inspect"))&&<section className="panel"><h2>Return disposition</h2>{!list("returns",["qty","status","sku"]).length&&<p>No eligible returns in assigned warehouses.</p>}{list("returns",["qty","status","sku"]).map(r=><div key={val(r,"id")}><h3>{val(r,"sku")}</h3><p>Quantity {val(r,"qty")} · {val(r,"status")}</p>{can("inventory_receive")&&r.status==="requested"&&<Command operation="return.receive" subject={val(r,"id")} label="Receive return"/>}{can("inventory_inspect")&&r.status==="received"&&r.made_by_you===false&&<Command operation="return.inspect" subject={val(r,"id")} label="Record return inspection"><label>Disposition<select name="target"><option value="accepted">Accepted</option><option value="rejected">Damaged</option></select></label></Command>}</div>)}</section>}
 {can("care_manage")&&<section className="panel"><h2>Care cases</h2>{!list("cases",["kind","status"]).length&&<p>No open cases in this view.</p>}{list("cases",["kind","status"]).map(r=><div key={val(r,"id")}><h3>{val(r,"kind")}</h3><p>{val(r,"status")}</p>{["open","review","resolved"].includes(val(r,"status"))&&<Command operation="care.transition" subject={val(r,"id")} target={r.status==="open"?"review":r.status==="review"?"resolved":"closed"} label="Advance care case"/>}</div>)}</section>}
 {(can("refund_request")||can("refund_approve"))&&<section className="panel"><h2>Simulated refund review</h2>{can("refund_request")&&list("refundable_returns",["sku","qty","amount_minor"]).map(r=><div key={val(r,"id")}><p>{val(r,"sku")} · {val(r,"amount_minor")} kobo</p><Command operation="refund.request_return" subject={val(r,"id")} label="Request simulated refund"/></div>)}{list("refunds",["status","amount_minor"]).map(r=><div key={val(r,"id")}><p>{val(r,"amount_minor")} kobo · {val(r,"status")}</p>{can("refund_approve")&&r.status==="requested"&&r.made_by_you===false&&<Command operation="refund.approve_return" subject={val(r,"id")} label="Approve simulated refund"/>}</div>)}<p>Approval is not money movement or refund completion.</p></section>}
 {can("finance_reconcile")&&<section className="panel"><h2>Reconciliation exceptions</h2><p><Link href="/admin/reconciliation">Open independent assessment workflow</Link></p>{!list("exceptions",["currency","expected_minor","observed_minor"]).length&&<p>No complete exception rows in this view.</p>}{list("exceptions",["currency","expected_minor","observed_minor"]).map(r=><p key={val(r,"id")}>{val(r,"currency")} minor units: expected {val(r,"expected_minor")} · observed {val(r,"observed_minor")}</p>)}</section>}
 </div><p className="small muted">Queues are bounded to 30 results per area, not institutional totals. The server verifies scope, permissions, activation and idempotency.</p></section>;
}
