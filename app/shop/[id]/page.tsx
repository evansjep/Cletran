import { notFound } from "next/navigation";
import Link from "next/link";
import { productById,devices,compatibility,compatibilityLabels,money,uuid } from "@/lib/catalogue";
import { isLocal } from "@/lib/config";
import { addItem } from "@/app/actions";
export const dynamic="force-dynamic";
export default async function ProductPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{device?:string}>}){
 const {id}=await params;if(!uuid(id))notFound();
 const result=await productById(id);if(result.state!=="ready")return <div className="wrap section"><h1>Catalogue unavailable</h1><Link href="/shop">Return to shop</Link></div>;
 const p=result.data;if(!p)notFound();
 const {device}=await searchParams;const registry=await devices();const models=registry.data;const outcome=typeof device==="string"&&models.some(x=>x.id===device)?await compatibility(id,device):null;
 return <section className="wrap section"><Link href="/shop" className="back">← Catalogue</Link><div className="detail"><div className="product-media detail-media"><span>{p.sku.startsWith("TEST")?"Synthetic fixture · no actual product image":"Image not verified"}</span></div><div><p className="eyebrow">{p.sku}</p><h1>{p.name}</h1><p>{p.variant_name}</p><p className="price">{money(p.amount_minor,p.currency)}</p><p className="muted">Development price; availability is checked transactionally at checkout.</p><form method="get" className="panel form"><label>Check device compatibility<select name="device" defaultValue={models.some(d=>d.id===device)?device:""} disabled={registry.state!=="ready"}><option value="">Choose a device</option>{models.map(d=><option key={d.id} value={d.id}>{d.model} · {d.region}</option>)}</select></label><button className="button outline" disabled={registry.state!=="ready"}>Check compatibility</button>{registry.state!=="ready"?<p role="status">Device registry unavailable.</p>:null}{device?<p role="status">{outcome?compatibilityLabels[outcome]:"No verified result."}</p>:null}</form>{isLocal()?<form action={addItem} className="form"><input type="hidden" name="variant" value={id}/><label>Quantity<input type="number" name="qty" min="1" max="100" defaultValue="1" required/></label><button className="button">Add to development cart</button></form>:<p className="panel">Checkout is disabled outside the isolated local stack.</p>}</div></div></section>
}
