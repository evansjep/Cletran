import Link from "next/link";
import {randomUUID} from "node:crypto";
import {requireSession} from "@/lib/session";
import {submitStaff} from "@/app/operation-actions";
import {boundedRows,catalogueState} from "@/lib/staff-read";
import {uuid} from "@/lib/catalogue";
import type {ReactNode} from "react";
export const dynamic="force-dynamic";
type Row=Record<string,unknown>;
function record(value:unknown):Row|null{return value&&typeof value==="object"&&!Array.isArray(value)?value as Row:null}
function rows(value:unknown,fields:string[]):Row[]{
 if(!Array.isArray(value)||value.length>31)return [];
 const checked=value.map(record);
 if(checked.some(r=>!r||typeof r.id!=="string"||!uuid(r.id)||fields.some(f=>!["string","number"].includes(typeof r[f]))))return [];
 return (checked as Row[]).slice(0,30);
}
function Command({operation,subject,target,label,children,reason=false}:{operation:string;subject:string;target?:string;label:string;children?:ReactNode;reason?:boolean}){
 return <form className="operation-form" action={submitStaff}><input type="hidden" name="operation" value={operation}/><input type="hidden" name="subject" value={subject}/><input type="hidden" name="request_key" value={randomUUID()}/>{target&&<input type="hidden" name="target" value={target}/>}
 {children}{reason&&<label>Reason<textarea name="reason" maxLength={1000} required rows={2}/></label>}<button className="button outline">{label}</button></form>
}
export default async function Operations({searchParams}:{searchParams:Promise<{notice?:string}>}){
 const {client}=await requireSession();const {notice}=await searchParams;
 const [caps,cat,supply,finance]=await Promise.all([client.rpc("staff_capabilities"),client.rpc("staff_catalogue_read"),client.rpc("staff_supply_queue"),client.rpc("staff_finance_queue")]);
 const capability=caps.error?null:record(caps.data);
 const can=(key:string)=>capability?.[key]===true;
 if(!capability||!Object.values(capability).some(v=>v===true))return <section className="wrap section"><h1>Operations unavailable</h1><p>Live MFA and assigned permissions are required.</p><Link href="/account/security">Account security</Link></section>;
 const catalogue=cat.error?null:boundedRows(cat.data,catalogueState);
 const queue=supply.error?null:record(supply.data);
 const orders=rows(queue?.orders,["status","warehouse"]),lines=rows(queue?.lines,["po_id","sku","qty","received_qty"]),receipts=rows(queue?.receipts,["qty","disposition","sku"]);
 const settlements=finance.error?[]:rows(finance.data,["currency","total_minor","expected_minor"]);
 return <section className="wrap section"><Link href="/admin">← Operations overview</Link><h1>Controlled operations.</h1><p>Local synthetic records only. No publishing, supplier transmission, real payment, refund or external fulfillment is enabled.</p>
 {notice==="recorded"&&<p role="status">Development operation recorded.</p>}{notice==="failed"&&<p role="alert">Operation rejected or unavailable. Check your permissions and the current record.</p>}{notice==="exception"&&<p role="alert">Settlement mismatch recorded for review. No settlement was posted.</p>}
 <div className="account-grid">
 {(can("catalogue_submit")||can("catalogue_review"))&&<section className="panel"><h2>Catalogue review</h2>{!catalogue?<p>Catalogue unavailable.</p>:!catalogue.rows.some(p=>(p.status==="draft"&&can("catalogue_submit"))||(p.status==="under_review"&&can("catalogue_review")))?<p>No eligible records in this view.</p>:catalogue.rows.filter(p=>(p.status==="draft"&&can("catalogue_submit"))||(p.status==="under_review"&&can("catalogue_review"))).map(p=><div key={p.id}><h3>{p.name}</h3><p>{p.status.replaceAll("_"," ")}</p><Command operation="catalogue.transition" subject={p.id} target={p.status==="draft"?"under_review":"approved"} label={p.status==="draft"?"Submit for review":"Approve reviewed product"} reason/></div>)}</section>}
 {(can("procurement_create")||can("procurement_approve"))&&<section className="panel"><h2>Purchase order decisions</h2>{!queue?<p>Queue unavailable.</p>:orders.length===0?<p>No assigned purchase orders in this view.</p>:orders.map(o=><div key={String(o.id)}><h3>PO {String(o.id).slice(0,8)}</h3><p>{String(o.warehouse)} · {String(o.status).replaceAll("_"," ")}</p>
 {can("procurement_create")&&o.status==="draft"&&<Command operation="procurement.transition" subject={String(o.id)} target="submitted" label="Submit purchase order" reason/>}
 {can("procurement_approve")&&o.status==="submitted"&&<Command operation="procurement.transition" subject={String(o.id)} target="approved" label="Approve purchase order" reason/>}
 {can("procurement_create")&&o.status==="approved"&&<Command operation="procurement.transition" subject={String(o.id)} target="ordered" label="Record simulated order" reason/>}
 {can("procurement_approve")&&o.status==="received"&&<Command operation="procurement.transition" subject={String(o.id)} target="closed" label="Close received order" reason/>}
 {can("procurement_approve")&&["draft","submitted","approved","ordered"].includes(String(o.status))&&<Command operation="procurement.transition" subject={String(o.id)} target="cancelled" label="Cancel purchase order" reason/>}</div>)}</section>}
 {can("inventory_receive")&&<section className="panel"><h2>Receive into quarantine</h2>{!queue?<p>Queue unavailable.</p>:!lines.length?<p>No eligible lines in this view.</p>:lines.map(l=><div key={String(l.id)}><h3>{String(l.sku)}</h3><p>Line {String(l.id).slice(0,8)} · received {String(l.received_qty)} of {String(l.qty)}</p><Command operation="inventory.receive" subject={String(l.id)} label="Record receipt"><label>Received quantity<input name="qty" type="number" min="1" max={Math.min(100000,Number(l.qty)-Number(l.received_qty))} defaultValue="1" required/></label></Command></div>)}</section>}
 {can("inventory_inspect")&&<section className="panel"><h2>Inspect quarantined receipts</h2>{!queue?<p>Queue unavailable.</p>:!receipts.length?<p>No quarantined receipts in this view.</p>:receipts.map(r=><div key={String(r.id)}><h3>{String(r.sku)}</h3><p>Receipt {String(r.id).slice(0,8)} · quantity {String(r.qty)}</p><Command operation="inventory.inspect" subject={String(r.id)} label="Record inspection" reason><label>Disposition<select name="target"><option value="accepted">Accepted</option><option value="rejected">Rejected (damaged)</option></select></label></Command></div>)}</section>}
 {can("finance_reconcile")&&<section className="panel"><h2>Simulated settlement review</h2>{finance.error?<p>Queue unavailable.</p>:!settlements.length?<p>No unsettled captured records in this view.</p>:settlements.filter(s=>s.currency==="NGN"&&/^\d{1,12}$/.test(String(s.expected_minor))).map(s=><div key={String(s.id)}><h3>Order {String(s.id).slice(0,8)}</h3><p>Expected NGN minor units: {String(s.expected_minor)}</p><Command operation="finance.settlement" subject={String(s.id)} label="Record simulated reconciliation"><label>Synthetic reference<input name="reference" placeholder="synthetic-reference" required pattern="synthetic-[A-Za-z0-9_\\-]{1,80}"/></label><label>Gross (kobo)<input name="gross" inputMode="numeric" pattern="[0-9]{1,12}" defaultValue={String(s.expected_minor)} required/></label><label>Fee (kobo)<input name="fee" inputMode="numeric" pattern="[0-9]{1,12}" defaultValue="0" required/></label><label>Net (kobo)<input name="net" inputMode="numeric" pattern="[0-9]{1,12}" defaultValue={String(s.expected_minor)} required/></label></Command></div>)}</section>}
 </div><p className="small muted">Queues show at most 30 records per area, not institution-wide totals. Database permissions, separation of duties, activation and idempotency checks are authoritative.</p></section>;
}
