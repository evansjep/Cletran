import {test} from "node:test";
import assert from "node:assert/strict";
import {parseAssessment,decodeAssessmentQueue,assessmentAction} from "../lib/reconciliation-review.ts";
const id="00000000-0000-4000-8000-000000000001";
function form(operation:string,target:string,reason="synthetic-reason"){
 const f=new FormData();for(const [k,v] of Object.entries({operation,target,reason,request_key:id,subject:id}))f.set(k,v);return f;
}
test("review commands cannot resolve, post or accept client money",()=>{
 const proposal=form("reconciliation.propose","investigate");proposal.set("amount","500");
 assert.deepEqual(parseAssessment(proposal)?.payload,{subject:id,target:"investigate",reason:"synthetic-reason"});
 assert.ok(parseAssessment(form("reconciliation.review","acknowledged")));
 assert.equal(parseAssessment(form("reconciliation.resolve","acknowledged")),null);
 assert.equal(parseAssessment(form("reconciliation.review","paid")),null);
 assert.equal(parseAssessment(form("reconciliation.propose","escalate","real reference")),null);
});
test("assessment state and independent decision controls fail closed",()=>{
 const row={id,currency:"NGN",expected_minor:"500000",observed_minor:"499000",state:"unassessed",disposition:null,made_by_you:false};
 const q={can_make:true,can_check:true,records:[row]};
 const ready=decodeAssessmentQueue(q)!;assert.equal(assessmentAction(ready,ready.records[0]),"propose");
 for(const r of [{...row,state:"resolved"},{...row,expected_minor:500000},{...row,made_by_you:true}])assert.equal(decodeAssessmentQueue({...q,records:[r]}),null);
 assert.equal(decodeAssessmentQueue({...q,records:[row,row]}),null);
 const pending={...row,state:"pending",disposition:"investigate",made_by_you:true};const p=decodeAssessmentQueue({...q,records:[pending]})!;
 assert.equal(assessmentAction(p,p.records[0]),null);
 const other=decodeAssessmentQueue({...q,records:[{...pending,made_by_you:false}]})!;assert.equal(assessmentAction(other,other.records[0]),"review");
 const done=decodeAssessmentQueue({...q,records:[{...pending,state:"acknowledged"}]})!;assert.equal(assessmentAction(done,done.records[0]),null);
});
