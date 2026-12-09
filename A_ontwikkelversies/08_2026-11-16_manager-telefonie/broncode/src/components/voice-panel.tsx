"use client";
import { useEffect,useRef,useState } from "react";
import { Phone,PhoneOff,Mic,MicOff,Pause,Play,LoaderCircle,ShieldCheck } from "lucide-react";
export function VoicePanel({enabled,companyId,onSettings,agentId="director",name="Alexander De Lille",title="Hoofddirecteur"}:{enabled:boolean;companyId:string;onSettings:()=>void;agentId?:string;name?:string;title?:string}){
 const [status,setStatus]=useState("idle"),[error,setError]=useState(""),[muted,setMuted]=useState(false),[paused,setPaused]=useState(false),[transcript,setTranscript]=useState<{role:string;text:string}[]>([]);
 const peer=useRef<RTCPeerConnection|null>(null),stream=useRef<MediaStream|null>(null),audio=useRef<HTMLAudioElement|null>(null),callId=useRef<string|null>(null);
 const attempt=useRef(0);
 function cleanup(){peer.current?.close();peer.current=null;stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;if(audio.current)audio.current.srcObject=null;}
 async function control(action:string){if(!callId.current)return;const response=await fetch("/api/voice/"+callId.current,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action}),keepalive:action==="stop"});const data=await response.json();if(!response.ok)throw new Error(data.error||"De gesprekscontrole is niet bereikbaar.");return data;}
 async function stop(){try{await control("stop");}catch(e){setError(e instanceof Error?e.message:"Controleer of het gesprek beëindigd is.");}finally{cleanup();callId.current=null;setStatus("ended");}}
 useEffect(()=>()=>{attempt.current++;if(callId.current)void fetch("/api/voice/"+callId.current,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"stop"}),keepalive:true});cleanup();},[]);
 useEffect(()=>{if(status!=="connected")return;const interval=window.setInterval(async()=>{if(!callId.current)return;try{const response=await fetch("/api/voice/"+callId.current,{cache:"no-store"});const body=await response.json();if(response.ok){setTranscript(body.transcript||[]);if(body.status==="ended"){cleanup();callId.current=null;setStatus("ended");}}}catch{}},2000);return()=>window.clearInterval(interval);},[status]);
 async function connect(){
  const current=++attempt.current;setTranscript([]);setPaused(false);setMuted(false);setError("");setStatus("connecting");
  try{
   const localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   if(attempt.current!==current){localStream.getTracks().forEach(t=>t.stop());return;}
   stream.current=localStream;
   const pc=new RTCPeerConnection();peer.current=pc;
   pc.ontrack=event=>{if(audio.current){audio.current.srcObject=event.streams[0];void audio.current.play().catch(()=>setError("Sta het afspelen van gespreksaudio toe in uw browser."));}};
   for(const track of stream.current.getTracks())pc.addTrack(track,stream.current);
   pc.onconnectionstatechange=()=>{if(pc.connectionState==="connected")setStatus("connected");if(["failed","disconnected"].includes(pc.connectionState))setError("De audioverbinding is onderbroken. Hang op en probeer opnieuw.");};
   const offer=await pc.createOffer();await pc.setLocalDescription(offer);
   const response=await fetch("/api/voice",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({companyId,agentId,sdp:offer.sdp})});
   const body=await response.json();if(!response.ok)throw new Error(body.error||"Het gesprek kon niet starten.");
   if(attempt.current!==current){await fetch("/api/voice/"+body.id,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"stop"}),keepalive:true});return;}
   callId.current=body.id;await pc.setRemoteDescription({type:"answer",sdp:body.sdp});
  }catch(error){if(attempt.current!==current)return;if(callId.current){await control("stop").catch(()=>{});callId.current=null;}cleanup();setStatus("idle");setError(error instanceof Error?error.message:"De microfoon of spraakverbinding is niet beschikbaar.");}
 }
 return <div className="voice-workspace"><audio ref={audio} autoPlay/><div className="voice-avatar"><Phone size={34}/></div><h3>{name}</h3><p className="voice-status">{status==="connected"?(paused?"Gesprek gepauzeerd":"Verbonden met "+name):status==="connecting"?"Beveiligde audioverbinding wordt opgezet…":status==="ended"?"Gesprek beëindigd. Het ontvangen verslag is opgeslagen.":title}</p>{error&&<p role="alert" className="form-error">{error}</p>}{!enabled?<><p className="muted">Spraak is nog niet ingeschakeld. Open eerst uw instellingen en controleer de OpenAI-koppeling en het beschikbare API-tegoed.</p><button className="button secondary" onClick={onSettings}>Naar instellingen</button></>:status==="connected"?<><div className="voice-controls"><button className="button secondary" aria-label={muted?"Microfoon aan":"Microfoon uit"} onClick={()=>{stream.current?.getAudioTracks().forEach(track=>{track.enabled=muted;});setMuted(!muted);}}>{muted?<MicOff size={19}/>:<Mic size={19}/>}</button><button className="button secondary" onClick={()=>{void control(paused?"resume":"pause").then(()=>{stream.current?.getAudioTracks().forEach(t=>{t.enabled=paused&&!muted;});setPaused(!paused);}).catch(e=>setError(e.message));}}>{paused?<Play size={18}/>:<Pause size={18}/>}</button><button className="button danger-outline" onClick={()=>void stop()}><PhoneOff size={18}/>Ophangen</button></div>{transcript.length>0&&<div className="voice-transcript">{transcript.map((item,i)=><p key={i}><strong>{item.role==="user"?"U":name}:</strong> {item.text}</p>)}</div>}</>:<div className="voice-connect"><button className="button primary" disabled={status==="connecting"} onClick={()=>void connect()}>{status==="connecting"?<LoaderCircle size={18} className="spin"/>:<Phone size={18}/>}Gesprek starten</button></div>}<p className="field-help"><ShieldCheck size={12}/> Maximaal 2 minuten en 8 antwoorden. Conservatieve reservering: US$ 1,00. Geen externe telefonie; geen audio-opname.</p></div>;
}
