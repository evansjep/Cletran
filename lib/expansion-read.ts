import {uuidPattern} from "./commerce-read.ts";
export type Row=Record<string,unknown>;
export const record=(x:unknown):Row|null=>x&&typeof x==="object"&&!Array.isArray(x)?x as Row:null;
export const val=(r:Row,k:string)=>typeof r[k]==="string"||typeof r[k]==="number"?String(r[k]):"";
export function bounded(x:unknown,keys:string[],max=30):Row[]{
 if(!Array.isArray(x)||x.length>max+1)return [];
 const a=x.map(record);
 if(a.some(r=>!r||keys.some(k=>!val(r,k))||("id" in r&&!uuidPattern.test(val(r,"id")))))return [];
 return (a as Row[]).slice(0,max);
}
