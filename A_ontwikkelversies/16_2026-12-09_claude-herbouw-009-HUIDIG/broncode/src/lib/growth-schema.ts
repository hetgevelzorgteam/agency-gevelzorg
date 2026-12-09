// Mindsets, managerdoelen en managerinitiatieven (migratie 10). Geen imports: wordt door schema.ts ingelezen.
export const growthSchema = `
CREATE TABLE IF NOT EXISTS agent_mindsets(agent_id text PRIMARY KEY REFERENCES employees(id),revision integer NOT NULL DEFAULT 1,mindset text NOT NULL,drive text NOT NULL,growth_focus text NOT NULL,updated_by text NOT NULL,updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS agent_mindset_revisions(agent_id text NOT NULL REFERENCES employees(id),revision integer NOT NULL,mindset text NOT NULL,drive text NOT NULL,growth_focus text NOT NULL,source text NOT NULL CHECK(source IN ('basis','eigenaar','zelfontwikkeling','coaching')),note text NOT NULL DEFAULT '',actor_id text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(agent_id,revision));
CREATE TABLE IF NOT EXISTS manager_goals(id text PRIMARY KEY,company_id text NOT NULL REFERENCES companies(id),manager_id text NOT NULL REFERENCES employees(id),title text NOT NULL,target text NOT NULL,metric text NOT NULL CHECK(metric IN ('particuliere_aanvragen','b2b_samenwerkingen','b2b_gekwalificeerd','vrij')),target_value integer,period text NOT NULL DEFAULT 'maand',priority integer NOT NULL DEFAULT 2 CHECK(priority BETWEEN 1 AND 3),status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','paused','done')),source text NOT NULL CHECK(source IN ('startvoorstel','eigenaar','gesprek')),created_by text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS manager_initiatives(id text PRIMARY KEY,manager_id text NOT NULL REFERENCES employees(id),day text NOT NULL,task_id text NOT NULL REFERENCES assignments(id),trigger text NOT NULL CHECK(trigger IN ('automatisch','eigenaar')),created_at timestamptz NOT NULL DEFAULT now());
-- Owner 9 Dec 2026 ("waarom staat elke onderneming op 0 lopende"): more than one automatic round per manager per day.
ALTER TABLE manager_initiatives ADD COLUMN IF NOT EXISTS round integer NOT NULL DEFAULT 1;
DROP INDEX IF EXISTS manager_initiative_auto_day;
CREATE UNIQUE INDEX IF NOT EXISTS manager_initiative_auto_round ON manager_initiatives(manager_id,day,round) WHERE trigger='automatisch';
INSERT INTO settings(key,value) VALUES('manager_autonomy','{"enabled":true,"maxActionsPerRound":2,"roundLimitMicroUsd":400000}') ON CONFLICT DO NOTHING;
INSERT INTO agency_migrations(version) VALUES(10) ON CONFLICT DO NOTHING;
ALTER TABLE manager_goals DROP CONSTRAINT IF EXISTS manager_goals_metric_check;
ALTER TABLE manager_goals ADD CONSTRAINT manager_goals_metric_check CHECK(metric IN ('particuliere_aanvragen','b2b_samenwerkingen','b2b_gekwalificeerd','b2b_crm_relaties','vrij'));
UPDATE manager_goals SET metric='b2b_crm_relaties',updated_at=now() WHERE id='ab4cbb89-c670-44b2-9e4b-40d70f78547c' AND metric='vrij';
INSERT INTO agency_migrations(version) VALUES(11) ON CONFLICT DO NOTHING;
`;
