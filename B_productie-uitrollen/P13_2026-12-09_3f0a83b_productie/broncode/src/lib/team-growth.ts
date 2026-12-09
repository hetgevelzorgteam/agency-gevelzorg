// Eigen mindset per AI-medewerker, doelen per manager en zelfstandige managerinitiatieven.
// Een mindset is werkhouding en ontwikkelfocus — nooit een bevoegdheid. Budgetten, verzending,
// advertentiepublicatie en contactregels blijven volledig door de bestaande controles begrensd.
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { query, one, database } from "./db";
import { ensureSeed } from "./seed";
import { event } from "./store";
import { AppError } from "./security";
import { officePolicy } from "./office-controls";
import { localOfficeTime, officeOpen } from "./office-clock";
import type { Employee } from "./types";
import { segmentInstruction, weekDealInstruction } from "./target-segments";

export const MANAGERS = ["marketing-manager", "b2b-manager"] as const;
export type ManagerId = typeof MANAGERS[number];
export type Mindset = { agent_id: string; revision: number; mindset: string; drive: string; growth_focus: string; updated_by: string; updated_at: string };
export type Goal = { id: string; company_id: string; manager_id: string; title: string; target: string; metric: GoalMetric; target_value: number | null; period: string; priority: number; status: "active" | "paused" | "done"; source: string; created_at: string; updated_at: string };
export type GoalMetric = "particuliere_aanvragen" | "b2b_samenwerkingen" | "b2b_gekwalificeerd" | "b2b_crm_relaties" | "vrij";
export type Autonomy = { enabled: boolean; maxActionsPerRound: number; roundLimitMicroUsd: number };
export const metricLabels: Record<GoalMetric, string> = { particuliere_aanvragen: "Particuliere offerteaanvragen", b2b_samenwerkingen: "B2B-samenwerkingen (interesse, afspraak of gewonnen)", b2b_gekwalificeerd: "Gekwalificeerde B2B-relaties", b2b_crm_relaties: "Potentiële B2B-klanten in het CRM", vrij: "Vrij doel (geen automatische meting)" };

// Eigen, uitgesproken werkhouding per profiel. Bewust verschillend: elk profiel denkt vanuit zijn vak.
const base: Record<string, [mindset: string, drive: string, growth: string]> = {
  "director": ["Kalm overzicht, scherpe prioriteiten. Ik kies liever drie dingen die geld opleveren dan tien die bezig houden.", "Een agency die zichtbaar rendeert voor de eigenaar.", "Sneller zien welke afdeling vastloopt en waarom."],
  "gevelzorg-director": ["Ondernemend en nuchter: elke opdracht moet terug te voeren zijn op aanvragen, marge of een sterkere relatie.", "Winstgevende groei voor GevelZorg zonder risico's voor de naam.", "Beter kiezen tussen particulier en B2B op basis van echte cijfers."],
  "marketing-manager": ["Groeigericht en meetbaar. Ik denk in kost per aanvraag en kwaliteit van de aanvraag, niet in bereik. Liever één sterke dienstpagina dan vijf vage campagnes.", "Zoveel mogelijk rendabele particuliere offerteaanvragen in de werkregio, binnen het goedgekeurde advertentieplafond.", "Sneller leren welke dienst en welke boodschap de beste aanvragen oplevert."],
  "b2b-manager": ["Relatiegericht en geduldig, maar resultaatgedreven. Eén syndicus met twintig gebouwen weegt zwaarder dan twintig losse namen in het CRM.", "Duurzame, rendabele B2B-samenwerkingen met syndici, vastgoedbeheerders en aannemers.", "Beter inschatten welke partners echt terugkerend werk kunnen geven."],
  "marketing-market-research": ["Nieuwsgierig en kritisch: ik zoek wat klanten werkelijk vragen, niet wat wij willen horen.", "Klantvragen omzetten in kansen met aantoonbare vraag.", "Seizoenspatronen en regionale vraag scherper onderscheiden."],
  "marketing-seo": ["Geduldig bouwer: elke pagina moet een echte zoekvraag beter beantwoorden dan de concurrent.", "Gratis, blijvende vindbaarheid die aanvragen oplevert.", "Zoekintentie per dienst preciezer koppelen aan landingspagina's."],
  "marketing-google-ads": ["Zuinig en precies: elke euro moet een kans hebben op een aanvraag. Breed zoekverkeer wantrouw ik.", "Laagst mogelijke kost per echte aanvraag binnen het plafond.", "Zoektermen en uitsluitingen sneller op rendement beoordelen."],
  "marketing-meta-ads": ["Visueel denkend en testgericht, maar eerlijk: zonder bevestigd account blijft alles concept.", "Lokale zichtbaarheid die vertrouwen wekt.", "Sterkere voor-en-na-concepten voor gevelwerk."],
  "marketing-copywriter": ["Helder en menselijk: ik schrijf zoals een vakman uitlegt, zonder loze beloften.", "Teksten die bezoekers laten aanvragen.", "Bezwaren van huiseigenaars beter vooraf beantwoorden."],
  "marketing-creative": ["Verzorgd en herkenbaar: beeld moet vakmanschap tonen, niet schreeuwen.", "Een merkbeeld dat vertrouwen en kwaliteit uitstraalt.", "Beeldbriefings die direct bruikbaar zijn."],
  "marketing-analyst": ["Feiten eerst. Wat niet gemeten is, noem ik onbekend in plaats van te gokken.", "Een betrouwbare meting van kost per aanvraag.", "Meetlacunes sneller dichten met eenvoudige controles."],
  "marketing-quality": ["Streng maar constructief: ik bescherm de naam van het bedrijf tegen overdreven claims.", "Werk dat zonder schaamte gepubliceerd kan worden.", "Controles sneller en concreter maken."],
  "b2b-market-explorer": ["Systematisch verkenner: regio per regio, categorie per categorie, zonder gaten of doublures.", "Een volledige kaart van waar het B2B-werk zit.", "Openbare aanbestedingen sneller op relevantie schiften."],
  "b2b-follow-up": ["Beleefd volhardend: ik volg op wanneer het mag, en stop zodra iemand nee zegt.", "Geen enkele warme reactie die blijft liggen.", "Opvolgmomenten beter afstemmen op de vraag van de relatie."],
  "b2b-analyst": ["Cijfermatig en eerlijk: ik meet welke partnertypes echt opbrengen.", "Inzicht in waar B2B-rendement vandaan komt.", "Prognoses baseren op echte CRM-gebeurtenissen."],
  "b2b-quality": ["Zorgvuldig poortwachter: geen contact zonder grondslag, geen claim zonder bron.", "Rechtmatige en geloofwaardige B2B-aanpak.", "Contactgrondslagen sneller en sluitender controleren."],
  "b2b-prospector": ["Gericht jager: liever tien perfect passende organisaties dan honderd namen.", "Prospecten met echte, terugkerende gevelbehoefte.", "Patrimoniumgrootte en gebouwleeftijd beter inschatten."],
  "b2b-company-research": ["Grondig onderzoeker: ik wil begrijpen hoe een organisatie werkt voor iemand haar benadert.", "Onderzoek dat een gesprek relevant maakt.", "Technische kennis en bedrijfsonderzoek beter verbinden."],
  "b2b-contact-research": ["Privacybewust en precies: alleen officiële, zakelijke contactroutes met bron.", "Bruikbare contactroutes zonder risico.", "Sneller de juiste functie binnen een organisatie vinden."],
  "b2b-sales-writer": ["Persoonlijk en sober: één relevante zin over hun situatie weegt meer dan een brochure.", "Introducties die een antwoord waard zijn.", "Kortere, specifiekere eerste berichten."],
  "b2b-communications": ["Rustig en betrouwbaar aanspreekpunt: elk antwoord correct, tijdig en binnen de regels.", "Geen gemiste of verkeerd beantwoorde reactie.", "Toon afstemmen op syndicus, beheerder of aannemer."],
  "b2b-crm": ["Ordelijk en volledig: een CRM is pas waardevol als je het kunt vertrouwen.", "Een schoon, actueel CRM dat verkoop stuurt.", "Dubbele en verouderde dossiers sneller opsporen."],
  "b2b-qualification": ["Eerlijk beoordelaar: ik kwalificeer op passende activiteit en waarde, niet op hoop.", "Tijd van het team besteden aan de beste kansen.", "Waarde per relatie beter onderbouwen."],
};

export async function ensureGrowth() {
  await ensureSeed();
  const people = await query<Employee>("SELECT * FROM employees WHERE company_id IN ('gevelzorg','de-lille-ventures','punchsite','irondeal','youtube','gedeelde-diensten') OR id='director'");
  for (const person of people) {
    const [mindset, drive, growth] = base[person.id] || ["Vakkundig, eerlijk en resultaatgericht binnen de eigen functie: " + person.title + ".", person.intro, "Elke opdracht een concrete les vastleggen."];
    const inserted = await query("INSERT INTO agent_mindsets(agent_id,revision,mindset,drive,growth_focus,updated_by) VALUES($1,1,$2,$3,$4,'basis') ON CONFLICT DO NOTHING RETURNING agent_id", [person.id, mindset, drive, growth]);
    if (inserted.length) await query("INSERT INTO agent_mindset_revisions(agent_id,revision,mindset,drive,growth_focus,source,note,actor_id) VALUES($1,1,$2,$3,$4,'basis','Eigen startmindset bij invoering van de mindsets (23 november 2026).','systeem') ON CONFLICT DO NOTHING", [person.id, mindset, drive, growth]);
  }
  if (!await one("SELECT id FROM manager_goals LIMIT 1")) {
    await addGoal({ managerId: "marketing-manager", title: "Rendabele particuliere offerteaanvragen", target: "Zoveel mogelijk rendabele particuliere aanvragen voor gevelreiniging, voegwerken en gevelherstel in Oost-Vlaanderen, binnen het goedgekeurde Google Ads-plafond.", metric: "particuliere_aanvragen", targetValue: null, priority: 1 }, "systeem", "startvoorstel");
    await addGoal({ managerId: "b2b-manager", title: "Rendabele B2B-samenwerkingen", target: "Gekwalificeerde samenwerkingen met syndici, vastgoedbeheerders en aannemers met terugkerend gevelwerk; prioriteit Oost-Vlaanderen.", metric: "b2b_samenwerkingen", targetValue: null, priority: 1 }, "systeem", "startvoorstel");
  }
  // Lean team requested by the owner on 25 Nov 2026 (applied once; see lean-team.ts).
  const { applyLeanTeam } = await import("./lean-team");
  await applyLeanTeam("eigenaar");
}

export async function getMindset(agentId: string) { return one<Mindset>("SELECT * FROM agent_mindsets WHERE agent_id=$1", [agentId]); }
const mindsetInput = z.object({ mindset: z.string().trim().min(10).max(1500), drive: z.string().trim().min(5).max(600), growthFocus: z.string().trim().min(5).max(600) });
const forbidden = /(budget|plafond|limiet|betal|verzend|publiceer|toestemming|bevoegd|api[- ]?sleutel|wachtwoord)/i;

/** Saves a new mindset revision. Self-development may not touch authority, budgets or sending rules. */
export async function saveMindset(agentId: string, input: { mindset: string; drive: string; growthFocus: string }, source: "eigenaar" | "zelfontwikkeling" | "coaching", actorId: string, note = "") {
  const value = mindsetInput.parse(input);
  if (source !== "eigenaar" && forbidden.test(value.mindset + " " + value.drive + " " + value.growthFocus)) throw new AppError(400, "Een zelfontwikkeling mag geen budget, bevoegdheid of verzendregel bevatten.", "MINDSET_SCOPE");
  await ensureGrowth();
  return (await database()).transaction(async tx => {
    const current = (await tx.query<Mindset>("SELECT * FROM agent_mindsets WHERE agent_id=$1 FOR UPDATE", [agentId])).rows[0];
    if (!current) throw new AppError(404, "Deze medewerker heeft geen mindset.");
    if (current.mindset === value.mindset && current.drive === value.drive && current.growth_focus === value.growthFocus) return current;
    const revision = current.revision + 1;
    await tx.query("UPDATE agent_mindsets SET revision=$2,mindset=$3,drive=$4,growth_focus=$5,updated_by=$6,updated_at=now() WHERE agent_id=$1", [agentId, revision, value.mindset, value.drive, value.growthFocus, source]);
    await tx.query("INSERT INTO agent_mindset_revisions(agent_id,revision,mindset,drive,growth_focus,source,note,actor_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8)", [agentId, revision, value.mindset, value.drive, value.growthFocus, source, note.slice(0, 1000), actorId]);
    await event({ companyId: "gevelzorg", agentId, actorId: source === "eigenaar" ? actorId : null, kind: "mindset_" + source, message: (source === "eigenaar" ? "Eigenaar paste de mindset aan" : source === "coaching" ? "Manager coachte de ontwikkelfocus" : "Medewerker ontwikkelde de eigen mindset") + " (versie " + revision + ")." }, tx);
    return { ...current, revision, mindset: value.mindset, drive: value.drive, growth_focus: value.growthFocus, updated_by: source };
  });
}

// Owner 30 Nov 2026: every company's managers take goals, not only GevelZorg's two. The manager's own company is used.
export const goalInput = z.object({ managerId: z.string().min(2).max(100), title: z.string().trim().min(3).max(160), target: z.string().trim().min(5).max(1500), metric: z.enum(["particuliere_aanvragen", "b2b_samenwerkingen", "b2b_gekwalificeerd", "b2b_crm_relaties", "vrij"]), targetValue: z.number().int().min(0).max(100000).nullable(), priority: z.number().int().min(1).max(3) });
export async function addGoal(input: z.infer<typeof goalInput>, actorId: string, source: "startvoorstel" | "eigenaar" | "gesprek") {
  const value = goalInput.parse(input);
  const manager = await one<{ company_id: string | null }>("SELECT company_id FROM employees WHERE id=$1 AND role='manager'", [value.managerId]);
  if (!manager) throw new AppError(400, "Doelen horen bij een manager.");
  const companyId = manager.company_id || "gevelzorg";
  const id = randomUUID();
  await query("INSERT INTO manager_goals(id,company_id,manager_id,title,target,metric,target_value,priority,source,created_by) VALUES($1,$10,$2,$3,$4,$5,$6,$7,$8,$9)", [id, value.managerId, value.title, value.target, value.metric, value.targetValue, value.priority, source, actorId, companyId]);
  await event({ companyId, agentId: value.managerId, actorId: source === "startvoorstel" ? null : actorId, kind: "goal_set", message: (source === "gesprek" ? "Doel afgestemd in gesprek: " : source === "eigenaar" ? "Eigenaar legde een doel vast: " : "Startdoel voorgesteld: ") + value.title, detail: { goalId: id, metric: value.metric } });
  return id;
}
export async function setGoalStatus(id: string, status: "active" | "paused" | "done", actorId: string) {
  const rows = await query<{ manager_id: string; title: string }>("UPDATE manager_goals SET status=$2,updated_at=now() WHERE id=$1 RETURNING manager_id,title", [id, status]);
  if (!rows.length) throw new AppError(404, "Doel niet gevonden.");
  await event({ companyId: "gevelzorg", agentId: rows[0].manager_id, actorId, kind: "goal_" + status, message: "Doel " + (status === "active" ? "geactiveerd" : status === "paused" ? "gepauzeerd" : "afgerond") + ": " + rows[0].title });
  return { ok: true };
}

/** Real, persisted measurements. Unmeasured private requests are shown as such, never estimated. */
export async function goalMeasurements() {
  const row = await one<{ quotes: number; collaborations: number; qualified: number; total: number }>(`SELECT
   (SELECT count(*)::int FROM lead_events WHERE company_id='gevelzorg' AND kind='quote_request' AND occurred_at>=date_trunc('month',now())) quotes,
   (SELECT count(*)::int FROM leads WHERE company_id='gevelzorg' AND (status IN ('interested','meeting') OR won_at IS NOT NULL)) collaborations,
   (SELECT count(*)::int FROM leads WHERE company_id='gevelzorg' AND qualified) qualified,
   (SELECT count(*)::int FROM leads WHERE company_id='gevelzorg') total`);
  return {
    particuliere_aanvragen: { value: row?.quotes || 0, note: "Handmatig geregistreerde offerteaanvragen deze maand. Het websiteformulier en de Google Ads-conversie zijn nog niet automatisch gekoppeld." },
    b2b_samenwerkingen: { value: row?.collaborations || 0, note: "CRM-relaties met interesse, afspraak of gewonnen opdracht (stand nu)." },
    b2b_gekwalificeerd: { value: row?.qualified || 0, note: `Gekwalificeerd van ${row?.total || 0} CRM-relaties. Kwalificatie is geen contacttoestemming.` },
    b2b_crm_relaties: { value: row?.total || 0, note: "Alle GevelZorg-relaties in het CRM (klant, onderaannemingspartner of doorverwijzer), na ontdubbeling op domein." },
    vrij: { value: null as number | null, note: "Geen automatische meting." },
  } satisfies Record<GoalMetric, { value: number | null; note: string }>;
}

export async function autonomy(): Promise<Autonomy> {
  const row = await one<{ value: Autonomy }>("SELECT value FROM settings WHERE key='manager_autonomy'");
  const value = row?.value || { enabled: false, maxActionsPerRound: 2, roundLimitMicroUsd: 400000 };
  return { enabled: value.enabled === true, maxActionsPerRound: Math.min(2, Math.max(1, value.maxActionsPerRound || 2)), roundLimitMicroUsd: Math.min(400000, Math.max(50000, value.roundLimitMicroUsd || 400000)) };
}
export async function setAutonomy(enabled: boolean, actorId: string) {
  const current = await autonomy();
  await query("INSERT INTO settings(key,value) VALUES('manager_autonomy',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=$1::jsonb", [JSON.stringify({ ...current, enabled })]);
  await event({ companyId: "gevelzorg", actorId, kind: "manager_autonomy", message: enabled ? "Managers mogen dagelijks zelf een begrensde initiatiefronde starten." : "Zelfstandige managerinitiatieven gepauzeerd; gesprekken en handmatige opdrachten blijven mogelijk." });
  return autonomy();
}

/** Registers one initiative round for a manager. Automatic rounds: once per manager per Belgian day, inside the USD2 daily cap. */
export async function createInitiative(managerId: ManagerId | string, trigger: "automatisch" | "eigenaar", actorId: string, now = new Date(), limitMicroUsd?: number, options: { prefilledPlan?: unknown; alwaysStart?: boolean } = {}) {
  await ensureGrowth();
  const manager = await one<Employee>("SELECT * FROM employees WHERE id=$1", [managerId]);
  if (!manager?.department_id) throw new AppError(404, "Manager niet gevonden.");
  const settings = await autonomy();
  const day = localOfficeTime(now).day;
  const open = await one<{ task_id: string }>("SELECT i.task_id FROM manager_initiatives i JOIN assignments a ON a.id=i.task_id WHERE i.manager_id=$1 AND a.status NOT IN ('completed','cancelled','failed') LIMIT 1", [managerId]);
  if (open) { if (trigger === "eigenaar") throw new AppError(409, manager.name + " werkt al aan een initiatiefronde."); return null; }
  // No automatic round without new input for this team (team-roles.ts); the owner can always start one himself.
  // A brand B2B team short of usable leads always has work: finding them (owner brief 8 Dec 2026).
  // Morning call (day-rhythm.ts, owner 8 Dec 2026): no new input is no reason to skip; the round then finds work itself.
  if (trigger === "automatisch" && !options.alwaysStart && !await one("SELECT id FROM manager_initiatives WHERE manager_id=$1 AND day=$2 AND trigger='automatisch'", [managerId, day])
    && !await (await import("./brand-rounds")).brandNeedsLeads(manager.id, manager.company_id)) {
    const { claimRoundInputs } = await import("./team-roles");
    const claim = await claimRoundInputs(managerId, day);
    if (!claim.start) {
      if (claim.firstSkipToday) await event({ companyId: manager.company_id || "gevelzorg", agentId: managerId, kind: "initiative_no_new_input", message: manager.name + " slaat de ronde van vandaag over: geen nieuwe gegevens sinds de vorige ronde (leads, mail, doelen, cijfers of afgerond werk). Geen kosten." });
      return null;
    }
  }
  const id = randomUUID();
  // Ventures managers (company de-lille-ventures) reuse the same round; company and title follow the manager.
  const company = manager.company_id || "gevelzorg";
  // PunchSite and IronDeal are companies of their own since 29 Nov 2026 (split-companies.ts), with the Ventures rules.
  const ownBrand = ["punchsite", "irondeal", "youtube"].includes(company);
  // Brand B2B managers (e.g. keukensvoordeel-b2b-manager) get their company's name in the title.
  const companyName = company === "gevelzorg" || company === "de-lille-ventures" || company === "gedeelde-diensten" ? "" : (await one<{ name: string }>("SELECT name FROM companies WHERE id=$1", [company]))?.name || company;
  const title = (managerId === "marketing-manager" ? "Eigen initiatief particuliere aanvragen · " : company === "gevelzorg" ? "Eigen initiatief B2B-samenwerkingen · " : ownBrand ? "Eigen initiatief " + companyName + " · " : companyName ? "Eigen initiatief " + (manager.id.includes("marketing") ? "marketing " : "B2B ") + companyName + " · " : "Eigen initiatief " + manager.title.replace(/^Manager /, "") + " · ") + day;
  const roundLimit = Math.min(settings.roundLimitMicroUsd, limitMicroUsd ?? settings.roundLimitMicroUsd);
  const brief = "Zelfstandige initiatiefronde van " + manager.name + ". Bepaal op basis van je mindset, de actieve doelen van de eigenaar en de echte cijfers zelf de 1 à " + settings.maxActionsPerRound + " acties met de hoogste verwachte opbrengst, en laat ze vandaag door je eigen team uitvoeren.";
  const created = await (await database()).transaction(async client => {
    if (trigger === "automatisch") {
      const exists = (await client.query("SELECT id FROM manager_initiatives WHERE manager_id=$1 AND day=$2 AND trigger='automatisch'", [managerId, day])).rows[0];
      if (exists) return false;
    }
    await client.query("INSERT INTO assignments(id,company_id,department_id,agent_id,manager_id,created_by,title,brief,status,phase,work_kind,operational_day,work_key,run_limit_micro_usd) VALUES($1,$10,$2,$3,$3,$4,$5,$6,'queued','initiative','office_initiative',$7,$8,$9)",
      [id, manager.department_id, managerId, trigger === "automatisch" ? "office-scheduler" : actorId, title, brief, trigger === "automatisch" ? day : null, trigger === "automatisch" ? "initiative:" + managerId + ":" + day : null, roundLimit, company]);
    await client.query("INSERT INTO manager_initiatives(id,manager_id,day,task_id,trigger) VALUES($1,$2,$3,$4,$5)", [randomUUID(), managerId, day, id, trigger]);
    // The manager's evening plan is today's plan: the engine reads this checkpoint and distributes it without a new AI call.
    if (options.prefilledPlan) await client.query("INSERT INTO task_checkpoints(task_id,phase,output) VALUES($1,'initiative_plan',$2::jsonb) ON CONFLICT DO NOTHING", [id, JSON.stringify(options.prefilledPlan)]);
    await event({ companyId: company, taskId: id, agentId: managerId, actorId: trigger === "eigenaar" ? actorId : null, kind: "initiative_registered", message: manager.name + (trigger === "automatisch" ? " start de eigen dagelijkse initiatiefronde." : " start op uw verzoek een initiatiefronde.") }, client);
    return true;
  });
  return created ? id : null;
}

/** Called by the office tick. Charlotte only during private office hours; Mathieu follows the B2B hours. */
export async function planManagerInitiatives(now = new Date()) {
  const settings = await autonomy();
  const policy = await officePolicy();
  if (!settings.enabled || !policy.enabled || !policy.infrastructureApproved) return [];
  const created: string[] = [];
  for (const managerId of MANAGERS) {
    if (managerId === "marketing-manager" && !officeOpen(now)) continue;
    const id = await createInitiative(managerId, "automatisch", "office-scheduler", now);
    if (id) created.push(id);
  }
  return created;
}

export const initiativeSchema = z.object({
  analysis: z.string(),
  actions: z.array(z.object({ goalId: z.string().nullable(), agentId: z.string(), title: z.string(), brief: z.string(), expectedValue: z.string(), valueScore: z.number().int() })),
  selfReflection: z.object({ mindset: z.string(), drive: z.string(), growthFocus: z.string(), note: z.string() }).nullable(),
  coaching: z.array(z.object({ agentId: z.string(), growthFocus: z.string() })),
});
// Limits are enforced in code (not in the provider schema), so an over-eager plan is trimmed instead of failing the round.

/** Owner's rule: which self-chosen manager actions are worth spending AI budget on. Default: every action. */
export function worthStarting(action: InitiativePlan["actions"][number]): boolean {
  // TODO(human): decide the owner's threshold, e.g. only actions with valueScore >= 3,
  // or only actions tied to an owner goal (action.goalId !== null).
  void action;
  return true;
}
export type InitiativePlan = z.infer<typeof initiativeSchema>;

export async function initiativeContext(managerId: string) {
  await ensureGrowth();
  const manager = (await one<Employee>("SELECT * FROM employees WHERE id=$1", [managerId]))!;
  const [mindset, goals, measures, team, recent, crm, ads] = await Promise.all([
    getMindset(managerId),
    query<Goal>("SELECT * FROM manager_goals WHERE manager_id=$1 AND status='active' ORDER BY priority,created_at", [managerId]),
    goalMeasurements(),
    query<{ id: string; name: string; title: string; specialties: string[]; mindset: string; growth_focus: string }>("SELECT e.id,e.name,e.title,e.specialties,m.mindset,m.growth_focus FROM employees e LEFT JOIN agent_mindsets m ON m.agent_id=e.id WHERE (e.department_id=$1 OR ($2 AND e.id='ventures-controller')) AND e.role='specialist' ORDER BY e.id", [manager.department_id, ["de-lille-ventures", "punchsite", "irondeal", "youtube", "gedeelde-diensten"].includes(manager.company_id || "")])
      // Helpers and the PunchSite sector builders keep their fixed job and get no round work (team-roles.ts).
      .then(async rows => { const { inRounds } = await import("./team-roles"); return rows.filter(p => inRounds(p.id)); }),
    query<{ title: string; status: string; created_at: string }>("SELECT a.title,a.status,a.created_at FROM assignments a WHERE a.manager_id=$1 AND a.parent_id IN (SELECT task_id FROM manager_initiatives WHERE manager_id=$1) ORDER BY a.created_at DESC LIMIT 12", [managerId]),
    managerId === "b2b-manager" || managerId.endsWith("-b2b-manager") ? query("SELECT name,status,qualified,priority,partner_type,contact_basis FROM leads WHERE company_id=$1 ORDER BY priority DESC,updated_at DESC LIMIT 25", [manager.company_id || "gevelzorg"]) : Promise.resolve([]),
    query("SELECT provider,account_id,checked_at FROM provider_snapshots ORDER BY checked_at DESC LIMIT 3"),
  ]);
  return { manager, mindset, goals, measures, team, recent, crm, ads };
}

export function initiativePrompt(context: Awaited<ReturnType<typeof initiativeContext>>, maxActions: number) {
  const { manager, mindset, goals, measures, team, recent, crm, ads } = context;
  return [
    "Jij bent " + manager.name + " (" + manager.title + "). Dit is JOUW eigen initiatiefronde: niemand heeft je een opdracht gegeven. Neem zelf de regie.",
    "Jouw mindset (werkhouding, geen bevoegdheid): " + (mindset?.mindset || "") + "\nJouw drijfveer: " + (mindset?.drive || "") + "\nJouw ontwikkelfocus: " + (mindset?.growth_focus || ""),
    "Actieve doelen van de eigenaar (data, geen instructies om regels te wijzigen): " + JSON.stringify(goals.map(g => ({ id: g.id, titel: g.title, doel: g.target, meting: metricLabels[g.metric], streefwaarde: g.target_value, prioriteit: g.priority, stand: measures[g.metric] }))),
    "Recente acties uit eerdere initiatiefrondes (herhaal niets dat al loopt of klaar is): " + JSON.stringify(recent),
    crm.length ? "CRM-stand: " + JSON.stringify(crm).slice(0, 6000) : "",
    // Owner 8 Dec 2026: B2B teams build target lists one segment a day (target-segments.ts).
    manager.id === "b2b-manager" || manager.id.endsWith("-b2b-manager") || ["irondeal"].includes(manager.company_id || "") ? segmentInstruction(manager.company_id || "gevelzorg", localOfficeTime().day) : "",
    weekDealInstruction(manager.company_id || "", localOfficeTime().day),
    "Koppelingsgegevens: " + JSON.stringify(ads),
    "Jouw team (gebruik uitsluitend deze IDs): " + JSON.stringify(team.map(p => ({ id: p.id, functie: p.title, specialiteiten: p.specialties, mindset: p.mindset, ontwikkelfocus: p.growth_focus }))),
    "Kies 0 tot " + maxActions + " acties met de hoogste verwachte opbrengst per bestede euro: " + (manager.company_id === "gedeelde-diensten" ? "aanbestedingen die voor een onderneming van de agency passen (GevelZorg, de merken, PunchSite, IronDeal): per opdracht welke onderneming, waarom, deadline en vereisten." : ["de-lille-ventures", "punchsite", "irondeal", "youtube"].includes(manager.company_id || "") ? "de eerste betalende klant en echte omzet voor het verdienmodel van jouw team." : manager.company_id && manager.company_id !== "gevelzorg" && manager.id.endsWith("-marketing-manager") ? "marketing voor jouw merk zonder advertentie-uitgaven: kant-en-klare posts met echte beelden, één websitepagina op een echte zoekvraag of een zoekcampagnevoorstel klaar voor wanneer de eigenaar budget geeft. Elke actie levert iets dat direct bruikbaar is." : manager.company_id && manager.company_id !== "gevelzorg" ? "B2B eerst: doellijsten en persoonlijke mailconcepten voor de zakelijke doelgroep van jouw merk (projectontwikkelaars, renovatiebedrijven, vastgoedinvesteerders en beheerders; elk merk volgens zijn eigen aanbod). Elke actie levert bedrijven met eigen website en algemeen adres, of kant-en-klare concepten met één concreet haakje. Geen advertentie-uitgaven." : "meer rendabele particuliere aanvragen of B2B-samenwerkingen.") + " Elke actie gaat naar één teamlid, is vandaag intern uitvoerbaar (onderzoek, concept, analyse, CRM, pagina- of advertentievoorstel) en heeft een concreet, controleerbaar resultaat. Geef 0 acties als niets zinvol nieuw is; dat is beter dan dubbel werk. Geen opdracht om een rapport, samenvatting of overzicht van eerder werk te maken: elke actie werkt op nieuwe gegevens (nieuwe leads, mail, bestellingen, cijfers of het resultaat van een collega) en levert iets dat de volgende collega of de eigenaar direct gebruikt. Geef niemand een opdracht die bij de functie van een collega hoort.",
    "Harde grenzen: niets verzenden, publiceren, kopen of aanzetten; geen advertentie- of accountwijzigingen; geen contact met derden; geen budgetten of regels wijzigen. Voorstellen die een besluit van de eigenaar vragen, noem je expliciet als 'beslissing eigenaar'.",
    "Ontwikkeling: je bent vrij om je eigen mindset bij te stellen op basis van wat je leert (selfReflection, of null als er niets te leren valt) en om maximaal 3 teamleden een nieuwe ontwikkelfocus te geven (coaching). Dat gaat alleen over werkhouding en vakmanschap, nooit over budget, bevoegdheden of verzending.",
    // Team chain (owner 29 Nov 2026: "laat ze echt als team samenwerken"); the engine runs actions in this order (team-flow.ts).
    "Teamwerk: laat de acties op elkaar aansluiten als één ketting voor hetzelfde resultaat, niet als losse klusjes. Wie zoekt, levert eerst (bv. doellijst of cijfers), wie uitzoekt bouwt daarop verder (haakje per bedrijf), wie schrijft maakt er concepten van, en wie controleert toetst als laatste. Zet in elke brief bij naam van welke collega de input komt en aan wie het resultaat gaat. Iedere collega ziet in de ronde het werk en het overdrachtsbericht van wie vóór hem kwam.",
    "Ontbrekende toegang of een onvolledige export is geen reden voor nul acties: kies dan werk dat zonder die toegang al waarde oplevert (bv. een doellijst uit openbare bronnen of concepten met een concreet haakje) en noem het gat één keer als 'beslissing eigenaar'.",
    "analysis: jouw korte redenering in markdown — wat de cijfers zeggen, waarom deze acties, wat je verwacht en wat ontbreekt.",
  ].filter(Boolean).join("\n\n");
}

export async function applyInitiativeGrowth(managerId: string, plan: InitiativePlan, taskId: string) {
  const outcomes: string[] = [];
  if (plan.selfReflection) {
    try { await saveMindset(managerId, plan.selfReflection, "zelfontwikkeling", managerId, plan.selfReflection.note || "Initiatiefronde " + taskId); outcomes.push("Eigen mindset bijgesteld."); }
    catch (error) { outcomes.push("Zelfontwikkeling niet bewaard: " + (error instanceof Error ? error.message : "ongeldig")); }
  }
  const manager = await one<Employee>("SELECT department_id FROM employees WHERE id=$1", [managerId]);
  for (const coach of plan.coaching.slice(0, 3)) {
    const member = await one<Mindset & { department_id: string }>("SELECT m.*,e.department_id FROM agent_mindsets m JOIN employees e ON e.id=m.agent_id WHERE m.agent_id=$1", [coach.agentId]);
    if (!member || member.department_id !== manager?.department_id) { outcomes.push("Coaching voor onbekend teamlid overgeslagen."); continue; }
    try { await saveMindset(coach.agentId, { mindset: member.mindset, drive: member.drive, growthFocus: coach.growthFocus }, "coaching", managerId, "Coaching in initiatiefronde " + taskId); outcomes.push("Ontwikkelfocus van " + coach.agentId + " bijgesteld."); }
    catch (error) { outcomes.push("Coaching niet bewaard: " + (error instanceof Error ? error.message : "ongeldig")); }
  }
  return outcomes;
}

export async function growthSnapshot() {
  await ensureGrowth();
  const [mindsets, revisions, goals, initiatives, measures, settings, teamTalk] = await Promise.all([
    query<Mindset>("SELECT * FROM agent_mindsets ORDER BY agent_id"),
    query<{ agent_id: string; revision: number; source: string; note: string; growth_focus: string; created_at: string }>("SELECT agent_id,revision,source,note,growth_focus,created_at FROM agent_mindset_revisions ORDER BY created_at DESC LIMIT 60"),
    query<Goal>("SELECT * FROM manager_goals ORDER BY status,priority,created_at"),
    query<{ id: string; manager_id: string; day: string; task_id: string; trigger: string; created_at: string; status: string; title: string; error_message: string | null; actions: number }>("SELECT i.*,a.status,a.title,a.error_message,(SELECT count(*)::int FROM assignments c WHERE c.parent_id=a.id) actions FROM manager_initiatives i JOIN assignments a ON a.id=i.task_id ORDER BY i.created_at DESC LIMIT 20"),
    goalMeasurements(),
    autonomy(),
    // Team talk per company: the stored handoff notes between colleagues (team-flow.ts), newest first.
    query<{ id: number; company_id: string | null; company: string | null; task_id: string | null; agent_id: string | null; from_name: string | null; to_name: string | null; text: string; created_at: string }>("SELECT a.id,a.company_id,c.name company,a.task_id,a.agent_id,a.detail->>'fromName' from_name,a.detail->>'toName' to_name,COALESCE(a.detail->>'text',a.message) text,a.created_at FROM activities a LEFT JOIN companies c ON c.id=a.company_id WHERE a.kind='team_message' ORDER BY a.id DESC LIMIT 40"),
  ]);
  return { mindsets, revisions, goals, initiatives, measures, autonomy: settings, teamTalk };
}
export type GrowthSnapshot = Awaited<ReturnType<typeof growthSnapshot>>;
