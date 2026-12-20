import {test} from "node:test";
import assert from "node:assert/strict";
import {parseExpansionCommand} from "../lib/expansion-operation.ts";
const id="00000000-0000-4000-8000-000000000001";
function command(operation:string,fields:Record<string,string>){const f=new FormData();for(const [k,v] of Object.entries({operation,request_key:id,reason:"Synthetic test",...fields}))f.set(k,v);return parseExpansionCommand(f)}
test("catalogue drafts require synthetic references and canonical identifiers",()=>{
 const fields={category:id,brand:id,warranty:id,name:"Synthetic test cable",sku:"SYNTHETIC-CABLE",evidence:"synthetic-source"};
 assert.ok(command("catalogue.draft",fields));assert.equal(command("catalogue.draft",{...fields,evidence:"actual-supplier"}),null);assert.equal(command("catalogue.draft",{...fields,sku:"TEST"}),null);assert.equal(command("catalogue.publish",{subject:id}),null);
});
test("fulfillment bounds quantities and state; never accepts payment or stock assertions",()=>{
 assert.deepEqual(command("fulfillment.dispatch",{subject:id,qty:"2",paid:"true"})?.payload,{reason:"Synthetic test",subject:id,qty:2});
 assert.equal(command("fulfillment.dispatch",{subject:id,qty:"101"}),null);assert.equal(command("fulfillment.status",{subject:id,target:"paid"}),null);
});
test("business quotes cannot take client-issued prices or credit or checkout",()=>{
 assert.deepEqual(command("quote.request",{organization:id,variant:id,qty:"3",unit_minor:"1"})?.payload,{reason:"Synthetic test",organization:id,variant:id,qty:3});
 assert.ok(command("quote.convert",{subject:id}));assert.equal(command("quote.checkout",{subject:id}),null);assert.equal(command("warehouse.approve",{subject:"bad"}),null);
});
