"use client";
import {useState} from "react";
import Link from "next/link";
export default function ComparisonPicker({variants}:{variants:{id:string;label:string}[]}){
 const [selected,setSelected]=useState<string[]>([]);
 return <section className="panel comparison-picker"><h3>Compare products on this page</h3><p className="small muted">Select two or three variants.</p><div className="selection-list">{variants.map(v=><label key={v.id}><input type="checkbox" checked={selected.includes(v.id)} disabled={selected.length===3&&!selected.includes(v.id)} onChange={e=>setSelected(old=>e.target.checked&&old.length<3?[...old,v.id]:old.filter(id=>id!==v.id))}/>{v.label}</label>)}</div>{selected.length>=2?<Link className="button" href={"/shop/compare?items="+selected.join(",")}>Compare {selected.length} products</Link>:<button className="button" disabled>Compare products</button>}</section>
}
