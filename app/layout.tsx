import type { Metadata } from "next";
import Header from "@/components/header";
import Footer from "@/components/footer";
import "./globals.css";
export const metadata:Metadata={title:{default:"Cletran — Technology, made dependable",template:"%s · Cletran"},description:"Cletran development experience for dependable technology discovery and ownership.",robots:{index:false,follow:false},icons:{icon:"/brand/favicon.svg"}};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en-NG"><body><Header/><main id="main" tabIndex={-1}>{children}</main><Footer/></body></html>}
