"use client";
// Postvak per onderneming (eigenaar 28 november 2026): eigen mailbox (Google Workspace sinds 29 november; Zoho blijft mogelijk), eigen verzendregels (standaard uit),
// en het adres waar interesse naartoe gaat. Wachtwoorden typt alleen de eigenaar; ze worden nooit teruggetoond.
import { B2B_WINDOW_LABEL } from "@/lib/sending-window";
import { useState } from "react";
import { Mail, Send, ShieldCheck } from "lucide-react";
import { PunchsiteOutreachPanel } from "./punchsite-outreach-panel";

export type CompanyMail = {
  id: string; name: string; intakeEmail: string | null; mailboxIds: string[]; needs: string | null; handoffEmail: string;
  autoOutreachAllowed: boolean; maxPerDay?: number; policy: { enabled: boolean; dailyLimit: number; approvedAt: string | null };
  today: { sent: number; readyDrafts: number };
};
export type Readiness = { level: "werkt" | "deels" | "koppeling_nodig"; works: string[]; steps: string[] };
export type MailboxRow = { id: string; company_id: string; email: string; display_name: string; provider: string; status: string; last_checked_at: string | null; last_error: string | null; readiness?: Readiness };
const levelText: Record<Readiness["level"], string> = { werkt: "Werkt", deels: "Werkt deels", koppeling_nodig: "Koppeling nodig" };
/** Per address: what the agency itself checked, and the concrete step that is still missing. */
export function MailboxReadinessList({ readiness }: { readiness?: Readiness }) {
  if (!readiness) return null;
  return <div className="mailbox-readiness">
    <p><strong>{levelText[readiness.level]}</strong></p>
    {readiness.works.length > 0 && <><p className="field-help">Gecontroleerd:</p><ul className="field-help">{readiness.works.map(w => <li key={w}>{w}</li>)}</ul></>}
    {readiness.steps.length > 0 && <><p className="field-help">Nog nodig:</p><ol className="field-help">{readiness.steps.map(s => <li key={s}>{s}</li>)}</ol></>}
  </div>;
}
type Props = {
  company: CompanyMail; mailboxes: MailboxRow[]; busy: boolean; storageReady: boolean; sendingWindowOpen: boolean;
  change: (path: string, body: unknown, message: string) => Promise<void>;
};
const date = (value: string | null) => value ? new Date(value).toLocaleString("nl-BE", { timeZone: "Europe/Brussels" }) : "Nog niet gecontroleerd";

export function CompanyMailPanel({ company, mailboxes, busy, storageReady, sendingWindowOpen, change }: Props) {
  const [connecting, setConnecting] = useState<string | null>(null);
  const [limit, setLimit] = useState(company.policy.dailyLimit);
  const connected = mailboxes.some(m => m.status === "connected"), on = company.policy.enabled, max = company.maxPerDay ?? 25, punchsite = company.id === "punchsite";
  const toggle = () => change("/company-outreach", { companyId: company.id, enabled: !on, dailyLimit: limit },
    on ? `Zelfstandige mail voor ${company.name} staat uit.` : `Zelfstandige mail voor ${company.name} staat aan.`);
  return <>
    <section className="panel communications-policy" aria-labelledby={"mail-" + company.id}>
      <h2 id={"mail-" + company.id}><Mail size={18} aria-hidden="true" /> Mailbox van {company.name}</h2>
      {company.needs && <p className="alert-banner" role="note">{company.needs}</p>}
      {!company.intakeEmail && <form className="stack" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void change("/plan-mailbox", { companyId: company.id, email: f.get("email") }, "Mailbox gepland; nog niet verbonden."); }}>
        <p>Deze onderneming heeft nog geen domein. Zodra de naam en het domein vastliggen, vult u hier het algemene adres in (bijvoorbeeld info@uwdomein.be). Er wordt niets verstuurd.</p>
        <label>Algemeen adres<input name="email" type="email" required maxLength={254} autoComplete="off" /></label>
        <button className="button secondary" disabled={busy}>Adres vastleggen</button>
      </form>}
      <div className="communications-mailboxes">{mailboxes.map(m => <article className="communication-detail" key={m.id}>
        <h3>{m.email}</h3>
        <p>{m.provider === "google" ? "Google Workspace" : m.provider === "zoho" ? "Zoho Mail" : "JouwWeb"} · {m.status === "connected" ? "Aanmelding gecontroleerd" : "Nog te verbinden"}</p>
        <p className="field-help">Laatste inboxcontrole: {date(m.last_checked_at)}</p>
        {m.last_error && <p role="alert">{m.last_error}</p>}
        <MailboxReadinessList readiness={m.readiness} />
        <div className="communications-switches">
          {m.provider === "google" && m.status !== "connected" && <button className="button" disabled={busy || !storageReady} onClick={() => void change("/connect-google", {}, "Verbonden met de bestaande Google-aanmelding van info@gevelzorg.be. Zet daarna een testmail klaar.")}>Verbinden met bestaande Google-aanmelding</button>}
          <button className="button secondary" disabled={busy || !storageReady} onClick={() => setConnecting(connecting === m.id ? null : m.id)}>{m.status === "connected" ? "Aanmelding vervangen" : "Mailbox verbinden"}</button>
          {m.status === "connected" && <><button className="button secondary" disabled={busy} onClick={() => void change("/test", { id: m.id }, `Gemarkeerde test naar ${company.handoffEmail} klaargezet.`)}>Test naar {company.handoffEmail} klaarzetten</button>
            <button className="button secondary" disabled={busy} onClick={() => void change("/disconnect", { id: m.id }, "Verbinding verwijderd.")}>Verbinding verwijderen</button></>}
        </div>
        {connecting === m.id && <form className="stack" onSubmit={e => {
          e.preventDefault(); const form = e.currentTarget, f = new FormData(form);
          form.reset(); setConnecting(null);
          // Google Workspace: one app password of info@gevelzorg.be connects every brand alias in one step.
          if (m.provider === "google") { void change("/connect-google", { password: f.get("password") }, "Merkmailboxen verbonden. Zet daarna een testmail klaar."); return; }
          const body = m.provider === "zoho" ? { id: m.id, password: f.get("password"), login: f.get("login"), region: f.get("region") } : { id: m.id, password: f.get("password") };
          void change("/connect", body, "Inkomende en uitgaande aanmelding gecontroleerd. Zet daarna een testmail klaar.");
        }}>
          {m.provider === "google" && <p className="field-help">Aanmelden gebeurt met info@gevelzorg.be, waar {m.email} als alias op staat. Maak een app-wachtwoord op myaccount.google.com/apppasswords (aangemeld als info@gevelzorg.be). Dit verbindt in één keer alle merkmailboxen. De agency leest alleen mail aan {m.email} en verstuurt alleen als {m.email}.</p>}
          {m.provider === "zoho" && <>
            <label>Zoho-gebruiker (het hoofdadres waarmee u aanmeldt)<input name="login" type="email" required maxLength={254} autoComplete="off" /></label>
            <label>Zoho-server (zie in Zoho: Instellingen, Mailaccounts, Serverconfiguratie)<select name="region" defaultValue="eu"><option value="eu">imappro.zoho.eu / smtppro.zoho.eu (Europees datacenter)</option><option value="com">imappro.zoho.com / smtppro.zoho.com</option></select></label>
            <p className="field-help">{m.email} moet in Zoho als alias op die gebruiker staan. De agency leest in de gedeelde inbox alleen mail die aan {m.email} gericht is en verstuurt alleen als {m.email}.</p>
          </>}
          <label>{m.provider === "google" ? "App-wachtwoord van info@gevelzorg.be (Google)" : m.provider === "zoho" ? "App-wachtwoord uit Zoho" : "Wachtwoord van " + m.email}<input name="password" type="password" autoComplete="off" required maxLength={1000} /></label>
          <button className="button primary" disabled={busy}>Beveiligd verbinden</button>
        </form>}
      </article>)}</div>
      <p className="field-help"><ShieldCheck size={14} aria-hidden="true" /> Het wachtwoord wordt versleuteld bewaard en nooit getoond of gelogd. De eerste controle bewaart het huidige einde van de inbox; oude berichten worden niet beantwoord.</p>
    </section>
    <section className="panel communications-policy" aria-labelledby={"rules-" + company.id}>
      <h2 id={"rules-" + company.id}><Send size={18} aria-hidden="true" /> Verzendregels van {company.name}</h2>
      {!company.autoOutreachAllowed ? <p>De Lille Ventures verstuurt nooit zelfstandig mail. Elke stap naar buiten is uw besluit.</p> : <>
        <p>{on ? `Aan sinds ${new Date(company.policy.approvedAt!).toLocaleDateString("nl-BE")}: hoogstens ${company.policy.dailyLimit} nieuwe contacten en opvolgmails per werkdag, alleen vanaf ${company.intakeEmail}.` : "Uit. Er vertrekt niets zelfstandig; een introductie wacht op uw goedkeuring per bericht."}</p>
        {punchsite ? <ul className="field-help">
          <li>Opbouw per werkdag: week 1 hoogstens 25, week 2 hoogstens 50, daarna hoogstens 100 (harde bovengrens).</li>
          <li>België: alleen rechtspersonen (KBO of eigen website) op hun algemene adres. Nederland: alleen BV en NV. Onbekende rechtsvorm: geen mail.</li>
          <li>Alleen {B2B_WINDOW_LABEL}, met afmeldzin. Hoogstens één herinnering na 5 werkdagen; elk antwoord stopt alles.</li>
          <li>Een positief antwoord wordt een taak voor Jules: een gratis voorbeeld en een concept-antwoord met de bestellink.</li>
        </ul> : <ul className="field-help">
          <li>Alleen bedrijven met een gepubliceerde rechtsvorm en een algemeen adres (info@, office@) op hun eigen website; nooit particulieren of persoonlijke adressen.</li>
          <li>Alleen {B2B_WINDOW_LABEL}, met afmeldzin en de vermelding dat een AI-assistent schrijft namens Brecht.</li>
          <li>Eén vaste opvolgmail na zeven dagen zonder antwoord. Elk echt antwoord gaat naar u en stopt alle automatische mail aan dat contact.</li>
          <li>Wie bij een van uw ondernemingen bezwaar maakte, krijgt van geen enkele onderneming nog een eerste contact.</li>
        </ul>}
        <p className="field-help">Vandaag: {company.today.sent} verstuurd · {company.today.readyDrafts} introductie(s) klaar · verzendvenster {sendingWindowOpen ? "open" : "dicht"} · mailbox {connected ? "verbonden" : "nog niet verbonden"}.</p>
        {!on && <label>Hoogstens per werkdag<input type="number" min={0} max={max} value={limit} onChange={e => setLimit(Math.max(0, Math.min(max, Math.floor(Number(e.target.value) || 0))))} /></label>}
        <button className={on ? "button secondary" : "button primary"} disabled={busy || (!on && !connected)} onClick={() => void toggle()}>{on ? `Zelfstandige mail van ${company.name} uitzetten` : `Zelfstandig mailen aanzetten (max. ${limit}/dag)`}</button>
      </>}
    </section>
    {punchsite && <PunchsiteOutreachPanel />}
    <section className="panel communications-policy" aria-labelledby={"handoff-" + company.id}>
      <h2 id={"handoff-" + company.id}>Interesse en antwoorden naar u</h2>
      <p>Elk zakelijk antwoord voor {company.name} gaat naar <strong>{company.handoffEmail}</strong>, verstuurd vanaf de eigen mailbox van {company.name}. De klant krijgt geen automatisch bericht; u antwoordt zelf.</p>
      <form className="stack" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void change("/handoff-address", { companyId: company.id, email: f.get("email") }, "Overdrachtsadres opgeslagen."); }}>
        <label>Ander overdrachtsadres<input name="email" type="email" required maxLength={254} autoComplete="off" /></label>
        <button className="button secondary" disabled={busy}>Adres opslaan</button>
      </form>
    </section>
  </>;
}
