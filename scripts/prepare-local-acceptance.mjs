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
const user=async(email)=>{
 const c=createClient(url,key,options);
 const login=await c.auth.signInWithPassword({email,password});
 assert.ok(!login.error&&login.data.session,"Local signed login failed");
 return {c,api:c.schema("api"),token:login.data.session.access_token};
};
const a=await user(emailA),b=await user(emailB),anon=createClient(url,key,options).schema("api");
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
const ended=await a.c.auth.signOut({scope:"global"});assert.equal(ended.error,null);
const revoked=createClient(url,key,{...options,global:{headers:{Authorization:"Bearer "+a.token}}}).schema("api");
assert.ok((await revoked.rpc("ensure_session")).error,"Revoked session unexpectedly accepted");
assert.ok((await revoked.rpc("open_cart")).error,"Revoked session mutation unexpectedly accepted");
console.log("PASS: native signed-session API acceptance; catalogue isolation, cart authorization, idempotent checkout, immutable payment status, cross-user order isolation, cancellation and revocation.");
assert.ok(process.env.GITHUB_ENV,"CI-only environment contract");
console.log("::add-mask::"+key);
appendFileSync(process.env.GITHUB_ENV,"CLETRAN_MODE=local\nNEXT_PUBLIC_SUPABASE_URL="+url+"\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="+key+"\n");
