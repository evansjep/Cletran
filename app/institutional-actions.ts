"use server";
import {parseInstitutionalCommand} from "@/lib/institutional-operation";
import {requireSession} from "@/lib/session";
import {redirect} from "next/navigation";
export async function submitInstitutional(form:FormData){
 const command=parseInstitutionalCommand(form);
 if(!command)redirect("/admin/governance?notice=failed");
 const {client}=await requireSession();
 const result=await client.rpc("submit_institutional_operation",command);
 redirect(result.error?"/admin/governance?notice=failed":"/admin/governance?notice=recorded");
}
