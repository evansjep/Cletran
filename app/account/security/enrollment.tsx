"use client";
import {useActionState} from "react";
import {beginEnrollment,verifyAuthenticator,cancelPendingAuthenticator,type Enrollment} from "./actions";
const initial:Enrollment={status:"idle"};
export function EnrollmentForm(){
 const [state,action,pending]=useActionState(beginEnrollment,initial);
 if(state.status==="ready"&&state.factorId&&state.secret)return <div>
  <p>In your authenticator app, add a time-based account using this setup key. Keep it private. If you lose access, cancel this incomplete setup and start again.</p>
  <p><code data-testid="totp-setup-key" style={{overflowWrap:"anywhere"}}>{state.secret}</code></p>
  <form action={verifyAuthenticator}><input type="hidden" name="factor" value={state.factorId}/><label>Authenticator code <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label><button className="button">Verify authenticator</button></form>
  <form action={cancelPendingAuthenticator}><input type="hidden" name="factor" value={state.factorId}/><button className="button outline">Cancel incomplete setup</button></form>
 </div>;
 return <form action={action}>{state.status==="error"&&<p role="alert">Setup unavailable. Refresh to inspect your authenticators.</p>}<button className="button" disabled={pending}>{pending?"Preparing setup…":"Set up authenticator"}</button></form>;
}
