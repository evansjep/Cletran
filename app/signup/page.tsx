import {AuthForm} from "@/components/auth-form";
export const dynamic="force-dynamic";
export default async function Signup({searchParams}:{searchParams:Promise<{notice?:string}>}){const {notice}=await searchParams;return <AuthForm signup notice={notice}/>}
