import type { DatabaseOutage } from "@/lib/db-health";

const clock = (value: string) => new Intl.DateTimeFormat("nl-BE", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "long", timeZone: "Europe/Brussels" }).format(new Date(value));

export function OutageScreen({ outage }: { outage: DatabaseOutage }) {
  const quota = outage.kind === "quota";
  return <main className="standalone-state outage-state" role="alert">
    <span className="eyebrow">AGENCY DE LILLE · STORING</span>
    <h1>{quota ? "De online opslag is tijdelijk geblokkeerd." : "De opslag is even niet bereikbaar."}</h1>
    <p>{outage.message}</p>
    <ul className="outage-facts">
      <li><strong>Wat er veilig is:</strong> opdrachten, resultaten en klantgegevens blijven bij de provider bewaard. Niets wordt met een oudere kopie overschreven.</li>
      <li><strong>Wat deze controle nu doet:</strong> dit serverproces wacht met een nieuwe verbindingspoging tot ongeveer {clock(outage.retryAfter)}. Andere serverinstanties stellen hun eigen pauze in zodra zij dezelfde fout zien; zonder database kunnen ook zij geen taakstappen opslaan of berichten verwerken.</li>
      {quota && <li><strong>Wat er nodig is:</strong> geen betaalde upgrade. Na het herstel van het gratis quotum of een bewuste eigenaarsbeslissing wordt eerst een export van de recentste gegevens gemaakt.</li>}
    </ul>
    <p className="field-help">Storingscode: {outage.code} · vastgesteld {clock(outage.since)}</p>
    <a className="button primary" href="/">Opnieuw controleren</a>
  </main>;
}
