"use client";
export default function ErrorPage({reset}:{reset:()=>void}){return <main className="standalone-state"><span className="eyebrow">AGENCY DE LILLE</span><h1>Even opnieuw verbinden.</h1><p>De gegevens konden niet worden geladen. Controleer de databaseconfiguratie of probeer opnieuw.</p><button className="button primary" onClick={reset}>Opnieuw proberen</button></main>;}
