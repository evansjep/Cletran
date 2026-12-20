import { NextRequest,NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase/server";
import { isLocal } from "@/lib/config";
export async function GET(request:NextRequest){
 const fail=()=>NextResponse.redirect(new URL("/login?notice=confirmation-failed",request.url));
 if(!isLocal())return fail();
 const token_hash=request.nextUrl.searchParams.get("token_hash"),code=request.nextUrl.searchParams.get("code");
 const client=await serverClient();if(!client)return fail();
 if(token_hash&&request.nextUrl.searchParams.get("type")==="email"){const r=await client.auth.verifyOtp({token_hash,type:"email"});if(r.error)return fail();}
 else if(code){const r=await client.auth.exchangeCodeForSession(code);if(r.error)return fail();}
 else return fail();
 return NextResponse.redirect(new URL("/account",request.url));
}
