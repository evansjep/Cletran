type Environment = Record<string,string|undefined>;
export type Settings = { mode:"local"|"development-readonly"; url:string; key:string };
export function settings(env:Environment=process.env):Settings|null{
 const mode=env.CLETRAN_MODE??"local";
 const url=env.NEXT_PUBLIC_SUPABASE_URL, key=env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key||!isPublishable(key))return null;
 let parsed:URL;
 try{parsed=new URL(url)}catch{return null}
 if(parsed.username||parsed.password||parsed.search||parsed.hash||parsed.pathname!=="/")return null;
 if(mode==="local" && parsed.protocol==="http:" && ["127.0.0.1","localhost","[::1]"].includes(parsed.hostname) && parsed.port==="54321")return {mode,url:parsed.origin,key};
 if(mode==="development-readonly" && parsed.origin==="https://lmsjrcbifnshsrdsfgdr.supabase.co")return {mode,url:parsed.origin,key};
 return null;
}
export const isLocal=(env:Environment=process.env)=>settings(env)?.mode==="local";

// Legacy local anon JWTs are recognized only by their untrusted role claim to
// reject accidental privileged configuration; Supabase verifies the signature.
function isPublishable(key:string){
 if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))return true;
 try{const parts=key.split(".");return parts.length===3&&JSON.parse(Buffer.from(parts[1],"base64url").toString("utf8")).role==="anon";}catch{return false;}
}
