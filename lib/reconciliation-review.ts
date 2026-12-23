import {uuidPattern} from "./commerce-read.ts";
const marker=/^synthetic-[A-Za-z0-9_-]{1,80}$/;
export const dispositions=["investigate","escalate","request_corrected_statement"] as const;
const verdicts=["acknowledged","rejected"] as const;
type Disposition=typeof dispositions[number];
export type AssessmentRow={id:string;currency:"NGN";expected_minor:string|null;observed_minor:string|null;disposition:Disposition|null;state:"unassessed"|"pending"|"acknowledged"|"rejected";made_by_you:boolean};
type AssessmentQueue={can_make:boolean;can_check:boolean;records:AssessmentRow[];truncated:boolean};
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const validMinor=(x:unknown):x is string|null=>x===null||typeof x==="string"&&/^\d{1,19}$/.test(x);
const validRow=(x:unknown):x is AssessmentRow=>obj(x)&&typeof x.id==="string"&&uuidPattern.test(x.id)&&x.currency==="NGN"&&validMinor(x.expected_minor)&&validMinor(x.observed_minor)&&typeof x.made_by_you==="boolean"
 &&(x.state==="unassessed"?x.disposition===null&&!x.made_by_you:(x.state==="pending"||x.state==="acknowledged"||x.state==="rejected")&&(dispositions as readonly unknown[]).includes(x.disposition));
export function parseAssessment(form:FormData){
 const get=(k:string)=>{const v=form.get(k);return typeof v==="string"?v.trim():""};
 const operation=get("operation"),request_key=get("request_key"),subject=get("subject"),target=get("target"),reason=get("reason");
 if(!uuidPattern.test(request_key)||!uuidPattern.test(subject)||!marker.test(reason))return null;
 if(!(operation==="reconciliation.propose"&&(dispositions as readonly string[]).includes(target)||operation==="reconciliation.review"&&(verdicts as readonly string[]).includes(target)))return null;
 return {operation,request_key,payload:{subject,target,reason}};
}
export function decodeAssessmentQueue(raw:unknown):AssessmentQueue|null{
 if(!obj(raw)||typeof raw.can_make!=="boolean"||typeof raw.can_check!=="boolean"||(!raw.can_make&&!raw.can_check)||!Array.isArray(raw.records)||raw.records.length>31||!raw.records.every(validRow)||new Set(raw.records.map(r=>r.id.toLowerCase())).size!==raw.records.length)return null;
 return {can_make:raw.can_make,can_check:raw.can_check,records:raw.records.slice(0,30),truncated:raw.records.length>30};
}
export function assessmentAction(q:Pick<AssessmentQueue,"can_make"|"can_check">,r:AssessmentRow){
 if(r.state==="unassessed"&&q.can_make)return "propose";
 if(r.state==="pending"&&!r.made_by_you&&q.can_check)return "review";
 return null;
}
