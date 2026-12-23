import {test} from "node:test";
import assert from "node:assert/strict";
import {parseEvidenceCommand,decodeEvidenceQueue,evidenceAction} from "../lib/evidence.ts";
import {decodeCompatibilityBatch} from "../lib/commerce-read.ts";
const uuid=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
const id=uuid(1),variant=uuid(2),device=uuid(3);
function command(operation:string,fields:Record<string,string>){
 const f=new FormData();for(const [k,v] of Object.entries({operation,request_key:id,reason:"synthetic-reason",...fields}))f.set(k,v);return parseEvidenceCommand(f);
}
const source={variant,kind:"source",claim:"manufacturer_reference",reference:"synthetic-source"};
test("source and media references are synthetic and cannot include device or external file paths",()=>{
 assert.deepEqual(command("evidence.create",source)?.payload,{...source,device:null,feature:null,reason:"synthetic-reason"});
 assert.equal(command("evidence.create",{...source,reference:"https://supplier.example/real.pdf"}),null);
 assert.equal(command("evidence.create",{...source,device}),null);
 assert.ok(command("evidence.create",{...source,kind:"media",claim:"illustrative_media"}));
 assert.equal(command("evidence.create",{...source,kind:"media",claim:"licensed"}),null);
});
test("compatibility requires an exact device and recognized feature and synthetic claim",()=>{
 const compatible={...source,kind:"compatibility",claim:"compatible",device,feature:"charging"};
 assert.ok(command("evidence.create",compatible));
 const invalidPatches:Record<string,string>[]=[{device:""},{feature:"all"},{claim:"certified"},{reason:"real reason"}];
 for(const patch of invalidPatches)assert.equal(command("evidence.create",{...compatible,...patch}),null);
 assert.ok(command("evidence.review",{subject:id,decision:"rejected"}));
 assert.equal(command("evidence.review",{subject:id,decision:"paid"}),null);
 assert.ok(command("evidence.revoke",{subject:id}));
 assert.equal(command("evidence.publish",{subject:id}),null);
});
const row={id,variant_id:variant,sku:"SYNTHETIC-SKU",kind:"source",device_id:null,device_model:null,region:null,feature:null,claim:"manufacturer_reference",revision:1,synthetic_reference:"synthetic-source",made_by_you:false,state:"pending"};
const queue={can_make:false,can_check:true,can_compat:true,variants:[],devices:[],records:[row]};
test("queue fails closed for ambiguous duplicate scopes, missing fields, and unauthorized records",()=>{
 assert.equal(evidenceAction(decodeEvidenceQueue(queue)!,decodeEvidenceQueue(queue)!.records[0]),"review");
 for(const r of [{...row,state:"published"},{...row,revision:0},{...row,device_id:device},{...row,made_by_you:"false"}])assert.equal(decodeEvidenceQueue({...queue,records:[r]}),null);
 assert.equal(decodeEvidenceQueue({...queue,records:[row,{...row,id:uuid(8)}]}),null);
 assert.equal(decodeEvidenceQueue({...queue,can_check:false}),null);
 const own=decodeEvidenceQueue({...queue,records:[{...row,made_by_you:true}]})!;
 assert.equal(evidenceAction(own,own.records[0]),null);
 for(const state of ["rejected","revoked"]){const q=decodeEvidenceQueue({...queue,records:[{...row,state}]})!;assert.equal(evidenceAction(q,q.records[0]),null)}
 const approved=decodeEvidenceQueue({...queue,records:[{...row,state:"approved"}]})!;
 assert.equal(evidenceAction(approved,approved.records[0]),"revoke");
});
test("batch compatibility decoder maps only an exact bounded sequence",()=>{
 const rows=[{variant,state:"verified_compatible"},{variant:uuid(5),state:"unverified"}];
 assert.deepEqual(decodeCompatibilityBatch(rows,[variant,uuid(5)]),["verified_compatible","unverified"]);
 assert.equal(decodeCompatibilityBatch([...rows].reverse(),[variant,uuid(5)]),null);
 assert.equal(decodeCompatibilityBatch(rows.slice(0,1),[variant,uuid(5)]),null);
 assert.equal(decodeCompatibilityBatch([{variant,state:"approved"}],[variant]),null);
});
