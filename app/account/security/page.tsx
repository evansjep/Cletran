import Link from "next/link";
import {requireSession} from "@/lib/session";
import {EnrollmentForm} from "./enrollment";
import {cancelPendingAuthenticator,verifyAuthenticator} from "./actions";
export const dynamic="force-dynamic";
export default async function Security({searchParams}:{searchParams:Promise<{notice?:string}>}){
 const {client}=await requireSession();
 const {notice}=await searchParams;
 const [factors,assurance]=await Promise.all([client.auth.mfa.listFactors(),client.auth.mfa.getAuthenticatorAssuranceLevel()]);
 const totp=factors.error?[]:factors.data.all.filter(f=>f.factor_type==="totp");
 const verified=totp.filter(f=>f.status==="verified");
 const incomplete=totp.filter(f=>f.status==="unverified");
 const steppedUp=!assurance.error&&assurance.data.currentLevel==="aal2";
 return <section className="wrap section"><Link className="back" href="/account">← Your account</Link><h1>Account security.</h1>
 <p>Use a time-based authenticator for a stronger local development session. Enrolling does not grant any staff role.</p>
 {notice==="invalid"&&<p role="alert">Verification could not be completed. Check your current code or try again.</p>}
 {notice==="verified"&&steppedUp&&<p role="status">Authenticator verified for this session.</p>}
 <div className="panel"><h2>Authenticator</h2>
 {factors.error||assurance.error?<p role="status">Security settings unavailable.</p>:<>
 <p role="status">{steppedUp?"MFA verified for this session.":"Additional verification required for authorized staff operations."}</p>
 {!totp.length&&<EnrollmentForm/>}
 {verified.length>0&&!steppedUp&&<form action={verifyAuthenticator}><label htmlFor="verified-factor">Authenticator</label><select id="verified-factor" name="factor" required>{verified.map((f,i)=><option key={f.id} value={f.id}>Authenticator {i+1}</option>)}</select><label>Authenticator code <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label><button className="button">Verify authenticator</button></form>}
 {incomplete.map(f=><form key={f.id} action={cancelPendingAuthenticator}><p>Incomplete setup. If the setup key is no longer visible, cancel and start again.</p><input type="hidden" name="factor" value={f.id}/><button className="button outline">Cancel incomplete setup</button></form>)}
 {steppedUp&&<Link className="button" href="/admin">Continue to staff operations</Link>}
 </>}
 </div><p className="small muted">Verified factor removal and lost-factor recovery require a separately controlled identity recovery procedure; they are not enabled here.</p></section>;
}
