import {uuidPattern} from "./commerce-read.ts";
export type CatalogueState={id:string;name:string;status:string};
export type StockState={warehouse_id:string;warehouse_name:string;variant_id:string;sku:string;on_hand:string;reserved:string;quarantined:string;damaged:string;available:string};
const statuses=["draft","under_review","approved","published","suspended","archived"];
const texts=(x:Record<string,unknown>,keys:string[])=>keys.every(k=>typeof x[k]==="string"&&String(x[k]).length>0);
export function catalogueState(x:unknown):x is CatalogueState{
 if(typeof x!=="object"||x===null)return false;
 const r=x as Record<string,unknown>;return texts(r,["id","name","status"])&&uuidPattern.test(String(r.id))&&statuses.includes(String(r.status));
}
export function stockState(x:unknown):x is StockState{
 if(typeof x!=="object"||x===null)return false;
 const r=x as Record<string,unknown>;
 if(!texts(r,["warehouse_id","warehouse_name","variant_id","sku"])||!uuidPattern.test(String(r.warehouse_id))||!uuidPattern.test(String(r.variant_id)))return false;
 const keys=["on_hand","reserved","quarantined","damaged","available"] as const;
 if(!keys.every(k=>typeof r[k]==="string"&&/^\d{1,19}$/.test(r[k] as string)))return false;
 return BigInt(String(r.on_hand))===BigInt(String(r.reserved))+BigInt(String(r.quarantined))+BigInt(String(r.damaged))+BigInt(String(r.available));
}
export function boundedRows<T>(value:unknown,check:(x:unknown)=>x is T):{rows:T[];truncated:boolean}|null{
 if(!Array.isArray(value)||value.length>51||!value.every(check))return null;
 return {rows:value.slice(0,50),truncated:value.length>50};
}
