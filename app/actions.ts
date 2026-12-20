"use server";
import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { isLocal } from "@/lib/config";
import { requireSession } from "@/lib/session";
import { uuid } from "@/lib/catalogue";
function field(form:FormData,name:string){const value=form.get(name);return typeof value==="string"?value:""}
function email(form:FormData){const e=field(form,"email").trim();return e.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)?e:""}
function password(form:FormData){const p=field(form,"password");return p.length>=12&&p.length<=128?p:""}
function quantity(form:FormData,zero=false){const v=field(form,"qty");return /^\d{1,3}$/.test(v)&&Number(v)>=(zero?0:1)&&Number(v)<=100?Number(v):-1}
export async function signIn(form:FormData){
 if(!isLocal())redirect("/login?notice=local-only");
 const client=await serverClient();const e=email(form),p=password(form);
 if(!client||!e||!p)redirect("/login?notice=invalid");
 const {error}=await client.auth.signInWithPassword({email:e,password:p});
 if(error)redirect("/login?notice=failed");
 redirect("/account");
}
export async function signUp(form:FormData){
 if(!isLocal())redirect("/signup?notice=local-only");
 const client=await serverClient();const e=email(form),p=password(form);
 if(!client||!e||!p)redirect("/signup?notice=invalid");
 // The link targets the fixed loopback callback, never a client-supplied host.
 const {error}=await client.auth.signUp({email:e,password:p,options:{emailRedirectTo:"http://127.0.0.1:3000/auth/confirm"}});
 if(error)redirect("/signup?notice=failed");
 redirect("/login?notice=verify");
}
export async function signOut(){
 if(isLocal()){const c=await serverClient();if(c)await c.auth.signOut()}
 redirect("/login");
}
export async function addItem(form:FormData){
 const variant=field(form,"variant"),q=quantity(form);
 if(!uuid(variant)||q<1)redirect("/shop");
 const {client}=await requireSession();
 const cart=await client.rpc("open_cart");
 if(cart.error||typeof cart.data!=="string"||!uuid(cart.data))redirect("/cart?notice=unavailable");
 const changed=await client.rpc("set_cart_item",{cart:cart.data,variant,quantity:q});
 redirect(changed.error?"/cart?notice=failed":"/cart?notice=added");
}
export async function updateItem(form:FormData){
 const cart=field(form,"cart"),variant=field(form,"variant"),q=quantity(form,true);
 const {client}=await requireSession();
 if(!uuid(cart)||!uuid(variant)||q<0)redirect("/cart?notice=invalid");
 const changed=await client.rpc("set_cart_item",{cart,variant,quantity:q});
 redirect(changed.error?"/cart?notice=failed":"/cart?notice=updated");
}
export async function checkout(form:FormData){
 const cart=field(form,"cart"),warehouse=field(form,"warehouse"),request_key=field(form,"request_key");
 const {client}=await requireSession();
 if(!uuid(cart)||!uuid(warehouse)||!uuid(request_key))redirect("/cart?notice=invalid");
 const result=await client.rpc("reserve_checkout",{cart,warehouse,request_key});
 if(result.error||typeof result.data!=="string"||!uuid(result.data))redirect("/cart?notice=failed");
 redirect("/account?notice=reserved");
}
export async function cancelOrder(form:FormData){
 const order_id=field(form,"order_id");const {client}=await requireSession();
 if(!uuid(order_id))redirect("/account?notice=failed");
 const r=await client.rpc("cancel_order",{order_id});
 redirect(r.error?"/account?notice=failed":"/account?notice=cancelled");
}
