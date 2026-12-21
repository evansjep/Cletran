"use server";
import {parseExpansionCommand} from "@/lib/expansion-operation";
import {requireSession} from "@/lib/session";
import {redirect} from "next/navigation";
async function execute(form:FormData,destination:string,customer:boolean){
 const command=parseExpansionCommand(form);
 if(!command||(["quote.request","quote.convert"].includes(command.operation)!==customer))redirect(destination+"?notice=failed");
 const {client}=await requireSession();const result=await client.rpc("submit_expansion_operation",command);
 redirect(destination+(result.error?"?notice=failed":"?notice=recorded"));
}
export async function submitExpansion(form:FormData){return execute(form,"/admin/expansion",false)}
export async function submitBusiness(form:FormData){return execute(form,"/account/business",true)}
