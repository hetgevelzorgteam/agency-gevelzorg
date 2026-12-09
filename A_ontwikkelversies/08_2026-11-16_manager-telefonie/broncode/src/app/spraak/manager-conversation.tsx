"use client";
import {useRouter} from "next/navigation";
import {VoicePanel} from "@/components/voice-panel";
import type {VoiceContact} from "@/lib/voice-people";
export function ManagerConversation({contact,enabled,paused}:{contact:VoiceContact;enabled:boolean;paused:boolean}){
  const router=useRouter();
  if(paused) return <p>Het kantoor is gepauzeerd. Hervat het bij Instellingen om te spreken.</p>;
  return <VoicePanel enabled={enabled} companyId={contact.company} agentId={contact.id} name={contact.name} title={contact.title} onSettings={()=>router.push("/office/settings")}/>;
}
