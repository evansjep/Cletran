import Link from "next/link";
import {requireSession} from "@/lib/session";
import {boundedRows,catalogueState,stockState} from "@/lib/staff-read";
export const dynamic="force-dynamic";
export default async function Admin(){
 const {client}=await requireSession();
 const [catalogue,inventory,capabilities]=await Promise.all([client.rpc("staff_catalogue_read"),client.rpc("staff_inventory_read"),client.rpc("staff_capabilities")]);
 const operational=!capabilities.error&&capabilities.data&&typeof capabilities.data==="object"&&Object.values(capabilities.data).some(v=>v===true);
 const cap=capabilities.error||!capabilities.data||typeof capabilities.data!=="object"?{}:capabilities.data as Record<string,unknown>;
 const can=(...keys:string[])=>keys.some(k=>cap[k]===true);
 const products=catalogue.error?null:boundedRows(catalogue.data,catalogueState);
 const stock=inventory.error?null:boundedRows(inventory.data,stockState);
 if(!products&&!stock&&!operational)return <section className="wrap section"><h1>Staff operations unavailable</h1><p role="status">Active staff permissions and a live MFA-verified session are required. No administrative data is displayed.</p><p><Link href="/account/security">Verify your authenticator</Link></p><Link href="/account">Return to account</Link></section>;
 return <section className="wrap section"><Link href="/account" className="back">← Account</Link><h1>Operations overview.</h1><p>Development overview. Each area requires its own live staff permission. Inventory is limited to assigned warehouses.</p>{operational&&<nav aria-label="Staff operation areas" className="operation-links">
 {can("catalogue_submit","catalogue_review","procurement_create","procurement_approve","inventory_receive","inventory_inspect","finance_reconcile")&&<Link className="button" href="/admin/operations">Open controlled operations</Link>}
 {can("roles_manage","procurement_create","procurement_approve","inventory_receive","inventory_inspect","care_manage","refund_request","refund_approve","finance_reconcile")&&<Link className="button outline" href="/admin/governance">Open institutional operations</Link>}
 {can("catalogue_submit","catalogue_review","roles_manage","fulfillment_manage","quote_prepare","quote_approve")&&<Link className="button outline" href="/admin/expansion">Open catalogue, access & fulfillment</Link>}
 {can("catalogue_submit","catalogue_review")&&<Link className="button outline" href="/admin/evidence">Open private evidence register</Link>}
 {can("finance_reconcile","finance_exception_review")&&<Link className="button outline" href="/admin/reconciliation">Open reconciliation assessments</Link>}
 </nav>}<div className="account-grid"><section className="panel"><h2>Catalogue</h2>{products?<><p>{products.rows.length} {products.truncated?"of at least 51":"recorded"} products in this view</p><ul className="records">{products.rows.map(p=><li key={p.id}><strong>{p.name}</strong><span>{p.status.replaceAll("_"," ")}</span></li>)}</ul></>:<p>Catalogue access unavailable.</p>}</section><section className="panel"><h2>Inventory</h2>{stock?<><p>{stock.rows.length} {stock.truncated?"of at least 51":"recorded"} stock positions in assigned warehouses</p><ul className="records">{stock.rows.map(s=><li key={s.warehouse_id+s.variant_id}><div><strong>{s.sku}</strong><p>{s.warehouse_name}</p><p>On hand {s.on_hand} · reserved {s.reserved}</p><p>Quarantined {s.quarantined} · damaged {s.damaged}</p></div><strong>Available {s.available}</strong></li>)}</ul></>:<p>Inventory access unavailable.</p>}</section></div><p className="small muted">This overview is not an audit approval or production operations control. Counts are bounded read results, not institutional totals.</p></section>
}
