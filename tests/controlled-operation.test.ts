import test from "node:test";
import assert from "node:assert/strict";
import {parseCommand} from "../lib/controlled-operation.ts";
const id="30000000-0000-4000-8000-000000000001",key="30000000-0000-4000-8000-000000000099";
function form(fields:Record<string,string>){const f=new FormData();for(const [k,v] of Object.entries({request_key:key,subject:id,...fields}))f.set(k,v);return f;}
test("care and return typed boundary rejects missing owned identifiers and bad quantity",()=>{
 assert.deepEqual(parseCommand(form({operation:"care.open",target:"warranty",reason:"Synthetic issue"}))?.payload,{kind:"warranty",ownership:id,reason:"Synthetic issue"});
 assert.equal(parseCommand(form({operation:"care.open",target:"warranty",subject:"",reason:"Synthetic issue"})),null);
 assert.equal(parseCommand(form({operation:"return.request",qty:"1.5",reason:"Synthetic return"})),null);
 assert.equal(parseCommand(form({operation:"return.request",qty:"100001",reason:"Synthetic return"})),null);
});
test("limited staff commands and balanced integer simulation",()=>{
 assert.equal(parseCommand(form({operation:"catalogue.transition",target:"published",reason:"Synthetic"})),null);
 assert.equal(parseCommand(form({operation:"inventory.inspect",target:"other",reason:"Synthetic"})),null);
 const settlement={operation:"finance.settlement",reference:"synthetic-test",gross:"100",fee:"20",net:"80"};
 assert.ok(parseCommand(form(settlement)));
 assert.equal(parseCommand(form({...settlement,net:"81"})),null);
 assert.equal(parseCommand(form({...settlement,reference:"actual-transaction"})),null);
 assert.equal(parseCommand(form({...settlement,gross:"1.0"})),null);
});
