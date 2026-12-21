import {test} from "node:test";
import assert from "node:assert/strict";
import {parseInstitutionalCommand} from "../lib/institutional-operation.ts";
const id="00000000-0000-4000-8000-000000000001";
const command=(operation:string,values:Record<string,string>)=>{const f=new FormData();for(const [k,v] of Object.entries({operation,request_key:id,reason:"Synthetic test",...values}))f.set(k,v);return parseInstitutionalCommand(f)};
test("institutional appointments reject arbitrary roles and non-synthetic evidence",()=>{
 assert.ok(command("identity.propose",{user:id,factor:id,role:"catalogue_editor",evidence:"synthetic-verified"}));
 assert.equal(command("identity.propose",{user:id,factor:id,role:"security_admin",evidence:"synthetic-verified"}),null);
 assert.equal(command("identity.propose",{user:id,factor:id,role:"catalogue_editor",evidence:"real-id"}),null);
});
test("procurement validates integer cost and quantity, and bounds input",()=>{
 const values={supplier:id,warehouse:id,variant:id,qty:"3",unit_minor:"1200"};
 assert.equal(command("procurement.draft",values)?.payload.qty,3);
 for(const b of [{qty:"0"},{qty:"10001"},{unit_minor:"3.5"},{unit_minor:"0"},{warehouse:"x"}])assert.equal(command("procurement.draft",{...values,...b}),null);
});
test("refund amount is never supplied from browser, and unknown transitions reject",()=>{
 assert.deepEqual(command("refund.request_return",{subject:id,amount_minor:"99999"})?.payload,{reason:"Synthetic test",subject:id});
 assert.equal(command("return.inspect",{subject:id,target:"restocked"}),null);
 assert.equal(command("care.transition",{subject:id,target:"delete"}),null);
 assert.equal(command("refund.complete",{subject:id}),null);
});
