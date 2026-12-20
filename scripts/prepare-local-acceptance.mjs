// Disposable CI stack only. Do not use this against a hosted database.
// Service key is held only within this test setup process, never in app config.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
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
sql("set role authenticated; set request.jwt.claims='{\"sub\":\"00000000-0000-4000-8000-000000000003\",\"role\":\"authenticated\",\"aal\":\"aal2\",\"session_id\":\"00000000-0000-4000-8000-000000000013\"}'; select clt.ship_item('"+item+"',1,'signed-fixture-ship');");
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
sql("delete from auth.sessions where id='00000000-0000-4000-8000-000000000013'");
assert.throws(()=>scoped("select api.staff_catalogue_read()"));
assert.throws(()=>scoped("select api.staff_inventory_read()"));
console.log("PASS: published typed specs, hidden source/draft exclusion, signed staff AAL1 denial, synthetic AAL2 permission and warehouse scope, role revocation.");

console.log("PASS: 14 local synthetic published variants available for paginated browser acceptance (no added stock).");
assert.ok(process.env.GITHUB_ENV,"CI-only environment contract");
console.log("::add-mask::"+key);
appendFileSync(process.env.GITHUB_ENV,"CLETRAN_MODE=local\nNEXT_PUBLIC_SUPABASE_URL="+url+"\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="+key+"\n");
