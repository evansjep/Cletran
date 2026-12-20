import {test} from "node:test";
import {strict as assert} from "node:assert";
import {parseSelection,validSpecification,specificationText,bundleDecision} from "../lib/commerce-read.ts";
import {boundedRows,stockState,catalogueState} from "../lib/staff-read.ts";
const id="30000000-0000-4000-8000-000000000001",id2="30000000-0000-4000-8000-000000000002";
test("bounded unique comparison selection excludes malicious/repeated inputs",()=>{
 assert.deepEqual(parseSelection(id+","+id2),[id,id2]);
 for(const bad of [id+","+id,[id,id2],"a",id+",",id+","+id2+","+id+","+id2])assert.equal(parseSelection(bad),null);
});
test("typed specs preserve bigint exactly and boolean false",()=>{
 const s={variant_id:id,code:"capacity",name:"Capacity",unit:"mAh",value_kind:"integer",text_value:null,int_value:"9223372036854775807",bool_value:null};
 assert.ok(validSpecification(s));assert.equal(specificationText(s),"9223372036854775807 mAh");
 assert.equal(validSpecification({...s,int_value:42}),false);
 const b={...s,value_kind:"boolean",unit:null,int_value:null,bool_value:false};
 assert.ok(validSpecification(b));assert.equal(specificationText(b),"No");assert.equal(validSpecification({...b,text_value:"fake"}),false);
});
test("bundle aggregation fails closed and incompatibility takes precedence",()=>{
 assert.equal(bundleDecision(["verified_compatible","verified_compatible"]),"verified_compatible");
 assert.equal(bundleDecision(["verified_compatible","limitations"]),"limitations");
 assert.equal(bundleDecision(["limitations",null]),"unverified");
 assert.equal(bundleDecision([null,"incompatible"]),"incompatible");
 assert.equal(bundleDecision([]),"unverified");
});
test("staff data validation rejects inconsistent stock and unbounded payloads",()=>{
 const stock={warehouse_id:id,warehouse_name:"Local",variant_id:id2,sku:"TEST",on_hand:"9007199254740993",reserved:"1",quarantined:"2",damaged:"0",available:"9007199254740990"};
 assert.equal(stockState(stock),true);assert.equal(stockState({...stock,available:"9007199254740991"}),false);
 assert.equal(stockState({...stock,reserved:1}),false);
 assert.equal(boundedRows(Array(52).fill(stock),stockState),null);
 assert.equal(boundedRows(Array(51).fill(stock),stockState)?.truncated,true);
 assert.equal(catalogueState({id,name:"Fixture",status:"rogue"}),false);
});
