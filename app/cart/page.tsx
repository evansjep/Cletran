import Link from "next/link";
import { randomUUID } from "node:crypto";
import { requireSession } from "@/lib/session";
import { productsByIds,money } from "@/lib/catalogue";
import { safeItemTotal } from "@/lib/amounts";
import { updateItem,checkout } from "@/app/actions";
export const dynamic="force-dynamic";
const messages:Record<string,string>={added:"Product added to your development cart.",updated:"Cart updated.",failed:"The action failed. Check availability and try again.",invalid:"Invalid request.",unavailable:"Cart is unavailable."};
export default async function Cart({searchParams}:{searchParams:Promise<{notice?:string}>}){
 const {client}=await requireSession();const {notice}=await searchParams;
 const cart=await client.from("carts").select("id,market,status").eq("market","NG").eq("status","open").order("created_at",{ascending:false}).limit(1).maybeSingle();
 const [items,locations]=await Promise.all([cart.data?client.from("cart_items").select("cart_id,variant_id,qty").eq("cart_id",cart.data.id).order("variant_id").limit(101):Promise.resolve({data:[],error:null}),client.from("pickup_locations").select("id,name").eq("market","NG").limit(30)]);
 const products=await productsByIds((items.data??[]).map(i=>i.variant_id));
 const rows=(items.data??[]).map(i=>({i,p:products.data.find(p=>p.variant_id===i.variant_id)}));
 const subtotal=products.state==="ready"&&rows.every(({p})=>p!==undefined)?safeItemTotal(rows.map(({p,i})=>({amount:p!.amount_minor,qty:i.qty,currency:p!.currency}))):null;
 const eligible=subtotal!==null;
 return <section className="wrap section"><p className="eyebrow">CLETRAN SHOP</p><h1>Your cart.</h1>{notice&&messages[notice]?<p className="message" role="status">{messages[notice]}</p>:null}{cart.error||items.error||locations.error?<div className="panel"><p role="status">Cart data unavailable. No order can be placed.</p></div>:!rows.length?<div className="panel"><h2>Your cart is empty</h2><p>Find technology in the development catalogue.</p><Link href="/shop" className="button">Continue shopping</Link></div>:<div className="account-grid"><div className="panel"><h2>Items</h2><ul className="records">{rows.map(({i,p})=><li key={i.variant_id}><div><strong>{p?.name??"Unavailable product"}</strong><p>{p?money(p.amount_minor,p.currency):"Price unavailable"}</p></div><form className="inline-form" action={updateItem}><input type="hidden" name="cart" value={i.cart_id}/><input type="hidden" name="variant" value={i.variant_id}/><label>Qty<input aria-label={"Quantity for "+(p?.name??"product")} name="qty" type="number" min="0" max="100" defaultValue={i.qty}/></label><button className="button outline">Update</button></form></li>)}</ul><p className="small muted">Set quantity to zero to remove an item.</p></div><div className="panel"><h2>Order summary</h2><div className="summary"><span>Estimated items total</span><strong>{eligible?money(subtotal!):"Unavailable"}</strong></div><p className="muted">Prices, tax and stock are recalculated by the database. Pickup is synthetic; no real collection or payment.</p>{eligible&&cart.data&&locations.data?.length?<form action={checkout} className="form"><input type="hidden" name="cart" value={cart.data.id}/><input type="hidden" name="request_key" value={randomUUID()}/><label>Development pickup<select name="warehouse" required>{locations.data.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label><button className="button">Reserve simulated order</button></form>:<p>Checkout unavailable until every item and pickup method is eligible.</p>}</div></div>}</section>
}
