export const PAGE_SIZE=12;
export const MAX_PAGE=100;
export type SearchField="name"|"sku"|"variant_name";
export type Sort="name"|"price-low"|"price-high";
export type Search = {q:string;field:SearchField;sort:Sort;page:number;valid:boolean};
export function parseSearch(params:Record<string,unknown>):Search {
 const raw=typeof params.q==="string"?params.q.trim():"";
 const valid=(params.q===undefined||typeof params.q==="string")&&raw.length<=80&&!/[\\*%\x00-\x1f\x7f]/.test(raw);
 const field=params.field==="sku"?"sku":params.field==="variant_name"?"variant_name":"name";
 const sort=params.sort==="price-low"?"price-low":params.sort==="price-high"?"price-high":"name";
 const page=typeof params.page==="string"&&/^\d{1,3}$/.test(params.page)?Math.min(MAX_PAGE,Math.max(1,Number(params.page))):1;
 return {q:raw.slice(0,80),field,sort,page,valid};
}
export function likePattern(s:string){return "%"+s.replaceAll("_","\\_")+"%"}
export function pageBounds(page:number){return {from:(page-1)*PAGE_SIZE,to:page*PAGE_SIZE}}
export function shopHref(search:Search, page=search.page, device?:string){
 const p=new URLSearchParams();
 if(search.q)p.set("q",search.q);
 if(search.field!=="name")p.set("field",search.field);
 if(search.sort!=="name")p.set("sort",search.sort);
 if(page!==1)p.set("page",String(page));
 if(device)p.set("device",device);
 return p.size?"/shop?"+p.toString():"/shop";
}
