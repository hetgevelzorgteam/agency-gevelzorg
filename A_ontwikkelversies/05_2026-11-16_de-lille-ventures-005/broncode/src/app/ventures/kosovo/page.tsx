import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { kosovoDossier as k } from "@/ventures/research/kosovo";
import "../ventures.css";
export default async function Kosovo() {
  if ((await currentUser())?.role !== "owner") redirect("/login");
  return <main className="ventures"><Link href="/ventures">← De Lille Ventures</Link>
    <header><small>Gespreksdossier · {k.date}</small><h1>{k.title}</h1></header>
    <article><h2>Voor het gesprek op 17 november</h2><ol>{k.summary.map(s=><li key={s}>{s}</li>)}</ol></article>
    <section><h2>Goederen en sourcing</h2>{k.markets.map(([name,body])=><details key={name}><summary>{name}</summary><p>{body}</p></details>)}</section>
    <section><h2>Onderzoek vóór een transactie</h2><ul>{k.checks.map(s=><li key={s}>{s}</li>)}</ul></section>
    <section><h2>Vragen aan de partner</h2><ol>{k.questions.map(s=><li key={s}>{s}</li>)}</ol></section>
    <section><h2>Bronnen</h2>{k.sources.map(([name,url])=><p key={url}><a href={url}>{name}</a></p>)}</section>
  </main>;
}
