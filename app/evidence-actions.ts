"use server";
import {parseEvidenceCommand} from "@/lib/evidence";
import {requireSession} from "@/lib/session";
import {redirect} from "next/navigation";
export async function submitEvidence(form:FormData){
 const parsed=parseEvidenceCommand(form);
 if(!parsed)redirect("/admin/evidence?notice=invalid");
 const {client}=await requireSession();
 const result=await client.rpc("submit_evidence_operation",parsed);
 redirect("/admin/evidence?notice="+(result.error?"failed":"recorded"));
}
