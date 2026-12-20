import {test} from "node:test";
import {strict as assert} from "node:assert";
import {safeItemTotal,snapshotCoherent,formatMinorNGN} from "../lib/amounts.ts";
test("estimates aggregate integer minor units only",()=>assert.equal(safeItemTotal([{amount:500000,qty:2,currency:"NGN"}]),1000000));
test("empty, mixed currency, invalid qty and overflow fail closed",()=>{
 assert.equal(safeItemTotal([]),null);
 for(const line of [{amount:12.5,qty:1,currency:"NGN"},{amount:5,qty:0,currency:"NGN"},{amount:5,qty:101,currency:"NGN"},{amount:5,qty:1,currency:"USD"},{amount:Number.MAX_SAFE_INTEGER,qty:2,currency:"NGN"}])assert.equal(safeItemTotal([line]),null);
});
test("snapshot validates included tax without double charging",()=>{
 const lines=[{amount:500000,qty:2,currency:"NGN",tax:69767}];
 assert.equal(snapshotCoherent(1000000,69767,1000,1001000,lines,"NGN"),true);
 assert.equal(snapshotCoherent(1000000,69767,1000,1070767,lines,"NGN"),false);
 assert.equal(snapshotCoherent(1000000,0,1000,1001000,lines,"NGN"),false);
});

test("exact kobo display at safe-integer boundary",()=>{
 assert.ok(formatMinorNGN(Number.MAX_SAFE_INTEGER).endsWith(".91"));
 assert.ok(formatMinorNGN(1).endsWith(".01"));
 assert.ok(formatMinorNGN(500000).endsWith("5,000.00"));
 assert.equal(formatMinorNGN(100,"USD"),"Price unavailable");
 assert.equal(formatMinorNGN(-1),"Price unavailable");
});
