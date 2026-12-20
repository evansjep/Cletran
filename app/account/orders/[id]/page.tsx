import Link from "next/link";
import {notFound} from "next/navigation";
import {requireSession} from "@/lib/session";
import {money,uuid} from "@/lib/catalogue";
import {snapshotCoherent} from "@/lib/amounts";
export const dynamic="force-dynamic";
export default async function OrderDetails({params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!uuid(id))notFound();
 const {client}=await requireSession();
 const order=await client.from("orders").select("id,market,currency,items_minor,tax_minor,delivery_minor,total_minor,status,payment_status,fulfillment_status,created_at").eq("id",id).maybeSingle();
 if(order.error)return <section className="wrap section"><h1>Order record unavailable</h1><Link href="/account">Return to account</Link></section>;
 if(!order.data)notFound();
 const o=order.data;
 const items=await client.from("order_items").select("id,sku_snapshot,name_snapshot,unit_minor,qty,tax_minor").eq("order_id",id).order("id").limit(101);
 const shipments=await client.from("order_shipments").select("id,order_item_id,qty,status,created_at").eq("order_id",id).order("created_at",{ascending:false}).order("id").limit(31);
 const rows=items.data??[];
 const coherent=!items.error&&o.market==="NG"&&o.currency==="NGN"&&snapshotCoherent(o.items_minor,o.tax_minor,o.delivery_minor,o.total_minor,rows.map(i=>({amount:i.unit_minor,qty:i.qty,currency:o.currency,tax:i.tax_minor})),o.currency);
 return <section className="wrap section"><Link className="back" href="/account">← Your account</Link><h1>Order {id.slice(0,8)}</h1><p className="muted">Immutable development order record · No real payment processing.</p><div className="account-grid"><div className="panel"><h2>Purchased items</h2>{!coherent?<p role="status">Complete order snapshot unavailable. No estimated total is substituted.</p>:<ul className="records">{rows.map(i=><li key={i.id}><div><strong>{i.name_snapshot}</strong><p className="small muted">{i.sku_snapshot} · Qty {i.qty}</p><p>{money(i.unit_minor,o.currency)} each</p></div><strong>{money(i.unit_minor*i.qty,o.currency)}</strong></li>)}</ul>}</div><div className="panel"><h2>Recorded total</h2><p>Status: {String(o.status).replaceAll("_"," ")}</p><p>Payment: {o.payment_status}</p><p>Fulfillment: {o.fulfillment_status}</p>{coherent?<dl className="amount-list"><div><dt>Items (tax included)</dt><dd>{money(o.items_minor,o.currency)}</dd></div><div><dt>Included tax</dt><dd>{money(o.tax_minor,o.currency)}</dd></div><div><dt>Delivery</dt><dd>{money(o.delivery_minor,o.currency)}</dd></div><div className="total"><dt>Order total</dt><dd>{money(o.total_minor,o.currency)}</dd></div></dl>:<p>Order totals are unavailable.</p>}</div></div><section className="panel section-gap"><h2>Recorded order activity</h2><p>Created: <time dateTime={o.created_at}>{String(o.created_at).slice(0,10)}</time></p>{shipments.error?<p role="status">Shipment records unavailable.</p>:!shipments.data?.length?<p>No recorded shipments.</p>:<ul className="records">{shipments.data.slice(0,30).map(s=><li key={s.id}><div><strong>{rows.find(i=>i.id===s.order_item_id)?.name_snapshot??"Order item"}</strong><p>Quantity {s.qty} · {s.status}</p></div><time dateTime={s.created_at}>{String(s.created_at).slice(0,10)}</time></li>)}</ul>}{!shipments.error&&(shipments.data?.length??0)>30?<p>Showing the latest 30 shipment records.</p>:null}<p className="small muted">Only recorded activity is shown; no live tracking or delivery estimates.</p><Link href="/account/care">View care records</Link></section></section>
}
