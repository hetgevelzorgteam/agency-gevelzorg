// KBO Open Data → bedrijvenregister → CRM. Formaat volgens het officiële Cookbook KBO Open Data R018.00:
// CSV met komma, tekst tussen dubbele quotes, datums dd-mm-yyyy; codes worden opgezocht in code.csv.
// Licentie: persoonsgegevens mogen niet hergebruikt worden voor direct marketing. Daarom:
//  - alleen entiteiten rechtspersoon met een vennootschaps- of verenigingsvorm (geen eenmanszaken);
//  - KBO-mailadressen en telefoonnummers worden niet ingelezen of bewaard;
//  - een mail gaat enkel naar een algemeen adres dat het bedrijf zelf op zijn eigen website publiceert.
import { createReadStream } from "node:fs";
import { access, readdir, stat } from "node:fs/promises";
import { createInterface } from "node:readline";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { query, one, withDatabaseLock } from "./db";
import { event } from "./store";
import { AppError } from "./security";
import { canonicalDomain } from "./commercial";
import { localOfficeTime } from "./office-clock";
import { inspectBusinessSite, type SiteInspection } from "./public-business-contact";

export const KBO_REGIONS = ["Oost-Vlaanderen", "Antwerpen", "West-Vlaanderen", "Brussel", "Henegouwen"] as const;

/** Operating region of a Belgian postcode, or null outside GevelZorg's work area. */
export function regionForZip(zip: string): string | null {
  const z = Number(String(zip || "").trim());
  if (!Number.isInteger(z)) return null;
  if (z >= 1000 && z <= 1299) return "Brussel";
  if (z >= 2000 && z <= 2999) return "Antwerpen";
  if (z >= 6000 && z <= 6599 || z >= 7000 && z <= 7999) return "Henegouwen";
  if (z >= 8000 && z <= 8999) return "West-Vlaanderen";
  if (z >= 9000 && z <= 9999) return "Oost-Vlaanderen";
  return null;
}

// NACE-BEL prefixes (digits only) → CRM-categorieën. Longest prefix wins. 2025 is NACE-BEL 2025 (Rev. 2.1);
// its matches are listed per code in the import counts so they can be checked against code.csv descriptions.
const NACE: Record<"2008" | "2025", [string, string[]][]> = {
  "2008": [
    ["41101", ["Projectontwikkelaars"]], ["41102", ["Projectontwikkelaars"]], ["412", ["Algemene aannemers"]],
    ["4331", ["Renovatieaannemers"]], ["4333", ["Renovatieaannemers"]], ["4339", ["Renovatieaannemers"]],
    ["4332", ["Schrijnwerkers, ramen en schilders (doorverwijzers)"]], ["4334", ["Schrijnwerkers, ramen en schilders (doorverwijzers)"]],
    ["4391", ["Dakwerkers en schoonmaakbedrijven (doorverwijzers)"]], ["4399", ["Bouwbedrijven met onderaanneming"]],
    ["68311", ["Energiedeskundigen en makelaars (doorverwijzers)"]], ["68321", ["Syndici", "Vastgoedbeheerders"]], ["68322", ["Vastgoedbeheerders", "Patrimoniumbeheerders"]],
    ["7111", ["Architecten en studiebureaus"]], ["7112", ["Architecten en studiebureaus"]],
    ["8110", ["Facility management"]], ["8121", ["Dakwerkers en schoonmaakbedrijven (doorverwijzers)"]], ["8122", ["Dakwerkers en schoonmaakbedrijven (doorverwijzers)"]],
  ],
  "2025": [
    ["41", ["Algemene aannemers"]],
    ["4331", ["Renovatieaannemers"]], ["4333", ["Renovatieaannemers"]], ["4339", ["Renovatieaannemers"]],
    ["4332", ["Schrijnwerkers, ramen en schilders (doorverwijzers)"]], ["4334", ["Schrijnwerkers, ramen en schilders (doorverwijzers)"]],
    ["4399", ["Bouwbedrijven met onderaanneming"]],
    ["6831", ["Energiedeskundigen en makelaars (doorverwijzers)"]], ["6832", ["Syndici", "Vastgoedbeheerders"]],
    ["7111", ["Architecten en studiebureaus"]], ["7112", ["Architecten en studiebureaus"]],
    ["8110", ["Facility management"]], ["8121", ["Dakwerkers en schoonmaakbedrijven (doorverwijzers)"]], ["8122", ["Dakwerkers en schoonmaakbedrijven (doorverwijzers)"]],
  ],
};

export function naceCategories(version: string, code: string): string[] {
  const table = NACE[version as "2008" | "2025"];
  if (!table) return [];
  const digits = String(code || "").replace(/\D/g, "");
  let best: [string, string[]] | undefined;
  for (const row of table) if (digits.startsWith(row[0]) && (!best || row[0].length > best[0].length)) best = row;
  return best ? best[1] : [];
}

/** Our legal-form label for a KBO JuridicalForm description; "" when it is not an allowed legal person. */
export function legalFormFromDescription(description: string): string {
  const d = (description || "").toLowerCase();
  if (/vennootschap onder firma|maatschap|eenmanszaak|natuurlijk persoon/.test(d)) return "";
  if (/besloten vennootschap/.test(d)) return "BV";
  if (/naamloze vennootschap/.test(d)) return "NV";
  if (/co[öo]peratieve vennootschap/.test(d)) return "CV";
  if (/commanditaire vennootschap/.test(d)) return "CommV";
  if (/vereniging zonder winstoogmerk|internationale vereniging zonder winstoogmerk/.test(d)) return "VZW";
  if (/mede-eigenaar/.test(d)) return "VME";
  return "";
}

const SOCIAL = /(^|\.)(facebook|instagram|linkedin|twitter|x|tiktok|youtube|google|goo|wix|jouwweb|business\.site)\.(com|be|nl|gl|site)$/i;
export function normalizeWebsite(value: string): { website: string; domain: string } | null {
  const raw = String(value || "").trim();
  if (!raw || /@/.test(raw)) return null;
  const url = /^https?:\/\//i.test(raw) ? raw : "https://" + raw.replace(/^\/+/, "");
  const domain = canonicalDomain(url);
  if (!domain || SOCIAL.test(domain)) return null;
  return { website: "https://" + domain + "/", domain };
}

/** Minimal RFC-4180 line parser (KBO lines never contain line breaks inside a field). */
export function parseCsvLine(line: string): string[] {
  const out: string[] = []; let cur = ""; let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else quoted = false; } else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

async function eachRow(file: string, onRow: (row: Record<string, string>) => void | Promise<void>) {
  const lines = createInterface({ input: createReadStream(/* turbopackIgnore: true */ file, { encoding: "utf8" }), crlfDelay: Infinity });
  let header: string[] | null = null;
  for await (const rawLine of lines) {
    const line = header ? rawLine : rawLine.replace(/^﻿/, "");
    if (!line) continue;
    const cells = parseCsvLine(line);
    if (!header) { header = cells.map(h => h.trim()); continue; }
    const row: Record<string, string> = {};
    header.forEach((name, index) => { row[name] = cells[index] ?? ""; });
    await onRow(row);
  }
}

const isoDate = (value: string) => { const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value || ""); return m ? `${m[3]}-${m[2]}-${m[1]}` : ""; };

/** Fixed import folder next to the local database. Never a user-supplied path. */
export function kboDirectory() {
  const dataDir = path.resolve(/* turbopackIgnore: true */ process.env.AGENCY_DATA_DIR || ".agency-data/postgres");
  return path.join(path.dirname(dataDir), "kbo");
}

/** Newest folder (or the folder itself) that holds an extracted full KBO file. */
export async function findKboExtract(base = kboDirectory()): Promise<string | null> {
  const has = async (dir: string) => { try { await access(/* turbopackIgnore: true */ path.join(dir, "enterprise.csv")); return true; } catch { return false; } };
  if (await has(base)) return base;
  let entries: string[] = [];
  try { entries = await readdir(/* turbopackIgnore: true */ base); } catch { return null; }
  const dirs: { dir: string; time: number }[] = [];
  for (const name of entries) {
    const dir = path.join(base, name);
    try { const info = await stat(/* turbopackIgnore: true */ dir); if (info.isDirectory() && await has(dir)) dirs.push({ dir, time: info.mtimeMs }); } catch { /* skip */ }
  }
  dirs.sort((a, b) => b.time - a.time);
  return dirs[0]?.dir || null;
}

type Codes = Map<string, Map<string, string>>; // category → code → NL description
function codeLookup(codes: Codes, category: string, pattern: RegExp, fallback: string[]): Set<string> {
  const found = new Set<string>();
  for (const [code, description] of codes.get(category) || []) if (pattern.test(description)) found.add(code);
  return found.size ? found : new Set(fallback);
}

export type KboCounts = Record<string, number | Record<string, number>>;

/** Reads one extracted full KBO file and upserts the matching companies. Existing CRM links and statuses are kept. */
export async function importKbo(dir: string, actor: string) {
  const id = randomUUID();
  await query("INSERT INTO kbo_imports(id,status,started_by) VALUES($1,'running',$2)", [id, actor]);
  try {
    const meta: Record<string, string> = {};
    await eachRow(path.join(dir, "meta.csv"), row => { meta[row.Variable] = row.Value; });
    const snapshot = isoDate(meta.SnapshotDate || "") || new Date().toISOString().slice(0, 10);
    const codes: Codes = new Map();
    await eachRow(path.join(dir, "code.csv"), row => {
      if (row.Language !== "NL") return;
      if (!codes.has(row.Category)) codes.set(row.Category, new Map());
      codes.get(row.Category)!.set(row.Code, row.Description);
    });
    const legalPersonType = codeLookup(codes, "TypeOfEnterprise", /rechtspersoon/i, ["2"]);
    const normalSituation = codeLookup(codes, "JuridicalSituation", /normale toestand/i, ["000"]);
    const mainActivity = codeLookup(codes, "Classification", /hoofd/i, ["MAIN"]);
    const officialName = codeLookup(codes, "TypeOfDenomination", /maatschappelijke naam|^naam$/i, ["001"]);
    const seatAddress = codeLookup(codes, "TypeOfAddress", /zetel/i, ["REGO"]);
    const webContact = codeLookup(codes, "ContactType", /web/i, ["WEB"]);
    const dutch = codeLookup(codes, "Language", /nederlands/i, ["2"]);
    const naceLabels = new Map<string, string>();
    for (const version of ["2008", "2025"]) for (const [code, description] of codes.get("Nace" + version) || []) naceLabels.set(version + ":" + code.replace(/\D/g, ""), description);

    // 1. Main activities in scope (entity or establishment level).
    const matched = new Map<string, { categories: Set<string>; nace: Set<string> }>();
    const perNace: Record<string, number> = {};
    await eachRow(path.join(dir, "activity.csv"), row => {
      if (!mainActivity.has(row.Classification)) return;
      const categories = naceCategories(row.NaceVersion, row.NaceCode);
      if (!categories.length) return;
      const key = row.NaceVersion + ":" + row.NaceCode.replace(/\D/g, "");
      perNace[key + " " + (naceLabels.get(key) || "")] = (perNace[key + " " + (naceLabels.get(key) || "")] || 0) + 1;
      const hit = matched.get(row.EntityNumber) || { categories: new Set<string>(), nace: new Set<string>() };
      categories.forEach(c => hit.categories.add(c)); hit.nace.add(key);
      matched.set(row.EntityNumber, hit);
    });
    // 2. Establishments: lift their activities to the enterprise and remember them for addresses and websites.
    const enterprises = new Map<string, { categories: Set<string>; nace: Set<string>; establishments: string[] }>();
    for (const [number, hit] of matched) if (/^\d{4}\.\d{3}\.\d{3}$/.test(number)) enterprises.set(number, { ...hit, establishments: [] });
    const establishmentOwner = new Map<string, string>();
    await eachRow(path.join(dir, "establishment.csv"), row => {
      const own = matched.get(row.EstablishmentNumber);
      if (own) {
        const target = enterprises.get(row.EnterpriseNumber) || { categories: new Set<string>(), nace: new Set<string>(), establishments: [] };
        own.categories.forEach(c => target.categories.add(c)); own.nace.forEach(n => target.nace.add(n));
        enterprises.set(row.EnterpriseNumber, target);
      }
      if (own || enterprises.has(row.EnterpriseNumber)) {
        establishmentOwner.set(row.EstablishmentNumber, row.EnterpriseNumber);
        enterprises.get(row.EnterpriseNumber)?.establishments.push(row.EstablishmentNumber);
      }
    });
    // 3. Only active legal persons in a normal legal situation with an allowed legal form.
    const kept = new Map<string, { form: string; formCode: string; start: string }>();
    let naturalPersons = 0, otherForms = 0, abnormal = 0;
    const formLabels = codes.get("JuridicalForm") || new Map<string, string>();
    await eachRow(path.join(dir, "enterprise.csv"), row => {
      if (!enterprises.has(row.EnterpriseNumber)) return;
      if (!legalPersonType.has(row.TypeOfEnterprise)) { naturalPersons++; return; }
      if (!normalSituation.has(row.JuridicalSituation)) { abnormal++; return; }
      const formCode = row.JuridicalFormCAC || row.JuridicalForm;
      const form = legalFormFromDescription(formLabels.get(formCode) || "");
      if (!form) { otherForms++; return; }
      kept.set(row.EnterpriseNumber, { form, formCode, start: isoDate(row.StartDate) });
    });
    const owner = (entity: string) => kept.has(entity) ? entity : (establishmentOwner.get(entity) && kept.has(establishmentOwner.get(entity)!) ? establishmentOwner.get(entity)! : null);
    // 4. Names, addresses and websites of the kept companies.
    const names = new Map<string, { name: string; dutch: boolean }>();
    await eachRow(path.join(dir, "denomination.csv"), row => {
      if (!kept.has(row.EntityNumber) || !officialName.has(row.TypeOfDenomination)) return;
      const current = names.get(row.EntityNumber), isDutch = dutch.has(row.Language);
      if (!current || isDutch && !current.dutch) names.set(row.EntityNumber, { name: row.Denomination.trim(), dutch: isDutch });
    });
    const addresses = new Map<string, { zip: string; municipality: string; street: string; region: string; seat: boolean }>();
    await eachRow(path.join(dir, "address.csv"), row => {
      const enterprise = owner(row.EntityNumber);
      if (!enterprise || row.DateStrikingOff) return;
      const region = regionForZip(row.Zipcode);
      if (!region) return;
      const seat = row.EntityNumber === enterprise && seatAddress.has(row.TypeOfAddress);
      const current = addresses.get(enterprise);
      if (current && (current.seat || !seat)) return;
      addresses.set(enterprise, { zip: row.Zipcode, municipality: row.MunicipalityNL || row.MunicipalityFR, street: [row.StreetNL || row.StreetFR, row.HouseNumber].filter(Boolean).join(" "), region, seat });
    });
    const websites = new Map<string, { website: string; domain: string }>();
    await eachRow(path.join(dir, "contact.csv"), row => {
      if (!webContact.has(row.ContactType)) return; // e-mail and phone are never read
      const enterprise = owner(row.EntityNumber);
      if (!enterprise || websites.has(enterprise)) return;
      const site = normalizeWebsite(row.Value);
      if (site) websites.set(enterprise, site);
    });
    // 5. Upsert in batches. Newer snapshots refresh register facts; CRM status and links are never reset.
    let written = 0, withWebsite = 0;
    const perRegion: Record<string, number> = {}, perCategory: Record<string, number> = {};
    let batch: unknown[][] = [];
    const flush = async () => {
      if (!batch.length) return;
      const values: unknown[] = [];
      const rows = batch.map(r => "(" + r.map(v => { values.push(v); return "$" + values.length; }).join(",") + ")").join(",");
      await query(`INSERT INTO kbo_companies(enterprise_number,name,legal_form,juridical_form_code,start_date,zipcode,municipality,street,region,nace_codes,categories,website,canonical_domain,snapshot_date,status)
        SELECT v.n,v.name,v.form,v.code,v.start,v.zip,v.mun,v.street,v.region,v.nace::jsonb,v.cats::jsonb,v.web,NULLIF(v.dom,''),v.snap,v.status FROM (VALUES ${rows}) v(n,name,form,code,start,zip,mun,street,region,nace,cats,web,dom,snap,status)
        ON CONFLICT(enterprise_number) DO UPDATE SET name=EXCLUDED.name,legal_form=EXCLUDED.legal_form,juridical_form_code=EXCLUDED.juridical_form_code,start_date=EXCLUDED.start_date,
          zipcode=EXCLUDED.zipcode,municipality=EXCLUDED.municipality,street=EXCLUDED.street,region=EXCLUDED.region,nace_codes=EXCLUDED.nace_codes,categories=EXCLUDED.categories,
          website=CASE WHEN kbo_companies.status IN ('new','no_website') THEN EXCLUDED.website ELSE kbo_companies.website END,
          canonical_domain=CASE WHEN kbo_companies.status IN ('new','no_website') THEN EXCLUDED.canonical_domain ELSE kbo_companies.canonical_domain END,
          status=CASE WHEN kbo_companies.status='no_website' AND EXCLUDED.website<>'' THEN 'new' ELSE kbo_companies.status END,
          snapshot_date=EXCLUDED.snapshot_date,updated_at=now()
        WHERE EXCLUDED.snapshot_date>=kbo_companies.snapshot_date`, values);
      written += batch.length; batch = [];
    };
    for (const [number, info] of kept) {
      const address = addresses.get(number), name = names.get(number)?.name;
      if (!address || !name) continue;
      const hit = enterprises.get(number)!, site = websites.get(number);
      const categories = [...hit.categories];
      perRegion[address.region] = (perRegion[address.region] || 0) + 1;
      categories.forEach(c => { perCategory[c] = (perCategory[c] || 0) + 1; });
      if (site) withWebsite++;
      batch.push([number, name.slice(0, 320), info.form, info.formCode, info.start, address.zip, address.municipality, address.street, address.region,
        JSON.stringify([...hit.nace]), JSON.stringify(categories), site?.website || "", site?.domain || "", snapshot, site ? "new" : "no_website"]);
      if (batch.length >= 200) await flush();
    }
    await flush();
    const counts = { companies: written, withWebsite, naturalPersonsSkipped: naturalPersons, otherLegalFormsSkipped: otherForms, abnormalSituationSkipped: abnormal, perRegion, perCategory, perNace };
    await query("UPDATE kbo_imports SET status='completed',snapshot_date=$2,extract_number=$3,counts=$4::jsonb,finished_at=now() WHERE id=$1", [id, snapshot, meta.ExtractNumber || "", JSON.stringify(counts)]);
    await event({ companyId: "gevelzorg", agentId: "b2b-prospector", actorId: actor, kind: "kbo_import", message: `KBO-register ingelezen (momentopname ${snapshot}): ${written} bouw- en vastgoedbedrijven in de werkregio's, waarvan ${withWebsite} met website. Eenmanszaken en KBO-mailadressen zijn niet overgenomen.`, detail: counts });
    return { id, snapshot, ...counts };
  } catch (error) {
    await query("UPDATE kbo_imports SET status='failed',error=$2,finished_at=now() WHERE id=$1", [id, error instanceof Error ? error.message.slice(0, 500) : "Onbekende fout"]);
    throw error;
  }
}

/** Starts an import of the newest extract in the fixed folder, once at a time. */
export async function startKboImport(actor: string) {
  if (process.env.VERCEL) throw new AppError(409, "Het KBO-bestand wordt lokaal ingelezen; online is dit nog niet beschikbaar.");
  const dir = await findKboExtract();
  if (!dir) throw new AppError(404, "Geen uitgepakt KBO-bestand gevonden in de map " + kboDirectory() + ".");
  if (await one("SELECT id FROM kbo_imports WHERE status='running' AND started_at>now()-interval '2 hours'")) throw new AppError(409, "Er loopt al een KBO-inlading.");
  return importKbo(dir, actor);
}

const regionRank = "CASE region WHEN 'Oost-Vlaanderen' THEN 1 WHEN 'Antwerpen' THEN 2 WHEN 'West-Vlaanderen' THEN 3 WHEN 'Brussel' THEN 4 ELSE 5 END";
const categoryRank = "CASE WHEN categories ?| array['Syndici','Vastgoedbeheerders'] THEN 1 WHEN categories ?| array['Algemene aannemers','Renovatieaannemers','Projectontwikkelaars'] THEN 2 WHEN categories ? 'Architecten en studiebureaus' THEN 3 ELSE 4 END";

function partnerType(categories: string[]) {
  if (categories.some(c => ["Syndici", "Vastgoedbeheerders", "Patrimoniumbeheerders", "Projectontwikkelaars", "Facility management"].includes(c))) return "direct_customer";
  if (categories.some(c => ["Algemene aannemers", "Renovatieaannemers", "Bouwbedrijven met onderaanneming"].includes(c))) return "subcontract_partner";
  return "referral_partner";
}

async function finderTask(day: string) {
  const id = "kbo-finder-" + day;
  await query("INSERT INTO assignments(id,company_id,department_id,manager_id,agent_id,created_by,title,brief,status,phase,work_kind,operational_day,run_limit_micro_usd) VALUES($1,'gevelzorg','b2b','b2b-manager','b2b-prospector','kbo-finder',$2,$3,'completed','done','kbo_finder',$4,1000) ON CONFLICT(id) DO NOTHING",
    [id, "Opspoorder · websitecontrole KBO-bedrijven " + day, "Niet-AI controle: per KBO-bedrijf de eigen website en contactpagina lezen en een gepubliceerd algemeen adres noteren. Geen AI-kosten.", day]);
  return id;
}

/** One bounded round of the finder: official websites of register companies → CRM lead with a published generic address. No AI. */
export async function kboFinderRound(options: { limit?: number; deadlineMs?: number; inspect?: (website: string, domain: string) => Promise<SiteInspection>; now?: Date } = {}) {
  return withDatabaseLock("kbo-finder", async () => {
    const limit = Math.max(1, Math.min(60, options.limit ?? 30)), deadline = Date.now() + (options.deadlineMs ?? 45000);
    const inspect = options.inspect || inspectBusinessSite;
    const rows = await query<{ enterprise_number: string; name: string; legal_form: string; region: string; municipality: string; categories: string[]; nace_codes: string[]; website: string; canonical_domain: string }>(
      `SELECT enterprise_number,name,legal_form,region,municipality,categories,nace_codes,website,canonical_domain FROM kbo_companies WHERE status='new' AND canonical_domain IS NOT NULL ORDER BY ${regionRank},${categoryRank},enterprise_number LIMIT $1`, [limit]);
    if (!rows.length) return { checked: 0, leads: 0, noAddress: 0, unavailable: 0, existing: 0 };
    const taskId = await finderTask(localOfficeTime(options.now).day);
    let checked = 0, leads = 0, noAddress = 0, unavailable = 0, existing = 0;
    for (const company of rows) {
      if (Date.now() >= deadline) break;
      const set = (status: string, note: string, leadId: string | null = null) =>
        query("UPDATE kbo_companies SET status=$2,note=$3,lead_id=COALESCE($4,lead_id),checked_at=now(),updated_at=now() WHERE enterprise_number=$1", [company.enterprise_number, status, note, leadId]);
      if (await one("SELECT address FROM suppression WHERE company_id='gevelzorg' AND address=$1", [company.canonical_domain])) { await set("excluded", "Domein staat op de afmeldlijst."); continue; }
      const known = await one<{ id: string; contact_email: string }>("SELECT id,contact_email FROM leads WHERE company_id='gevelzorg' AND canonical_domain=$1", [company.canonical_domain]);
      if (known?.contact_email) { await set("lead", "Bestond al in het CRM met adres; niet opnieuw gelezen.", known.id); existing++; continue; }
      checked++;
      let result: SiteInspection;
      try { result = await inspect(company.website, company.canonical_domain); }
      catch (error) { await set("site_unavailable", error instanceof Error ? error.message.slice(0, 200) : "Website onbereikbaar"); unavailable++; continue; }
      if (result.blocked) { await set("site_unavailable", "Website vraagt geen automatische bezoekers (robots.txt)."); unavailable++; continue; }
      if (!result.generalEmail) { await set("no_generic_email", "Geen algemeen adres (info@, office@ …) op de eigen website gevonden."); noAddress++; continue; }
      const kbo = "https://kbopub.economie.fgov.be/kbopub/toonondernemingps.html?ondernemingsnummer=" + company.enterprise_number.replace(/\D/g, "");
      const reason = `KBO-hoofdactiviteit (${company.nace_codes.join(", ")}) als ${company.categories.join(" / ")} in ${company.municipality}, ${company.region}. Rechtsvorm ${company.legal_form} volgens KBO.`;
      const priority = Math.min(5, 3 + (["Oost-Vlaanderen", "Antwerpen"].includes(company.region) ? 1 : 0) + (company.categories.some(c => ["Syndici", "Vastgoedbeheerders", "Algemene aannemers", "Renovatieaannemers"].includes(c)) ? 1 : 0));
      // An existing CRM relation keeps its own research and qualification; only the missing address is filled in.
      const lead = known ? (await query("UPDATE leads SET contact_email=$2,email_kind='generic_entity_unverified',contact_methods=$3::jsonb,legal_form=CASE WHEN legal_form='' THEN $4 ELSE legal_form END,updated_at=now() WHERE id=$1 AND contact_email='' RETURNING id",
        [known.id, result.generalEmail, JSON.stringify(result.pages.map(p => p.url)), company.legal_form]), known) : await one<{ id: string }>(`INSERT INTO leads(id,company_id,name,website,canonical_domain,status,regions,categories,partner_type,relevant_services,interest_reason,sources,verified_at,priority,assigned_agent,contact_email,email_kind,contact_methods,legal_form,qualified)
        VALUES($1,'gevelzorg',$2,$3,$4,'researched',$5::jsonb,$6::jsonb,$7,'[]'::jsonb,$8,$9::jsonb,now(),$10,'b2b-prospector',$11,'generic_entity_unverified',$12::jsonb,$13,true)
        ON CONFLICT(company_id,canonical_domain) WHERE canonical_domain IS NOT NULL DO UPDATE SET updated_at=now() RETURNING id`,
        [randomUUID(), company.name, company.website, company.canonical_domain, JSON.stringify([company.region]), JSON.stringify(company.categories), partnerType(company.categories), reason,
          JSON.stringify([kbo, ...result.pages.map(p => p.url)]), priority, result.generalEmail, JSON.stringify(result.pages.map(p => p.url)), company.legal_form]);
      for (const page of result.pages) await query("INSERT INTO source_records(id,task_id,url,title,evidence) VALUES($1,$2,$3,$4,$5) ON CONFLICT(task_id,url) DO UPDATE SET evidence=$5,retrieved_at=now()",
        [randomUUID(), taskId, page.url, company.name + " — eigen website", "Werkelijk opgehaalde HTML-tekst: " + page.text + (page.hasEmail ? "\nLetterlijk gepubliceerd algemeen adres: " + result.generalEmail : "")]);
      await set("lead", "Algemeen adres " + result.generalEmail + " gevonden op de eigen website.", lead!.id);
      leads++;
    }
    if (checked || existing) await event({ companyId: "gevelzorg", taskId, agentId: "b2b-prospector", kind: "kbo_finder_round", message: `Opspoorder: ${checked} bedrijfswebsites gelezen, ${leads} nieuwe CRM-relaties met algemeen adres, ${noAddress} zonder algemeen adres, ${unavailable} onbereikbaar${existing ? ", " + existing + " al gekend" : ""}.`, detail: { checked, leads, noAddress, unavailable, existing } });
    return { checked, leads, noAddress, unavailable, existing };
  });
}

/** Register coverage for the owner: how much of the work area is known, checked and in the CRM. */
export async function kboStatus() {
  const [totals, byRegion, lastImport, today] = await Promise.all([
    query<{ status: string; count: number }>("SELECT status,count(*)::int count FROM kbo_companies GROUP BY status"),
    query<{ region: string; total: number; leads: number; open: number }>("SELECT region,count(*)::int total,count(*) FILTER (WHERE status='lead')::int leads,count(*) FILTER (WHERE status='new')::int open FROM kbo_companies GROUP BY region ORDER BY region"),
    one("SELECT id,snapshot_date,status,counts,error,started_at,finished_at FROM kbo_imports ORDER BY started_at DESC LIMIT 1"),
    one<{ checked: number; leads: number }>("SELECT count(*)::int checked,count(*) FILTER (WHERE status='lead')::int leads FROM kbo_companies WHERE checked_at>=date_trunc('day',now() AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels'"),
  ]);
  const by = Object.fromEntries(totals.map(r => [r.status, r.count]));
  return { total: totals.reduce((s, r) => s + r.count, 0), byStatus: by, byRegion, lastImport, today, folder: kboDirectory() };
}
