// Herstelproef voor één volledig, FICTIEF PunchSite-dossier (masterprompt deel 5 punt 6, chat D, 30 nov 2026).
// Werkt alleen in tijdelijke mappen die de proef zelf aanmaakt: geen productie, geen .env, geen echte klant.
// Bewijst: dossier aanmaken -> koude kopie (back-up) -> incident (dossier gewist) -> herstel in een APARTE map ->
// zelfde vingerafdruk, geen weesrijen. Meet ook welke tabellen het logische back-upscript (scripts/backup.ts) mist.
import { PGlite } from "@electric-sql/pglite";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";

type Q = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
export const FICTIVE_REF = "FICTIEF-HERSTEL-01";

const DOSSIER_QUERIES: [string, string][] = [
  ["punchsite_builds", "SELECT * FROM punchsite_builds WHERE reference=$1"],
  ["punchsite_versions", "SELECT * FROM punchsite_versions WHERE reference=$1 ORDER BY version"],
  ["punchsite_corrections", "SELECT * FROM punchsite_corrections WHERE reference=$1 ORDER BY id"],
  ["activities", "SELECT kind,message,detail,created_at FROM activities WHERE detail->>'reference'=$1 ORDER BY id"],
];

export async function dossierFingerprint(q: Q, ref = FICTIVE_REF) {
  const rows: Record<string, unknown[]> = {};
  for (const [name, sql] of DOSSIER_QUERIES) rows[name] = await q(sql, [ref]);
  const counts = Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.length]));
  return { counts, sha256: createHash("sha256").update(JSON.stringify(rows)).digest("hex") };
}

async function orphanCount(q: Q) {
  const fks = await q<{ child: string; ccol: string; parent: string; pcol: string }>(`SELECT format('%I.%I',cn.nspname,cl.relname) child, a.attname ccol, format('%I.%I',pn.nspname,pl.relname) parent, pa.attname pcol
    FROM pg_constraint c JOIN pg_class cl ON cl.oid=c.conrelid JOIN pg_namespace cn ON cn.oid=cl.relnamespace JOIN pg_class pl ON pl.oid=c.confrelid JOIN pg_namespace pn ON pn.oid=pl.relnamespace
    JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1] JOIN pg_attribute pa ON pa.attrelid=c.confrelid AND pa.attnum=c.confkey[1]
    WHERE c.contype='f' AND array_length(c.conkey,1)=1`);
  let n = 0;
  for (const f of fks) n += Number((await q<{ n: string }>(`SELECT count(*)::text n FROM ${f.child} x WHERE x."${f.ccol}" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ${f.parent} p WHERE p."${f.pcol}"=x."${f.ccol}")`))[0].n);
  return { foreignKeys: fks.length, orphans: n };
}

/** Tabellen in de database die scripts/backup.ts niet meeneemt (zonder het script uit te voeren). */
export async function logicalBackupGaps(q: Q, backupScript = path.resolve("scripts/backup.ts")) {
  const text = await readFile(backupScript, "utf8");
  const listed = new Set([...(/const tables=\[([^\]]+)\]/.exec(text)?.[1] || "").matchAll(/"([a-z_]+)"/g)].map(m => m[1]));
  const all = (await q<{ name: string }>("SELECT table_name name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY 1")).map(r => r.name);
  return { listed: listed.size, missing: all.filter(t => !listed.has(t)) };
}

export async function runRestoreProof() {
  const root = await mkdtemp(path.join(tmpdir(), "punchsite-herstelproef-"));
  const live = path.join(root, "live", "postgres"), backup = path.join(root, "backup", "postgres"), restored = path.join(root, "hersteld", "postgres");
  process.env.AGENCY_DATA_DIR = live;
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY; delete process.env.MOLLIE_API_KEY;
  const db = await import("./db");
  const { ensureStudio, registerBuild } = await import("./punchsite-studio");
  const { ensureCorrections } = await import("./punchsite-corrections");
  const q: Q = async (sql, params = []) => (await db.query(sql, params)) as never;
  try {
    // 1. Fictief dossier: bestelling, twee versies, een correctieronde en de logregels.
    await ensureStudio(); await ensureCorrections();
    await registerBuild({ reference: FICTIVE_REF, caseId: "case-fictief-herstel", customer: "Bakkerij Voorbeeld (fictief)", subject: "PunchSite Professional", packageId: "professional",
      extras: { rush: false, extraPages: 1, languages: [], businessProfile: true, customerName: "Fictieve Klant" } as never });
    const site = { title: "Bakkerij Voorbeeld", pages: ["home", "aanbod", "contact"], contact: "info@voorbeeld.invalid" };
    await q("UPDATE punchsite_builds SET status='review', sector='bakkerij', site=$2::jsonb, checks=$3::jsonb, revisions=1, preview_hash=$4 WHERE reference=$1",
      [FICTIVE_REF, JSON.stringify(site), JSON.stringify([{ check: "tekst", ok: true }, { check: "links", ok: true }]), "fictief" + Date.now()]);
    await q("INSERT INTO punchsite_versions(reference,version,round,site) VALUES($1,1,0,$2::jsonb),($1,2,1,$3::jsonb)", [FICTIVE_REF, JSON.stringify(site), JSON.stringify({ ...site, pages: [...site.pages, "over ons"] })]);
    await q("INSERT INTO punchsite_corrections(id,reference,round,source,note,status,points,done) VALUES($1,$2,1,'klant','Graag een pagina over ons','sent',$3::jsonb,$3::jsonb)", ["corr-" + FICTIVE_REF, FICTIVE_REF, JSON.stringify(["pagina over ons"])]);
    await q("INSERT INTO activities(kind,message,detail) VALUES('order_queued','Fictieve bestelling voor de herstelproef',$1::jsonb),('correction_sent','Fictieve correctie verstuurd',$1::jsonb)", [JSON.stringify({ reference: FICTIVE_REF })]);
    const before = await dossierFingerprint(q);
    const gaps = await logicalBackupGaps(q);
    await db.closeDatabase();

    // 2. Back-up: koude kopie van de volledige datamap (alles, ook tabellen die backup.ts mist).
    let t = Date.now(); await cp(live, backup, { recursive: true }); const backupMs = Date.now() - t;

    // 3. Incident: het dossier verdwijnt uit de live-database.
    await q("DELETE FROM punchsite_corrections WHERE reference=$1", [FICTIVE_REF]);
    await q("DELETE FROM punchsite_versions WHERE reference=$1", [FICTIVE_REF]);
    await q("DELETE FROM punchsite_builds WHERE reference=$1", [FICTIVE_REF]);
    await q("DELETE FROM activities WHERE detail->>'reference'=$1", [FICTIVE_REF]);
    const afterIncident = await dossierFingerprint(q);
    await db.closeDatabase();

    // 4. Herstel in een APARTE map (de back-up zelf blijft onaangeroerd), openen en verifiëren.
    t = Date.now(); await cp(backup, restored, { recursive: true });
    const pg = new PGlite(restored); await pg.waitReady;
    const rq: Q = async (sql, params = []) => (await pg.query(sql, params)).rows as never;
    const after = await dossierFingerprint(rq);
    const integrity = await orphanCount(rq);
    const restoreMs = Date.now() - t;
    await pg.close();
    return { measuredAt: new Date().toISOString(), reference: FICTIVE_REF, before, afterIncident, after, identical: before.sha256 === after.sha256, integrity, backupMs, restoreMs, logicalBackup: gaps };
  } finally {
    await db.closeDatabase().catch(() => undefined);
    await rm(root, { recursive: true, force: true }).catch(() => undefined);
  }
}
