import {specificationText,type Specification} from "@/lib/commerce-read";
export default function Specifications({rows,ready}:{rows:Specification[];ready:boolean}){
 return <section className="panel"><h2>Technical specifications</h2>{!ready?<p role="status">Specification records unavailable.</p>:!rows.length?<p>No specifications published for this variant.</p>:<dl className="amount-list">{rows.map(s=><div key={s.code}><dt>{s.name}</dt><dd>{specificationText(s)}</dd></div>)}</dl>}<p className="small muted">Catalogue-recorded values; source evidence remains internal. Not a product certification.</p></section>
}
