import {test} from "node:test";
import assert from "node:assert/strict";
import {catalogueReadiness} from "../lib/catalogue-readiness.ts";

const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
const intake=(overrides:Record<string,unknown>={})=>({id:id(1),variant:id(2),name:"Synthetic charger",sku:"SYNTHETIC-CHARGER",status:"draft",made_by_you:true,...overrides});
const spec=(overrides:Record<string,unknown>={})=>({variant:id(2),code:"power",value_kind:"integer",value:"65",...overrides});
const maker={catalogue_submit:true,catalogue_review:false};
const checker={catalogue_submit:false,catalogue_review:true};
test("maker sees submission only for typed recorded values, never publication",()=>{
 const x=catalogueReadiness([intake()],[spec(),spec({code:"wireless",value_kind:"boolean",value:"false"})],maker)!;
 assert.equal(x.rows[0].missing,0);assert.equal(x.rows[0].action,"submit");assert.equal(x.rows[0].publication,"blocked");
 for(const bad of [null,"65.5","", "1000000000000"]){
  const row=catalogueReadiness([intake()],[spec({value:bad})],maker)!.rows[0];
  assert.equal(row.missing,1);assert.equal(row.action,null);
 }
});
test("review needs distinct maker and current permission; approval remains synthetic",()=>{
 const pending=intake({status:"under_review",made_by_you:false});
 assert.equal(catalogueReadiness([pending],[spec()],checker)!.rows[0].action,"review");
 assert.equal(catalogueReadiness([pending],[spec()],maker)!.rows[0].action,null);
 assert.equal(catalogueReadiness([{...pending,made_by_you:true}],[spec()],{...maker,catalogue_review:true})!.rows[0].action,null);
 const approved=catalogueReadiness([intake({status:"approved"})],[],checker)!.rows[0];
 assert.equal(approved.missing,null);assert.equal(approved.action,null);assert.equal(approved.publication,"blocked");
});
test("authorization, unexpected statuses and malformed or inconsistent rows fail closed",()=>{
 assert.equal(catalogueReadiness([intake()],[spec()],{}),null);
 assert.equal(catalogueReadiness([intake({status:"published"})],[],maker),null);
 assert.equal(catalogueReadiness([intake({made_by_you:"true"})],[spec()],maker),null);
 assert.equal(catalogueReadiness([intake()],[spec({variant:id(99)})],maker),null);
 assert.equal(catalogueReadiness([intake()],[spec({value:65})],maker),null);
 assert.equal(catalogueReadiness([intake(),intake()],[spec()],maker),null);
 assert.equal(catalogueReadiness([intake()],[spec(),spec()],maker),null);
});
test("sentinel truncation is disclosed and cannot certify missing rows or review",()=>{
 const specs=Array.from({length:91},(_,i)=>spec({code:`spec-${i}`}));
 const x=catalogueReadiness([intake()],specs,maker)!;
 assert.equal(x.truncated,true);assert.equal(x.rows[0].specs.length,90);assert.equal(x.rows[0].missing,null);assert.equal(x.rows[0].action,null);
 assert.equal(catalogueReadiness([intake()],[...specs,spec({code:"extra"})],maker),null);
 const intakes=Array.from({length:31},(_,i)=>intake({id:id(100+i),variant:id(200+i)}));
 const y=catalogueReadiness(intakes,[],maker)!;assert.equal(y.truncated,true);assert.equal(y.rows.length,30);
});
test("no listed requirements is not a positive completeness guarantee",()=>{
 const row=catalogueReadiness([intake()],[],maker)!.rows[0];
 assert.match(row.specificationMessage,/database remains the authority/);assert.equal(row.publication,"blocked");
});
