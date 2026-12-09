"use client";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { ArrowRight,ArrowUpRight,ShieldCheck,LockKeyhole,Building2,Check,LoaderCircle } from "lucide-react";
const authClient=createAuthClient();
export function AuthScreen({mode,email,localActivated=false,pinEnabled=false}:{mode:"login"|"setup";email?:string;localActivated?:boolean;pinEnabled?:boolean}){
 const [usePin,setUsePin]=useState(pinEnabled);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState(false);
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setBusy(true);setError("");
  const data=new FormData(event.currentTarget);
  try{
   if(mode==="setup"){
    const result=await fetch("/api/bootstrap",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:data.get("name"),password:data.get("password"),token:data.get("token")||undefined})});
    const body=await result.json();if(!result.ok)throw new Error(body.error||"De installatie is niet gelukt.");setDone(true);
   }else if(usePin){
    const result=await fetch("/api/pin",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pin:data.get("pin")})});
    const body=await result.json();if(!result.ok)throw new Error(body.error||"Aanmelden is niet gelukt.");window.location.assign("/office");
   }else{
    const result=await authClient.signIn.email({email:String(data.get("email")),password:String(data.get("password"))});
    if(result.error)throw new Error("Het e-mailadres of wachtwoord is niet correct.");
    window.location.assign("/office");
   }
  }catch(error){setError(error instanceof Error?error.message:"Er is iets misgelopen.");}finally{setBusy(false);}
 }
 return <main className="auth-layout">
  <section className="auth-story"><a className="brand" href="/"><span className="brand-symbol">a<span>.</span></span><span>AGENCY<span className="brand-second">DE LILLE</span></span></a><div className="auth-story-copy"><span className="eyebrow">UW DIGITALE HOOFDKANTOOR</span><h1>Grootse ideeën.<br/><span>Een team dat meedenkt.</span></h1><p>Eén vertrouwde plek voor uw ondernemingen, uw AI-medewerkers en het werk dat vooruitgaat.</p><div className="auth-architecture" aria-hidden="true"><div className="architecture-orbit"/><div className="architecture-block one"/><div className="architecture-block two"/><div className="architecture-block three"/><span className="architecture-line"/><Building2 size={52}/></div></div><div className="auth-note"><ShieldCheck size={18}/> Privé. Gecontroleerd. In uw handen.</div></section>
  <section className="auth-form-side"><div className="auth-form-card"><span className="auth-lock"><LockKeyhole size={24}/></span><span className="eyebrow">AGENCY DE LILLE</span><h2>{done?"Uw kantoor staat klaar.":mode==="setup"?"Maak het uw kantoor.":"Welkom terug."}</h2><p className="muted">{done?"Uw eigenaarsaccount is opgeslagen. Meld u aan met uw eigen wachtwoord.":mode==="setup"?"Stel uw privé eigenaarsaccount in. Dit staat los van uw OpenAI-account.":"Meld u aan om uw onderneming en medewerkers te openen."}</p>
  {done?<a className="button primary full" href="/login">Naar aanmelden <ArrowRight size={17}/></a>:<form onSubmit={submit} className="stack">
   {mode==="setup"&&<><label>Uw naam<input name="name" autoComplete="name" placeholder="Brecht De Lille" required minLength={2}/></label><label>E-mailadres<input value={email||""} readOnly type="email"/></label>{localActivated?<p className="auth-security"><ShieldCheck size={16}/> Lokale installatie is geactiveerd</p>:<label>Installatiecode<input name="token" type="password" autoComplete="off" required/></label>}</>}
   {mode==="login"&&!usePin&&<label>E-mailadres<input name="email" type="email" autoComplete="username" placeholder="uw@email.be" required/></label>}
   {mode==="login"&&usePin?<label>Pincode<input name="pin" type="password" inputMode="numeric" pattern="[0-9]{4}" minLength={4} maxLength={4} autoComplete="off" placeholder="••••" required/></label>:<label>{mode==="setup"?"Kies uw agency-wachtwoord":"Wachtwoord"}<input name="password" type="password" autoComplete={mode==="setup"?"new-password":"current-password"} required minLength={mode==="setup"?12:1}/></label>}
   {mode==="setup"&&<span className="field-help">Minstens 12 tekens. Gebruik een uniek wachtwoord.</span>}
   {error&&<p className="form-error" role="alert">{error}</p>}
   <button className="button primary full" disabled={busy}>{busy?<LoaderCircle className="spin" size={18}/>:null}{busy?"Even geduld…":mode==="setup"?"Kantoor instellen":"Aanmelden"}<ArrowRight size={17}/></button>
  </form>}
  {mode==="login"&&pinEnabled&&<button className="text-link auth-local" type="button" onClick={()=>{setUsePin(!usePin);setError("");}}>{usePin?"Wachtwoord gebruiken":"Pincode gebruiken"}</button>}
  {mode==="setup"&&!done&&!localActivated&&<a href="/api/bootstrap/open" className="text-link auth-local">Veilige installatie op deze computer activeren <ArrowUpRight size={14}/></a>}
  <div className="auth-security"><Check size={15}/> Beveiligde sessies<span>•</span>Alleen voor bevoegde gebruikers</div></div><p className="auth-footer">Een onderneming in beweging. Op uw voorwaarden.</p></section>
 </main>;
}
