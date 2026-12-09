import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./globals.css";
import "./future.css";
export const metadata:Metadata={title:{default:"Agency De Lille — Uw digitale hoofdkantoor",template:"%s · Agency De Lille"},description:"Uw privé AI-onderneming. Eén overzicht, echte samenwerking en gecontroleerde resultaten.",robots:{index:false,follow:false}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="nl-BE"><body>{children}</body></html>;}
