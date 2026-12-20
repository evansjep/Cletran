export type EstimateLine={amount:number;qty:number;currency:string};
export function safeItemTotal(lines:EstimateLine[],currency="NGN"):number|null {
 if(lines.length<1||lines.length>100)return null;
 let sum=0;
 for(const line of lines){
  if(line.currency!==currency||!Number.isSafeInteger(line.amount)||line.amount<0||!Number.isSafeInteger(line.qty)||line.qty<1||line.qty>100)return null;
  const next=line.amount*line.qty;
  if(!Number.isSafeInteger(next)||!Number.isSafeInteger(sum+next))return null;
  sum+=next;
 }
 return sum;
}
export function snapshotCoherent(items:number,tax:number,delivery:number,total:number,lines:(EstimateLine&{tax:number})[],currency:string):boolean{
 const subtotal=safeItemTotal(lines,currency);
 if(subtotal===null||subtotal!==items||![tax,delivery,total].every(x=>Number.isSafeInteger(x)&&x>=0)||!Number.isSafeInteger(items+delivery)||items+delivery!==total)return false;
 let includedTax=0;
 for(const l of lines){
  if(!Number.isSafeInteger(l.tax)||l.tax<0||l.tax>l.amount*l.qty||!Number.isSafeInteger(includedTax+l.tax))return false;
  includedTax+=l.tax;
 }
 return includedTax===tax;
}
