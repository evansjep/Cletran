"use server";
import {parseCommand} from "@/lib/controlled-operation";
import {requireSession} from "@/lib/session";
import {redirect} from "next/navigation";
export async function submitCare(form:FormData){
 const command=parseCommand(form);
 if(!command||!["care.open","return.request"].includes(command.operation))redirect("/account/care?notice=failed");
 const {client}=await requireSession();
 const result=await client.rpc("submit_operation",command);
 redirect(result.error?"/account/care?notice=failed":"/account/care?notice=recorded");
}
export async function submitStaff(form:FormData){
 const command=parseCommand(form);
 if(!command||["care.open","return.request"].includes(command.operation))redirect("/admin/operations?notice=failed");
 const {client}=await requireSession();
 const result=await client.rpc("submit_operation",command);
 const outcome=result.data as {status?:string}|null;
 redirect(result.error?"/admin/operations?notice=failed":outcome?.status==="exception"?"/admin/operations?notice=exception":"/admin/operations?notice=recorded");
}
