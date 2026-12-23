import Link from "next/link";
import {randomUUID} from "node:crypto";
import type {ReactNode} from "react";
import {requireSession} from "@/lib/session";
import {submitEvidence} from "@/app/evidence-actions";
import {decodeEvidenceQueue,evidenceAction,claims,type Kind} from "@/lib/evidence";
import {FEATURES,featureLabels} from "@/lib/commerce-read";
export const dynamic="force-dynamic";
const titles:Record<Kind,string>={source:"Source",media:"Media",compatibility:"Compatibility"};
const label=(s:string)=>s.replaceAll("_"," ");
function EvidenceCommand({operation,subject,heading,children,button}:{operation:string;subject?:string;heading:string;children?:ReactNode;button:string}){
 return <form className="operation-form" action={submitEvidence}><fieldset><legend>{heading}</legend>
 <input type="hidden" name="operation" value={operation}/><input type="hidden" name="request_key" value={randomUUID()}/>{subject&&<input type="hidden" name="subject" value={subject}/>}
 {children}<label>Synthetic reason reference<input name="reason" pattern="synthetic-[A-Za-z0-9_\-]{1,80}" maxLength={90} required placeholder="synthetic-review-note"/></label><button className="button outline">{button}</button></fieldset></form>;
}
export default async function EvidencePage({searchParams}:{searchParams:Promise<{notice?:string}>}){
 const {client}=await requireSession();const {notice}=await searchParams;
 const result=await client.rpc("catalogue_evidence_queue");const q=result.error?null:decodeEvidenceQueue(result.data);
 return <section className="wrap section"><Link href="/admin">← Operations overview</Link><h1>Catalogue evidence register.</h1>
 <p>Isolated synthetic records only. This register does not certify source authenticity, image rights, compatibility, safety or permission to publish.</p>
 {notice==="recorded"&&<p role="status">Synthetic evidence operation recorded.</p>}{(notice==="failed"||notice==="invalid")&&<p role="alert">Operation rejected or unavailable. Check permissions and current evidence version.</p>}
 {!q?<div className="panel"><h2>Evidence register unavailable</h2><p>Live authorized staff access and a complete, valid queue are required.</p></div>:<>
 {q.truncated&&<p role="status">Bounded evidence view. More records may exist; this is not a complete assessment.</p>}
 {q.can_make&&<section className="panel evidence-section"><h2>Record a new version</h2>{!q.variants.length?<p>No eligible synthetic variants assigned to you.</p>:<div className="evidence-grid">{(["source","media","compatibility"] as const).map(kind=><EvidenceCommand key={kind} operation="evidence.create" heading={titles[kind]} button={"Record "+titles[kind].toLowerCase()+" version"}>
 <input type="hidden" name="kind" value={kind}/><label>Variant<select name="variant" required><option value="">Select assigned variant</option>{q.variants.map(v=><option key={v.id} value={v.id}>{v.sku}</option>)}</select></label>
 {kind==="compatibility"&&<><label>Exact device<select name="device" required><option value="">Select device</option>{q.devices.map(d=><option key={d.id} value={d.id}>{d.model} · {d.region}</option>)}</select></label><label>Feature<select name="feature" required>{FEATURES.map(f=><option key={f} value={f}>{featureLabels[f]}</option>)}</select></label></>}
 <label>Proposed synthetic claim<select name="claim" required>{claims[kind].map(c=><option key={c} value={c}>{label(c)}</option>)}</select></label>
 <label>Synthetic evidence reference<input name="reference" required pattern="synthetic-[A-Za-z0-9_\-]{1,80}" maxLength={90} placeholder="synthetic-fixture-01"/></label>
 </EvidenceCommand>)}</div>}</section>}
 <section className="panel evidence-section"><h2>Current evidence versions</h2>{!q.records.length&&<p>No evidence versions in this view.</p>}<div className="evidence-grid">{q.records.map(r=>{
 const action=evidenceAction(q,r);
 return <article className="evidence-record" key={r.id}><h3>{r.sku} · {titles[r.kind]}</h3><dl><dt>Version</dt><dd>{r.revision}</dd><dt>Review state</dt><dd>{r.state==="approved"?"Approved (synthetic only)":label(r.state)}</dd><dt>Proposed claim</dt><dd>{label(r.claim)}</dd><dt>Reference</dt><dd>{r.synthetic_reference}</dd>{r.feature&&<><dt>Device and feature</dt><dd>{r.device_model} · {r.region} · {featureLabels[r.feature]}</dd></>}</dl>
 {action==="review"&&<EvidenceCommand operation="evidence.review" subject={r.id} heading="Independent synthetic review" button="Record review"><label>Decision<select name="decision"><option value="approved">Approve synthetic review</option><option value="rejected">Reject</option></select></label></EvidenceCommand>}
 {action==="revoke"&&<EvidenceCommand operation="evidence.revoke" subject={r.id} heading="Withdraw synthetic approval" button="Revoke approval"/>}
 {r.made_by_you&&<p className="small muted">Your own version requires an independent checker.</p>}</article>;
 })}</div></section></>}
 <p className="small muted">New versions supersede earlier decisions without deleting history. Publication remains blocked.</p></section>;
}
