import Link from "next/link";
import { cataloguePage,money,devices,compatibilityBatch,compatibilityLabels } from "@/lib/catalogue";
import { parseSearch,shopHref,PAGE_SIZE,MAX_PAGE } from "@/lib/catalogue-query";
import ComparisonPicker from "@/components/comparison-picker";
import Image from "next/image";
export const dynamic="force-dynamic";
export default async function Shop({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams;
 const search=parseSearch(params);
 const [result,registry]=await Promise.all([cataloguePage(search),devices()]);
 const selected=typeof params.device==="string"?registry.data.find(d=>d.id===params.device):undefined;
 const checks=selected?await compatibilityBatch(result.data.map(p=>p.variant_id),selected.id):[];
 return <><section className="shop-hero"><div className="wrap shop-intro"><div><p className="eyebrow">CLETRAN SHOP</p><h1>Find what fits.</h1><p>Explore technology through clear product information and device compatibility.</p></div><Image src="/concept/concept-hero.webp" alt="Concept image of charging accessories" width={850} height={540} className="cover"/></div></section><section className="wrap section"><div className="section-head"><h2>Catalogue</h2><p>{result.state==="ready"?result.data.length+" product variant"+(result.data.length===1?"":"s")+" on this page":"Catalogue connection"}.</p></div>
 <form className="filter catalogue-filter" method="get">
 <label>Search catalogue<input name="q" defaultValue={search.q} placeholder="Product name or SKU" maxLength={80}/></label><label>Search field<select name="field" defaultValue={search.field}><option value="name">Product name</option><option value="sku">SKU</option><option value="variant_name">Variant</option></select></label><label>Sort<select name="sort" defaultValue={search.sort}><option value="name">Name</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></label>
 <label>Check charging compatibility<select name="device" defaultValue={selected?.id??""} disabled={registry.state!=="ready"}><option value="">Choose a device</option>{registry.data.map(d=><option value={d.id} key={d.id}>{d.model} · {d.region}</option>)}</select></label><button className="button" type="submit">Search</button>
 </form>
 {registry.state==="unavailable"?<p role="status" className="small muted">Device registry unavailable; compatibility cannot be determined.</p>:null}
 {params.device&&!selected?<p role="status" className="message">Device not available in this registry. No compatibility claim is made.</p>:null}
 {selected?<p role="status" className="message">Charging compatibility for {selected.model}. Results show evidence on this page, not a list of universally compatible products.</p>:null}
 {!search.valid?<div className="panel" role="status"><h3>Invalid search</h3><p>Use up to 80 characters without wildcard characters.</p><Link href="/shop">Clear search</Link></div>:result.state!=="ready"?<div className="panel" role="status"><h3>{result.state==="unconfigured"?"Local database not configured":"Catalogue not available yet"}</h3><p>{result.state==="unconfigured"?"Connect the local Supabase stack using the repository runbook.":"The approved catalogue schema has not been activated or cannot be reached. No products or prices are invented."}</p></div>:result.data.length===0?<div className="panel"><h3>No products found</h3><p>Try another search or return when products have been published.</p><Link href="/shop">Clear search</Link></div>:<div className="products">{result.data.map((p,i)=><article className="product" key={p.variant_id}><div className="product-media" aria-hidden="true"><span>{p.sku.startsWith("TEST")?"Synthetic fixture":"No product image"}</span></div><div className="product-info"><p className="small muted">{p.sku}</p><h3 id={"product-"+p.variant_id}>{p.name}</h3><p>{p.variant_name}</p><strong>{money(p.amount_minor,p.currency)}</strong>{selected?<p className="compatibility-result small">{checks[i]?compatibilityLabels[checks[i]!]:"No verified result."}</p>:null}<Link href={"/shop/"+p.variant_id+(selected?"?device="+selected.id:"")} className="button outline" aria-describedby={"product-"+p.variant_id}>Product details</Link></div></article>)}</div>}
 {result.state==="ready"&&result.data.length>=2?<ComparisonPicker key={result.data.map(p=>p.variant_id).join(",")} variants={result.data.map(p=>({id:p.variant_id,label:p.sku+" · "+p.variant_name}))}/>:null}
 {result.state==="ready"&&search.valid&&(search.page>1||result.hasNext)?<nav className="pagination" aria-label="Catalogue pages">{search.page>1?<Link className="button outline" href={shopHref(search,search.page-1,selected?.id)}>Previous</Link>:null}<span>Page {search.page}</span>{result.hasNext?<Link className="button outline" href={shopHref(search,search.page+1,selected?.id)}>Next</Link>:null}</nav>:null}
 {search.page===MAX_PAGE&&result.data.length===PAGE_SIZE?<p className="small muted">Refine your search to view additional results.</p>:null}
 </section></>
}
