// Additive migrations: existing accounts, work, voice and CRM records stay intact.
export const commercialSchema = `
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS work_kind text NOT NULL DEFAULT 'assignment';
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS operation_id text;
CREATE TABLE IF NOT EXISTS credit_snapshots (
 id text PRIMARY KEY, organization_id text NOT NULL, project_id text NOT NULL,
 currency text NOT NULL DEFAULT 'USD', grant_micro_usd integer NOT NULL CHECK(grant_micro_usd>=0),
 provider_used_micro_usd integer NOT NULL DEFAULT 0, nominal_benefit_micro_usd integer,
 valid_until timestamptz NOT NULL, checked_at timestamptz NOT NULL, source text NOT NULL,
 purchased_micro_usd integer NOT NULL DEFAULT 0, payment_method_added boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS research_runs (
 task_id text PRIMARY KEY REFERENCES assignments(id), status text NOT NULL, response_id text,
 model text NOT NULL, body text NOT NULL DEFAULT '', raw_response jsonb, search_requests integer,
 reservation_id text, created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz
);
CREATE TABLE IF NOT EXISTS source_records (
 id text PRIMARY KEY, task_id text NOT NULL REFERENCES assignments(id), url text NOT NULL,
 title text NOT NULL DEFAULT '', evidence text NOT NULL, retrieved_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(task_id,url)
);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS canonical_domain text;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS regions jsonb NOT NULL DEFAULT '[]';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS categories jsonb NOT NULL DEFAULT '[]';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS partner_type text NOT NULL DEFAULT 'unknown';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS relevant_services jsonb NOT NULL DEFAULT '[]';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS interest_reason text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS sources jsonb NOT NULL DEFAULT '[]';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS contact_methods jsonb NOT NULL DEFAULT '[]';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS verified_at timestamptz;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS priority integer NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS assigned_agent text REFERENCES employees(id);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS email_kind text NOT NULL DEFAULT 'unknown';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS legal_form text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS contact_basis text NOT NULL DEFAULT 'not_verified';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS follow_up_at timestamptz;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS objection text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS qualified boolean NOT NULL DEFAULT false;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS won_at timestamptz;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
CREATE UNIQUE INDEX IF NOT EXISTS lead_domain_unique ON leads(company_id,canonical_domain) WHERE canonical_domain IS NOT NULL;
CREATE TABLE IF NOT EXISTS lead_events (
 id text PRIMARY KEY, company_id text NOT NULL, lead_id text NOT NULL REFERENCES leads(id),
 kind text NOT NULL, body text NOT NULL, actor_id text NOT NULL, occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS suppression (
 company_id text NOT NULL, address text NOT NULL, reason text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(company_id,address)
);
CREATE TABLE IF NOT EXISTS outreach_drafts (
 id text PRIMARY KEY, company_id text NOT NULL, lead_id text REFERENCES leads(id), task_id text REFERENCES assignments(id),
 subject text NOT NULL, body text NOT NULL, status text NOT NULL DEFAULT 'draft', created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(task_id,lead_id)
);
CREATE TABLE IF NOT EXISTS finance_periods (
 id text PRIMARY KEY, company_id text NOT NULL, starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
 cap_cents integer NOT NULL CHECK(cap_cents BETWEEN 0 AND 50000), stopped boolean NOT NULL DEFAULT true,
 allocations jsonb NOT NULL, approval_id text REFERENCES approvals(id)
);
CREATE TABLE IF NOT EXISTS finance_entries (
 id text PRIMARY KEY, period_id text NOT NULL REFERENCES finance_periods(id), provider text NOT NULL,
 campaign_id text, kind text NOT NULL CHECK(kind IN ('forecast','commitment','payment','refund','provider_spend')),
 amount_cents integer NOT NULL CHECK(amount_cents>=0), currency text NOT NULL DEFAULT 'EUR',
 source text NOT NULL, external_id text UNIQUE, occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS provider_snapshots (
 provider text PRIMARY KEY, account_id text NOT NULL, data jsonb NOT NULL,
 checked_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS commercial_operations (
 id text PRIMARY KEY REFERENCES assignments(id), company_id text NOT NULL,
 daily_key text UNIQUE, regions jsonb NOT NULL, categories jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS research_coverage (
 company_id text NOT NULL, region text NOT NULL, category text NOT NULL,
 task_id text NOT NULL REFERENCES assignments(id), completed_at timestamptz,
 PRIMARY KEY(company_id,region,category)
);
CREATE TABLE IF NOT EXISTS agent_memories (
 id text PRIMARY KEY, company_id text NOT NULL, agent_id text NOT NULL REFERENCES employees(id),
 task_id text REFERENCES assignments(id), lesson text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(task_id,agent_id)
);
CREATE TABLE IF NOT EXISTS daily_runs (
 day text PRIMARY KEY, company_id text NOT NULL, operation_id text, status text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO settings(key,value) VALUES('commercial_daily_enabled','true') ON CONFLICT DO NOTHING;
INSERT INTO agency_migrations(version) VALUES(4) ON CONFLICT DO NOTHING;
`;
