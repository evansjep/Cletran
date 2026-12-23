// Disposable CI stack only. Do not use this against a hosted database.
// Service key is held only within this test setup process, never in app config.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { createHmac,randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";
const state=JSON.parse(execFileSync("node_modules/.bin/supabase",["status","-o","json"],{encoding:"utf8"}));
const url=state.API_URL;
assert.equal(url,"http://127.0.0.1:54321");
const key=state.PUBLISHABLE_KEY||state.ANON_KEY;
const service=state.SECRET_KEY||state.SERVICE_ROLE_KEY;
assert.ok(key&&service);
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const control=createClient(url,service,options);
const password="SyntheticAcceptance-Local-Only-2026!";
const make=async(email)=>{
 const {data,error}=await control.auth.admin.createUser({email,password,email_confirm:true});
 assert.ok(!error&&data.user,"Local synthetic identity creation failed");
 return data.user.id;
};
const emailA="api-a@example.invalid",emailB="api-b@example.invalid",emailBrowser="browser-a@example.invalid";
const aId=await make(emailA);await make(emailB);await make(emailBrowser);
const cId=await make("api-c-readonly@example.invalid");
const user=async(email)=>{
 const c=createClient(url,key,options);
 const login=await c.auth.signInWithPassword({email,password});
 assert.ok(!login.error&&login.data.session,"Local signed login failed");
 return {c,api:c.schema("api"),token:login.data.session.access_token};
};
const a=await user(emailA),b=await user(emailB),c=await user("api-c-readonly@example.invalid"),anon=createClient(url,key,options).schema("api");
async function ok(p){const r=await p;assert.equal(r.error,null,r.error?.message);return r.data;}
const variant="30000000-0000-4000-8000-000000000001",warehouse="40000000-0000-4000-8000-000000000001";
assert.equal(await ok(a.api.rpc("ensure_session")),aId);await ok(b.api.rpc("ensure_session"));
assert.ok((await anon.rpc("ensure_session")).error,"Anonymous session RPC unexpectedly succeeded");
const cat=await ok(anon.from("catalogue").select("sku"));
assert.deepEqual(cat.map(x=>x.sku),["TEST-CHARGER"]);
const cart=await ok(a.api.rpc("open_cart"));
assert.equal(await ok(a.api.rpc("open_cart")),cart);
await ok(a.api.rpc("set_cart_item",{cart,variant,quantity:1}));
assert.ok((await b.api.rpc("set_cart_item",{cart,variant,quantity:2})).error);
assert.equal((await ok(b.api.from("carts").select("id").eq("id",cart))).length,0);
const args={cart,warehouse,request_key:"synthetic-api-checkout-1"};
const order=await ok(a.api.rpc("reserve_checkout",args));
assert.equal(await ok(a.api.rpc("reserve_checkout",args)),order);
assert.equal((await ok(a.api.from("orders").select("total_minor").eq("id",order)))[0].total_minor,500000);
assert.equal((await ok(b.api.from("orders").select("id").eq("id",order))).length,0);
assert.ok((await b.api.rpc("cancel_order",{order_id:order})).error);
assert.ok((await a.api.from("orders").update({payment_status:"captured"}).eq("id",order)).error);
assert.ok((await a.c.schema("clt").from("payment_attempts").select("id")).error);
await ok(a.api.rpc("cancel_order",{order_id:order}));
// The SQL owner is used only to assemble synthetic organization/fulfillment
// evidence and toggle the explicit local gate. No hosted project or secret.
const dsn="postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const uuid=(v)=>{assert.match(v,/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);return v;};
const sql=(statement)=>execFileSync("psql",["-X","-qAt","-v","ON_ERROR_STOP=1",dsn,"-c",statement],{encoding:"utf8"}).trim();
const org="10000000-0000-4000-8000-000000000099";
sql("insert into clt.organizations(id,name,status) values ('"+org+"','Synthetic signed org','active'); insert into clt.memberships values ('"+org+"','"+uuid(aId)+"','owner',true);");
assert.equal((await ok(a.api.from("organizations").select("id").eq("id",org))).length,1);
assert.equal((await ok(b.api.from("organizations").select("id").eq("id",org))).length,0);
const cart2=await ok(a.api.rpc("open_cart"));
await ok(a.api.rpc("set_cart_item",{cart:cart2,variant,quantity:1}));
const order2=await ok(a.api.rpc("reserve_checkout",{cart:cart2,warehouse,request_key:"synthetic-api-ownership"}));
const ref=uuid(sql("select reference from clt.payment_attempts where order_id='"+uuid(order2)+"'"));
const item=uuid(sql("select id from clt.order_items where order_id='"+uuid(order2)+"'"));
sql("set role service_role; select clt.apply_payment_event('signed-fixture-payment','"+ref+"','success',500000,'NGN');");
sql("set role authenticated; set request.jwt.claims='{\"sub\":\"00000000-0000-4000-8000-000000000003\",\"role\":\"authenticated\",\"aal\":\"aal2\",\"session_id\":\"00000000-0000-4000-8000-000000000013\"}'; select api.submit_expansion_operation('fulfillment.dispatch','11111111-0000-4000-8000-000000000001',jsonb_build_object('subject','"+item+"','qty',1,'reason','Synthetic signed fixture'));");
assert.equal((await ok(a.api.from("ownership").select("id"))).length,1);
assert.equal((await ok(b.api.from("ownership").select("id"))).length,0);
// Owner-only read projections: no service operator, reason or description fields.
const ownership=(await ok(a.api.from("ownership").select("id")))[0].id;
sql("insert into clt.support_cases(user_id,ownership_id,kind,description) values ('"+uuid(aId)+"','"+uuid(ownership)+"','warranty','Synthetic private description'); insert into clt.returns(order_item_id,user_id,qty,reason) values ('"+uuid(item)+"','"+uuid(aId)+"',1,'Synthetic private reason');");
for(const [table,field] of [["customer_care","id"],["customer_returns","id"],["order_shipments","id"]]){
 assert.equal((await ok(a.api.from(table).select(field))).length,1,table);
 assert.equal((await ok(b.api.from(table).select(field))).length,0,table);
 assert.ok((await anon.from(table).select(field)).error,table);
}
assert.ok((await a.api.from("customer_care").select("description")).error);
assert.ok((await a.api.from("customer_returns").select("reason")).error);
assert.ok((await a.api.from("order_shipments").select("operator_id")).error);
assert.ok((await a.api.from("customer_care").update({status:"resolved"}).eq("ownership_id",ownership)).error);
assert.ok((await a.api.rpc("staff_catalogue_read")).error);
assert.ok((await a.api.rpc("staff_inventory_read")).error);
assert.ok((await anon.rpc("staff_catalogue_read")).error);
console.log("PASS: signed care, return and shipment ownership, private field exclusion, no mutation and ordinary customer staff denial.");
const objectPath=uuid(aId)+"/signed-synthetic.pdf";
await ok(control.storage.from("customer-evidence").upload(objectPath,new Blob(["%PDF-1.4 synthetic fixture"],{type:"application/pdf"})));
assert.ok(await ok(a.c.storage.from("customer-evidence").download(objectPath)));
assert.ok((await b.c.storage.from("customer-evidence").download(objectPath)).error,"Other user can read private evidence");

// Real signed direct API calls, including otherwise idempotent commands,
// must be rejected in READ ONLY mode independently of Next.js.
sql("update clt.activation_state set mode='read_only' where singleton");
for(const [name,args] of [["ensure_session",{}],["open_cart",{}],["set_cart_item",{cart:cart2,variant,quantity:1}],["reserve_checkout",{cart:cart2,warehouse,request_key:"synthetic-api-ownership"}],["cancel_order",{order_id:order2}]]){
 const outcome=await a.api.rpc(name,args);
 assert.equal(outcome.error?.code,"42501",name+" direct API not denied in read-only");
}
assert.equal((await c.api.rpc("ensure_session")).error?.code,"42501");
assert.equal(sql("select count(*) from clt.profiles where user_id='"+uuid(cId)+"'"),"0");
assert.equal((await ok(a.api.from("orders").select("id").eq("id",order2))).length,1);
assert.equal((await ok(anon.from("catalogue").select("sku"))).length,1);
assert.ok((await a.c.schema("clt").from("activation_state").update({mode:"synthetic_enabled"})).error);
sql("update clt.activation_state set mode='synthetic_enabled' where singleton");
console.log("PASS: signed direct API writes blocked in read-only mode, new identity profile not created; authorized catalogue/read preserved.");

const ended=await a.c.auth.signOut({scope:"global"});assert.equal(ended.error,null);
const revokedClient=createClient(url,key,{...options,global:{headers:{Authorization:"Bearer "+a.token}}});
const revoked=revokedClient.schema("api");
assert.ok((await revoked.rpc("ensure_session")).error,"Revoked session unexpectedly accepted");
assert.ok((await revoked.rpc("open_cart")).error,"Revoked session mutation unexpectedly accepted");
for(const [table,columns] of [["orders","id"],["carts","id"],["cart_items","cart_id"],["order_items","id"],["ownership","id"],["organizations","id"],["customer_care","id"],["customer_returns","id"],["order_shipments","id"]]){
 const result=await revoked.from(table).select(columns);
 assert.equal(result.error,null,"Revoked read error unexpected: "+table);
 assert.equal(result.data.length,0,"Revoked signed token retained "+table);
}
assert.ok((await revokedClient.storage.from("customer-evidence").download(objectPath)).error,"Revoked signed token retained private evidence");
assert.equal((await ok(revoked.from("catalogue").select("sku"))).length,1);
console.log("PASS: revoked real signed token denied nine private read surfaces and private Storage download; published catalogue survives.");
console.log("PASS: native signed-session API acceptance; catalogue isolation, cart authorization, idempotent checkout, immutable payment status, cross-user order isolation, cancellation and revocation.");
// Additional synthetic, priced but unstocked variants prove paginated reads and
// exact-ID lookup beyond the first 12-item discovery page.
sql(`insert into clt.variants(id,product_id,sku,mpn,variant_name,warranty_policy_id,compatibility_required)
 select ('70000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'20000000-0000-4000-8000-000000000004','TEST-PAGE-'||lpad(i::text,2,'0'),'DEMO-PAGE-'||i,'Synthetic page variant '||i,'20000000-0000-4000-8000-000000000003',false from generate_series(1,13) i;
 insert into clt.prices(variant_id,market,channel,currency,amount_minor,tax_bps,valid_from,valid_until,approved_by)
 select id,'NG','retail','NGN',600000,750,'2020-01-01','2099-01-01','00000000-0000-4000-8000-000000000003' from clt.variants where sku like 'TEST-PAGE-%';
 insert into clt.sales_availability select id,'NG','retail',true from clt.variants where sku like 'TEST-PAGE-%';`);
assert.equal((await ok(anon.from("catalogue").select("sku"))).length,14);
// Actual typed values use string transport for bigint; draft records remain hidden.
sql(`insert into clt.spec_definitions(code,name,value_kind,unit) values
 ('demo_watts','Recorded wattage','integer','W'),('demo_connector','Connector','text',null),('demo_switch','Switch included','boolean',null),('demo_hidden','Unpublished internal field','text',null);
 insert into clt.spec_values(variant_id,spec_code,int_value,source_ref) values
 ('30000000-0000-4000-8000-000000000001','demo_watts',30,'fixture-private-reference'),
 ('70000000-0000-4000-8000-000000000001','demo_watts',18,'fixture-private-reference');
 insert into clt.spec_values(variant_id,spec_code,text_value,source_ref) values
 ('30000000-0000-4000-8000-000000000001','demo_connector','USB-C','fixture-private-reference'),
 ('30000000-0000-4000-8000-000000000002','demo_hidden','Hidden fixture','fixture-private-reference');
 insert into clt.spec_values(variant_id,spec_code,bool_value,source_ref) values
 ('30000000-0000-4000-8000-000000000001','demo_switch',false,'fixture-private-reference');
 insert into clt.warehouses(id,market,name,enabled) values('40000000-0000-4000-8000-000000000099','NG','Synthetic unassigned warehouse',true);
 select clt.move_stock('40000000-0000-4000-8000-000000000099','30000000-0000-4000-8000-000000000001','fixture:second-warehouse','adjustment',2,0,0,0,'40000000-0000-4000-8000-000000000099','synthetic unassigned stock');`);
const specs=await ok(anon.from("product_specifications").select("*"));
assert.equal(specs.length,4);
assert.equal(specs.find(x=>x.variant_id===variant&&x.code==="demo_watts").int_value,"30");
assert.equal(specs.find(x=>x.code==="demo_switch").bool_value,false);
assert.ok(!JSON.stringify(specs).includes("fixture-private-reference"));
assert.equal((await ok(anon.from("product_specifications").select("code").eq("variant_id","30000000-0000-4000-8000-000000000002"))).length,0);
assert.ok((await anon.from("product_specifications").select("source_ref")).error);
// Role and MFA gates at real Data API boundary, with deterministic SQL claims
// only for the positive AAL2 database-policy test (not a signed MFA UI test).
const staffId=await make("api-staff@example.invalid"),staff=await user("api-staff@example.invalid");
await ok(staff.api.rpc("ensure_session"));
sql("insert into clt.staff_roles(user_id,role_code) values ('"+uuid(staffId)+"','catalogue_editor'),('"+uuid(staffId)+"','warehouse_operator');");
sql("insert into clt.warehouse_access values('"+warehouse+"','"+uuid(staffId)+"')");
assert.ok((await staff.api.rpc("staff_catalogue_read")).error);
assert.ok((await staff.api.rpc("staff_inventory_read")).error);
const claims=JSON.stringify({sub:"00000000-0000-4000-8000-000000000003",role:"authenticated",aal:"aal2",session_id:"00000000-0000-4000-8000-000000000013"});
const scoped=(statement)=>sql("set role authenticated; set request.jwt.claims='"+claims+"'; "+statement);
const buyerClaims=JSON.stringify({sub:"00000000-0000-4000-8000-000000000001",role:"authenticated",aal:"aal2",session_id:"00000000-0000-4000-8000-000000000011"});
for(const rpc of ["staff_catalogue_read","staff_inventory_read"])assert.throws(()=>sql("set role authenticated; set request.jwt.claims='"+buyerClaims+"'; select api."+rpc+"()"));
const staffCatalogue=JSON.parse(scoped("select api.staff_catalogue_read()"));
assert.ok(staffCatalogue.some(x=>x.status==="draft"));
const scopedStock=JSON.parse(scoped("select api.staff_inventory_read()"));
assert.ok(scopedStock.length>0&&scopedStock.every(x=>x.warehouse_id===warehouse));
assert.equal(scoped("select count(*) from api.catalogue where sku='TEST-HIDDEN'"),"0");
sql("update clt.staff_roles set active=false where user_id='00000000-0000-4000-8000-000000000003' and role_code='warehouse_operator'");
assert.throws(()=>scoped("select api.staff_inventory_read()"));
sql("update clt.staff_roles set active=true where user_id='00000000-0000-4000-8000-000000000003' and role_code='warehouse_operator'");
sql("delete from clt.warehouse_access where warehouse_id='"+warehouse+"' and user_id='00000000-0000-4000-8000-000000000003'");
assert.equal(JSON.parse(scoped("select api.staff_inventory_read()")).length,0);
sql("insert into clt.warehouse_access values('"+warehouse+"','00000000-0000-4000-8000-000000000003')");

// Positive and negative operations use genuine signed Supabase sessions and
// authentic MFA enrollment. Never use the fixture-only SQL claims for these.
const careEmail="care-browser@example.invalid",careId=await make(careEmail),care=await user(careEmail);
await ok(care.api.rpc("ensure_session"));
const careCart=await ok(care.api.rpc("open_cart"));
await ok(care.api.rpc("set_cart_item",{cart:careCart,variant,quantity:1}));
const careOrder=await ok(care.api.rpc("reserve_checkout",{cart:careCart,warehouse,request_key:"synthetic-care-operations"}));
const careRef=uuid(sql("select reference from clt.payment_attempts where order_id='"+uuid(careOrder)+"'"));
const careItem=uuid(sql("select id from clt.order_items where order_id='"+uuid(careOrder)+"'"));
sql("set role service_role; select clt.apply_payment_event('care-fixture-payment','"+careRef+"','success',500000,'NGN');");
scoped("select api.submit_expansion_operation('fulfillment.dispatch','11111111-0000-4000-8000-000000000002',jsonb_build_object('subject','"+careItem+"','qty',1,'reason','Synthetic care fixture'))");
const careOwnership=(await ok(care.api.from("ownership").select("id")))[0].id;
const command=(operation,payload,request_key=randomUUID())=>({operation,request_key,payload});
const request=command("care.open",{kind:"warranty",ownership:careOwnership,reason:"Synthetic warranty test"});
assert.ok((await b.api.rpc("submit_operation",request)).error);
assert.ok((await anon.rpc("submit_operation",request)).error);
const [createdCase,duplicateCase]=await Promise.all([ok(care.api.rpc("submit_operation",request)),ok(care.api.rpc("submit_operation",request))]);
assert.deepEqual(duplicateCase,createdCase);
assert.equal(sql("select count(*) from clt.support_cases where id='"+uuid(createdCase.id)+"'"),"1");
assert.deepEqual(await ok(care.api.rpc("submit_operation",request)),createdCase);
assert.ok((await care.api.rpc("submit_operation",{...request,payload:{...request.payload,reason:"Changed synthetic payload"}})).error);
const returnRequest=command("return.request",{item:careItem,qty:1,reason:"Synthetic return"});
const returned=await ok(care.api.rpc("submit_operation",returnRequest));
assert.deepEqual(await ok(care.api.rpc("submit_operation",returnRequest)),returned);
assert.ok((await care.api.rpc("submit_operation",command("return.request",returnRequest.payload))).error);
assert.ok((await b.api.rpc("submit_operation",returnRequest)).error);
assert.ok((await care.api.rpc("submit_operation",command("finance.settlement",{order:careOrder,reference:"synthetic-no-permission",currency:"NGN",gross:"500000",fee:"0",net:"500000"}))).error);
assert.ok((await care.api.rpc("staff_finance_queue")).error);
assert.ok((await care.api.rpc("staff_supply_queue")).error);
assert.ok((await care.api.from("operation_receipts").select("*")).error);
console.log("PASS: signed own care and return submission, exact replay, key conflict, quantity cap, cross-user/anonymous/finance denial.");

function syntheticTotp(secret){
 const chars="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";let bits=0,buffer=0;const bytes=[];
 for(const ch of secret.toUpperCase().replace(/=+$/,"")){const n=chars.indexOf(ch);assert.ok(n>=0);buffer=(buffer<<5)|n;bits+=5;if(bits>=8){bits-=8;bytes.push((buffer>>bits)&255);}}
 const timer=Buffer.alloc(8);timer.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
 const mac=createHmac("sha1",Buffer.from(bytes)).update(timer).digest();
 return String((mac.readUInt32BE(mac[mac.length-1]&15)&0x7fffffff)%1000000).padStart(6,"0");
}
const operatorEmail="ops-maker@example.invalid",reviewerEmail="ops-reviewer@example.invalid";
const operatorId=await make(operatorEmail),reviewerId=await make(reviewerEmail);
const operator=await user(operatorEmail),reviewer=await user(reviewerEmail);
await ok(operator.api.rpc("ensure_session"));await ok(reviewer.api.rpc("ensure_session"));
sql("insert into clt.staff_roles(user_id,role_code) values ('"+uuid(operatorId)+"','catalogue_editor'),('"+operatorId+"','warehouse_operator'),('"+operatorId+"','procurement_officer'),('"+operatorId+"','finance_officer'),('"+uuid(reviewerId)+"','qa_officer'),('"+reviewerId+"','catalogue_reviewer'),('"+reviewerId+"','procurement_approver'); insert into clt.warehouse_access values('"+warehouse+"','"+operatorId+"'),('"+warehouse+"','"+reviewerId+"');");
const draft=uuid(sql("select id from clt.products where status='draft' order by id limit 1"));
sql("update clt.products set quality_verified=true where id='"+draft+"'");
const reviewCommand=command("catalogue.transition",{product:draft,target:"under_review",reason:"Synthetic review submission"});
assert.ok((await operator.api.rpc("submit_operation",reviewCommand)).error);
assert.ok((await operator.api.rpc("staff_supply_queue")).error);
async function stepUp(actor){
 const factor=await ok(actor.c.auth.mfa.enroll({factorType:"totp",friendlyName:"Synthetic "+randomUUID()}));
 if(Date.now()%30000>25000)await new Promise(r=>setTimeout(r,31000-Date.now()%30000));
 await ok(actor.c.auth.mfa.challengeAndVerify({factorId:factor.id,code:syntheticTotp(factor.totp.secret)}));
 assert.equal((await ok(actor.c.auth.mfa.getAuthenticatorAssuranceLevel())).currentLevel,"aal2");
 return factor.id;
}
await stepUp(operator);await stepUp(reviewer);
assert.equal((await ok(operator.api.rpc("staff_capabilities"))).catalogue_submit,true);
assert.equal((await ok(operator.api.rpc("staff_capabilities"))).catalogue_review,false);
assert.deepEqual(await ok(operator.api.rpc("submit_operation",reviewCommand)),{status:"under_review"});
assert.deepEqual(await ok(operator.api.rpc("submit_operation",reviewCommand)),{status:"under_review"});
assert.ok((await operator.api.rpc("submit_operation",command("catalogue.transition",{product:draft,target:"approved",reason:"No self authority"}))).error);
assert.ok((await operator.api.rpc("submit_operation",command("catalogue.transition",{product:draft,target:"published",reason:"Not enabled"}))).error);
assert.deepEqual(await ok(reviewer.api.rpc("submit_operation",command("catalogue.transition",{product:draft,target:"approved",reason:"Synthetic quality reviewed"}))),{status:"approved"});
assert.equal(sql("select status from clt.products where id='"+draft+"'"),"approved");
assert.equal((await ok(anon.from("catalogue").select("sku").eq("sku","TEST-HIDDEN"))).length,0);
// Qualified synthetic supplier and two purchase orders, one in an unassigned
// warehouse. No external supplier or financial transaction.
const supplier=randomUUID(),po=randomUUID(),line=randomUUID(),otherPo=randomUUID(),otherLine=randomUUID();
sql("insert into clt.suppliers(id,name,qualification) values('"+supplier+"','Synthetic operations supplier','qualified'); insert into clt.purchase_orders(id,supplier_id,warehouse_id,currency,created_by,status) values ('"+po+"','"+supplier+"','"+warehouse+"','NGN','"+operatorId+"','draft'),('"+otherPo+"','"+supplier+"','40000000-0000-4000-8000-000000000099','NGN','"+operatorId+"','ordered'); insert into clt.po_lines(id,po_id,variant_id,qty,unit_minor) values ('"+line+"','"+po+"','"+variant+"',2,100),('"+otherLine+"','"+otherPo+"','"+variant+"',1,100);");
const submit=command("procurement.transition",{po,target:"submitted",reason:"Synthetic PO"});
await ok(operator.api.rpc("submit_operation",submit));
const approve=command("procurement.transition",{po,target:"approved",reason:"Synthetic approval"});
assert.ok((await operator.api.rpc("submit_operation",approve)).error);
await ok(reviewer.api.rpc("submit_operation",approve));
await ok(operator.api.rpc("submit_operation",command("procurement.transition",{po,target:"ordered",reason:"Synthetic order"})));
const queue=await ok(operator.api.rpc("staff_supply_queue"));
assert.ok(queue.orders.some(x=>x.id===po)&&!queue.orders.some(x=>x.id===otherPo));
assert.ok(queue.lines.some(x=>x.id===line)&&!queue.lines.some(x=>x.id===otherLine));
assert.ok((await operator.api.rpc("submit_operation",command("inventory.receive",{line:otherLine,qty:1}))).error);
const receiptCommand=command("inventory.receive",{line,qty:1});
const [receipt,repeatedReceipt]=await Promise.all([ok(operator.api.rpc("submit_operation",receiptCommand)),ok(operator.api.rpc("submit_operation",receiptCommand))]);
assert.deepEqual(repeatedReceipt,receipt);
assert.deepEqual(await ok(operator.api.rpc("submit_operation",receiptCommand)),receipt);
assert.ok((await operator.api.rpc("submit_operation",command("inventory.receive",{line,qty:2}))).error);
assert.ok((await operator.api.rpc("submit_operation",command("inventory.inspect",{receipt:receipt.id,accepted:true,reason:"Denied same maker"}))).error);
const inspection=command("inventory.inspect",{receipt:receipt.id,accepted:true,reason:"Synthetic independent inspection"});
assert.deepEqual(await ok(reviewer.api.rpc("submit_operation",inspection)),{status:"accepted"});
assert.deepEqual(await ok(reviewer.api.rpc("submit_operation",inspection)),{status:"accepted"});
assert.equal(sql("select ledger_matches from clt.stock_reconciliation where warehouse_id='"+warehouse+"' and variant_id='"+variant+"'"),"t");
assert.ok((await reviewer.api.rpc("staff_finance_queue")).error);
const financeQueue=await ok(operator.api.rpc("staff_finance_queue"));
assert.ok(financeQueue.some(x=>x.id===careOrder));
const mismatch=command("finance.settlement",{order:order2,reference:"synthetic-controlled-mismatch",currency:"NGN",gross:"499000",fee:"0",net:"499000"});
assert.deepEqual(await ok(operator.api.rpc("submit_operation",mismatch)),{status:"exception"});
assert.deepEqual(await ok(operator.api.rpc("submit_operation",mismatch)),{status:"exception"});
assert.equal(sql("select count(*) from clt.settlement_exceptions where provider_ref='settlement:synthetic-controlled-mismatch'"),"1");
assert.equal(sql("select count(*) from clt.settlements where order_id='"+uuid(order2)+"'"),"0");
const settlement=command("finance.settlement",{order:careOrder,reference:"synthetic-controlled-settlement",currency:"NGN",gross:"500000",fee:"1000",net:"499000"});
assert.deepEqual(await ok(operator.api.rpc("submit_operation",settlement)),{status:"matched"});
assert.deepEqual(await ok(operator.api.rpc("submit_operation",settlement)),{status:"matched"});
assert.equal(sql("select count(*) from clt.settlements where order_id='"+careOrder+"'"),"1");
assert.ok((await operator.api.rpc("submit_operation",command("finance.settlement",{...settlement.payload,reference:"synthetic-duplicate-settlement"}))).error);
// Genesis–005T–X: real signed sessions; owner-only local bootstrap for two
// distinct governors, never a hosted or application-level privileged grant.
const inst=(actor,c)=>actor.api.rpc("submit_institutional_operation",c);
const reason="Synthetic institutional validation";
const subject=(operation,id,target)=>command(operation,{subject:id,reason,...(target?{target}:{})});
assert.ok((await care.api.rpc("institutional_queue")).error);
assert.ok((await anon.rpc("institutional_queue")).error);
assert.ok((await care.api.rpc("submit_institutional_operation",subject("return.receive",returned.id))).error);
const proposed=command("supplier.propose",{name:"Synthetic governed supplier",evidence:"synthetic-dossier",reason});
const governed=await ok(inst(operator,proposed));
assert.deepEqual(await ok(inst(operator,proposed)),governed);
assert.ok((await inst(operator,subject("supplier.qualify",governed.id,"qualified"))).error);
const poDraft=command("procurement.draft",{supplier:governed.id,warehouse,variant,qty:2,unit_minor:"100",reason});
assert.ok((await inst(operator,poDraft)).error);
await ok(inst(reviewer,subject("supplier.qualify",governed.id,"qualified")));
assert.ok((await inst(operator,command("procurement.draft",{...poDraft.payload,warehouse:"40000000-0000-4000-8000-000000000099"}))).error);
const newPO=await ok(inst(operator,poDraft));
assert.deepEqual(await ok(inst(operator,poDraft)),newPO);
assert.equal(sql("select status from clt.purchase_orders where id='"+uuid(newPO.id)+"'"),"draft");
assert.equal(sql("select qty||':'||unit_minor from clt.po_lines where po_id='"+uuid(newPO.id)+"'"),"2:100");
await ok(inst(reviewer,subject("supplier.qualify",governed.id,"suspended")));
assert.ok((await inst(operator,command("procurement.draft",poDraft.payload))).error);
const receiving=subject("return.receive",returned.id);
assert.deepEqual(await ok(inst(operator,receiving)),{status:"received"});
assert.deepEqual(await ok(inst(operator,receiving)),{status:"received"});
assert.ok((await inst(operator,subject("return.inspect",returned.id,"accepted"))).error);
const inspecting=subject("return.inspect",returned.id,"accepted");
assert.deepEqual(await ok(inst(reviewer,inspecting)),{status:"restocked"});
assert.deepEqual(await ok(inst(reviewer,inspecting)),{status:"restocked"});
assert.equal(sql("select ledger_matches from clt.stock_reconciliation where warehouse_id='"+warehouse+"' and variant_id='"+variant+"'"),"t");
sql("insert into clt.staff_roles(user_id,role_code) values ('"+reviewerId+"','finance_approver'),('"+reviewerId+"','care_agent')");
const refund=subject("refund.request_return",returned.id);
const refundValue=await ok(inst(operator,refund));
assert.deepEqual(await ok(inst(operator,refund)),refundValue);
assert.ok((await inst(operator,subject("refund.request_return",returned.id))).error);
assert.ok((await inst(operator,subject("refund.approve_return",refundValue.id))).error);
const approving=subject("refund.approve_return",refundValue.id);
assert.deepEqual(await ok(inst(reviewer,approving)),{status:"approved"});
assert.deepEqual(await ok(inst(reviewer,approving)),{status:"approved"});
assert.equal(sql("select count(*) from clt.postings where source_key='refund:"+uuid(refundValue.id)+"'"),"0");
assert.equal(sql("select status from clt.refunds where id='"+uuid(refundValue.id)+"'"),"approved");
assert.ok((await inst(reviewer,subject("care.transition",createdCase.id,"closed"))).error);
await ok(inst(reviewer,subject("care.transition",createdCase.id,"review")));
await ok(inst(reviewer,subject("care.transition",createdCase.id,"resolved")));
const governorEmails=["governor-one@example.invalid","governor-two@example.invalid","nominee@example.invalid"];
const [g1Id,g2Id,nomineeId]=await Promise.all(governorEmails.map(make));
const [g1,g2,nominee]=await Promise.all(governorEmails.map(user));
for(const actor of [g1,g2,nominee])await ok(actor.api.rpc("ensure_session"));
const g1Factor=await stepUp(g1),g2Factor=await stepUp(g2),nomineeFactor=await stepUp(nominee);
sql("insert into clt.staff_roles(user_id,role_code) values ('"+uuid(g1Id)+"','security_admin'),('"+uuid(g2Id)+"','security_admin'); insert into clt.staff_identity_bindings(user_id,factor_id,status) values ('"+g1Id+"','"+uuid(g1Factor)+"','active'),('"+g2Id+"','"+uuid(g2Factor)+"','active')");
const appointment=command("identity.propose",{user:nomineeId,factor:nomineeFactor,role:"catalogue_editor",evidence:"synthetic-appointment",reason});
assert.ok((await inst(nominee,appointment)).error);
assert.equal((await ok(nominee.api.rpc("staff_capabilities"))).catalogue_submit,false);
const pending=await ok(inst(g1,appointment));
assert.deepEqual(await ok(inst(g1,appointment)),pending);
assert.ok((await inst(g1,subject("identity.approve",pending.id))).error);
await ok(inst(g2,subject("identity.approve",pending.id)));
assert.equal((await ok(nominee.api.rpc("staff_capabilities"))).catalogue_submit,true);
// A signed AAL2 session using a different verified factor is not governed.
const alternateFactor=await stepUp(nominee);
assert.notEqual(alternateFactor,nomineeFactor);
assert.equal((await ok(nominee.api.rpc("staff_capabilities"))).catalogue_submit,false);
await ok(inst(g1,subject("identity.suspend",nomineeId)));
assert.equal((await ok(nominee.api.rpc("staff_capabilities"))).catalogue_submit,false);
assert.ok((await inst(g1,command("identity.propose",appointment.payload))).error);
const recovery=await ok(inst(g1,command("identity.propose",{...appointment.payload,factor:alternateFactor})));
await ok(inst(g2,subject("identity.approve",recovery.id)));
assert.equal((await ok(nominee.api.rpc("staff_capabilities"))).catalogue_submit,true);
// Genesis–005Y–AC: use real signed local actors and preserve the previous
// authority, stock ledger, activation and replay invariants.
const expand=(actor,c)=>actor.api.rpc("submit_expansion_operation",c);
const category="20000000-0000-4000-8000-000000000001",brand="20000000-0000-4000-8000-000000000002",warranty="20000000-0000-4000-8000-000000000003";
sql("insert into clt.required_specs(category_id,spec_code) values ('"+category+"','demo_watts')");
const createDraft=command("catalogue.draft",{category,brand,warranty,name:"Synthetic governed cable",sku:"SYNTHETIC-CABLE-TEST",evidence:"synthetic-intake",reason});
assert.ok((await expand(care,createDraft)).error);
const intake=await ok(expand(operator,createDraft));
assert.deepEqual(await ok(expand(operator,createDraft)),intake);
assert.ok((await expand(operator,subject("catalogue.submit",intake.product))).error);
assert.ok((await operator.api.rpc("submit_operation",command("catalogue.transition",{product:intake.product,target:"under_review",reason}))).error);
const evidenceCommand=command("catalogue.spec",{subject:intake.variant,code:"demo_watts",value:"30",evidence:"synthetic-technical",reason});
assert.ok((await expand(operator,command("catalogue.spec",{...evidenceCommand.payload,value:"not-integer"}))).error);
await ok(expand(operator,evidenceCommand));await ok(expand(operator,subject("catalogue.submit",intake.product)));
assert.ok((await expand(operator,command("catalogue.review",{subject:intake.product,evidence:"synthetic-review",reason}))).error);
await ok(expand(reviewer,command("catalogue.review",{subject:intake.product,evidence:"synthetic-review",reason})));
assert.equal(sql("select status from clt.products where id='"+uuid(intake.product)+"'"),"approved");
assert.equal((await ok(anon.from("catalogue").select("sku").eq("sku","SYNTHETIC-CABLE-TEST"))).length,0);
// 005AE: exact-version synthetic evidence, separate review and revocation.
const evidenceOp=(actor,c)=>actor.api.rpc("submit_evidence_operation",c);
const evReason="synthetic-evidence-assessment";
const sourceDraft=command("evidence.create",{variant:intake.variant,kind:"source",device:null,feature:null,claim:"manufacturer_reference",reference:"synthetic-source-v1",reason:evReason});
assert.ok((await anon.rpc("submit_evidence_operation",sourceDraft)).error);
assert.ok((await care.api.rpc("catalogue_evidence_queue")).error);
assert.ok((await evidenceOp(care,sourceDraft)).error);
assert.ok((await evidenceOp(operator,command("evidence.create",{...sourceDraft.payload,variant}))).error);
assert.ok((await evidenceOp(operator,command("evidence.create",{...sourceDraft.payload,reference:"real-private.pdf"}))).error);
const firstEvidence=await ok(evidenceOp(operator,sourceDraft));
assert.equal(firstEvidence.revision,1);
assert.deepEqual(await ok(evidenceOp(operator,sourceDraft)),firstEvidence);
assert.ok((await evidenceOp(operator,{...sourceDraft,payload:{...sourceDraft.payload,reference:"synthetic-conflict"}})).error);
const checkEvidence=(subject,decision="approved")=>command("evidence.review",{subject,decision,reason:evReason});
assert.ok((await evidenceOp(operator,checkEvidence(firstEvidence.id))).error);
await ok(evidenceOp(reviewer,checkEvidence(firstEvidence.id)));
let currentEvidence=(await ok(reviewer.api.rpc("catalogue_evidence_queue"))).records.find(x=>x.id===firstEvidence.id);
assert.equal(currentEvidence.state,"approved");
assert.equal(currentEvidence.made_by_you,false);
assert.equal(currentEvidence.maker_id,undefined);
const revised=await ok(evidenceOp(operator,command("evidence.create",{...sourceDraft.payload,reference:"synthetic-source-v2"})));
assert.equal(revised.revision,2);
assert.ok((await evidenceOp(reviewer,checkEvidence(firstEvidence.id))).error);
const latestQueue=(await ok(reviewer.api.rpc("catalogue_evidence_queue"))).records;
assert.equal(latestQueue.some(x=>x.id===firstEvidence.id),false);
assert.equal(latestQueue.find(x=>x.id===revised.id).state,"pending");
await ok(evidenceOp(reviewer,checkEvidence(revised.id)));
const withdrawal=command("evidence.revoke",{subject:revised.id,reason:evReason});
assert.equal((await ok(evidenceOp(reviewer,withdrawal))).state,"revoked");
assert.equal((await ok(reviewer.api.rpc("catalogue_evidence_queue"))).records.find(x=>x.id===revised.id).state,"revoked");
const mediaEvidence=await ok(evidenceOp(operator,command("evidence.create",{...sourceDraft.payload,kind:"media",claim:"illustrative_media",reference:"synthetic-media"})));
assert.equal((await ok(evidenceOp(reviewer,checkEvidence(mediaEvidence.id,"rejected")))).state,"rejected");
const featureEvidence=await ok(evidenceOp(operator,command("evidence.create",{...sourceDraft.payload,kind:"compatibility",device:"60000000-0000-4000-8000-000000000003",feature:"charging",claim:"compatible",reference:"synthetic-feature"})));
await ok(evidenceOp(reviewer,checkEvidence(featureEvidence.id)));
assert.equal(await ok(anon.rpc("compatibility",{variant:intake.variant,device:"60000000-0000-4000-8000-000000000003",feature:"charging"})),"unverified");
assert.equal(sql("select count(*) from clt.product_documents where variant_id='"+uuid(intake.variant)+"'"),"0");
assert.equal(sql("select count(*) from clt.product_media where variant_id='"+uuid(intake.variant)+"'"),"0");
assert.equal(sql("select count(*) from clt.compatibility_evidence where variant_id='"+uuid(intake.variant)+"'"),"0");
assert.ok((await operator.api.from("catalogue_evidence_versions").select("*")).error);
const batchDevice="60000000-0000-4000-8000-000000000003";
const batch=await ok(anon.rpc("compatibility_batch",{variants:[variant,intake.variant],device:batchDevice,feature:"charging"}));
assert.deepEqual(batch,[{variant,state:await ok(anon.rpc("compatibility",{variant,device:batchDevice,feature:"charging"}))},{variant:intake.variant,state:"unverified"}]);
assert.ok((await anon.rpc("compatibility_batch",{variants:[variant,variant],device:batchDevice,feature:"charging"})).error);
assert.ok((await anon.rpc("compatibility_batch",{variants:Array(13).fill(variant),device:batchDevice,feature:"charging"})).error);
console.log("PASS: synthetic evidence exact version, distinct review, revocation, supersession, private scope, no public claims, bounded batch compatibility.");

const cancelledAppointment=await ok(inst(g1,command("identity.propose",{...appointment.payload,factor:alternateFactor,role:"warehouse_operator"})));
await ok(expand(g1,subject("identity.cancel",cancelledAppointment.id)));
assert.ok((await inst(g2,subject("identity.approve",cancelledAppointment.id))).error);
const fulfillmentAppointment=await ok(inst(g1,command("identity.propose",{...appointment.payload,factor:alternateFactor,role:"fulfillment_operator"})));
await ok(inst(g2,subject("identity.approve",fulfillmentAppointment.id)));
const accessCommand=command("warehouse.propose",{subject:nomineeId,warehouse,evidence:"synthetic-assignment",reason});
const access=await ok(expand(g1,accessCommand));
assert.ok((await expand(g1,subject("warehouse.approve",access.id))).error);
await ok(expand(g2,subject("warehouse.approve",access.id)));
assert.equal(sql("select count(*) from clt.warehouse_access where warehouse_id='"+warehouse+"' and user_id='"+nomineeId+"'"),"1");
const deliveryCart=await ok(b.api.rpc("open_cart"));
await ok(b.api.rpc("set_cart_item",{cart:deliveryCart,variant,quantity:2}));
const deliveryOrder=await ok(b.api.rpc("reserve_checkout",{cart:deliveryCart,warehouse,request_key:"synthetic-fulfillment-expansion"}));
const deliveryItem=uuid(sql("select id from clt.order_items where order_id='"+uuid(deliveryOrder)+"'"));
const deliveryRef=uuid(sql("select reference from clt.payment_attempts where order_id='"+uuid(deliveryOrder)+"'"));
const dispatch=command("fulfillment.dispatch",{subject:deliveryItem,qty:1,reason});
assert.ok((await expand(nominee,dispatch)).error);
assert.ok((await expand(care,dispatch)).error);
sql("set role service_role; select clt.apply_payment_event('expansion-fulfillment','"+deliveryRef+"','success',1000000,'NGN');");
assert.ok((await ok(nominee.api.rpc("expansion_queue"))).ready_items.some(x=>x.id===deliveryItem));
const firstShipment=await ok(expand(nominee,dispatch));
assert.deepEqual(await ok(expand(nominee,dispatch)),firstShipment);
assert.equal(sql("select status from clt.orders where id='"+deliveryOrder+"'"),"partially_fulfilled");
assert.ok((await expand(nominee,command("fulfillment.dispatch",{subject:deliveryItem,qty:2,reason}))).error);
await ok(expand(nominee,subject("fulfillment.status",firstShipment.id,"exception")));await ok(expand(nominee,subject("fulfillment.status",firstShipment.id,"dispatched")));await ok(expand(nominee,subject("fulfillment.status",firstShipment.id,"delivered")));
assert.ok((await expand(nominee,subject("fulfillment.status",firstShipment.id,"exception"))).error);
await ok(expand(nominee,command("fulfillment.dispatch",{subject:deliveryItem,qty:1,reason})));
assert.equal(sql("select status from clt.orders where id='"+deliveryOrder+"'"),"fulfilled");
assert.equal(sql("select ledger_matches from clt.stock_reconciliation where warehouse_id='"+warehouse+"' and variant_id='"+variant+"'"),"t");
await ok(expand(g1,command("warehouse.revoke",{subject:nomineeId,warehouse,reason})));
assert.ok((await expand(nominee,dispatch)).error);
const restoredAccess=await ok(expand(g1,command("warehouse.propose",accessCommand.payload)));
await ok(expand(g2,subject("warehouse.approve",restoredAccess.id)));
await ok(inst(g1,subject("identity.suspend",nomineeId)));
assert.equal(sql("select count(*) from clt.warehouse_access where user_id='"+nomineeId+"'"),"0");
assert.ok((await nominee.api.rpc("institutional_queue")).error);
assert.equal((await ok(b.api.rpc("business_queue"))).organizations.length,0);
const buyerId=await ok(b.api.rpc("ensure_session"));
const ownerAgain=await user(emailA);
const quoteRequest=command("quote.request",{organization:org,variant,qty:2,reason});
assert.ok((await expand(b,quoteRequest)).error);
sql("insert into clt.memberships values ('"+org+"','"+uuid(buyerId)+"','buyer',true); update clt.channels set enabled=true where code='business'; insert into clt.sales_availability values ('"+variant+"','NG','business',true); insert into clt.prices(variant_id,market,channel,currency,amount_minor,tax_bps,valid_from,valid_until,approved_by) values ('"+variant+"','NG','business','NGN',450000,750,'2020-01-01','2099-01-01','"+operatorId+"'); insert into clt.staff_roles(user_id,role_code) values ('"+operatorId+"','business_quote_editor'),('"+reviewerId+"','business_quote_approver');");
const quote=await ok(expand(b,quoteRequest));
assert.deepEqual(await ok(expand(b,quoteRequest)),quote);
assert.ok((await expand(care,subject("quote.convert",quote.id))).error);
assert.equal((await ok(care.api.rpc("business_queue"))).quotes.length,0);
assert.ok((await expand(reviewer,subject("quote.approve",quote.id))).error);
await ok(expand(operator,subject("quote.prepare",quote.id)));
assert.equal((await ok(b.api.rpc("business_queue"))).quotes.find(x=>x.id===quote.id).unit_minor,null);
assert.ok((await expand(operator,subject("quote.approve",quote.id))).error);
await ok(expand(reviewer,subject("quote.approve",quote.id)));
assert.equal((await ok(b.api.rpc("business_queue"))).quotes.find(x=>x.id===quote.id).unit_minor,"450000");
assert.ok((await expand(b,subject("quote.convert",quote.id))).error);
const convert=subject("quote.convert",quote.id);
assert.equal((await ok(anon.from("catalogue").select("sku,amount_minor").eq("sku","TEST-CHARGER"))).length,1);
assert.ok(!(await ok(anon.from("catalogue").select("sku,amount_minor").eq("sku","TEST-CHARGER"))).some(x=>Number(x.amount_minor)===450000));
assert.equal((await ok(care.api.rpc("business_queue"))).quotes.length,0);
sql("update clt.sales_availability set enabled=false where variant_id='"+variant+"' and market='NG' and channel='business'");
assert.ok((await expand(ownerAgain,convert)).error);
sql("update clt.sales_availability set enabled=true where variant_id='"+variant+"' and market='NG' and channel='business'");
const preparedCart=await ok(expand(ownerAgain,convert));
assert.deepEqual(await ok(expand(ownerAgain,convert)),preparedCart);
assert.ok((await ownerAgain.api.rpc("set_cart_item",{cart:preparedCart.cart,variant,quantity:1})).error);
assert.ok((await ownerAgain.api.rpc("reserve_checkout",{cart:preparedCart.cart,warehouse,request_key:"synthetic-business-blocked"})).error);
assert.equal(sql("select count(*) from clt.orders where cart_id='"+uuid(preparedCart.cart)+"'"),"0");
assert.equal(sql("select qty from clt.cart_items where cart_id='"+preparedCart.cart+"'"),"2");
const expiredQuote=uuid(sql("insert into clt.business_quotes(organization_id,requested_by,status,reviewed_by) values ('"+org+"','"+buyerId+"','quoted','"+reviewerId+"') returning id"));
sql("insert into clt.business_quote_items values ('"+expiredQuote+"','"+variant+"',1); insert into clt.business_quote_terms(quote_id,price_id,variant_id,sku,qty,unit_minor,currency,tax_bps,valid_until,prepared_by) select '"+expiredQuote+"',p.id,p.variant_id,'TEST-CHARGER',1,p.amount_minor,p.currency,p.tax_bps,now()-interval '1 day','"+operatorId+"' from clt.prices p where p.variant_id='"+variant+"' and p.channel='business'");
assert.equal((await ok(ownerAgain.api.rpc("business_queue"))).quotes.find(x=>x.id===expiredQuote).expired,true);
assert.ok((await expand(ownerAgain,subject("quote.convert",expiredQuote))).error);
sql("update clt.memberships set active=false where organization_id='"+org+"' and user_id='"+aId+"'");
assert.ok((await expand(ownerAgain,convert)).error);
assert.equal((await ok(ownerAgain.api.rpc("business_queue"))).quotes.length,0);
assert.equal((await ok(ownerAgain.api.from("cart_items").select("cart_id").eq("cart_id",preparedCart.cart))).length,0);
sql("update clt.memberships set active=true where organization_id='"+org+"' and user_id='"+aId+"'");
const businessBrowserId=await make("business-browser@example.invalid");
const businessBrowser=await user("business-browser@example.invalid");await ok(businessBrowser.api.rpc("ensure_session"));
sql("insert into clt.memberships values ('"+org+"','"+uuid(businessBrowserId)+"','buyer',true)");
assert.ok((await anon.rpc("business_queue")).error);
assert.ok((await care.api.rpc("expansion_queue")).error);
assert.ok((await care.api.from("business_quote_terms").select("*")).error);
console.log("PASS: governed catalogue intake and required typed evidence, two-governor warehouse assignment/revocation, cancellation, signed partial fulfillment and immutable inventory, organization quote price/approval/cart conversion and membership replay denial; no business checkout.");

// 005AG: an investigation assessment is not actual discrepancy closure.
const assess=(actor,c)=>actor.api.rpc("submit_reconciliation_assessment",c);
const settlementException=uuid(sql("select id from clt.settlement_exceptions where provider_ref='settlement:synthetic-controlled-mismatch'"));
const financialBefore=sql("select jsonb_build_array((select count(*) from clt.postings),(select count(*) from clt.settlements),(select count(*) from clt.payment_events),(select count(*) from clt.refunds))");
const assessment=command("reconciliation.propose",{subject:settlementException,target:"request_corrected_statement",reason:"synthetic-investigation"});
assert.ok((await assess(care,assessment)).error);
assert.ok((await anon.rpc("reconciliation_assessment_queue")).error);
assert.ok((await reviewer.api.rpc("reconciliation_assessment_queue")).error);
assert.equal((await ok(assess(operator,assessment))).state,"pending");
assert.deepEqual(await ok(assess(operator,assessment)),{id:settlementException,state:"pending"});
const decision=command("reconciliation.review",{subject:settlementException,target:"acknowledged",reason:"synthetic-independent-assessment"});
assert.ok((await assess(reviewer,decision)).error);
sql("insert into clt.staff_roles(user_id,role_code) values ('"+operatorId+"','reconciliation_reviewer'),('"+reviewerId+"','reconciliation_reviewer')");
assert.equal((await ok(reviewer.api.rpc("staff_capabilities"))).finance_exception_review,true);
assert.ok((await assess(operator,decision)).error);
assert.equal((await ok(assess(reviewer,decision))).state,"acknowledged");
assert.deepEqual(await ok(assess(reviewer,decision)),{id:settlementException,state:"acknowledged"});
assert.equal((await ok(reviewer.api.rpc("reconciliation_assessment_queue"))).records.find(x=>x.id===settlementException).state,"acknowledged");
assert.equal(sql("select count(*) from clt.settlement_exceptions where id='"+settlementException+"' and resolved_at is null"),"1");
assert.equal(sql("select jsonb_build_array((select count(*) from clt.postings),(select count(*) from clt.settlements),(select count(*) from clt.payment_events),(select count(*) from clt.refunds))"),financialBefore);
assert.ok((await assess(reviewer,command("reconciliation.resolve",decision.payload))).error);
assert.ok((await reviewer.api.from("reconciliation_assessments").select("*")).error);
console.log("PASS: distinct reconciliation assessor and checker, replay, immutable investigation record, original discrepancy still open, no financial mutation.");

assert.ok((await inst(operator,subject("identity.suspend",nomineeId))).error);
assert.ok((await ok(operator.api.rpc("institutional_queue"))).exceptions.length>0);
assert.equal((await ok(reviewer.api.rpc("institutional_queue"))).exceptions,undefined);
console.log("PASS: governed staff appointment and suspension, stale-factor recovery denial, supplier qualification, bounded draft PO, return quarantine/inspection, care transitions and simulated refund approvals; no refund posting.");

sql("delete from clt.warehouse_access where warehouse_id='"+warehouse+"' and user_id='"+operatorId+"'");
assert.ok((await operator.api.rpc("submit_operation",receiptCommand)).error);
sql("update clt.staff_roles set active=false where user_id='"+operatorId+"' and role_code='catalogue_editor'");
assert.ok((await evidenceOp(operator,sourceDraft)).error);
assert.ok((await operator.api.rpc("catalogue_evidence_queue")).error);
assert.ok((await operator.api.rpc("submit_operation",reviewCommand)).error);
sql("update clt.activation_state set mode='read_only' where singleton");
assert.equal((await care.api.rpc("submit_operation",request)).error?.code,"42501");
assert.equal((await expand(operator,createDraft)).error?.code,"42501");
assert.equal((await operator.api.rpc("submit_operation",settlement)).error?.code,"42501");
assert.equal((await evidenceOp(operator,sourceDraft)).error?.code,"42501");
assert.equal((await assess(reviewer,decision)).error?.code,"42501");
sql("update clt.activation_state set mode='synthetic_enabled' where singleton");
console.log("PASS: genuine signed AAL2 staff, role/warehouse scope, catalogue review, maker/checker procurement, receipt quarantine and inspection, one settlement, replay and activation denial.");

sql("delete from auth.sessions where id='00000000-0000-4000-8000-000000000013'");
assert.throws(()=>scoped("select api.staff_catalogue_read()"));
assert.throws(()=>scoped("select api.staff_inventory_read()"));
console.log("PASS: published typed specs, hidden source/draft exclusion, signed staff AAL1 denial, synthetic AAL2 permission and warehouse scope, role revocation.");

console.log("PASS: 14 local synthetic published variants available for paginated browser acceptance (no added stock).");
assert.ok(process.env.GITHUB_ENV,"CI-only environment contract");
console.log("::add-mask::"+key);
appendFileSync(process.env.GITHUB_ENV,"CLETRAN_MODE=local\nNEXT_PUBLIC_SUPABASE_URL="+url+"\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="+key+"\n");
