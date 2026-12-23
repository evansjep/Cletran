import Link from "next/link";
import {randomUUID} from "node:crypto";
import type {ReactNode} from "react";
import {requireSession} from "@/lib/session";
import {submitExpansion} from "@/app/expansion-actions";
import {bounded,record,val,type Row} from "@/lib/expansion-read";
import {catalogueReadiness} from "@/lib/catalogue-readiness";
export const dynamic="force-dynamic";
function Command({operation,subject,label,children}:{operation:string;subject?:string;label:string;children?:ReactNode}){
 return <form className="operation-form" action={submitExpansion}><input type="hidden" name="operation" value={operation}/><input type="hidden" name="request_key" value={randomUUID()}/>{subject&&<input type="hidden" name="subject" value={subject}/>} {children}<label>Reason<textarea name="reason" maxLength={1000} rows={2} required/></label><button className="button outline">{label}</button></form>;
}
function Options({items,name,label,display}:{items:Row[];name:string;label:string;display:string}){
 return <label htmlFor={"expansion-"+name}>{label}<select id={"expansion-"+name} aria-label={label} name={name} required><option value="">Select</option>{items.map(r=><option key={val(r,"id")} value={val(r,"id")}>{val(r,display)||val(r,"id")}{name==="warranty"?" · "+val(r,"term_days")+" days":""}</option>)}</select></label>;
}
function Evidence(){return <label>Synthetic evidence reference<input name="evidence" required placeholder="synthetic-review" maxLength={90}/></label>}
export default async function Expansion({searchParams}:{searchParams:Promise<{notice?:string}>}){
 const {client}=await requireSession();const {notice}=await searchParams;
 const [q,c,i]=await Promise.all([client.rpc("expansion_queue"),client.rpc("staff_capabilities"),client.rpc("institutional_queue")]);
 const d=q.error?null:record(q.data),cap=c.error?null:record(c.data),institutional=i.error?null:record(i.data),can=(key:string)=>cap?.[key]===true;
 if(!d||!cap)return <section className="wrap section"><h1>Expanded operations unavailable</h1><p>Live verified staff access and specific permissions are required.</p><Link href="/account/security">Account security</Link></section>;
 const list=(key:string,fields:string[],max=30)=>bounded(d[key],fields,max);
 const readiness=catalogueReadiness(d.intakes,d.specs,cap);
 return <section className="wrap section"><Link href="/admin">← Operations overview</Link><h1>Catalogue, access & fulfillment.</h1><p>Isolated synthetic development. Publication, external dispatch, commercial checkout and supplier contracts remain disabled.</p>
 {notice==="recorded"&&<p role="status">Development operation recorded.</p>}{notice==="failed"&&<p role="alert">Operation rejected or unavailable. Check authorization and record state.</p>}
 <div className="account-grid">
 {(can("catalogue_submit")||can("catalogue_review"))&&<section className="panel"><h2>Catalogue evidence</h2><p><Link href="/admin/evidence">Open private evidence register</Link></p>{can("catalogue_submit")&&<Command operation="catalogue.draft" label="Create synthetic product draft"><Options items={list("categories",["id","name"])} name="category" label="Category" display="name"/><Options items={list("brands",["id","name"])} name="brand" label="Brand" display="name"/><Options items={list("warranties",["id","issuer_kind","term_days"])} name="warranty" label="Warranty" display="issuer_kind"/><label>Product name<input name="name" placeholder="Synthetic accessory" required maxLength={120}/></label><label>SKU<input name="sku" placeholder="SYNTHETIC-ACCESSORY" required maxLength={58}/></label><Evidence/></Command>}
 <p><strong>Publication blocked.</strong> Synthetic approval is not supplier qualification, product verification, media rights, compatibility validation or permission to sell.</p>
 {!readiness?<p>Catalogue review information is unavailable or inconsistent. Review controls withheld.</p>:<>
 {readiness.truncated&&<p>Bounded view: more records or specifications exist beyond this page. This is not a complete catalogue assessment.</p>}
 {!readiness.rows.length&&<p>No governed drafts.</p>}
 {readiness.rows.map(({intake:r,specs,specificationMessage,reviewMessage,action})=><div key={r.id}>
  <h3>{r.name}</h3><p>{r.sku} · {r.status.replaceAll("_"," ")}</p>
  <p>{specificationMessage}</p><p>{reviewMessage}</p>
  {specs.map(s=><div key={s.code}><p>{s.code} ({s.kind}): {s.value??"Missing"}</p>
   {can("catalogue_submit")&&r.madeByYou&&r.status==="draft"&&<Command operation="catalogue.spec" subject={r.variant} label="Save specification"><input type="hidden" name="code" value={s.code}/><label>Specification value<input name="value" required maxLength={250}/></label><Evidence/></Command>}
  </div>)}
  {action==="submit"&&<Command operation="catalogue.submit" subject={r.id} label="Submit for evidence review"/>}
  {action==="review"&&<Command operation="catalogue.review" subject={r.id} label="Approve reviewed draft"><Evidence/></Command>}
 </div>)}</>}</section>}
 {can("roles_manage")&&<section className="panel"><h2>Governed warehouse access</h2><Command operation="warehouse.propose" label="Propose warehouse assignment"><Options items={list("governed_staff",["id"])} name="subject" label="Governed staff ID" display="id"/><Options items={list("locations",["id","name"])} name="warehouse" label="Warehouse" display="name"/><Evidence/></Command>
 {list("warehouse_requests",["id","user_id","warehouse","status"]).map(r=><div key={val(r,"id")}><p>{val(r,"user_id")} · {val(r,"warehouse")} · {val(r,"status")}</p>{r.status==="pending"&&<>{r.made_by_you===false&&<Command operation="warehouse.approve" subject={val(r,"id")} label="Approve warehouse assignment"/>}<Command operation="warehouse.cancel" subject={val(r,"id")} label="Cancel or reject assignment"/></>}</div>)}
 {list("assignments",["id","warehouse_id","warehouse"]).map(r=><div key={val(r,"id")+val(r,"warehouse_id")}><p>{val(r,"id")} · {val(r,"warehouse")}</p><Command operation="warehouse.revoke" subject={val(r,"id")} label="Revoke warehouse access"><input type="hidden" name="warehouse" value={val(r,"warehouse_id")}/></Command></div>)}
 <h3>Pending staff appointments</h3>{bounded(institutional?.appointments,["id","user_id","role_code","status"]).filter(r=>r.status==="pending").map(r=><div key={val(r,"id")}><p>{val(r,"user_id")} · {val(r,"role_code")}</p><Command operation="identity.cancel" subject={val(r,"id")} label="Cancel or reject appointment"/></div>)}</section>}
 {can("fulfillment_manage")&&<section className="panel"><h2>Simulated fulfillment</h2>{!list("ready_items",["id","sku","method","warehouse","remaining"]).length&&<p>No eligible captured orders in assigned warehouses.</p>}{list("ready_items",["id","sku","method","warehouse","remaining"]).map(r=><div key={val(r,"id")}><h3>{val(r,"sku")} · {val(r,"warehouse")}</h3><p>{val(r,"method")} · {val(r,"remaining")} remaining</p><Command operation="fulfillment.dispatch" subject={val(r,"id")} label="Record simulated dispatch"><label>Quantity<input name="qty" type="number" min="1" max={Math.min(100,Number(val(r,"remaining")))} required defaultValue="1"/></label></Command></div>)}
 {list("shipments",["id","sku","qty","status","warehouse"]).map(r=><div key={val(r,"id")}><p>{val(r,"sku")} · {val(r,"qty")} · {val(r,"status")}</p>{["dispatched","exception"].includes(val(r,"status"))&&<Command operation="fulfillment.status" subject={val(r,"id")} label="Record shipment state"><label>Next state<select name="target">{r.status==="exception"?<option value="dispatched">Resume simulated dispatch</option>:<><option value="delivered">Delivered or picked up</option><option value="exception">Exception</option></>}</select></label></Command>}</div>)}</section>}
 {(can("quote_prepare")||can("quote_approve"))&&<section className="panel"><h2>Business quote review</h2>{list("staff_quotes",["id","organization","sku","qty","status"]).map(r=><div key={val(r,"id")}><h3>{val(r,"organization")}</h3><p>{val(r,"sku")} · {val(r,"qty")} · {val(r,"status")}{r.prepared===true?" · "+val(r,"unit_minor")+" kobo/unit":""}</p>{r.status==="requested"&&can("quote_prepare")&&r.prepared===false&&<Command operation="quote.prepare" subject={val(r,"id")} label="Prepare price snapshot"/>}{r.status==="requested"&&can("quote_approve")&&r.prepared===true&&r.made_by_you===false&&<Command operation="quote.approve" subject={val(r,"id")} label="Approve illustrative quote"/>}</div>)}<p>No quote constitutes a payment, credit offer or sales contract.</p></section>}
 </div><p className="small muted">Views are bounded to 30 records and 90 specification rows. All authorization, state and audit checks run in PostgreSQL.</p></section>;
}
