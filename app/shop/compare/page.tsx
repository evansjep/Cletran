import Link from "next/link";
import {productsByIds,specifications,money} from "@/lib/catalogue";
import {parseSelection,specificationText} from "@/lib/commerce-read";
export const dynamic="force-dynamic";
export default async function Compare({searchParams}:{searchParams:Promise<{items?:string}>}){
 const raw=await searchParams;const ids=parseSelection(raw.items);
 const data=ids?.length?await productsByIds(ids):null;
 const products=ids?.map(id=>data?.data.find(p=>p.variant_id===id))??[];
 if(!ids||ids.length<2||data?.state!=="ready"||products.some(p=>!p))return <section className="wrap section"><h1>Compare technology.</h1><p role="status">Choose two or three published variants from the catalogue. Comparison unavailable for invalid or missing selections.</p><Link href="/shop">Return to catalogue</Link></section>;
 const specs=await specifications(ids);const codes=[...new Set(specs.data.map(s=>s.code))];
 return <section className="wrap section"><Link href="/shop" className="back">← Catalogue</Link><h1>Compare technology.</h1><p>Development catalogue · recorded prices and specifications.</p><div className="compare-grid">{products.map(p=><article className="panel" key={p!.variant_id}><h2>{p!.name}</h2><p>{p!.variant_name} · {p!.sku}</p><p className="price">{money(p!.amount_minor,p!.currency)}</p><dl className="amount-list">{codes.map(code=>{const s=specs.data.find(s=>s.code===code&&s.variant_id===p!.variant_id);return <div key={code}><dt>{specs.data.find(x=>x.code===code)?.name??code}</dt><dd>{s?specificationText(s):"Not recorded"}</dd></div>})}</dl>{specs.state!=="ready"?<p>Specifications unavailable.</p>:!codes.length?<p>No published specifications.</p>:null}<Link href={"/shop/"+p!.variant_id}>Product details</Link></article>)}</div><Link className="button outline" href={"/shop/bundle?items="+ids.join(",")}>Review as a technology set</Link></section>
}
