export type Specification={variant_id:string;code:string;name:string;value_kind:"text"|"integer"|"boolean";unit:string|null;text_value:string|null;int_value:string|null;bool_value:boolean|null};
export const FEATURES=["charging","physical_fit","wireless"] as const;
export type Feature=typeof FEATURES[number];
export const featureLabels:Record<Feature,string>={charging:"Charging",physical_fit:"Physical fit",wireless:"Wireless charging"};
export const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseSelection(raw:unknown,max=3):string[]|null{
 if(raw===undefined||raw==="")return [];
 if(typeof raw!=="string"||raw.length>max*37)return null;
 const ids=raw.split(",").map(s=>s.toLowerCase());
 return ids.length<=max&&new Set(ids).size===ids.length&&ids.every(id=>uuidPattern.test(id))?ids:null;
}
export function validSpecification(x:unknown):x is Specification{
 if(typeof x!=="object"||x===null)return false;
 const s=x as Specification;
 if(typeof s.variant_id!=="string"||!uuidPattern.test(s.variant_id)||typeof s.code!=="string"||!s.code||typeof s.name!=="string"||!s.name||!(s.unit===null||typeof s.unit==="string"))return false;
 if(s.value_kind==="text")return typeof s.text_value==="string"&&s.int_value===null&&s.bool_value===null;
 if(s.value_kind==="integer")return s.text_value===null&&typeof s.int_value==="string"&&/^-?\d{1,19}$/.test(s.int_value)&&s.bool_value===null;
 return s.value_kind==="boolean"&&s.text_value===null&&s.int_value===null&&typeof s.bool_value==="boolean";
}
export function specificationText(s:Specification){
 const value=s.value_kind==="text"?s.text_value:s.value_kind==="integer"?s.int_value:s.bool_value?"Yes":"No";
 return String(value)+(s.unit?" "+s.unit:"");
}
export function bundleDecision(states:(string|null)[]){
 if(!states.length||states.some(x=>x===null||x==="unverified"||!["verified_compatible","limitations","incompatible"].includes(x)))return states.includes("incompatible")?"incompatible":"unverified";
 if(states.includes("incompatible"))return "incompatible";
 return states.includes("limitations")?"limitations":"verified_compatible";
}
export function compatibilityExplanation(value:string|null){
 switch(value){
 case "verified_compatible":return "Recorded evidence supports this feature for the selected device. It does not establish other features.";
 case "limitations":return "A limitation is recorded or capability requirements differ. Do not assume full performance.";
 case "incompatible":return "The recorded evidence or deterministic rule identifies incompatibility for this feature.";
 default:return "There is insufficient verified evidence for this feature. Do not infer support.";
 }
}
export const COMPATIBILITY_STATES=["verified_compatible","limitations","incompatible","unverified"] as const;
export type CompatibilityState=typeof COMPATIBILITY_STATES[number];
/** Match the exact requested sequence; missing, extra, duplicate or reordered data is unavailable. */
export function decodeCompatibilityBatch(raw:unknown,requested:string[]):CompatibilityState[]|null{
 if(!requested.length||requested.length>12||requested.some(id=>!uuidPattern.test(id))||new Set(requested.map(id=>id.toLowerCase())).size!==requested.length||!Array.isArray(raw)||raw.length!==requested.length)return null;
 const states:CompatibilityState[]=[];
 for(let i=0;i<raw.length;i++){
  const r=raw[i];if(!r||typeof r!=="object"||typeof r.variant!=="string"||r.variant.toLowerCase()!==requested[i].toLowerCase()||!(COMPATIBILITY_STATES as readonly unknown[]).includes(r.state))return null;
  states.push(r.state as CompatibilityState);
 }
 return states;
}
