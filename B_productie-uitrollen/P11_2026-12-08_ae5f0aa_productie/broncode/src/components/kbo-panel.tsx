"use client";
// Bedrijvenregister op de startpagina: hoeveel bouw- en vastgoedbedrijven per regio gekend zijn en hoeveel al in het CRM staan.
import { useCallback, useEffect, useState } from "react";
import { Building2 } from "lucide-react";

type Status = {
  total: number; byStatus: Record<string, number>; extractReady: boolean; folder?: string;
  byRegion: { region: string; total: number; leads: number; open: number }[];
  lastImport: { snapshot_date: string; status: string; error: string; finished_at: string | null; counts: { companies?: number; withWebsite?: number } } | null;
  today: { checked: number; leads: number } | null;
};

async function call(body?: unknown): Promise<Status> {
  const response = await fetch("/api/agency/kbo", { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || "De actie is niet gelukt.");
  return value;
}
const n = (value: number | undefined) => (value || 0).toLocaleString("nl-BE");

export function KboPanel({ owner }: { owner: boolean }) {
  const [status, setStatus] = useState<Status | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false), [notice, setNotice] = useState("");
  const act = async (fn: () => Promise<unknown>, success: string) => {
    setBusy(true); setNotice("");
    try { await fn(); setNotice(success); setError(""); } catch (e) { setError(e instanceof Error ? e.message : "Niet gelukt."); } finally { setBusy(false); }
  };
  const refresh = useCallback(async () => { try { setStatus(await call()); setError(""); } catch (e) { setError(e instanceof Error ? e.message : "Niet geladen."); } }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  if (!status) return error ? <p className="alert-banner" role="alert">{error}</p> : null;
  const run = (action: "import" | "finder", success: string) => act(async () => { await call({ action }); await refresh(); }, success);
  const s = status.byStatus;
  return <section className="panel kbo-panel" aria-labelledby="kbo-title">
    <h2 id="kbo-title"><Building2 size={18} aria-hidden="true" /> Alle bouw- en vastgoedbedrijven in de werkregio&apos;s</h2>
    {status.total ? <>
      <p>{n(status.total)} vennootschappen uit het officiële KBO-register (momentopname {status.lastImport?.snapshot_date || "onbekend"}). De opspoorder leest elke 10 minuten tussen 7 en 21 uur hun eigen website op een algemeen mailadres. Vandaag: {n(status.today?.checked)} gecontroleerd, {n(status.today?.leads)} nieuw in het CRM.</p>
      <table className="kbo-table"><thead><tr><th scope="col">Regio</th><th scope="col">Gekend</th><th scope="col">In CRM</th><th scope="col">Nog te controleren</th></tr></thead>
        <tbody>{status.byRegion.map(row => <tr key={row.region}><th scope="row">{row.region}</th><td>{n(row.total)}</td><td>{n(row.leads)}</td><td>{n(row.open)}</td></tr>)}</tbody></table>
      <p className="field-help">Zonder website: {n(s.no_website)} · geen algemeen adres op de site: {n(s.no_generic_email)} · site onbereikbaar: {n(s.site_unavailable)} · afgemeld: {n(s.excluded)}.</p>
    </> : <p>Nog geen register ingelezen. Zodra het KBO-bestand in de map staat, leest de agency alle actieve vennootschappen met een bouw- of vastgoedactiviteit in Oost-Vlaanderen, Antwerpen, West-Vlaanderen, Brussel en Henegouwen in.</p>}
    <p className="field-help">Alleen vennootschappen en verenigingen; geen eenmanszaken. Mailadressen uit het KBO worden nooit gebruikt: de agency mailt alleen naar het algemene adres dat een bedrijf zelf op zijn website zet.</p>
    {notice && <p className="field-help" role="status">{notice}</p>}
    {error && <p className="alert-banner" role="alert">{error}</p>}
    {busy && <p className="field-help" role="status">Bezig … een volledige inlading duurt enkele minuten.</p>}
    {status.lastImport?.status === "failed" && <p className="alert-banner" role="alert">Laatste inlading mislukt: {status.lastImport.error}</p>}
    {owner && <div className="button-row">
      <button className="button secondary" disabled={busy || !status.extractReady} onClick={() => void run("import", "KBO-register ingelezen.")}>{status.extractReady ? "Register (opnieuw) inlezen" : "Wacht op KBO-bestand"}</button>
      {status.total > 0 && <button className="button secondary" disabled={busy} onClick={() => void run("finder", "Opsporingsronde uitgevoerd.")}>Nu een ronde opsporen</button>}
    </div>}
    {owner && !status.extractReady && status.folder && <p className="field-help">Map voor het uitgepakte bestand: <code style={{ overflowWrap: "anywhere", wordBreak: "break-all" }}>{status.folder}</code></p>}
  </section>;
}
