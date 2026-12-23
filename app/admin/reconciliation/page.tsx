import Link from "next/link";
import {randomUUID} from "node:crypto";
import {requireSession} from "@/lib/session";
import {submitAssessment} from "@/app/reconciliation-actions";
import {decodeAssessmentQueue,assessmentAction,dispositions} from "@/lib/reconciliation-review";
export const dynamic="force-dynamic";
const label=(s:string)=>s.replaceAll("_"," ");
export default async function ReconciliationPage({searchParams}:{searchParams:Promise<{notice?:string}>}){
 const {client}=await requireSession();const {notice}=await searchParams;
 const result=await client.rpc("reconciliation_assessment_queue");const q=result.error?null:decodeAssessmentQueue(result.data);
 return <section className="wrap section"><Link href="/admin">← Operations overview</Link><h1>Reconciliation assessments.</h1><p>Review synthetic settlement discrepancies using maker–checker controls. This workflow cannot resolve a financial exception, post a settlement, move money or alter an order.</p>
 {notice==="recorded"&&<p role="status">Synthetic assessment recorded. Financial exception remains open.</p>}{(notice==="failed"||notice==="invalid")&&<p role="alert">Assessment rejected or unavailable. Check permissions and current state.</p>}
 {!q?<div className="panel"><h2>Assessment queue unavailable</h2><p>Live authorized finance access and a valid queue are required.</p></div>:<section className="panel evidence-section"><h2>Unresolved synthetic settlement exceptions</h2>
 {q.truncated&&<p role="status">Bounded view — additional exceptions may exist.</p>}{!q.records.length&&<p>No eligible synthetic settlement exceptions in this view.</p>}
 <div className="evidence-grid">{q.records.map(r=>{const action=assessmentAction(q,r);return <article className="evidence-record" key={r.id}><h3>Exception {r.id.slice(0,8)}</h3><dl><dt>Expected (NGN kobo)</dt><dd>{r.expected_minor??"Unavailable"}</dd><dt>Observed (NGN kobo)</dt><dd>{r.observed_minor??"Unavailable"}</dd><dt>Assessment</dt><dd>{label(r.state)}</dd><dt>Disposition</dt><dd>{r.disposition?label(r.disposition):"Not recorded"}</dd><dt>Financial state</dt><dd>Open</dd></dl>
 {action&&<form action={submitAssessment} className="operation-form"><fieldset><legend>{action==="propose"?"Propose investigation":"Independent review"}</legend><input type="hidden" name="operation" value={"reconciliation."+action}/><input type="hidden" name="subject" value={r.id}/><input type="hidden" name="request_key" value={randomUUID()}/><label>{action==="propose"?"Investigation disposition":"Review decision"}<select name="target">{(action==="propose"?dispositions:["acknowledged","rejected"]).map(t=><option key={t} value={t}>{label(t)}</option>)}</select></label><label>Synthetic reason reference<input name="reason" required maxLength={90} placeholder="synthetic-investigation"/></label><button className="button outline">{action==="propose"?"Propose assessment":"Record independent review"}</button></fieldset></form>}
 {r.made_by_you&&r.state==="pending"&&<p className="small muted">A distinct reconciliation reviewer must assess this proposal.</p>}</article>})}</div></section>}
 <p className="small muted">An acknowledged or rejected assessment never changes the underlying settlement exception. Actual statement correction and financial remediation require separate authority.</p></section>;
}
