"use server";
import {requireSession} from "@/lib/session";
import {redirect} from "next/navigation";
import {uuid} from "@/lib/catalogue";

export type Enrollment={status:"idle"|"error"|"ready";factorId?:string;secret?:string};
export async function beginEnrollment(_previous:Enrollment,_form:FormData):Promise<Enrollment>{
 const {client}=await requireSession();
 const factors=await client.auth.mfa.listFactors();
 if(factors.error||factors.data.all.some(f=>f.factor_type==="totp"))return {status:"error"};
 const enrollment=await client.auth.mfa.enroll({factorType:"totp",friendlyName:"Cletran authenticator"});
 if(enrollment.error)return {status:"error"};
 return {status:"ready",factorId:enrollment.data.id,secret:enrollment.data.totp.secret};
}
export async function verifyAuthenticator(form:FormData){
 const {client}=await requireSession();
 const factor=form.get("factor"),code=form.get("code");
 if(typeof factor!=="string"||!uuid(factor)||typeof code!=="string"||!/^\d{6}$/.test(code))redirect("/account/security?notice=invalid");
 const factors=await client.auth.mfa.listFactors();
 if(factors.error||!factors.data.all.some(f=>f.id===factor&&f.factor_type==="totp"))redirect("/account/security?notice=invalid");
 const verified=await client.auth.mfa.challengeAndVerify({factorId:factor,code});
 if(verified.error)redirect("/account/security?notice=invalid");
 const assurance=await client.auth.mfa.getAuthenticatorAssuranceLevel();
 if(assurance.error||assurance.data.currentLevel!=="aal2")redirect("/account/security?notice=invalid");
 redirect("/account/security?notice=verified");
}
export async function cancelPendingAuthenticator(form:FormData){
 const {client}=await requireSession();
 const factor=form.get("factor");
 if(typeof factor!=="string"||!uuid(factor))redirect("/account/security?notice=invalid");
 const factors=await client.auth.mfa.listFactors();
 if(factors.error||!factors.data.all.some(f=>f.id===factor&&f.factor_type==="totp"&&f.status==="unverified"))redirect("/account/security?notice=invalid");
 const removed=await client.auth.mfa.unenroll({factorId:factor});
 redirect(removed.error?"/account/security?notice=invalid":"/account/security");
}
