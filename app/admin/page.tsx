import Link from "next/link";
import {requireSession} from "@/lib/session";
import {boundedRows,catalogueState,stockState} from "@/lib/staff-read";
export const dynamic="force-dynamic";
export default async function Admin(){
 const {client}=await requireSession();
 const [catalogue,inventory]=await Promise.all([client.rpc("staff_catalogue_read"),client.rpc("staff_inventory_read")]);
 const products=catalogue.error?null:boundedRows(catalogue.data,catalogueState);
 const stock=inventory.error?null:boundedRows(inventory.data,stockState);
 if(!products&&!stock)return <section className="wrap section"><h1>Staff operations unavailable</h1><p role="status">Active staff permissions and a live MFA-verified session are required. No administrative data is displayed.</p><p><Link href="/account/security">Verify your authenticator</Link></p><Link href="/account">Return to account</Link></section>;
 return <section className="wrap section"><Link href="/account" className="back">← Account</Link><h1>Operations overview.</h1><p>Development read-only overview. Each area requires its own live staff permission. Inventory is limited to assigned warehouses.</p><div className="account-grid"><section className="panel"><h2>Catalogue</h2>{products?<><p>{products.rows.length} {products.truncated?"of at least 51":"recorded"} products in this view</p><ul className="records">{products.rows.map(p=><li key={p.id}><strong>{p.name}</strong><span>{p.status.replaceAll("_"," ")}</span></li>)}</ul></>:<p>Catalogue access unavailable.</p>}</section><section className="panel"><h2>Inventory</h2>{stock?<><p>{stock.rows.length} {stock.truncated?"of at least 51":"recorded"} stock positions in assigned warehouses</p><ul className="records">{stock.rows.map(s=><li key={s.warehouse_id+s.variant_id}><div><strong>{s.sku}</strong><p>{s.warehouse_name}</p><p>On hand {s.on_hand} · reserved {s.reserved}</p><p>Quarantined {s.quarantined} · damaged {s.damaged}</p></div><strong>Available {s.available}</strong></li>)}</ul></>:<p>Inventory access unavailable.</p>}</section></div><p className="small muted">This is not a financial dashboard, audit approval, stock editor or production operations control. Counts are bounded read results, not institutional totals.</p></section>
}
