"use server";
import {parseAssessment} from "@/lib/reconciliation-review";
import {requireSession} from "@/lib/session";
import {redirect} from "next/navigation";
export async function submitAssessment(form:FormData){
 const parsed=parseAssessment(form);
 if(!parsed)redirect("/admin/reconciliation?notice=invalid");
 const {client}=await requireSession();
 const r=await client.rpc("submit_reconciliation_assessment",parsed);
 redirect("/admin/reconciliation?notice="+(r.error?"failed":"recorded"));
}
