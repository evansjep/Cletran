import { test } from "node:test";
import { strict as assert } from "node:assert";
import { settings } from "../lib/config.ts";
const key="sb_publishable_synthetic-test-only";
const local={CLETRAN_MODE:"local",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:54321",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:key};
test("isolated local stack is permitted",()=>assert.equal(settings(local)?.mode,"local"));
test("hosted URL cannot be used in local write mode",()=>assert.equal(settings({...local,NEXT_PUBLIC_SUPABASE_URL:"https://lmsjrcbifnshsrdsfgdr.supabase.co"}),null));
test("only the designated development project is read-only",()=>{
 assert.equal(settings({...local,CLETRAN_MODE:"development-readonly",NEXT_PUBLIC_SUPABASE_URL:"https://lmsjrcbifnshsrdsfgdr.supabase.co"})?.mode,"development-readonly");
 assert.equal(settings({...local,CLETRAN_MODE:"development-readonly",NEXT_PUBLIC_SUPABASE_URL:"https://other.supabase.co"}),null);
});
test("privileged and malformed keys fail closed",()=>{
 const jwt=(role:string)=>"e30."+Buffer.from(JSON.stringify({role})).toString("base64url")+".synthetic";
 for(const bad of ["sb_secret_synthetic","invalid",jwt("service_role"),jwt("authenticated")])assert.equal(settings({...local,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:bad}),null);
 assert.equal(settings({...local,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:jwt("anon")})?.mode,"local");
});
test("credentials in URL, alternate ports, paths, query and unset config fail closed",()=>{
 for(const bad of ["http://a:b@127.0.0.1:54321","http://127.0.0.1:6543","http://127.0.0.1:54321/api","http://127.0.0.1:54321/?x=1","http://127.0.0.1:54321/#x"])assert.equal(settings({...local,NEXT_PUBLIC_SUPABASE_URL:bad}),null);
 assert.equal(settings({}),null);
});
