import Link from "next/link";
import {notFound} from "next/navigation";
import {requireSession} from "@/lib/session";
import {productById,uuid} from "@/lib/catalogue";
export const dynamic="force-dynamic";
export default async function OwnershipDetails({params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!uuid(id))notFound();
 const {client}=await requireSession();
 const result=await client.from("ownership").select("id,variant_id,qty,warranty_issuer,warranty_terms,warranty_start,warranty_end").eq("id",id).maybeSingle();
 if(result.error)return <section className="wrap section"><h1>Warranty record unavailable</h1><Link href="/account">Return to account</Link></section>;
 if(!result.data)notFound();
 const record=result.data;
 const product=typeof record.variant_id==="string"?await productById(record.variant_id):null;
 const valid=Number.isSafeInteger(record.qty)&&record.qty>0&&typeof record.warranty_issuer==="string"&&typeof record.warranty_terms==="string"&&typeof record.warranty_start==="string"&&typeof record.warranty_end==="string";
 return <section className="wrap section"><Link className="back" href="/account">← Your account</Link><h1>Warranty record.</h1><p className="muted">Development record · No live repair or protection service.</p><div className="account-grid"><div className="panel"><h2>{product?.data?.name??"Previously fulfilled product"}</h2>{product?.data?<p>{product.data.variant_name} · {product.data.sku}</p>:<p>Current catalogue information is unavailable. The recorded coverage is retained.</p>}{valid?<p>Quantity: {record.qty}</p>:null}</div><div className="panel"><h2>Recorded coverage</h2>{valid?<dl className="amount-list"><div><dt>Issuer</dt><dd>{record.warranty_issuer}</dd></div><div><dt>Starts</dt><dd>{record.warranty_start}</dd></div><div><dt>Ends</dt><dd>{record.warranty_end}</dd></div><div className="terms"><dt>Terms</dt><dd>{record.warranty_terms}</dd></div></dl>:<p role="status">Coverage record is incomplete; do not assume eligibility.</p>}</div></div><p className="section-gap"><Link href="/account/care">View care records</Link></p></section>
}
