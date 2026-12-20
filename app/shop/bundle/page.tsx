import Link from "next/link";
import {devices,productsByIds,compatibility,compatibilityLabels,money} from "@/lib/catalogue";
import {parseSelection,bundleDecision,compatibilityExplanation} from "@/lib/commerce-read";
import {safeItemTotal} from "@/lib/amounts";
export const dynamic="force-dynamic";
export default async function Bundle({searchParams}:{searchParams:Promise<{items?:string;device?:string}>}){
 const {items,device}=await searchParams;const ids=parseSelection(items);const registry=await devices();
 const records=ids?.length?await productsByIds(ids):null;
 const products=ids?.map(id=>records?.data.find(p=>p.variant_id===id))??[];
 if(!ids||ids.length<2||records?.state!=="ready"||products.some(p=>!p))return <section className="wrap section"><h1>Review a technology set.</h1><p>Choose two or three published products first. No set has been created.</p><Link href="/shop">Return to catalogue</Link></section>;
 const validDevice=typeof device==="string"&&registry.data.some(d=>d.id===device);
 const states=validDevice?await Promise.all(ids.map(id=>compatibility(id,device))):[];
 const summary=bundleDecision(states);
 const total=safeItemTotal(products.map(p=>({amount:p!.amount_minor,qty:1,currency:p!.currency})));
 return <section className="wrap section"><Link href={"/shop/compare?items="+ids.join(",")} className="back">← Comparison</Link><h1>Review a technology set.</h1><p>Individual charging review only. This does not prove that accessories work together, nor reserve stock or create a bundle offer.</p><form className="panel form"><input type="hidden" name="items" value={ids.join(",")}/><label>Select device<select name="device" defaultValue={validDevice?device:""}><option value="">Choose device</option>{registry.data.map(d=><option key={d.id} value={d.id}>{d.model} · {d.region}</option>)}</select></label><button className="button outline" disabled={registry.state!=="ready"}>Review charging</button></form>{validDevice?<p role="status" className="panel">{compatibilityLabels[summary]} — individual charging evidence only.</p>:<p>Select a device to evaluate the recorded charging evidence.</p>}<div className="compare-grid">{products.map((p,i)=><article key={p!.variant_id} className="panel"><h2>{p!.variant_name}</h2><p>{p!.sku}</p><p>{money(p!.amount_minor,p!.currency)}</p><p>{validDevice?(states[i]?compatibilityLabels[states[i]!]: "Evidence unavailable"):"Not checked"}</p>{validDevice?<p className="small muted">{compatibilityExplanation(states[i])}</p>:null}<Link href={"/shop/"+p!.variant_id}>Product details</Link></article>)}</div><p><strong>Estimated one-of-each total: {total===null?"Unavailable":money(total)}</strong></p><p className="muted">No bundle discount, checkout, fulfillment or joint compatibility is implied.</p></section>
}
