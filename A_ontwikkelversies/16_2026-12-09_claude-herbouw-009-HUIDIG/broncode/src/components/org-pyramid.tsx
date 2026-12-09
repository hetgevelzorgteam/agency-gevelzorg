"use client";
// Piramide per onderneming: wie staat waar, en wie geeft wie opdrachten. Elke lijn komt uit opgeslagen opdrachten;
// een bewegende bol betekent dat die opdracht nu echt loopt. Geen verzonnen verbanden.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Company, Employee, Snapshot } from "@/lib/types";
import "./org-pyramid.css";
import { splitSections } from "@/lib/team-sections";

const ACTIVE = ["queued", "planning", "running"];
const BLOCKED = ["failed", "waiting_configuration", "waiting_budget", "waiting_approval"];
const NODE_W = 128, CELL_W = 136, ROW_H = 132, CELL_H = 112, GAP = 36, TOP = 18;

type Node = { person: Employee; level: number; x: number; y: number; parent: string | null; state: "working" | "blocked" | "idle" | "reserve" };
type Team = { managerId: string | null; x: number; y: number; w: number; h: number; size: number; label: string | null };
type Flow = { from: string; to: string; count: number; active: number; titles: string[] };

/** Piramide: agency-directeur, bedrijfsdirecteur, managers; elk team als compact blok onder zijn eigen manager. */
function layout(company: Company, employees: Employee[], width: number) {
  const own = employees.filter(e => e.company_id === company.id);
  const top = employees.filter(e => e.role === "director" && !e.company_id);
  const chiefs = own.filter(e => e.role === "company_director");
  const managers = own.filter(e => e.role === "manager");
  const rest = own.filter(e => !["company_director", "manager"].includes(e.role));
  const chiefId = chiefs[0]?.id || top[0]?.id || null;
  const parentOf = (e: Employee) =>
    managers.find(m => m.id === e.manager_id)?.id || managers.find(m => m.department_id && m.department_id === e.department_id)?.id || chiefId;
  // Actieven eerst, reserve achteraan in elk team.
  const rank = (e: Employee) => e.role === "reserve" ? 1 : 0;
  // A team with sections (team-sections.ts, e.g. PunchSite) gets one block per section under the same manager.
  const groups: { lead: Employee | null; staff: Employee[]; label: string | null }[] = managers.flatMap(m =>
    splitSections(rest.filter(e => parentOf(e) === m.id).sort((a, b) => rank(a) - rank(b))).map(s => ({ lead: m as Employee | null, staff: s.staff, label: s.label })));
  const loose = rest.filter(e => !managers.some(m => m.id === parentOf(e)));
  if (loose.length) groups.push({ lead: null, staff: loose, label: null });
  const cols = (n: number) => Math.max(1, Math.min(4, Math.ceil(Math.sqrt(n))));
  const widths = groups.map(g => Math.max(NODE_W + 8, cols(g.staff.length) * CELL_W));
  const total = widths.reduce((s, w) => s + w, 0) + GAP * Math.max(0, groups.length - 1);
  const canvas = Math.max(width, total + 32);
  const levelsAbove = (top.length ? 1 : 0) + (chiefs.length ? 1 : 0);
  const managerY = TOP + levelsAbove * ROW_H, teamY = managerY + ROW_H;
  const center = canvas / 2, list: Omit<Node, "state">[] = [], teams: Team[] = [];
  top.forEach((p, i) => list.push({ person: p, level: 0, parent: null, x: center + (i - (top.length - 1) / 2) * CELL_W, y: TOP }));
  chiefs.forEach((p, i) => list.push({ person: p, level: 1, parent: top[0]?.id || null, x: center + (i - (chiefs.length - 1) / 2) * CELL_W, y: TOP + (top.length ? ROW_H : 0) }));
  let start = (canvas - total) / 2, deepest = 0;
  const span = new Map<string, [number, number]>(); // manager id → left and right edge of all his blocks
  const labelH = (g: { label: string | null }) => g.label ? 22 : 0;
  groups.forEach((g, gi) => {
    const w = widths[gi], c = cols(g.staff.length), rows = Math.ceil(g.staff.length / c), top = teamY + labelH(g);
    if (g.lead) { const s = span.get(g.lead.id); span.set(g.lead.id, [s ? s[0] : start, start + w]); }
    const inner = c * CELL_W, left = start + (w - inner) / 2;
    g.staff.forEach((p, i) => list.push({ person: p, level: 3, parent: g.lead?.id || chiefId, x: left + ((i % c) + 0.5) * CELL_W, y: top + Math.floor(i / c) * CELL_H }));
    teams.push({ managerId: g.lead?.id || chiefId, x: start - 6, y: teamY - 12, w: w + 12, h: rows * CELL_H + 10 + labelH(g), size: g.staff.length, label: g.label });
    deepest = Math.max(deepest, rows + (g.label ? 0.25 : 0));
    start += w + GAP;
  });
  // Each manager stands centred above all of his blocks.
  for (const m of managers) { const s = span.get(m.id); if (s) list.push({ person: m, level: 2, parent: chiefId, x: (s[0] + s[1]) / 2, y: managerY }); }
  return { list, teams, canvas, height: teamY + deepest * CELL_H + 16 };
}

export function OrgPyramid({ company, data }: { company: Company; data: Snapshot }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900), [focus, setFocus] = useState<string | null>(null);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el); return () => observer.disconnect();
  }, []);

  const shape = useMemo(() => layout(company, data.employees, width), [company, data.employees, width]);
  const { canvas, teams } = shape;
  // Smal scherm: open op het midden, zodat de leiding meteen in beeld staat.
  useEffect(() => { const el = box.current; if (el && canvas > el.clientWidth) el.scrollLeft = (canvas - el.clientWidth) / 2; }, [canvas]);
  const working = useMemo(() => new Set(data.executions.map(x => x.agent_id)), [data.executions]);
  const blocked = useMemo(() => new Set(data.overview.agents.filter(a => a.blocked > 0).map(a => a.id)), [data.overview.agents]);

  const nodes = useMemo(() => {
    const map = new Map<string, Node>();
    for (const n of shape.list) {
      const p = n.person, state = p.role === "reserve" ? "reserve" : working.has(p.id) ? "working" : blocked.has(p.id) ? "blocked" : "idle";
      map.set(p.id, { ...n, state });
    }
    return map;
  }, [shape, working, blocked]);

  // Opdrachtstromen: opdrachtgever → uitvoerder, plus bovenliggende opdracht → deelopdracht.
  const flows = useMemo(() => {
    const byId = new Map(data.tasks.map(t => [t.id, t]));
    const acc = new Map<string, Flow>();
    for (const t of data.tasks) {
      if (t.company_id !== company.id || !t.agent_id) continue;
      const parent = t.parent_id ? byId.get(t.parent_id) : undefined;
      const from = parent?.agent_id || t.manager_id;
      if (!from || from === t.agent_id || !nodes.has(from) || !nodes.has(t.agent_id)) continue;
      const key = from + ">" + t.agent_id, f = acc.get(key) || { from, to: t.agent_id, count: 0, active: 0, titles: [] };
      f.count++; if (ACTIVE.includes(t.status)) { f.active++; if (f.titles.length < 3) f.titles.push(t.title); }
      acc.set(key, f);
    }
    return [...acc.values()];
  }, [data.tasks, company.id, nodes]);

  const height = shape.height;
  const maxCount = Math.max(1, ...flows.map(f => f.count));
  const touches = (id: string) => !focus || focus === id || flows.some(f => (f.from === focus && f.to === id) || (f.to === focus && f.from === id));
  const own = data.tasks.filter(t => t.company_id === company.id && !t.parent_id);

  return <section className="panel pyramid-panel">
    <div className="pyramid-head">
      <div><span className="eyebrow">STRUCTUUR & SAMENWERKING</span><h2>Wie staat waar bij {company.name}</h2>
        <p className="muted">Bovenaan de leiding, daaronder de managers en hun medewerkers. Lijnen tonen werkelijke opdrachten tussen twee mensen.</p></div>
      <div className="pyramid-kpis">
        <span><strong>{own.filter(t => ACTIVE.includes(t.status)).length}</strong>lopend</span>
        <span><strong>{own.filter(t => BLOCKED.includes(t.status)).length}</strong>geblokkeerd</span>
        <span><strong>{flows.reduce((s, f) => s + f.active, 0)}</strong>stromen nu</span>
      </div>
    </div>
    <div className="pyramid-scroll" ref={box}>
      <div className="pyramid-canvas" style={{ width: canvas, height }}>
        <svg width={canvas} height={height} className="pyramid-lines" aria-hidden="true">
          <defs>
            <linearGradient id={"flow-" + company.id} x1="0" x2="1"><stop offset="0" stopColor="#06b6d4" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient>
          </defs>
          {[...nodes.values()].filter(n => n.level < 3 && n.parent && nodes.has(n.parent)).map(n => {
            const p = nodes.get(n.parent!)!, y1 = p.y + 78, y2 = n.y + 6, mid = (y1 + y2) / 2;
            return <path key={"h" + n.person.id} className="tree-line" d={`M${p.x},${y1} C${p.x},${mid} ${n.x},${mid} ${n.x},${y2}`} />;
          })}
          {teams.map(t => { const m = t.managerId ? nodes.get(t.managerId) : undefined; return <g key={"t" + t.x}>
            <rect className="team-box" x={t.x} y={t.y} width={t.w} height={t.h} rx="16" />
            {t.label && <text className="team-label" x={t.x + 14} y={t.y + 20}>{t.label} · {t.size}</text>}
            {m && (t.label ? <path className="tree-line" d={`M${m.x},${m.y + 78} C${m.x},${t.y - 10} ${t.x + t.w / 2},${m.y + 90} ${t.x + t.w / 2},${t.y}`} /> : <path className="tree-line" d={`M${m.x},${m.y + 78} L${m.x},${t.y}`} />)}
          </g>; })}
          {flows.map(f => {
            const a = nodes.get(f.from)!, b = nodes.get(f.to)!;
            const sameRow = a.level === b.level, ax = a.x, ay = a.y + 40, bx = b.x, by = b.y + 40;
            const cx = (ax + bx) / 2 + (sameRow ? 0 : (bx > ax ? -40 : 40)), cy = sameRow ? ay - 70 : (ay + by) / 2;
            const d = `M${ax},${ay} Q${cx},${cy} ${bx},${by}`, dim = !(touches(f.from) && touches(f.to));
            return <g key={f.from + f.to} className={"flow" + (f.active ? " live" : "") + (dim ? " dim" : "")}>
              <path d={d} stroke={`url(#flow-${company.id})`} strokeWidth={1.5 + (f.count / maxCount) * 3.5} fill="none" />
              {f.active > 0 && Array.from({ length: Math.min(3, f.active) }, (_, i) =>
                <circle key={i} r="4.5" className="flow-dot"><animateMotion dur="2.6s" begin={`${i * 0.85}s`} repeatCount="indefinite" path={d} /></circle>)}
              <g transform={`translate(${(ax + 2 * cx + bx) / 4},${(ay + 2 * cy + by) / 4})`} className="flow-badge">
                <circle r="11" /><text textAnchor="middle" dy="4">{f.count}</text>
                <title>{f.count} opdracht(en) van {a.person.name} aan {b.person.name}{f.active ? `; nu lopend: ${f.titles.join(" · ")}` : ""}</title>
              </g>
            </g>;
          })}
        </svg>
        {[...nodes.values()].map(n => <Link key={n.person.id} href={"/office/employee/" + n.person.id}
          className={`pyr-node level-${n.level} ${n.state} ${touches(n.person.id) ? "" : "dim"}`}
          style={{ left: n.x - NODE_W / 2, top: n.y, width: NODE_W, "--node": n.person.color } as React.CSSProperties}
          onMouseEnter={() => setFocus(n.person.id)} onMouseLeave={() => setFocus(null)} onFocus={() => setFocus(n.person.id)} onBlur={() => setFocus(null)}>
          <span className="pyr-avatar">{n.person.initials}<i /></span>
          <strong>{n.person.name}</strong><small>{n.person.title}</small>
        </Link>)}
      </div>
    </div>
    <div className="pyramid-legend">
      <span><i className="lg-tree" />hiërarchie</span><span><i className="lg-flow" />opdrachten (dikte = aantal)</span>
      <span><i className="lg-dot" />bol = opdracht loopt nu</span><span><i className="lg-work" />aan het werk</span>
      <span><i className="lg-block" />blokkade</span><span><i className="lg-res" />reserve</span>
    </div>
  </section>;
}
