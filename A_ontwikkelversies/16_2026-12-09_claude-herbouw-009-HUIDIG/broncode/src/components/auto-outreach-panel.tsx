"use client";
// Owner switch for autonomous B2B mail, with the fixed rules spelled out next to it.
import { B2B_WINDOW_LABEL } from "@/lib/sending-window";
import { useCallback, useEffect, useState } from "react";
import { Send } from "lucide-react";

type Status = {
  policy: { enabled: boolean; dailyLimit: number; autoReplies: boolean; approvedAt: string } | null;
  recovery: boolean; recoveryOutboundAllowed: boolean;
  sendingWindowOpen: boolean; today: { sent: number; waiting: number }; readyDrafts: number;
  sender: { status: string; last_error: string | null } | null;
};
type Props = { busy: boolean; act: (fn: () => Promise<unknown>, success?: string) => Promise<void> };

async function call(body?: unknown): Promise<Status> {
  const response = await fetch("/api/agency/outreach", { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || "De actie is niet gelukt.");
  return value;
}

export function AutoOutreachPanel({ busy, act }: Props) {
  const [status, setStatus] = useState<Status | null>(null), [error, setError] = useState("");
  // Owner 8 Dec 2026: the GevelZorg limit is his choice, as for the brands (he chose 10); 25 stays the hard maximum.
  const [chosen, setChosen] = useState<number | null>(null);
  const refresh = useCallback(async () => { try { setStatus(await call()); setError(""); } catch (e) { setError(e instanceof Error ? e.message : "Niet geladen."); } }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  if (!status) return error ? <p className="alert-banner" role="alert">{error}</p> : null;
  const on = status.policy?.enabled === true, limit = chosen ?? (status.policy?.dailyLimit || 25);
  const senderReady = status.sender?.status === "connected";
  const blockedByRecovery = status.recovery && !status.recoveryOutboundAllowed;
  const allowRecovery = () => act(async () => {
    const response = await fetch("/api/agency/outreach/recovery", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ allow: true, reason: "Productie had na 16 november geen verbonden mailbox, dus er is niemand gemaild sinds deze kopie; verzending vanaf deze pc tot de agency online staat." }) });
    if (!response.ok) throw new Error((await response.json()).error || "Niet gelukt.");
    await refresh();
  }, "Verzending vanaf deze herstelkopie toegestaan.");
  const toggle = (enabled: boolean) => act(async () => { setStatus(await call({ enabled, dailyLimit: limit, autoReplies: status.policy?.autoReplies ?? true })); }, enabled ? "Zelfstandige B2B-mail staat aan." : "Zelfstandige B2B-mail staat uit.");
  return <section className="panel communications-policy" aria-labelledby="auto-outreach-title">
    <h2 id="auto-outreach-title"><Send size={18} aria-hidden="true" /> Zelfstandige B2B-mail</h2>
    <p>{on ? `Aan sinds ${new Date(status.policy!.approvedAt).toLocaleDateString("nl-BE")}: de agency verstuurt zelf hoogstens ${limit} introducties en opvolgmails naar nieuwe contacten per werkdag vanaf victor@gevelzorg-b2b.com. Antwoorden aan wie reageerde tellen niet mee.` : "Uit: introducties wachten op uw goedkeuring per bericht."}</p>
    <ul className="field-help">
      <li>Alleen bedrijven met een gepubliceerde rechtsvorm en een algemeen adres (info@, office@ …) van hun eigen website; nooit particulieren of persoonlijke adressen.</li>
      <li>Alleen {B2B_WINDOW_LABEL}, met afmeldzin en de vermelding dat een AI-assistent schrijft namens Brecht.</li>
      <li>Hoogstens één opvolgmail na zeven dagen. Bij een antwoord, bezwaar of uw overname stopt alles; concrete interesse gaat naar u.</li>
    </ul>
    <p className="field-help">Vandaag: {status.today.sent} verstuurd · {status.today.waiting} klaar voor het volgende verzendmoment · {status.readyDrafts} introductie(s) klaar · verzendvenster {status.sendingWindowOpen ? "open" : "dicht"} · afzender victor@gevelzorg-b2b.com {senderReady ? "verbonden" : "nog niet verbonden (Mailboxen & WhatsApp)"}.</p>
    {blockedByRecovery && <p className="alert-banner" role="note">Dit is de lokale herstelkopie van 16 november; daarvan vertrekt niets zonder uw besluit. <button className="button secondary" disabled={busy} onClick={() => void allowRecovery()}>Verzending vanaf deze pc toestaan</button></p>}
    {!on && <label>Hoogstens per werkdag<input type="number" min={0} max={25} value={limit} onChange={e => setChosen(Math.max(0, Math.min(25, Math.floor(Number(e.target.value) || 0))))} /></label>}
    <button className={on ? "button secondary" : "button primary"} disabled={busy || blockedByRecovery || (!on && !senderReady)} onClick={() => void toggle(!on)}>{on ? "Zelfstandige B2B-mail uitzetten" : `Zelfstandig mailen aanzetten (max. ${limit}/dag)`}</button>
  </section>;
}
